// Currency configuration
export const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP' },
]

// Get currency from localStorage or default to USD
export function getCurrency(): string {
  if (typeof window === 'undefined') return 'USD'
  return localStorage.getItem('currency') || 'USD'
}

// Get currency info
export function getCurrencyInfo(currencyCode?: string) {
  const code = currencyCode || getCurrency()
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES[0]
}

// Format amount with currency
export function formatCurrency(amount: number, currencyCode?: string): string {
  const currency = getCurrencyInfo(currencyCode)
  const formatted = new Intl.NumberFormat(currency.locale, {
    style: 'currency',
    currency: currency.code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
  
  return formatted
}

// Format amount with symbol only (no locale formatting)
export function formatCurrencySimple(amount: number, currencyCode?: string): string {
  const currency = getCurrencyInfo(currencyCode)
  return `${currency.symbol}${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// Format amount with symbol and locale-aware number formatting
export function formatCurrencyWithSymbol(amount: number, currencyCode?: string): string {
  const currency = getCurrencyInfo(currencyCode)
  const formatted = amount.toLocaleString(currency.locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${currency.symbol}${formatted}`
}

