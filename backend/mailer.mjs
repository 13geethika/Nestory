import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveSmtpConfig() {
  const gmailUser = (process.env.GMAIL_USER || '').trim();
  const gmailAppPassword = (process.env.GMAIL_APP_PASSWORD || '').trim();
  if (gmailUser && gmailAppPassword) {
    return {
      configured: true,
      from: (process.env.SMTP_FROM || `Nestwise <${gmailUser}>`).trim(),
      transportOptions: {
        service: 'gmail',
        auth: {
          user: gmailUser,
          pass: gmailAppPassword,
        },
      },
    };
  }

  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  if (host && user && pass) {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure =
      process.env.SMTP_SECURE === 'true' || port === 465;
    return {
      configured: true,
      from: (process.env.SMTP_FROM || `Nestwise <${user}>`).trim(),
      transportOptions: {
        host,
        port,
        secure,
        auth: { user, pass },
      },
    };
  }

  return {
    configured: false,
    from: 'Nestwise <no-reply@nestwise.local>',
    transportOptions: null,
  };
}

let cachedTransporterKey = '';
let cachedTransporter = null;

function getTransporter(config) {
  if (!config.configured || !config.transportOptions) return null;
  const key = JSON.stringify({
    from: config.from,
    host: config.transportOptions.host || config.transportOptions.service,
    user: config.transportOptions.auth?.user,
    port: config.transportOptions.port,
  });
  if (!cachedTransporter || cachedTransporterKey !== key) {
    cachedTransporter = nodemailer.createTransport(config.transportOptions);
    cachedTransporterKey = key;
  }
  return cachedTransporter;
}

export function getMailerStatus() {
  const config = resolveSmtpConfig();
  return {
    configured: config.configured,
    mode: config.configured ? 'smtp' : 'preview',
  };
}

function wrapHtmlEmail({ heading, greeting, bodyHtml, footerNote }) {
  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f5f4ef; padding:28px 16px; color:#1c2520;">
      <div style="max-width:520px; margin:0 auto; background:#ffffff; border:1px solid #e2dfd5; border-radius:14px; overflow:hidden;">
        <div style="background:linear-gradient(135deg,#173f31,#23614c); padding:18px 24px; color:#ffffff;">
          <div style="font-size:16px; font-weight:700; letter-spacing:-0.01em;">Nestwise</div>
          <div style="font-size:12px; opacity:0.84; margin-top:2px;">Personal &amp; Shared Household Finance</div>
        </div>
        <div style="padding:24px;">
          <h2 style="margin:0 0 10px; font-size:19px; color:#173f31;">${escapeHtml(heading)}</h2>
          <p style="margin:0 0 14px; font-size:14px; line-height:1.55; color:#36423b;">${escapeHtml(greeting)}</p>
          ${bodyHtml}
          <hr style="border:none; border-top:1px solid #ece9e0; margin:20px 0 14px;" />
          <p style="margin:0; font-size:12px; line-height:1.5; color:#6b766f;">${escapeHtml(footerNote)}</p>
        </div>
      </div>
    </div>
  `;
}

async function dispatchAndRecordEmail(db, { to, subject, textBody, htmlBody, kind }) {
  const config = resolveSmtpConfig();
  const mode = config.configured ? 'smtp' : 'preview';
  let deliveryStatus = config.configured ? 'sent' : 'preview';
  let errorNote = null;

  if (config.configured) {
    try {
      const transporter = getTransporter(config);
      await transporter.sendMail({
        from: config.from,
        to,
        subject,
        text: textBody,
        html: htmlBody,
      });
    } catch (err) {
      deliveryStatus = 'failed';
      errorNote = err instanceof Error ? err.message.slice(0, 240) : 'SMTP delivery failed';
      console.error(`[Nestwise mailer error] (${kind}):`, errorNote);
    }
  }

  try {
    if (db && typeof db.query === 'function') {
      await db.query(
        `INSERT INTO email_outbox (id, recipient_email, subject, text_body, kind, delivery_mode, delivery_status, error_note, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          `mail-${crypto.randomUUID()}`,
          to,
          subject,
          textBody,
          kind,
          mode,
          deliveryStatus,
          errorNote,
          new Date().toISOString(),
        ]
      );
    }
  } catch (err) {
    console.warn('[Nestwise mailer outbox write skipped]', err instanceof Error ? err.message : err);
  }

  return { deliveryMode: mode, deliveryStatus };
}

