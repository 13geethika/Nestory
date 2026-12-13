import type { CountryCode, CurrencyCode, LanguageCode } from '../types/finance';

const CAD_TO_INR_PREVIEW_RATE = 62;

export function getCurrencyPrefix(currency: CurrencyCode): string {
  return currency === 'INR' ? '₹' : 'CA$';
}

export function roundCurrencyAmount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; positive?: boolean; bareNumber?: boolean; scaleFromCad?: boolean }
): string {
  const scaled =
    options?.scaleFromCad && currency === 'INR'
      ? Math.abs(amount) * CAD_TO_INR_PREVIEW_RATE
      : Math.abs(amount);

  const raw = roundCurrencyAmount(scaled);
  const hasDecimals = Math.abs(raw - Math.round(raw)) > 1e-6;

  const locale = currency === 'INR' ? 'en-IN' : 'en-CA';
  const formattedNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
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
