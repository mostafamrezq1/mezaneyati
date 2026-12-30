import * as XLSX from 'xlsx';
import type {
  BudgetPlan,
  ExpenseEntry,
  FixedCommitment,
  MonthlyNeed,
  SavingsGoal,
  ShoppingItem,
} from '../types';
import { CATEGORY_LABELS, PRIORITY_LABELS } from './format';
import { getNeedBudget } from './calculations';

function makeRtlSheet(rows: Array<Record<string, string | number>>): XLSX.WorkSheet {
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!views'] = [{ rightToLeft: true }];
  // Auto column widths
  if (rows.length > 0) {
    const keys = Object.keys(rows[0]);
    ws['!cols'] = keys.map((key) => {
      const maxLen = Math.max(
        key.length,
        ...rows.map((r) => String(r[key] ?? '').length),
      );
      return { wch: Math.min(36, Math.max(12, maxLen + 4)) };
    });
  }
  return ws;
}

export function exportToExcel(params: {
  plan: BudgetPlan;
  expenses: ExpenseEntry[];
  commitments: FixedCommitment[];
  needs: MonthlyNeed[];
  shoppingItems: ShoppingItem[];
  savingsGoals: SavingsGoal[];
}): void {
  const { plan, expenses, commitments, needs, shoppingItems, savingsGoals } = params;
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const summaryRows = [
    { البند: 'الدورة المالية', القيمة: plan.cycle.label },
    { البند: 'من تاريخ', القيمة: plan.cycle.startDateStr },
    { البند: 'إلى تاريخ', القيمة: plan.cycle.endDateStr },
    { البند: 'الراتب الأساسي (ج.م)', القيمة: plan.baseSalary },
    { البند: 'الدخل الإضافي (ج.م)', القيمة: plan.extraIncomeTotal },
    { البند: 'إجمالي الدخل (ج.م)', القيمة: plan.totalIncome },
    { البند: '1. الالتزامات الثابتة (ج.م)', القيمة: plan.step1Commitments },
    { البند: '2. الاحتياجات الأساسية (ج.م)', القيمة: plan.step2Essential },
    { البند: '3. الادخار المخطط (ج.م)', القيمة: plan.step3Savings },
    { البند: '4. صندوق الطوارئ (ج.م)', القيمة: plan.step4Emergency },
    { البند: '5. احتياجات مهمة (ج.م)', القيمة: plan.step5Important },
    { البند: '5. إضافيات / مؤجلة (ج.م)', القيمة: plan.step5CanWait },
    { البند: 'إجمالي المنصرف الفعلي (ج.م)', القيمة: plan.totalSpent },
    { البند: 'الحد اليومي الآمن (ج.م)', القيمة: plan.safeDailyLimit },
    { البند: 'الفائض الصافي (ج.م)', القيمة: plan.actualSurplus },
  ];
  XLSX.utils.book_append_sheet(wb, makeRtlSheet(summaryRows), 'ملخص الدورة');

  const cycleExpenses = expenses.filter((e) => e.cycleId === plan.cycle.id);
  const expRows =
    cycleExpenses.length > 0
      ? cycleExpenses.map((e) => ({
          التاريخ: e.date,
          الوصف: e.title,
          الفئة: CATEGORY_LABELS[e.category],
          'البند الفرعي': e.group,
          'المبلغ (ج.م)': e.amount,
          ملاحظات: e.note || '',
        }))
      : [{ التاريخ: '', الوصف: 'لا توجد مصروفات مسجلة', الفئة: '', 'البند الفرعي': '', 'المبلغ (ج.م)': 0, ملاحظات: '' }];
  XLSX.utils.book_append_sheet(wb, makeRtlSheet(expRows), 'المصروفات');

  const planRows = [
    ...commitments.map((c) => ({
      النوع: 'التزام ثابت',
      البند: c.name,
      التصنيف: c.category,
      الأولوية: 'ثابت',
      'المبلغ (ج.م)': c.amount,
      الحالة: c.isPaid ? 'مدفوع' : 'غير مدفوع',
    })),
    ...needs.map((n) => ({
      النوع: 'احتياج شهري',
      البند: n.name,
      التصنيف: n.group,
      الأولوية: PRIORITY_LABELS[n.priority],
      'المبلغ (ج.م)': getNeedBudget(n),
      الحالة: n.postponed ? 'مؤجل' : 'ضمن الخطة',
    })),
  ];
  if (planRows.length > 0) {
    XLSX.utils.book_append_sheet(wb, makeRtlSheet(planRows), 'الالتزامات والاحتياجات');
  }

  const cycleShopping = shoppingItems.filter((s) => s.cycleId === plan.cycle.id);
  if (cycleShopping.length > 0) {
    const shopRows = cycleShopping.map((s) => ({
      الصنف: s.name,
      التصنيف: s.group,
      الكمية: `${s.quantity} ${s.unit}`,
      'السعر التقديري (ج.م)': s.estimatedPrice,
      'السعر الفعلي (ج.م)': s.actualPrice ?? '',
      الحالة: s.checked ? 'تم الشراء' : 'متبقي',
    }));
    XLSX.utils.book_append_sheet(wb, makeRtlSheet(shopRows), 'قائمة التسوق');
  }

  if (savingsGoals.length > 0) {
    const goalRows = savingsGoals.map((g) => ({
      الهدف: g.name,
      'المبلغ المستهدف (ج.م)': g.targetAmount,
      'المدخر حالياً (ج.م)': g.savedAmount,
      'المدة (أشهر)': g.months,
      'القسط الشهري المطلوب (ج.م)': Math.max(0, g.targetAmount - g.savedAmount) / Math.max(1, g.months),
    }));
    XLSX.utils.book_append_sheet(wb, makeRtlSheet(goalRows), 'أهداف الادخار');
  }

  const filename = `mezaneyati-${plan.cycle.id}.xlsx`;
  XLSX.writeFile(wb, filename);
}
