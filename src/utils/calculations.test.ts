import { describe, expect, it } from 'vitest';
import {
  calculateBudgetPlan,
  calculateGoalMonthlyAmount,
  getCycleInfo,
} from './calculations';
import type { AppSettings, ExpenseEntry, ExtraIncome, FixedCommitment, MonthlyNeed } from '../types';

function makeSettings(overrides: Partial<AppSettings> = {}): AppSettings {
  return {
    id: 'main',
    onboardingCompleted: true,
    salary: 10000,
    payday: 1,
    savingsMode: 'percent',
    savingsValue: 10,
    emergencyMode: 'percent',
    emergencyValue: 5,
    emergencyBalance: 0,
    theme: 'dark',
    notificationsEnabled: false,
    currentCycleId: '2026-12-01',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

describe('getCycleInfo', () => {
  it('calculates cycle correctly when payday is 1st of month', () => {
    const cycle = getCycleInfo(1, new Date(2026, 11, 20)); // Dec 20, 2026
    expect(cycle.startDateStr).toBe('2026-12-01');
    expect(cycle.endDateStr).toBe('2026-12-31');
    expect(cycle.nextPaydayStr).toBe('2027-01-01');
    expect(cycle.totalDays).toBe(31);
    expect(cycle.elapsedDays).toBe(20);
    expect(cycle.remainingDays).toBe(12); // Dec 20..31 inclusive
  });

  it('handles mid-month payday correctly before payday', () => {
    const cycle = getCycleInfo(25, new Date(2026, 11, 10)); // Dec 10, payday 25
    expect(cycle.startDateStr).toBe('2026-11-25');
    expect(cycle.endDateStr).toBe('2026-12-24');
    expect(cycle.nextPaydayStr).toBe('2026-12-25');
    expect(cycle.totalDays).toBe(30);
    expect(cycle.remainingDays).toBe(15);
  });

  it('clamps payday 31 safely in February (non-leap year 2027)', () => {
    const cycle = getCycleInfo(31, new Date(2027, 1, 10)); // Feb 10, 2027
    expect(cycle.startDateStr).toBe('2027-01-31');
    expect(cycle.nextPaydayStr).toBe('2027-02-28');
    expect(cycle.endDateStr).toBe('2027-02-27');
    expect(cycle.remainingDays).toBe(18);
  });
});

describe('calculateBudgetPlan — 5-step allocation & daily limit', () => {
  it('allocates income in exact 5-step order with surplus', () => {
    const settings = makeSettings({ salary: 12000, savingsMode: 'percent', savingsValue: 10, emergencyMode: 'percent', emergencyValue: 5 });
    const extraIncomes: ExtraIncome[] = [
      { id: 'ex1', cycleId: '2026-12-01', title: 'مكافأة', amount: 2000, date: '2026-12-05' },
    ];
    const commitments: FixedCommitment[] = [
      { id: 'c1', name: 'إيجار', category: 'إيجار', amount: 4000, isPaid: false, order: 0 },
      { id: 'c2', name: 'كهرباء', category: 'كهرباء', amount: 500, isPaid: false, order: 1 },
    ];
    const needs: MonthlyNeed[] = [
      { id: 'n1', name: 'طعام', group: 'طعام', quantity: 4, unit: 'أسبوع', estimatedUnitPrice: 750, priority: 'essential', order: 0 }, // 3000
      { id: 'n2', name: 'عناية', group: 'عناية شخصية', quantity: 1, unit: 'شهري', estimatedUnitPrice: 800, priority: 'important', order: 1 },
      { id: 'n3', name: 'ترفيه', group: 'أخرى', quantity: 1, unit: 'شهري', estimatedUnitPrice: 600, priority: 'can_wait', order: 2 },
    ];

    const plan = calculateBudgetPlan({
      settings,
      extraIncomes,
      commitments,
      needs,
      expenses: [],
      referenceDate: new Date(2026, 11, 22), // 10 days left (Dec 22..31)
    });

    expect(plan.totalIncome).toBe(14000);
    expect(plan.step1Commitments).toBe(4500);
    expect(plan.step2Essential).toBe(3000);
    expect(plan.step3Savings).toBe(1400); // 10% of 14000
    expect(plan.step4Emergency).toBe(700); // 5% of 14000
    expect(plan.remainderAfterCore).toBe(4400);
    expect(plan.step5Important).toBe(800);
    expect(plan.step5CanWait).toBe(600);
    expect(plan.totalRequired).toBe(11000);
    expect(plan.isDeficit).toBe(false);
    expect(plan.unallocatedSurplus).toBe(3000);
    // Spendable variable = 14000 - 4500 - 1400 - 700 = 7400 / 10 days = 740
    expect(plan.remainingForDaily).toBe(7400);
    expect(plan.safeDailyLimit).toBe(740);
  });

  it('respects manual allocatedAmount override and postponed needs', () => {
    const settings = makeSettings({ salary: 10000, savingsMode: 'amount', savingsValue: 1000, emergencyMode: 'amount', emergencyValue: 500 });
    const needs: MonthlyNeed[] = [
      { id: 'n1', name: 'طعام', group: 'طعام', quantity: 1, unit: 'شهري', estimatedUnitPrice: 3000, allocatedAmount: 2500, priority: 'essential', order: 0 },
      { id: 'n2', name: 'مؤجل', group: 'أخرى', quantity: 1, unit: 'شهري', estimatedUnitPrice: 1200, priority: 'can_wait', postponed: true, order: 1 },
    ];
    const plan = calculateBudgetPlan({
      settings,
      extraIncomes: [],
      commitments: [],
      needs,
      expenses: [],
      referenceDate: new Date(2026, 11, 22),
    });

    expect(plan.step2Essential).toBe(2500);
    expect(plan.step5CanWait).toBe(0);
    expect(plan.totalRequired).toBe(4000);
  });

  it('detects deficit and creates ordered non-destructive suggestions', () => {
    const settings = makeSettings({ salary: 8000, savingsMode: 'amount', savingsValue: 1000, emergencyMode: 'amount', emergencyValue: 400 });
    const commitments: FixedCommitment[] = [
      { id: 'c1', name: 'إيجار', category: 'إيجار', amount: 4000, isPaid: false, order: 0 },
    ];
    const needs: MonthlyNeed[] = [
      { id: 'n1', name: 'طعام', group: 'طعام', quantity: 1, unit: 'شهري', estimatedUnitPrice: 3000, priority: 'essential', order: 0 },
      { id: 'n2', name: 'ملابس', group: 'أخرى', quantity: 1, unit: 'شهري', estimatedUnitPrice: 700, priority: 'important', order: 1 },
      { id: 'n3', name: 'أدوات إضافية', group: 'مستلزمات البيت', quantity: 1, unit: 'شهري', estimatedUnitPrice: 500, priority: 'can_wait', order: 2 },
    ];

    const plan = calculateBudgetPlan({
      settings,
      extraIncomes: [],
      commitments,
      needs,
      expenses: [],
      referenceDate: new Date(2026, 11, 15),
    });

    // Total required = 4000 + 3000 + 1000 + 400 + 700 + 500 = 9600 > 8000 => deficit 1600
    expect(plan.isDeficit).toBe(true);
    expect(plan.deficit).toBe(1600);
    // Suggestions ordered: can_wait first, then important, then savings, then emergency
    expect(plan.suggestions.map((s) => s.priorityOrder)).toEqual([1, 2, 3, 4]);
    expect(plan.suggestions[0].targetId).toBe('n3');
  });

  it('triggers 80% and 100% category status correctly and preserves daily limit when paying rent', () => {
    const settings = makeSettings({ salary: 10000, savingsMode: 'amount', savingsValue: 1000, emergencyMode: 'amount', emergencyValue: 500 });
    const commitments: FixedCommitment[] = [
      { id: 'c1', name: 'إيجار', category: 'إيجار', amount: 4000, isPaid: true, order: 0 },
    ];
    const needs: MonthlyNeed[] = [
      { id: 'n1', name: 'طعام', group: 'طعام', quantity: 1, unit: 'شهري', estimatedUnitPrice: 3000, priority: 'essential', order: 0 },
      { id: 'n2', name: 'مهم', group: 'أخرى', quantity: 1, unit: 'شهري', estimatedUnitPrice: 1000, priority: 'important', order: 1 },
    ];
    const expenses: ExpenseEntry[] = [
      { id: 'e1', cycleId: '2026-12-01', title: 'إيجار', amount: 4000, category: 'commitment', group: 'إيجار', date: '2026-12-01', createdAt: '' },
      { id: 'e2', cycleId: '2026-12-01', title: 'مشتريات', amount: 2400, category: 'essential', group: 'طعام', date: '2026-12-10', createdAt: '' },
      { id: 'e3', cycleId: '2026-12-01', title: 'شراء مهم', amount: 1100, category: 'important', group: 'أخرى', date: '2026-12-12', createdAt: '' },
    ];

    const plan = calculateBudgetPlan({
      settings,
      extraIncomes: [],
      commitments,
      needs,
      expenses,
      referenceDate: new Date(2026, 11, 22), // 10 days left
    });

    const essentialCat = plan.categories.find((c) => c.key === 'essential')!;
    const importantCat = plan.categories.find((c) => c.key === 'important')!;
    expect(essentialCat.percentUsed).toBe(80);
    expect(essentialCat.status).toBe('warning');
    expect(importantCat.percentUsed).toBe(110);
    expect(importantCat.status).toBe('exceeded');

    // Variable spent = 2400 + 1100 = 3500; reserved = 4000 + 1000 + 500 = 5500
    // remainingForDaily = 10000 - 5500 - 3500 = 1000 => 100/day
    expect(plan.remainingForDaily).toBe(1000);
    expect(plan.safeDailyLimit).toBe(100);
    expect(plan.actualSurplus).toBe(1000);
  });
});

describe('calculateGoalMonthlyAmount', () => {
  it('computes monthly required contribution and progress accurately', () => {
    const res = calculateGoalMonthlyAmount({
      id: 'g1',
      name: 'جهاز لابتوب',
      targetAmount: 24000,
      savedAmount: 6000,
      months: 6,
      createdAt: '',
    });
    expect(res.remaining).toBe(18000);
    expect(res.monthlyRequired).toBe(3000);
    expect(res.progressPercent).toBe(25);
    expect(res.isCompleted).toBe(false);
  });
});