export async function sendWelcomeEmail(db, { to, name }) {
  const subject = 'Welcome to Nestwise — Your workspace is ready';
  const textBody =
    `Hi ${name},\n\n` +
    `Your Nestwise account has been created successfully.\n` +
    `You can now track expenses, decimals, budgets, savings goals, and shared group workspaces.\n\n` +
    `Best regards,\nNestwise`;

  const htmlBody = wrapHtmlEmail({
    heading: 'Welcome to Nestwise',
    greeting: `Hi ${name}, your personal & household finance account has been created successfully.`,
    bodyHtml: `
      <p style="margin:0 0 12px; font-size:14px; line-height:1.55; color:#36423b;">
        You can now record income, expenses, and savings goals, configure budget alert notifications, and collaborate privately or in shared groups.
      </p>
    `,
    footerNote: 'You received this email because a new Nestwise account was created with this email address.',
  });

  return dispatchAndRecordEmail(db, {
    to,
    subject,
    textBody,
    htmlBody,
    kind: 'welcome',
  });
}

export async function sendOtpResetEmail(db, { to, name, otp, expiresMinutes = 10 }) {
  const subject = `Nestwise password reset code: ${otp}`;
  const textBody =
    `Hi ${name || 'there'},\n\n` +
    `Use this 6-digit verification code to reset your Nestwise password:\n\n` +
    `    ${otp}\n\n` +
    `This code expires in ${expiresMinutes} minutes. If you did not request a password reset, you can safely ignore this email.`;

  const htmlBody = wrapHtmlEmail({
    heading: 'Reset your password',
    greeting: `Hi ${name || 'there'}, use the 6-digit verification code below to reset your Nestwise password.`,
    bodyHtml: `
      <div style="margin:16px 0; padding:16px; border-radius:10px; background:#edf5f0; border:1px solid #c9e0d3; text-align:center;">
        <span style="font-size:28px; font-weight:700; letter-spacing:8px; color:#173f31; font-family:monospace;">${escapeHtml(otp)}</span>
      </div>
      <p style="margin:0; font-size:13px; color:#4f5c54;">This verification code expires in ${expiresMinutes} minutes.</p>
    `,
    footerNote: 'If you did not request this password reset, no action is needed and your password remains unchanged.',
  });

  return dispatchAndRecordEmail(db, {
    to,
    subject,
    textBody,
    htmlBody,
    kind: 'password_reset_otp',
  });
}

export async function sendPasswordChangedEmail(db, { to, name }) {
  const subject = 'Your Nestwise password was updated';
  const textBody =
    `Hi ${name || 'there'},\n\n` +
    `Your Nestwise account password was reset successfully. Any previous active sessions have been signed out.\n\n` +
    `If you did not make this change, contact support immediately.`;

  const htmlBody = wrapHtmlEmail({
    heading: 'Password updated',
    greeting: `Hi ${name || 'there'}, your Nestwise password has been reset successfully.`,
    bodyHtml: `
      <p style="margin:0; font-size:14px; line-height:1.55; color:#36423b;">
        All previous sessions were signed out for your security. You can now sign in with your new password.
      </p>
    `,
    footerNote: 'If you did not authorize this change, please reset your password again right away.',
  });

  return dispatchAndRecordEmail(db, {
    to,
    subject,
    textBody,
    htmlBody,
    kind: 'password_changed',
  });
}

export async function sendNotificationEmail(db, { to, name, title, detail, scopeLabel = 'Nestwise' }) {
  if (!to) return { deliveryMode: 'preview', deliveryStatus: 'skipped' };

  const subject = `[${scopeLabel}] ${title}`;
  const textBody = `Hi ${name || 'there'},\n\n${title}\n${detail}\n\n— Nestwise`;
  const htmlBody = wrapHtmlEmail({
    heading: title,
    greeting: `Hi ${name || 'there'}, here is a notification from ${scopeLabel}:`,
    bodyHtml: `
      <div style="padding:12px 14px; border-radius:10px; background:#f7f6f1; border:1px solid #e4e1d7; font-size:14px; line-height:1.5; color:#2b3630;">
        ${escapeHtml(detail)}
      </div>
    `,
    footerNote: 'Manage your workspace budgets, goals, and group invitations in Nestwise.',
  });

  return dispatchAndRecordEmail(db, {
    to,
    subject,
    textBody,
    htmlBody,
    kind: 'notification',
  });
}
