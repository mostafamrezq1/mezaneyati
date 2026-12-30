export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

const egpFormatter = new Intl.NumberFormat('ar-EG-u-nu-latn', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const egpWholeFormatter = new Intl.NumberFormat('ar-EG-u-nu-latn', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatEGP(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = showDecimals ? egpFormatter.format(safe) : egpWholeFormatter.format(Math.round(safe));
  return `${formatted} ج.م`;
}

export function formatNumber(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('ar-EG-u-nu-latn', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(value);
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '\u20660%\u2069';
  return `\u2066${Math.round(value)}%\u2069`;
}

export function toDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateStr(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function todayStr(): string {
  return toDateStr(new Date());
}

const arabicDateFormatter = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  day: 'numeric',
  month: 'short',
});

const arabicFullDateFormatter = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const arabicMonthYearFormatter = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  month: 'long',
  year: 'numeric',
});

export function formatShortDate(dateOrStr: Date | string): string {
  const d = typeof dateOrStr === 'string' ? parseDateStr(dateOrStr) : dateOrStr;
  return arabicDateFormatter.format(d);
}

export function formatFullDate(dateOrStr: Date | string): string {
  const d = typeof dateOrStr === 'string' ? parseDateStr(dateOrStr) : dateOrStr;
  return arabicFullDateFormatter.format(d);
}

export function formatMonthYear(dateOrStr: Date | string): string {
  const d = typeof dateOrStr === 'string' ? parseDateStr(dateOrStr) : dateOrStr;
  return arabicMonthYearFormatter.format(d);
}

export function parseAmountInput(raw: string): number {
  const normalized = raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٬,\s]/g, '')
    .replace('٫', '.');
  const num = Number(normalized);
  return Number.isFinite(num) && num >= 0 ? roundMoney(num) : 0;
}

export const PRIORITY_LABELS: Record<'essential' | 'important' | 'can_wait', string> = {
  essential: 'أساسي',
  important: 'مهم',
  can_wait: 'يمكن تأجيله',
};

export const CATEGORY_LABELS: Record<
  'commitment' | 'essential' | 'important' | 'can_wait' | 'other',
  string
> = {
  commitment: 'الالتزامات الثابتة',
  essential: 'الاحتياجات الأساسية',
  important: 'احتياجات مهمة',
  can_wait: 'إضافيات / مؤجلة',
  other: 'مصروفات أخرى',
};

export const COMMITMENT_GROUPS = [
  'إيجار',
  'كهرباء',
  'مياه',
  'غاز',
  'إنترنت',
  'أقساط',
  'مواصلات',
  'اتصالات',
  'أخرى',
];

export const NEED_GROUPS = [
  'طعام',
  'منظفات',
  'أدوية',
  'عناية شخصية',
  'مستلزمات البيت',
  'أخرى',
];
