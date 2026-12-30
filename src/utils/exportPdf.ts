import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import type {
  BudgetPlan,
  ExpenseEntry,
  MonthlySnapshot,
  SavingsGoal,
} from '../types';
import { calculateGoalMonthlyAmount } from './calculations';
import { CATEGORY_LABELS, formatEGP, formatFullDate, formatShortDate } from './format';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function exportToPdf(params: {
  plan: BudgetPlan;
  expenses: ExpenseEntry[];
  savingsGoals: SavingsGoal[];
  snapshots: MonthlySnapshot[];
}): Promise<void> {
  const { plan, expenses, savingsGoals, snapshots } = params;

  // Ensure bundled Arabic webfont is fully loaded before rasterizing
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const prevSnapshot = snapshots.find((s) => s.id !== plan.cycle.id);
  const cycleExpenses = expenses.filter((e) => e.cycleId === plan.cycle.id);

  // Off-screen light A4 container (794px ~ 210mm at 96dpi)
  const root = document.createElement('div');
  root.setAttribute('dir', 'rtl');
  root.setAttribute('lang', 'ar');
  root.style.position = 'fixed';
  root.style.left = '-99999px';
  root.style.top = '0';
  root.style.width = '794px';
  root.style.background = '#ffffff';
  root.style.color = '#14201c';
  root.style.fontFamily = "'IBM Plex Sans Arabic', system-ui, sans-serif";
  root.style.boxSizing = 'border-box';
  root.style.zIndex = '-1';

  const makePageStyle = `
    width: 794px;
    min-height: 1122px;
    padding: 40px 42px;
    background: #ffffff;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 18px;
    font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
    direction: rtl;
    color: #14201c;
  `;

  const thStyle = `
    text-align: right;
    padding: 9px 10px;
    background: #eef3f0;
    border-bottom: 2px solid #0e7c66;
    font-size: 12px;
    font-weight: 700;
    color: #14201c;
  `;
  const tdStyle = `
    text-align: right;
    padding: 8px 10px;
    border-bottom: 1px solid #e1e7e3;
    font-size: 12px;
    color: #1f2e28;
  `;
  const numSpan = (val: string) =>
    `<span style="unicode-bidi:isolate;font-variant-numeric:tabular-nums;">${escapeHtml(val)}</span>`;

  const page1 = document.createElement('div');
  page1.style.cssText = makePageStyle;
  page1.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0e7c66;padding-bottom:14px;">
      <div>
        <div style="font-size:24px;font-weight:700;color:#0e7c66;">تقرير ميزانيتي الشهري</div>
        <div style="font-size:13px;color:#51635c;margin-top:4px;">
          الدورة: ${escapeHtml(plan.cycle.label)} (${escapeHtml(formatShortDate(plan.cycle.startDateStr))} – ${escapeHtml(formatShortDate(plan.cycle.endDateStr))})
        </div>
      </div>
      <div style="text-align:left;font-size:11.5px;color:#51635c;">
        <div>تاريخ التصدير</div>
        <div style="font-weight:600;color:#14201c;margin-top:2px;">${escapeHtml(formatFullDate(new Date()))}</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;">
      <div style="border:1px solid #dce3df;border-radius:10px;padding:12px;background:#f8faf9;">
        <div style="font-size:11px;color:#5d6f68;">إجمالي الدخل</div>
        <div style="font-size:16px;font-weight:700;color:#14201c;margin-top:4px;">${numSpan(formatEGP(plan.totalIncome))}</div>
      </div>
      <div style="border:1px solid #dce3df;border-radius:10px;padding:12px;background:#f8faf9;">
        <div style="font-size:11px;color:#5d6f68;">إجمالي المنصرف</div>
        <div style="font-size:16px;font-weight:700;color:#c04437;margin-top:4px;">${numSpan(formatEGP(plan.totalSpent))}</div>
      </div>
      <div style="border:1px solid #dce3df;border-radius:10px;padding:12px;background:#f8faf9;">
        <div style="font-size:11px;color:#5d6f68;">الادخار المخطط</div>
        <div style="font-size:16px;font-weight:700;color:#0e7c66;margin-top:4px;">${numSpan(formatEGP(plan.step3Savings))}</div>
      </div>
      <div style="border:1px solid #dce3df;border-radius:10px;padding:12px;background:#f8faf9;">
        <div style="font-size:11px;color:#5d6f68;">الحد اليومي الآمن</div>
        <div style="font-size:16px;font-weight:700;color:#2e6d9e;margin-top:4px;">${numSpan(formatEGP(plan.safeDailyLimit))}</div>
      </div>
    </div>

    <div>
      <div style="font-size:15px;font-weight:700;margin-bottom:8px;color:#14201c;">ترتيب توزيع الراتب</div>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr>
            <th style="${thStyle}">الخطوة</th>
            <th style="${thStyle}">البند</th>
            <th style="${thStyle}">المبلغ المخصص</th>
          </tr>
        </thead>
        <tbody>
          <tr><td style="${tdStyle}">1</td><td style="${tdStyle}">الالتزامات الثابتة</td><td style="${tdStyle}">${numSpan(formatEGP(plan.step1Commitments))}</td></tr>
          <tr><td style="${tdStyle}">2</td><td style="${tdStyle}">الاحتياجات الأساسية</td><td style="${tdStyle}">${numSpan(formatEGP(plan.step2Essential))}</td></tr>
          <tr><td style="${tdStyle}">3</td><td style="${tdStyle}">الادخار</td><td style="${tdStyle}">${numSpan(formatEGP(plan.step3Savings))}</td></tr>
          <tr><td style="${tdStyle}">4</td><td style="${tdStyle}">صندوق الطوارئ</td><td style="${tdStyle}">${numSpan(formatEGP(plan.step4Emergency))}</td></tr>
          <tr><td style="${tdStyle}">5</td><td style="${tdStyle}">احتياجات مهمة + إضافيات</td><td style="${tdStyle}">${numSpan(formatEGP(plan.step5Important + plan.step5CanWait))}</td></tr>
          <tr style="background:#f4f7f5;font-weight:700;">
            <td style="${tdStyle}">—</td>
            <td style="${tdStyle}">${plan.isDeficit ? 'العجز الشهري' : 'فائض غير مخصص'}</td>
            <td style="${tdStyle}color:${plan.isDeficit ? '#c04437' : '#0e7c66'};font-weight:700;">${numSpan(formatEGP(plan.isDeficit ? plan.deficit : plan.unallocatedSurplus))}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div>
      <div style="font-size:15px;font-weight:700;margin-bottom:8px;color:#14201c;">ملخص الفئات (المخطط مقابل المنصرف الفعلي)</div>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr>
            <th style="${thStyle}">الفئة</th>
            <th style="${thStyle}">المخصص</th>
            <th style="${thStyle}">المنصرف</th>
            <th style="${thStyle}">المتبقي</th>
            <th style="${thStyle}">نسبة الاستهلاك</th>
          </tr>
        </thead>
        <tbody>
          ${plan.categories
            .map(
              (c) => `
              <tr>
                <td style="${tdStyle}">${escapeHtml(c.label)}</td>
                <td style="${tdStyle}">${numSpan(formatEGP(c.planned))}</td>
                <td style="${tdStyle}">${numSpan(formatEGP(c.spent))}</td>
                <td style="${tdStyle}color:${c.remaining < 0 ? '#c04437' : '#14201c'};">${numSpan(formatEGP(c.remaining))}</td>
                <td style="${tdStyle}">${numSpan(`${Math.round(c.percentUsed)}%`)}</td>
              </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>

    ${
      prevSnapshot
        ? `
    <div>
      <div style="font-size:15px;font-weight:700;margin-bottom:8px;color:#14201c;">مقارنة مع الشهر السابق (${escapeHtml(prevSnapshot.label)})</div>
      <table style="width:100%;border-collapse:collapse;">
        <thead>
          <tr>
            <th style="${thStyle}">المؤشر</th>
            <th style="${thStyle}">الشهر السابق</th>
            <th style="${thStyle}">الشهر الحالي</th>
            <th style="${thStyle}">الفرق</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="${tdStyle}">إجمالي الدخل</td>
            <td style="${tdStyle}">${numSpan(formatEGP(prevSnapshot.totalIncome))}</td>
            <td style="${tdStyle}">${numSpan(formatEGP(plan.totalIncome))}</td>
            <td style="${tdStyle}">${numSpan(formatEGP(plan.totalIncome - prevSnapshot.totalIncome))}</td>
          </tr>
          <tr>
            <td style="${tdStyle}">إجمالي المنصرف</td>
            <td style="${tdStyle}">${numSpan(formatEGP(prevSnapshot.totalSpent))}</td>
            <td style="${tdStyle}">${numSpan(formatEGP(plan.totalSpent))}</td>
            <td style="${tdStyle}">${numSpan(formatEGP(plan.totalSpent - prevSnapshot.totalSpent))}</td>
          </tr>
          <tr>
            <td style="${tdStyle}">الادخار</td>
            <td style="${tdStyle}">${numSpan(formatEGP(prevSnapshot.savingsActual))}</td>
            <td style="${tdStyle}">${numSpan(formatEGP(plan.step3Savings))}</td>
            <td style="${tdStyle}">${numSpan(formatEGP(plan.step3Savings - prevSnapshot.savingsActual))}</td>
          </tr>
        </tbody>
      </table>
    </div>`
        : ''
    }

    <div style="margin-top:auto;padding-top:12px;border-top:1px solid #e1e7e3;font-size:10.5px;color:#6d7e77;display:flex;justify-content:space-between;">
      <span>تطبيق ميزانيتي — إدارة مصروفات البيت والادخار</span>
      <span>العملة: الجنيه المصري (ج.م) · صفحة 1</span>
    </div>
  `;

  root.appendChild(page1);

  const pages: HTMLElement[] = [page1];

  // Page 2 if there are expenses or savings goals
  if (cycleExpenses.length > 0 || savingsGoals.length > 0) {
    const page2 = document.createElement('div');
    page2.style.cssText = makePageStyle;
    const shownExpenses = cycleExpenses.slice(0, 26);

    page2.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0e7c66;padding-bottom:10px;">
        <div style="font-size:18px;font-weight:700;color:#0e7c66;">تفاصيل المصروفات وأهداف الادخار</div>
        <div style="font-size:12px;color:#51635c;">${escapeHtml(plan.cycle.label)}</div>
      </div>

      ${
        savingsGoals.length > 0
          ? `
      <div>
        <div style="font-size:14.5px;font-weight:700;margin-bottom:8px;">أهداف الادخار</div>
        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr>
              <th style="${thStyle}">الهدف</th>
              <th style="${thStyle}">المستهدف</th>
              <th style="${thStyle}">المدخر</th>
              <th style="${thStyle}">المدة</th>
              <th style="${thStyle}">القسط الشهري</th>
            </tr>
          </thead>
          <tbody>
            ${savingsGoals
              .map((g) => {
                const info = calculateGoalMonthlyAmount(g);
                return `
                  <tr>
                    <td style="${tdStyle}">${escapeHtml(g.name)}</td>
                    <td style="${tdStyle}">${numSpan(formatEGP(g.targetAmount))}</td>
                    <td style="${tdStyle}">${numSpan(formatEGP(g.savedAmount))}</td>
                    <td style="${tdStyle}">${numSpan(`${g.months} شهر`)}</td>
                    <td style="${tdStyle}">${numSpan(formatEGP(info.monthlyRequired))}</td>
                  </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>`
          : ''
      }

      ${
        shownExpenses.length > 0
          ? `
      <div>
        <div style="font-size:14.5px;font-weight:700;margin-bottom:8px;">سجل المصروفات (${shownExpenses.length} من ${cycleExpenses.length})</div>
        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr>
              <th style="${thStyle}">التاريخ</th>
              <th style="${thStyle}">الوصف</th>
              <th style="${thStyle}">الفئة</th>
              <th style="${thStyle}">البند</th>
              <th style="${thStyle}">المبلغ</th>
            </tr>
          </thead>
          <tbody>
            ${shownExpenses
              .map(
                (e) => `
                <tr>
                  <td style="${tdStyle}">${escapeHtml(formatShortDate(e.date))}</td>
                  <td style="${tdStyle}">${escapeHtml(e.title)}</td>
                  <td style="${tdStyle}">${escapeHtml(CATEGORY_LABELS[e.category])}</td>
                  <td style="${tdStyle}">${escapeHtml(e.group)}</td>
                  <td style="${tdStyle}font-weight:600;">${numSpan(formatEGP(e.amount))}</td>
                </tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </div>`
          : ''
      }

      <div style="margin-top:auto;padding-top:12px;border-top:1px solid #e1e7e3;font-size:10.5px;color:#6d7e77;display:flex;justify-content:space-between;">
        <span>تطبيق ميزانيتي — بيانات محلية محفوظة على الجهاز</span>
        <span>صفحة 2</span>
      </div>
    `;
    root.appendChild(page2);
    pages.push(page2);
  }

  document.body.appendChild(root);

  try {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    for (let i = 0; i < pages.length; i++) {
      const canvas = await html2canvas(pages[i], {
        scale: 1.75,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.9);
      if (i > 0) pdf.addPage();
      const renderHeight = (canvas.height * pageWidth) / canvas.width;
      pdf.addImage(imgData, 'JPEG', 0, 0, pageWidth, Math.min(pageHeight, renderHeight), undefined, 'FAST');
    }

    pdf.save(`mezaneyati-${plan.cycle.id}.pdf`);
  } finally {
    document.body.removeChild(root);
  }
}
