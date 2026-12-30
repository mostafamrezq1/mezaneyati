import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Plus,
  ShoppingCart,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  CATEGORY_LABELS,
  formatEGP,
  formatPercent,
  formatShortDate,
} from '../../utils/format';

interface HomePageProps {
  onOpenExpense: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onOpenExpense }) => {
  const { plan, expenses, shoppingItems, setActiveTab, deleteExpense } = useApp();

  const cycleExpenses = expenses.filter((e) => e.cycleId === plan.cycle.id);
  const recentExpenses = cycleExpenses.slice(0, 6);
  const pendingShopping = shoppingItems.filter((s) => s.cycleId === plan.cycle.id && !s.checked).length;
  const warnedCats = plan.categories.filter((c) => c.planned > 0 && c.status !== 'ok');

  return (
    <div className="stack-md">
      {/* Safe Daily Spending Limit Hero */}
      <section className="card-hero">
        <div className="hero-eyebrow">
          <span>الحد اليومي الآمن للإنفاق</span>
          <span className="row" style={{ gap: 5, fontSize: 12 }}>
            <CalendarDays size={14} />
            باقي {plan.cycle.remainingDays} يوم على القبض
          </span>
        </div>
        <div className="hero-value num">{formatEGP(plan.safeDailyLimit)}</div>
        <div className="hero-sub">
          لكل يوم من المتبقي القابل للإنفاق ({formatEGP(plan.remainingForDaily)}) حتى{' '}
          {formatShortDate(plan.cycle.nextPayday)}
        </div>
        <div className="hero-metrics">
          <div>
            <div className="hero-metric-label">إجمالي الدخل</div>
            <div className="hero-metric-val num">{formatEGP(plan.totalIncome)}</div>
          </div>
          <div>
            <div className="hero-metric-label">إجمالي المنصرف</div>
            <div className="hero-metric-val num">{formatEGP(plan.totalSpent)}</div>
          </div>
          <div>
            <div className="hero-metric-label">النقد المتبقي</div>
            <div className="hero-metric-val num">{formatEGP(plan.totalRemainingCash)}</div>
          </div>
        </div>
      </section>

      {/* Deficit Banner */}
      {plan.isDeficit && (
        <div className="banner banner-danger">
          <XCircle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div className="banner-body">
            <div className="banner-title">
              تنبيه: توجد فجوة/عجز في الخطة بقيمة <span className="num">{formatEGP(plan.deficit)}</span>
            </div>
            <div className="text-sm text-secondary" style={{ marginBottom: 6 }}>
              لم يتم حذف أي بند تلقائياً. راجع الاقتراحات المرتبة في صفحة التوزيع لتعديل أو تأجيل ما يناسبك.
            </div>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setActiveTab('allocation')}
            >
              عرض اقتراحات المعالجة
              <ArrowLeft size={14} />
            </button>
          </div>
        </div>
      )}

      {/* 80% / 100% Alert Banners */}
      {warnedCats.map((cat) => (
        <div
          key={cat.key}
          className={`banner ${cat.status === 'exceeded' ? 'banner-danger' : 'banner-warn'}`}
        >
          {cat.status === 'exceeded' ? (
            <XCircle size={19} style={{ flexShrink: 0, marginTop: 2 }} />
          ) : (
            <AlertTriangle size={19} style={{ flexShrink: 0, marginTop: 2 }} />
          )}
          <div className="banner-body">
            <div className="banner-title">
              {cat.status === 'exceeded'
                ? `تجاوزت 100% من ميزانية «${cat.label}»`
                : `تنبيه 80%: اقتربت من حد «${cat.label}»`}
            </div>
            <span className="text-xs text-secondary">
              صرفت <span className="num fw-700">{formatEGP(cat.spent)}</span> من{' '}
              <span className="num fw-700">{formatEGP(cat.planned)}</span> ({formatPercent(cat.percentUsed)})
            </span>
          </div>
        </div>
      ))}

      {/* Quick Actions */}
      <div className="grid-2">
        <button
          type="button"
          className="card"
          style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 10, textAlign: 'start' }}
          onClick={onOpenExpense}
        >
          <div className="icon-btn" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Plus size={19} />
          </div>
          <div>
            <div className="fw-700 text-sm">تسجيل مصروف</div>
            <div className="text-xs text-muted">في خطوتين فقط</div>
          </div>
        </button>

        <button
          type="button"
          className="card"
          style={{ padding: 14, display: 'flex', alignItems: 'center', gap: 10, textAlign: 'start' }}
          onClick={() => setActiveTab('shopping')}
        >
          <div className="icon-btn" style={{ background: 'var(--info-soft)', color: 'var(--info)' }}>
            <ShoppingCart size={18} />
          </div>
          <div>
            <div className="fw-700 text-sm">قائمة التسوق</div>
            <div className="text-xs text-muted">
              {pendingShopping > 0 ? `${pendingShopping} عناصر متبقية` : 'مكتملة'}
            </div>
          </div>
        </button>
      </div>

      {/* Category Budgets Progress */}
      <section className="card">
        <div className="section-header">
          <div>
            <h2 className="section-title">
              <Wallet size={18} className="text-accent" />
              المتبقي لكل فئة
            </h2>
            <p className="section-subtitle">تنبيه تلقائي عند 80% و100% من أي فئة</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setActiveTab('allocation')}
          >
            تعديل الخطة
          </button>
        </div>

        <div className="stack-sm">
          {plan.categories.map((cat) => (
            <div key={cat.key} className="stack-xs">
              <div className="row-between text-sm">
                <div className="row" style={{ gap: 6 }}>
                  <span className="fw-600">{cat.label}</span>
                  {cat.status === 'warning' && <span className="chip chip-warn">80%+</span>}
                  {cat.status === 'exceeded' && <span className="chip chip-danger">تجاوز</span>}
                </div>
                <span className={`num fw-700 ${cat.remaining < 0 ? 'text-danger' : ''}`}>
                  {cat.remaining < 0
                    ? `عجز ${formatEGP(Math.abs(cat.remaining))}`
                    : `متبقي ${formatEGP(cat.remaining)}`}
                </span>
              </div>
              <div className="progress-track">
                <div
                  className={`progress-fill ${cat.status === 'ok' ? '' : cat.status}`}
                  style={{ width: `${Math.min(100, Math.max(0, cat.percentUsed))}%` }}
                />
              </div>
              <div className="row-between text-xs text-muted">
                <span>منصرف: <span className="num">{formatEGP(cat.spent)}</span></span>
                <span>
                  المخصص: <span className="num">{formatEGP(cat.planned)}</span> ({formatPercent(cat.percentUsed)})
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Savings & Emergency snapshot */}
      <div className="grid-2">
        <div className="stat-card">
          <span className="stat-label">الادخار المخصص هذا الشهر</span>
          <strong className="stat-value num text-accent">{formatEGP(plan.step3Savings)}</strong>
          <span className="stat-meta">الترتيب رقم 3 في الراتب</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">صندوق الطوارئ</span>
          <strong className="stat-value num text-info">{formatEGP(plan.step4Emergency)}</strong>
          <span className="stat-meta">الترتيب رقم 4 في الراتب</span>
        </div>
      </div>

      {/* Recent Expenses */}
      <section className="card">
        <div className="section-header">
          <h2 className="section-title">آخر المصروفات</h2>
          <span className="text-xs text-muted">{cycleExpenses.length} حركة هذا الشهر</span>
        </div>

        {recentExpenses.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 size={32} className="text-accent" />
            <strong>لم تسجّل مصروفات بعد</strong>
            <p>اضغط على زر «+ مصروف» بالأسفل لتسجيل أي مصروف في خطوتين.</p>
          </div>
        ) : (
          <div className="list">
            {recentExpenses.map((exp) => (
              <div key={exp.id} className="list-row">
                <div className="list-row-main">
                  <div className="list-row-title">{exp.title}</div>
                  <div className="list-row-meta">
                    {CATEGORY_LABELS[exp.category]} · {exp.group} · {formatShortDate(exp.date)}
                  </div>
                </div>
                <div className="row">
                  <span className="list-row-amount num text-danger">-{formatEGP(exp.amount)}</span>
                  <button
                    type="button"
                    aria-label={`حذف ${exp.title}`}
                    style={{ color: 'var(--text-muted)', padding: 4 }}
                    onClick={() => deleteExpense(exp.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
