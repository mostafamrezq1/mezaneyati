import type {
  AppSettings,
  BudgetPlan,
  CategorySummary,
  CycleInfo,
  DeficitSuggestion,
  ExpenseCategory,
  ExpenseEntry,
  ExtraIncome,
  FixedCommitment,
  MonthlyNeed,
  SavingTip,
  SavingsGoal,
  ShoppingItem,
} from '../types';
import {
  CATEGORY_LABELS,
  formatEGP,
  formatMonthYear,
  roundMoney,
  toDateStr,
} from './format';

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function paydayDate(year: number, monthIndex: number, payday: number): Date {
  const safeDay = Math.min(Math.max(1, Math.round(payday)), daysInMonth(year, monthIndex));
  return new Date(year, monthIndex, safeDay);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function diffDays(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

export function getCycleInfo(payday: number, referenceDate = new Date()): CycleInfo {
  const today = startOfDay(referenceDate);
  const clampedPayday = Math.min(31, Math.max(1, Math.round(payday || 1)));
  const thisMonthPayday = paydayDate(today.getFullYear(), today.getMonth(), clampedPayday);

  let startDate: Date;
  let nextPayday: Date;

  if (today.getTime() >= thisMonthPayday.getTime()) {
    startDate = thisMonthPayday;
    nextPayday = paydayDate(today.getFullYear(), today.getMonth() + 1, clampedPayday);
  } else {
    startDate = paydayDate(today.getFullYear(), today.getMonth() - 1, clampedPayday);
    nextPayday = thisMonthPayday;
  }

  const endDate = new Date(nextPayday.getFullYear(), nextPayday.getMonth(), nextPayday.getDate() - 1);
  const totalDays = Math.max(1, diffDays(startDate, nextPayday));
  const elapsedDays = Math.min(totalDays, Math.max(1, diffDays(startDate, today) + 1));
  const remainingDays = Math.max(1, diffDays(today, nextPayday));

  return {
    id: toDateStr(startDate),
    startDate,
    endDate,
    nextPayday,
    startDateStr: toDateStr(startDate),
    endDateStr: toDateStr(endDate),
    nextPaydayStr: toDateStr(nextPayday),
    totalDays,
    elapsedDays,
    remainingDays,
    label: formatMonthYear(startDate),
    isCycleEnded: today.getTime() >= nextPayday.getTime(),
  };
}

export function getNeedEstimatedTotal(need: MonthlyNeed): number {
  return roundMoney(Math.max(0, need.quantity) * Math.max(0, need.estimatedUnitPrice));
}

export function getNeedBudget(need: MonthlyNeed): number {
  if (need.postponed) return 0;
  if (typeof need.allocatedAmount === 'number' && Number.isFinite(need.allocatedAmount)) {
    return roundMoney(Math.max(0, need.allocatedAmount));
  }
  return getNeedEstimatedTotal(need);
}

export function calculateAllocationTarget(
  totalIncome: number,
  mode: 'amount' | 'percent',
  value: number,
): number {
  const safeValue = Math.max(0, value || 0);
  if (mode === 'percent') {
    return roundMoney((Math.max(0, totalIncome) * Math.min(100, safeValue)) / 100);
  }
  return roundMoney(safeValue);
}

export function getCategoryStatus(percentUsed: number): 'ok' | 'warning' | 'exceeded' {
  if (percentUsed >= 100) return 'exceeded';
  if (percentUsed >= 80) return 'warning';
  return 'ok';
}

export function calculateBudgetPlan(params: {
  settings: AppSettings;
  extraIncomes: ExtraIncome[];
  commitments: FixedCommitment[];
  needs: MonthlyNeed[];
  expenses: ExpenseEntry[];
  referenceDate?: Date;
}): BudgetPlan {
  const { settings, extraIncomes, commitments, needs, expenses, referenceDate } = params;
  const cycle = getCycleInfo(settings.payday, referenceDate);

  const cycleExtras = extraIncomes.filter((inc) => inc.cycleId === cycle.id);
  const extraIncomeTotal = roundMoney(cycleExtras.reduce((sum, i) => sum + Math.max(0, i.amount), 0));
  const baseSalary = roundMoney(Math.max(0, settings.salary || 0));
  const totalIncome = roundMoney(baseSalary + extraIncomeTotal);

  // Exact 5-step allocation order:
  // 1. Fixed commitments
  const step1Commitments = roundMoney(commitments.reduce((sum, c) => sum + Math.max(0, c.amount), 0));

  // 2. Essential needs
  const step2Essential = roundMoney(
    needs
      .filter((n) => n.priority === 'essential' && !n.postponed)
      .reduce((sum, n) => sum + getNeedBudget(n), 0),
  );

  // 3. Savings
  const step3Savings = calculateAllocationTarget(
    totalIncome,
    settings.savingsMode,
    settings.savingsValue,
  );

  // 4. Emergency fund
  const step4Emergency = calculateAllocationTarget(
    totalIncome,
    settings.emergencyMode,
    settings.emergencyValue,
  );

  const remainderAfterCore = roundMoney(
    totalIncome - (step1Commitments + step2Essential + step3Savings + step4Emergency),
  );

  // 5. Remainder -> Important needs, then Can wait / Extras
  const step5Important = roundMoney(
    needs
      .filter((n) => n.priority === 'important' && !n.postponed)
      .reduce((sum, n) => sum + getNeedBudget(n), 0),
  );

  const step5CanWait = roundMoney(
    needs
      .filter((n) => n.priority === 'can_wait' && !n.postponed)
      .reduce((sum, n) => sum + getNeedBudget(n), 0),
  );

  const totalRequired = roundMoney(
    step1Commitments + step2Essential + step3Savings + step4Emergency + step5Important + step5CanWait,
  );

  const diff = roundMoney(totalIncome - totalRequired);
  const isDeficit = diff < 0;
  const deficit = isDeficit ? roundMoney(Math.abs(diff)) : 0;
  const unallocatedSurplus = isDeficit ? 0 : diff;

  // Non-destructive deficit suggestions (ordered: can_wait -> important -> savings -> emergency)
  const suggestions: DeficitSuggestion[] = [];
  if (isDeficit) {
    const canWaitNeeds = needs
      .filter((n) => n.priority === 'can_wait' && !n.postponed && getNeedBudget(n) > 0)
      .sort((a, b) => getNeedBudget(b) - getNeedBudget(a));

    for (const item of canWaitNeeds) {
      const amount = getNeedBudget(item);
      suggestions.push({
        id: `sug_cw_${item.id}`,
        type: 'postpone_need',
        title: `تأجيل «${item.name}» للشهر القادم`,
        description: `بند قابل للتأجيل يوفّر لك ${formatEGP(amount)} فوراً من العجز.`,
        amount,
        targetId: item.id,
        priorityOrder: 1,
      });
    }

    const importantNeeds = needs
      .filter((n) => n.priority === 'important' && !n.postponed && getNeedBudget(n) > 0)
      .sort((a, b) => getNeedBudget(b) - getNeedBudget(a));

    for (const item of importantNeeds) {
      const amount = getNeedBudget(item);
      suggestions.push({
        id: `sug_imp_${item.id}`,
        type: 'postpone_need',
        title: `مراجعة أو تأجيل «${item.name}»`,
        description: `بند مهم بقيمة ${formatEGP(amount)} — يمكنك تأجيله أو تقليل كميته مؤقتاً.`,
        amount,
        targetId: item.id,
        priorityOrder: 2,
      });
    }

    if (step3Savings > 0) {
      const suggestedCut = Math.min(deficit, step3Savings);
      suggestions.push({
        id: 'sug_savings',
        type: 'reduce_savings',
        title: 'تقليل هدف الادخار لهذا الشهر مؤقتاً',
        description: `خفض الادخار بمقدار ${formatEGP(suggestedCut)} لتغطية الأساسيات دون ديون.`,
        amount: suggestedCut,
        priorityOrder: 3,
      });
    }

    if (step4Emergency > 0) {
      const suggestedCut = Math.min(deficit, step4Emergency);
      suggestions.push({
        id: 'sug_emergency',
        type: 'reduce_emergency',
        title: 'تخفيض مساهمة صندوق الطوارئ مؤقتاً',
        description: `تقليل صندوق الطوارئ بمقدار ${formatEGP(suggestedCut)} لهذا الشهر فقط.`,
        amount: suggestedCut,
        priorityOrder: 4,
      });
    }
  }

  // Expenses in current cycle
  const cycleExpenses = expenses.filter((e) => e.cycleId === cycle.id);
  const spentByCategory: Record<ExpenseCategory, number> = {
    commitment: 0,
    essential: 0,
    important: 0,
    can_wait: 0,
    other: 0,
  };

  for (const exp of cycleExpenses) {
    spentByCategory[exp.category] = roundMoney(
      (spentByCategory[exp.category] || 0) + Math.max(0, exp.amount),
    );
  }

  const totalSpent = roundMoney(
    Object.values(spentByCategory).reduce((sum, v) => sum + v, 0),
  );
  const totalRemainingCash = roundMoney(totalIncome - totalSpent);

  const plannedByCategory: Record<ExpenseCategory, number> = {
    commitment: step1Commitments,
    essential: step2Essential,
    important: step5Important,
    can_wait: step5CanWait,
    other: unallocatedSurplus,
  };

  const orderedCats: ExpenseCategory[] = [
    'commitment',
    'essential',
    'important',
    'can_wait',
    'other',
  ];

  const categories: CategorySummary[] = orderedCats
    .filter((key) => key !== 'other' || plannedByCategory.other > 0 || spentByCategory.other > 0)
    .map((key) => {
      const planned = roundMoney(plannedByCategory[key]);
      const spent = roundMoney(spentByCategory[key]);
      const remaining = roundMoney(planned - spent);
      const percentUsed =
        planned > 0 ? roundMoney((spent / planned) * 100) : spent > 0 ? 100 : 0;

      return {
        key,
        label: CATEGORY_LABELS[key],
        planned,
        spent,
        remaining,
        percentUsed,
        status: getCategoryStatus(percentUsed),
      };
    });

  // Safe daily spending limit:
  // Reserve full planned commitments (or actual if exceeded) + savings + emergency
  // so paying rent on day 1 doesn't collapse your daily food allowance.
  const variableSpent = roundMoney(
    spentByCategory.essential +
      spentByCategory.important +
      spentByCategory.can_wait +
      spentByCategory.other,
  );
  const reservedNonVariable = roundMoney(
    Math.max(step1Commitments, spentByCategory.commitment) + step3Savings + step4Emergency,
  );
  const remainingForDaily = roundMoney(Math.max(0, totalIncome - reservedNonVariable - variableSpent));
  const safeDailyLimit = roundMoney(remainingForDaily / cycle.remainingDays);
  const safeDailyTotalLimit = roundMoney(Math.max(0, totalRemainingCash) / cycle.remainingDays);

  const uncommittedCashSurplus = roundMoney(totalIncome - totalSpent);
  const actualSurplus = roundMoney(totalIncome - totalSpent - step3Savings - step4Emergency);

  return {
    cycle,
    baseSalary,
    extraIncomeTotal,
    totalIncome,
    step1Commitments,
    step2Essential,
    step3Savings,
    step4Emergency,
    remainderAfterCore,
    step5Important,
    step5CanWait,
    totalRequired,
    unallocatedSurplus,
    deficit,
    isDeficit,
    suggestions,
    totalSpent,
    totalRemainingCash,
    categories,
    safeDailyLimit,
    safeDailyTotalLimit,
    remainingForDaily,
    actualSurplus,
    uncommittedCashSurplus,
  };
}

export function calculateGoalMonthlyAmount(goal: SavingsGoal): {
  remaining: number;
  monthlyRequired: number;
  progressPercent: number;
  isCompleted: boolean;
} {
  const remaining = roundMoney(Math.max(0, goal.targetAmount - goal.savedAmount));
  const months = Math.max(1, Math.round(goal.months || 1));
  const monthlyRequired = roundMoney(remaining / months);
  const progressPercent =
    goal.targetAmount > 0
      ? Math.min(100, roundMoney((goal.savedAmount / goal.targetAmount) * 100))
      : 0;
  return {
    remaining,
    monthlyRequired,
    progressPercent,
    isCompleted: remaining <= 0 && goal.targetAmount > 0,
  };
}

export function generateSavingTips(params: {
  plan: BudgetPlan;
  expenses: ExpenseEntry[];
  shoppingItems: ShoppingItem[];
  goals: SavingsGoal[];
}): SavingTip[] {
  const { plan, expenses, shoppingItems, goals } = params;
  const tips: SavingTip[] = [];

  if (plan.totalIncome <= 0) {
    return [
      {
        id: 'tip_setup',
        title: 'أدخل دخلك الشهري أولاً',
        body: 'بعد إدخال الراتب والمصروفات ستحصل على نصائح مخصصة لتوفير أكبر مبلغ ممكن كل شهر.',
        tone: 'info',
      },
    ];
  }

  // 1. Deficit warning tip
  if (plan.isDeficit) {
    tips.push({
      id: 'tip_deficit',
      title: 'راجع البنود القابلة للتأجيل',
      body: `خطة الشهر تتجاوز دخلك بمقدار ${formatEGP(plan.deficit)}. تأجيل البنود الإضافية أو تقليل بندين غير أساسيين يوازن الميزانية فوراً.`,
      impact: `وفر حتى ${formatEGP(plan.deficit)}`,
      tone: 'warning',
    });
  }

  // 2. Compare estimated vs actual shopping prices
  const checkedShopping = shoppingItems.filter(
    (s) => s.cycleId === plan.cycle.id && s.checked && typeof s.actualPrice === 'number',
  );
  if (checkedShopping.length > 0) {
    const estTotal = checkedShopping.reduce((s, i) => s + i.estimatedPrice, 0);
    const actTotal = checkedShopping.reduce((s, i) => s + (i.actualPrice ?? 0), 0);
    const diff = roundMoney(actTotal - estTotal);
    if (diff > 50) {
      tips.push({
        id: 'tip_shop_over',
        title: 'أسعار التسوق أعلى من التقدير',
        body: `دفعت في قائمة التسوق أكثر من التقديري بمقدار ${formatEGP(diff)}. جرّب شراء السلع الأساسية بكميات شهرية أو مقارنة الأسعار قبل الشراء.`,
        impact: `+${formatEGP(diff)} عن التقدير`,
        tone: 'warning',
      });
    } else if (diff < -50) {
      const saved = Math.abs(diff);
      tips.push({
        id: 'tip_shop_save',
        title: 'أداء ممتاز في التسوق!',
        body: `وفّرت ${formatEGP(saved)} مقارنة بالسعر التقديري للمشتريات حتى الآن. يمكنك توجيه هذا الفرق مباشرة لصندوق الادخار.`,
        impact: `وفرت ${formatEGP(saved)}`,
        tone: 'positive',
      });
    }
  }

  // 3. Spending pace vs elapsed cycle days
  const elapsedRatio = plan.cycle.elapsedDays / plan.cycle.totalDays;
  const spendRatio = plan.totalIncome > 0 ? plan.totalSpent / plan.totalIncome : 0;
  if (plan.totalSpent > 0 && spendRatio > elapsedRatio + 0.18 && elapsedRatio < 0.85) {
    tips.push({
      id: 'tip_pace',
      title: 'معدل الصرف أسرع من وتيرة الشهر',
      body: `مضى ${Math.round(elapsedRatio * 100)}% من الدورة الشهرية بينما صرفت ${Math.round(spendRatio * 100)}% من الدخل. الالتزام بالحد اليومي (${formatEGP(plan.safeDailyLimit)}) يحميك من ضغط آخر الشهر.`,
      tone: 'warning',
    });
  }

  // 4. Highest group spending
  const cycleExpenses = expenses.filter((e) => e.cycleId === plan.cycle.id && e.category !== 'commitment');
  if (cycleExpenses.length >= 2) {
    const byGroup = new Map<string, number>();
    for (const e of cycleExpenses) {
      byGroup.set(e.group, (byGroup.get(e.group) || 0) + e.amount);
    }
    const [topGroup, topAmount] = [...byGroup.entries()].sort((a, b) => b[1] - a[1])[0];
    if (topAmount > 0) {
      const tenPercent = roundMoney(topAmount * 0.1);
      tips.push({
        id: 'tip_top_group',
        title: `أكبر بند صرف متغير: ${topGroup}`,
        body: `صرفت ${formatEGP(topAmount)} على «${topGroup}» هذا الشهر. خفض هذا البند بنسبة 10% فقط يضيف ${formatEGP(tenPercent)} شهرياً لمدخراتك.`,
        impact: `+${formatEGP(tenPercent)} / شهر`,
        tone: 'info',
      });
    }
  }

  // 5. Postponable / Can-wait items opportunity
  if (plan.step5CanWait > 0) {
    tips.push({
      id: 'tip_can_wait',
      title: 'فرصة توفير سريعة من الإضافيات',
      body: `خصصت ${formatEGP(plan.step5CanWait)} لبنود مصنفة «يمكن تأجيله». تأجيل نصفها فقط يرفع ادخارك بمقدار ${formatEGP(plan.step5CanWait / 2)}.`,
      impact: `وفر ${formatEGP(plan.step5CanWait / 2)}`,
      tone: 'info',
    });
  }

  // 6. Savings goals coverage check
  const totalGoalMonthly = roundMoney(
    goals.reduce((s, g) => s + calculateGoalMonthlyAmount(g).monthlyRequired, 0),
  );
  if (totalGoalMonthly > 0 && plan.step3Savings < totalGoalMonthly) {
    const gap = roundMoney(totalGoalMonthly - plan.step3Savings);
    tips.push({
      id: 'tip_goal_gap',
      title: 'فجوة بين ادخارك الحالي وأهدافك',
      body: `أهدافك تتطلب ${formatEGP(totalGoalMonthly)} شهرياً، بينما خطة الادخار الحالية ${formatEGP(plan.step3Savings)}. يمكنك سد فجوة ${formatEGP(gap)} من الفائض أو تمديد مدة أحد الأهداف.`,
      tone: 'warning',
    });
  }

  // 7. Commitments ratio insight
  const commitRatio = plan.totalIncome > 0 ? (plan.step1Commitments / plan.totalIncome) * 100 : 0;
  if (commitRatio > 55) {
    tips.push({
      id: 'tip_commits',
      title: 'الالتزامات الثابتة مرتفعة نسبياً',
      body: `تمثل الالتزامات الثابتة ${Math.round(commitRatio)}% من دخلك. مراجعة الاشتراكات غير الضرورية أو ترشيد استهلاك الكهرباء والمياه يساعد على خفضها تدريجياً.`,
      tone: 'info',
    });
  }

  if (tips.length === 0) {
    tips.push({
      id: 'tip_great',
      title: 'ميزانيتك متوازنة ومنضبطة',
      body: `تسير بخطة ممتازة هذا الشهر، وبإمكانك الحفاظ على حد الإنفاق اليومي (${formatEGP(plan.safeDailyLimit)}) لتحقيق فائض إضافي في نهاية الشهر.`,
      tone: 'positive',
    });
  }

  return tips.slice(0, 5);
}
