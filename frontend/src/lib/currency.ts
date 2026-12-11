import type { CountryCode, CurrencyCode, LanguageCode } from '../types/finance';

const CAD_TO_INR_PREVIEW_RATE = 62;

export function getCurrencyPrefix(currency: CurrencyCode): string {
  return currency === 'INR' ? '₹' : 'CA$';
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; positive?: boolean; bareNumber?: boolean; scaleFromCad?: boolean }
): string {
  const raw =
    options?.scaleFromCad && currency === 'INR'
      ? Math.round(Math.abs(amount) * CAD_TO_INR_PREVIEW_RATE)
      : Math.round(Math.abs(amount));

  const locale = currency === 'INR' ? 'en-IN' : 'en-CA';
  const formattedNumber = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(raw);

  if (options?.bareNumber) {
    return formattedNumber;
  }

  const prefix = getCurrencyPrefix(currency);
  if (options?.signed) {
    const sign = options.positive ? '+' : '-';
    return `${sign}${prefix}${formattedNumber}`;
  }

  return `${prefix}${formattedNumber}`;
}

export function formatLocalizedDate(
  isoDate: string,
  language: LanguageCode,
  country: CountryCode,
  options?: { includeYear?: boolean }
): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;

  const localeMap: Record<LanguageCode, string> = {
    en: country === 'IN' ? 'en-IN' : 'en-CA',
    hi: 'hi-IN',
    te: 'te-IN',
    fr: 'fr-CA',
  };

  return new Intl.DateTimeFormat(localeMap[language], {
    month: 'short',
    day: 'numeric',
    ...(options?.includeYear ? { year: 'numeric' } : {}),
  }).format(parsed);
}

export function getTodayLocalIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
