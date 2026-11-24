import { formatMoney } from './utils';

export const jobBudget = (j: { budgetMin: string | null; budgetMax: string | null; currencyCode: string; budgetType: string }) =>
  j.budgetMin || j.budgetMax
    ? `${[j.budgetMin, j.budgetMax].filter(Boolean).map((v) => formatMoney(v, j.currencyCode)).join(' – ')}${j.budgetType === 'HOURLY' ? ' / hr' : ''}`
    : 'Budget on request';
