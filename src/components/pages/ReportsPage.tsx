import React, { useMemo, useRef, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { exportBackup, validateBackup } from '../../db';
import { exportToExcel } from '../../utils/exportExcel';
import { exportToPdf } from '../../utils/exportPdf';
import { formatEGP } from '../../utils/format';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

export const ReportsPage: React.FC = () => {
  const {
    settings,
    plan,
    expenses,
    commitments,
    needs,
    shoppingItems,
    savingsGoals,
    snapshots,
    importFullBackup,
    pushToast,
  } = useApp();

  const [exportingPdf, setExportingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const textColor = isDark ? '#c5d1cc' : '#3d4f49';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(20,32,28,0.08)';

  const prevSnapshot = useMemo(
    () => snapshots.find((s) => s.id !== plan.cycle.id),
    [snapshots, plan.cycle.id],
  );

  // Allocation / Spending Doughnut data
  const doughnutData = useMemo(() => {
    const items = [
      { label: 'التزامات ثابتة', value: plan.step1Commitments, color: '#2e6d9e' },
      { label: 'احتياجات أساسية', value: plan.step2Essential, color: '#0e7c66' },
      { label: 'الادخار', value: plan.step3Savings, color: '#2cb492' },
      { label: 'صندوق الطوارئ', value: plan.step4Emergency, color: '#5aa1d6' },
      { label: 'احتياجات مهمة', value: plan.step5Important, color: '#d49a2a' },
      { label: 'إضافيات / مؤجلة', value: plan.step5CanWait, color: '#84968f' },
    ].filter((i) => i.value > 0);

    return {
      labels: items.map((i) => i.label),
      datasets: [
        {
          data: items.map((i) => i.value),
          backgroundColor: items.map((i) => i.color),
          borderWidth: 2,
          borderColor: isDark ? '#171f1c' : '#ffffff',
        },
      ],
    };
  }, [plan, isDark]);

  // Planned vs Actual Bar Chart
  const barData = useMemo(
    () => ({
      labels: plan.categories.map((c) => c.label),
      datasets: [
        {
          label: 'المخطط',
          data: plan.categories.map((c) => c.planned),
          backgroundColor: isDark ? 'rgba(90, 161, 214, 0.7)' : 'rgba(46, 109, 158, 0.75)',
          borderRadius: 6,
        },
        {
          label: 'المنصرف الفعلي',
          data: plan.categories.map((c) => c.spent),
          backgroundColor: isDark ? 'rgba(44, 180, 146, 0.85)' : 'rgba(14, 124, 102, 0.85)',
          borderRadius: 6,
        },
      ],
    }),
    [plan.categories, isDark],
  );

  // Month-over-month chart
  const comparisonData = useMemo(() => {
    if (!prevSnapshot) return null;
    return {
      labels: ['إجمالي الدخل', 'إجمالي المنصرف', 'الادخار', 'الطوارئ'],
      datasets: [
        {
          label: prevSnapshot.label,
          data: [
            prevSnapshot.totalIncome,
            prevSnapshot.totalSpent,
            prevSnapshot.savingsActual,
            prevSnapshot.emergencyTransferred,
          ],
          backgroundColor: isDark ? 'rgba(132, 150, 143, 0.65)' : 'rgba(120, 138, 130, 0.6)',
          borderRadius: 6,
        },
        {
          label: plan.cycle.label,
          data: [plan.totalIncome, plan.totalSpent, plan.step3Savings, plan.step4Emergency],
          backgroundColor: isDark ? 'rgba(44, 180, 146, 0.88)' : 'rgba(14, 124, 102, 0.88)',
          borderRadius: 6,
        },
      ],
    };
  }, [prevSnapshot, plan, isDark]);

  const commonBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        rtl: true,
        labels: { color: textColor, font: { family: 'IBM Plex Sans Arabic' } },
      },
      tooltip: {
        rtl: true,
        titleFont: { family: 'IBM Plex Sans Arabic' },
        bodyFont: { family: 'IBM Plex Sans Arabic' },
      },
    },
    scales: {
      x: {
        ticks: { color: textColor, font: { family: 'IBM Plex Sans Arabic', size: 11 } },
        grid: { display: false },
      },
      y: {
        ticks: { color: textColor, font: { family: 'IBM Plex Sans Arabic', size: 11 } },
        grid: { color: gridColor },
      },
    },
  };

  const handleExcelExport = () => {
    exportToExcel({ plan, expenses, commitments, needs, shoppingItems, savingsGoals });
    pushToast('تم تنزيل ملف Excel (RTL) بنجاح!', 'success');
  };

  const handlePdfExport = async () => {
    try {
      setExportingPdf(true);
      await exportToPdf({ plan, expenses, savingsGoals, snapshots });
      pushToast('تم إنشاء وتنزيل تقرير PDF العربي بنجاح!', 'success');
    } catch {
      pushToast('تعذر إنشاء ملف PDF، جرّب طباعة الصفحة كبديل.', 'danger');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleBackupDownload = async () => {
    const data = await exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mezaneyati-backup-${plan.cycle.id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast('تم تنزيل النسخة الاحتياطية بنجاح.', 'success');
  };

  const handleBackupRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!validateBackup(parsed)) {
        pushToast('ملف النسخة الاحتياطية غير صالح أو تالف.', 'danger');
        return;
      }
      await importFullBackup(parsed);
    } catch {
      pushToast('تعذرت قراءة الملف. تأكد أنه ملف JSON صحيح من ميزانيتي.', 'danger');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="stack-md">
      {/* Export Actions */}
      <section className="card stack-sm">
        <div>
          <h2 className="section-title">
            <Download size={18} className="text-accent" />
            تصدير التقارير
          </h2>
          <p className="section-subtitle">تقارير عربية من اليمين لليسار جاهزة للمشاركة أو الحفظ</p>
        </div>
        <div className="grid-2 stack-sm">
          <button
            type="button"
            id="btn-export-excel"
            className="btn btn-secondary"
            onClick={handleExcelExport}
          >
            <FileSpreadsheet size={18} className="text-accent" />
            تصدير Excel (.xlsx)
          </button>
          <button
            type="button"
            id="btn-export-pdf"
            className="btn btn-primary"
            disabled={exportingPdf}
            onClick={handlePdfExport}
          >
            <FileText size={18} />
            {exportingPdf ? 'جارٍ إنشاء PDF...' : 'تصدير PDF عربي'}
          </button>
        </div>
      </section>

      {/* Allocation Doughnut Chart */}
      <section className="card stack-sm">
        <h2 className="section-title">توزيع الراتب الشهري</h2>
        {doughnutData.datasets[0].data.length === 0 ? (
          <div className="empty-state">
            <p>أضف التزامات أو احتياجات لإظهار رسم توزيع الراتب.</p>
          </div>
        ) : (
          <div className="chart-box" style={{ height: 250 }}>
            <Doughnut
              data={doughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                  legend: {
                    position: 'bottom',
                    rtl: true,
                    labels: {
                      color: textColor,
                      boxWidth: 12,
                      font: { family: 'IBM Plex Sans Arabic', size: 11.5 },
                    },
                  },
                  tooltip: {
                    rtl: true,
                    bodyFont: { family: 'IBM Plex Sans Arabic' },
                  },
                },
              }}
            />
          </div>
        )}
      </section>

      {/* Planned vs Actual Bar Chart */}
      <section className="card stack-sm">
        <h2 className="section-title">المخطط مقابل المنصرف الفعلي</h2>
        <div className="chart-box">
          <Bar data={barData} options={commonBarOptions} />
        </div>
      </section>

      {/* Month-over-Month Comparison */}
      <section className="card stack-sm">
        <div className="row-between">
          <h2 className="section-title">
            <History size={18} className="text-info" />
            مقارنة مع الشهر السابق
          </h2>
          {prevSnapshot && <span className="chip chip-info">{prevSnapshot.label}</span>}
        </div>

        {!prevSnapshot || !comparisonData ? (
          <div className="empty-state">
            <History size={30} className="text-muted" />
            <strong>لا يوجد شهر سابق محفوظ بعد</strong>
            <p>
              عند إغلاق أول شهر من صفحة «الادخار → مراجعة وإغلاق الشهر»، ستظهر هنا مقارنة تلقائية ورسوم بيانية بين الشهور.
            </p>
          </div>
        ) : (
          <>
            <div className="grid-3">
              <div className="stat-card">
                <span className="stat-label">فرق الدخل</span>
                <strong className="stat-value num">
                  {formatEGP(plan.totalIncome - prevSnapshot.totalIncome)}
                </strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">فرق المنصرف</span>
                <strong
                  className={`stat-value num ${
                    plan.totalSpent > prevSnapshot.totalSpent ? 'text-danger' : 'text-accent'
                  }`}
                >
                  {formatEGP(plan.totalSpent - prevSnapshot.totalSpent)}
                </strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">فرق الادخار</span>
                <strong className="stat-value num text-accent">
                  {formatEGP(plan.step3Savings - prevSnapshot.savingsActual)}
                </strong>
              </div>
            </div>
            <div className="chart-box">
              <Bar data={comparisonData} options={commonBarOptions} />
            </div>
          </>
        )}
      </section>

      {/* Archived Months */}
      {snapshots.length > 0 && (
        <section className="card stack-sm">
          <h2 className="section-title">سجل الشهور المؤرشفة</h2>
          <div className="list">
            {snapshots.map((sn) => (
              <div key={sn.id} className="list-row">
                <div className="list-row-main">
                  <div className="list-row-title">{sn.label}</div>
                  <div className="list-row-meta">
                    دخل: {formatEGP(sn.totalIncome)} · صرف: {formatEGP(sn.totalSpent)} · ادخار:{' '}
                    {formatEGP(sn.savingsActual)}
                  </div>
                </div>
                <span className="chip chip-accent num">
                  فائض {formatEGP(sn.surplusAmount)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Backup & Restore */}
      <section className="card stack-sm">
        <div>
          <h2 className="section-title">
            <Database size={18} className="text-accent" />
            النسخ الاحتياطي والاستعادة
          </h2>
          <p className="section-subtitle">
            بياناتك محفوظة على هذا الجهاز فقط — احفظ نسخة دورية لتجنّب فقدانها عند مسح بيانات المتصفح.
          </p>
        </div>

        <div className="grid-2 stack-sm">
          <button
            type="button"
            id="btn-backup-export"
            className="btn btn-secondary"
            onClick={handleBackupDownload}
          >
            <Download size={16} />
            حفظ نسخة احتياطية (JSON)
          </button>
          <button
            type="button"
            id="btn-backup-import"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            استعادة نسخة محفوظة
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleBackupRestore}
          />
        </div>
      </section>
    </div>
  );
};
