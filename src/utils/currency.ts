import { useEffect, useState } from 'react';

export const SETTINGS_STORAGE_KEY = 'e26_trade_settings_v1';
export const CURRENCY_EVENT = 'e26-currency-changed';

export type CurrencyOption = 'INR (₹)' | 'USD ($)' | 'EUR (€)';

export interface CurrencyMeta {
  option: CurrencyOption;
  code: 'INR' | 'USD' | 'EUR';
  symbol: string;
  locale: string;
}

const CURRENCY_MAP: Record<CurrencyOption, CurrencyMeta> = {
  'INR (₹)': { option: 'INR (₹)', code: 'INR', symbol: '₹', locale: 'en-IN' },
  'USD ($)': { option: 'USD ($)', code: 'USD', symbol: '$', locale: 'en-US' },
  'EUR (€)': { option: 'EUR (€)', code: 'EUR', symbol: '€', locale: 'en-IE' },
};

export function getActiveCurrency(): CurrencyOption {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return 'INR (₹)';
    const parsed = JSON.parse(raw) as { currency?: string };
    if (parsed.currency && parsed.currency in CURRENCY_MAP) {
      return parsed.currency as CurrencyOption;
    }
  } catch {
    // Fallback to INR if storage is unavailable or invalid
  }
  return 'INR (₹)';
}

export function getCurrencyMeta(option: CurrencyOption = getActiveCurrency()): CurrencyMeta {
  return CURRENCY_MAP[option] || CURRENCY_MAP['INR (₹)'];
}

export function notifyCurrencyChanged(option: CurrencyOption): void {
  window.dispatchEvent(new CustomEvent(CURRENCY_EVENT, { detail: option }));
}

export function useCurrency(): CurrencyMeta {
  const [option, setOption] = useState<CurrencyOption>(getActiveCurrency);

  useEffect(() => {
    const handleCustom = (event: Event) => {
      const next = (event as CustomEvent<CurrencyOption>).detail;
      if (next && next in CURRENCY_MAP) {
        setOption(next);
      } else {
        setOption(getActiveCurrency());
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === SETTINGS_STORAGE_KEY) {
        setOption(getActiveCurrency());
      }
    };
    window.addEventListener(CURRENCY_EVENT, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(CURRENCY_EVENT, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  return getCurrencyMeta(option);
}

export function formatCurrency(amount: number, overrideOption?: CurrencyOption): string {
  const meta = getCurrencyMeta(overrideOption);
  const num = Number.isFinite(amount) ? amount : 0;
  return `${meta.symbol}${num.toLocaleString(meta.locale)}`;
}

export function formatCompactCurrency(amount: number, overrideOption?: CurrencyOption): string {
  const meta = getCurrencyMeta(overrideOption);
  const num = Number.isFinite(amount) ? amount : 0;
  return `${meta.symbol}${num / 1000}k`;
}

// Backward-compatible alias that now follows the active Settings currency
export const formatINR = formatCurrency;
