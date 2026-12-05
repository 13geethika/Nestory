import type { CurrencyCode } from '../types/finance';

// Sample display conversion so switching between CAD and INR previews realistic amounts.
const CAD_TO_INR_RATE = 62;

export function convertFromCad(amountCad: number, currency: CurrencyCode): number {
  if (currency === 'INR') {
    return Math.round(amountCad * CAD_TO_INR_RATE);
  }
  return Math.round(amountCad);
}

export function convertToCad(amountInDisplayCurrency: number, currency: CurrencyCode): number {
  if (currency === 'INR') {
    return Math.round(amountInDisplayCurrency / CAD_TO_INR_RATE);
  }
  return Math.round(amountInDisplayCurrency);
}

export function getCurrencyPrefix(currency: CurrencyCode): string {
  return currency === 'INR' ? '₹' : 'CA$';
}

export function formatAmount(
  amountCad: number,
  currency: CurrencyCode,
  options?: { signed?: boolean; positive?: boolean; bareNumber?: boolean }
): string {
  const converted = convertFromCad(Math.abs(amountCad), currency);
  const locale = currency === 'INR' ? 'en-IN' : 'en-CA';
  const formattedNumber = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(converted);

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

export function formatBudgetRatio(
  spentCad: number,
  limitCad: number,
  currency: CurrencyCode
): string {
  const spent = formatAmount(spentCad, currency);
  const limit = formatAmount(limitCad, currency, { bareNumber: true });
  return `${spent} / ${limit}`;
}
