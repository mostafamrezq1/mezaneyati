export type ThemeMode = 'light' | 'dark' | 'system';

export type AllocationMode = 'amount' | 'percent';

export type NeedPriority = 'essential' | 'important' | 'can_wait';

export type ExpenseCategory =
  | 'commitment'
  | 'essential'
  | 'important'
  | 'can_wait'
  | 'other';

export interface AppSettings {
  id: 'main';
  onboardingCompleted: boolean;
  salary: number;
  payday: number; // 1..31
  savingsMode: AllocationMode;
  savingsValue: number; // EGP amount or percentage (0..100)
  emergencyMode: AllocationMode;
  emergencyValue: number; // EGP amount or percentage (default 5%)
  emergencyBalance: number; // Accumulated emergency fund balance
  theme: ThemeMode;
  notificationsEnabled: boolean;
  currentCycleId: string; // e.g. '2026-12-25' (start date of cycle)
  createdAt: string;
  updatedAt: string;
}

export interface ExtraIncome {
  id: string;
  cycleId: string;
  title: string;
  amount: number;
  date: string; // YYYY-MM-DD
}

export interface FixedCommitment {
  id: string;
  name: string;
  category: string; // إيجار، كهرباء، مياه، غاز، إنترنت، أقساط، مواصلات، أخرى
  amount: number; // Planned/allocated editable amount
  dueDay?: number;
  isPaid: boolean;
  paidAmount?: number;
  expenseId?: string; // Linked expense when marked paid
  order: number;
}

export interface MonthlyNeed {
  id: string;
  name: string;
  group: string; // طعام، منظفات، أدوية، عناية شخصية، أخرى
  quantity: number;
  unit: string; // وحدة، كيلو، علبة، شهر...
  estimatedUnitPrice: number;
  allocatedAmount?: number; // Optional manual override for budget allocation
  priority: NeedPriority;
  postponed?: boolean; // Postponed to next cycle by explicit user action
  order: number;
}

export interface ExpenseEntry {
  id: string;
  cycleId: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  group: string;
  date: string; // YYYY-MM-DD
  note?: string;
  linkedCommitmentId?: string;
  linkedNeedId?: string;
  linkedShoppingItemId?: string;
  createdAt: string;
}

export interface ShoppingItem {
  id: string;
  cycleId: string;
  name: string;
  group: string;
  quantity: number;
  unit: string;
  estimatedPrice: number; // Total estimated price
  actualPrice?: number; // Total actual price entered when checked off
  checked: boolean;
  priority: NeedPriority;
  linkedNeedId?: string;
  expenseId?: string; // Synced expense ID so there is no double-counting
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  months: number; // Timeframe in months
  targetDate?: string; // Optional YYYY-MM-DD
  note?: string;
  createdAt: string;
}

export interface MonthlySnapshot {
  id: string; // cycleId
  label: string; // e.g. 'ديسمبر 2026'
  startDate: string;
  endDate: string;
  totalIncome: number;
  totalAllocated: number;
  totalSpent: number;
  commitmentsPlanned: number;
  commitmentsSpent: number;
  essentialPlanned: number;
  essentialSpent: number;
  importantPlanned: number;
  importantSpent: number;
  canWaitPlanned: number;
  canWaitSpent: number;
  otherSpent: number;
  savingsPlanned: number;
  savingsActual: number;
  emergencyPlanned: number;
  emergencyTransferred: number;
  surplusAmount: number;
  surplusApproved: boolean;
  closedAt: string;
}

export interface BudgetAlert {
  id: string; // `${cycleId}:${category}:${level}`
  cycleId: string;
  category: ExpenseCategory;
  categoryLabel: string;
  level: 80 | 100;
  percentUsed: number;
  spent: number;
  budget: number;
  dismissed: boolean;
  createdAt: string;
}

export interface CycleInfo {
  id: string; // YYYY-MM-DD start date
  startDate: Date;
  endDate: Date; // inclusive last day before next payday
  nextPayday: Date;
  startDateStr: string;
  endDateStr: string;
  nextPaydayStr: string;
  totalDays: number;
  elapsedDays: number;
  remainingDays: number; // inclusive of today (minimum 1)
  label: string; // Arabic month label
  isCycleEnded: boolean;
}

export interface CategorySummary {
  key: ExpenseCategory;
  label: string;
  planned: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  status: 'ok' | 'warning' | 'exceeded';
}

export interface DeficitSuggestion {
  id: string;
  type: 'postpone_need' | 'reduce_savings' | 'reduce_emergency';
  title: string;
  description: string;
  amount: number;
  targetId?: string;
  priorityOrder: number;
}

export interface BudgetPlan {
  cycle: CycleInfo;
  baseSalary: number;
  extraIncomeTotal: number;
  totalIncome: number;

  // Exact 5-step allocation order
  step1Commitments: number;
  step2Essential: number;
  step3Savings: number;
  step4Emergency: number;
  remainderAfterCore: number;
  step5Important: number;
  step5CanWait: number;

  totalRequired: number;
  unallocatedSurplus: number; // >= 0 when balanced
  deficit: number; // > 0 when totalRequired > totalIncome
  isDeficit: boolean;
  suggestions: DeficitSuggestion[];

  // Spending progress
  totalSpent: number;
  totalRemainingCash: number;
  categories: CategorySummary[];

  // Daily safe spending limit (variable household spending remaining / remaining days)
  safeDailyLimit: number;
  safeDailyTotalLimit: number; // including unpaid commitments if needed for reference
  remainingForDaily: number;

  // Month-end surplus calculation
  actualSurplus: number; // totalIncome - totalSpent - step3Savings (if reserved) - step4Emergency (if reserved)
  uncommittedCashSurplus: number; // totalIncome - totalSpent
}

export interface SavingTip {
  id: string;
  title: string;
  body: string;
  impact?: string;
  tone: 'positive' | 'warning' | 'info';
}

export interface BackupData {
  version: number;
  appName: string;
  exportedAt: string;
  settings: AppSettings;
  extraIncomes: ExtraIncome[];
  commitments: FixedCommitment[];
  needs: MonthlyNeed[];
  expenses: ExpenseEntry[];
  shoppingItems: ShoppingItem[];
  savingsGoals: SavingsGoal[];
  snapshots: MonthlySnapshot[];
  alerts: BudgetAlert[];
}
