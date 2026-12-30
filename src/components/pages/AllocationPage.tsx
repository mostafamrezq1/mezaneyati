import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Plus,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MonthlyNeed, NeedPriority } from '../../types';
import { getNeedBudget } from '../../utils/calculations';
import {
  COMMITMENT_GROUPS,
  createId,
  formatEGP,
  NEED_GROUPS,
  parseAmountInput,
  PRIORITY_LABELS,
} from '../../utils/format';

export const AllocationPage: React.FC = () => {
  const {
    settings,
    plan,
    extraIncomes,
    commitments,
    needs,
    updateSettings,
    addExtraIncome,
    deleteExtraIncome,
    upsertCommitment,
    deleteCommitment,
    toggleCommitmentPaid,
    upsertNeed,
    deleteNeed,
    setNeedPostponed,
    pushToast,
  } = useApp();

  const [incTitle, setIncTitle] = useState('');
  const [incAmount, setIncAmount] = useState('');
  const [comName, setComName] = useState('');
  const [comCat, setComCat] = useState('أخرى');
  const [comAmount, setComAmount] = useState('');

  const [needName, setNeedName] = useState('');
  const [needGroup, setNeedGroup] = useState('طعام');
  const [needQty, setNeedQty] = useState('1');
  const [needUnit, setNeedUnit] = useState('شهري');
  const [needPrice, setNeedPrice] = useState('');
  const [needPriority, setNeedPriority] = useState<NeedPriority>('essential');

  const cycleExtras = extraIncomes.filter((i) => i.cycleId === plan.cycle.id);
  const essentialNeeds = needs.filter((n) => n.priority === 'essential');
  const importantNeeds = needs.filter((n) => n.priority === 'important');
  const canWaitNeeds = needs.filter((n) => n.priority === 'can_wait');

  const handleApplySuggestion = async (suggestion: (typeof plan.suggestions)[number]) => {
    if (suggestion.type === 'postpone_need' && suggestion.targetId) {
      await setNeedPostponed(suggestion.targetId, true);
    } else if (suggestion.type === 'reduce_savings') {
      const nextAmount = Math.max(0, plan.step3Savings - suggestion.amount);
      await updateSettings({ savingsMode: 'amount', savingsValue: nextAmount });
      pushToast(`تم تعديل ادخار الشهر إلى ${formatEGP(nextAmount)}`, 'info');
    } else if (suggestion.type === 'reduce_emergency') {
      const nextAmount = Math.max(0, plan.step4Emergency - suggestion.amount);
      await updateSettings({ emergencyMode: 'amount', emergencyValue: nextAmount });
      pushToast(`تم تعديل صندوق الطوارئ إلى ${formatEGP(nextAmount)}`, 'info');
    }
  };

  const renderNeedRow = (n: MonthlyNeed) => {
    const budget = getNeedBudget(n);
    return (
      <div key={n.id} className="list-row" style={{ opacity: n.postponed ? 0.65 : 1 }}>
        <div className="list-row-main">
          <div className="list-row-title">
            <span className={n.postponed ? 'strike' : ''}>{n.name}</span>
            {n.postponed && <span className="chip chip-neutral">مؤجل</span>}
          </div>
          <div className="list-row-meta">
            {n.group} · {n.quantity} {n.unit} × {formatEGP(n.estimatedUnitPrice)}
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <input
            className="inline-num-input num"
            inputMode="decimal"
            disabled={n.postponed}
            aria-label={`المخصص لـ ${n.name}`}
            value={String(budget)}
            onChange={(e) => {
              const val = parseAmountInput(e.target.value);
              void upsertNeed({ ...n, allocatedAmount: val });
            }}
          />
          {n.priority !== 'essential' && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              title={n.postponed ? 'إعادة للشهر' : 'تأجيل للشهر القادم'}
              onClick={() => setNeedPostponed(n.id, !n.postponed)}
            >
              {n.postponed ? <RotateCcw size={15} /> : 'تأجيل'}
            </button>
          )}
          <button
            type="button"
            aria-label={`حذف ${n.name}`}
            style={{ color: 'var(--text-muted)', padding: 4 }}
            onClick={() => deleteNeed(n.id)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="stack-md">
      {/* Income summary card */}
      <section className="card stack-sm">
        <div className="row-between">
          <div>
            <h2 className="section-title">الدخل المتاح للدورة</h2>
            <p className="section-subtitle">جميع المبالغ قابلة للتعديل المباشر</p>
          </div>
          <strong className="num text-accent" style={{ fontSize: 20 }}>
            {formatEGP(plan.totalIncome)}
          </strong>
        </div>

        <div className="list-row">
          <span className="fw-600 text-sm">الراتب الأساسي</span>
          <div className="row">
            <input
              className="inline-num-input num"
              inputMode="decimal"
              value={String(settings.salary)}
              onChange={(e) => updateSettings({ salary: parseAmountInput(e.target.value) })}
            />
            <span className="text-xs text-muted">ج.م</span>
          </div>
        </div>

        {cycleExtras.map((ex) => (
          <div key={ex.id} className="list-row">
            <span className="text-sm">{ex.title} (دخل إضافي)</span>
            <div className="row">
              <strong className="num text-accent">+{formatEGP(ex.amount)}</strong>
              <button
                type="button"
                aria-label="حذف"
                style={{ color: 'var(--text-muted)' }}
                onClick={() => deleteExtraIncome(ex.id)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}

        <div className="row" style={{ gap: 8 }}>
          <input
            className="input"
            placeholder="دخل إضافي (مكافأة، عمل حر...)"
            value={incTitle}
            onChange={(e) => setIncTitle(e.target.value)}
          />
          <input
            className="input num"
            style={{ width: 120 }}
            inputMode="decimal"
            placeholder="المبلغ"
            value={incAmount}
            onChange={(e) => setIncAmount(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={async () => {
              const val = parseAmountInput(incAmount);
              if (val <= 0) return;
              await addExtraIncome(incTitle, val);
              setIncTitle('');
              setIncAmount('');
            }}
          >
            <Plus size={15} />
          </button>
        </div>
      </section>

      {/* Deficit / Surplus Status & Non-Destructive Suggestions */}
      {plan.isDeficit ? (
        <section className="card stack-sm" style={{ borderColor: 'var(--danger)' }}>
          <div className="banner banner-danger">
            <XCircle size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div className="banner-body">
              <div className="banner-title">
                العجز الشهري: <span className="num">{formatEGP(plan.deficit)}</span>
              </div>
              <div className="text-xs text-secondary">
                إجمالي البنود المطلوبة ({formatEGP(plan.totalRequired)}) أكبر من الدخل ({formatEGP(plan.totalIncome)}). لم نُغيّر أي بند تلقائياً — اختر ما يناسبك:
              </div>
            </div>
          </div>

          <div className="list">
            {plan.suggestions.slice(0, 6).map((sug) => (
              <div key={sug.id} className="list-row">
                <div className="list-row-main">
                  <div className="list-row-title">
                    <AlertTriangle size={14} className="text-warn" />
                    <span>{sug.title}</span>
                  </div>
                  <div className="list-row-meta">{sug.description}</div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleApplySuggestion(sug)}
                >
                  تطبيق
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="banner banner-success">
          <div className="banner-body row-between">
            <span className="fw-600">ميزانيتك متوازنة · فائض غير مخصص</span>
            <strong className="num">{formatEGP(plan.unallocatedSurplus)}</strong>
          </div>
        </div>
      )}

      {/* Step 1: Fixed Commitments */}
      <section className="alloc-step">
        <div className="alloc-step-head">
          <div className="row">
            <span className="alloc-step-num">1</span>
            <div>
              <div className="fw-700 text-sm">الالتزامات الثابتة</div>
              <div className="text-xs text-muted">اضغط المربع لتعليم البند كمدفوع</div>
            </div>
          </div>
          <strong className="num">{formatEGP(plan.step1Commitments)}</strong>
        </div>
        <div className="alloc-step-body">
          {commitments.length === 0 ? (
            <div className="text-sm text-muted">لا توجد التزامات مضافة.</div>
          ) : (
            commitments.map((c) => (
              <div key={c.id} className="list-row">
                <button
                  type="button"
                  className={`checkbox-btn ${c.isPaid ? 'checked' : ''}`}
                  aria-label={c.isPaid ? `إلغاء دفع ${c.name}` : `تعليم ${c.name} كمدفوع`}
                  onClick={() => toggleCommitmentPaid(c)}
                >
                  {c.isPaid && <Check size={14} strokeWidth={3} />}
                </button>
                <div className="list-row-main">
                  <div className={`list-row-title ${c.isPaid ? 'strike' : ''}`}>{c.name}</div>
                  <div className="list-row-meta">{c.category} {c.isPaid ? '· مدفوع' : ''}</div>
                </div>
                <input
                  className="inline-num-input num"
                  inputMode="decimal"
                  aria-label={`قيمة ${c.name}`}
                  value={String(c.amount)}
                  onChange={(e) =>
                    upsertCommitment({ ...c, amount: parseAmountInput(e.target.value) })
                  }
                />
                <button
                  type="button"
                  aria-label={`حذف ${c.name}`}
                  style={{ color: 'var(--text-muted)', padding: 4 }}
                  onClick={() => deleteCommitment(c.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}

          <div className="row" style={{ gap: 6, flexWrap: 'wrap', paddingTop: 6 }}>
            <input
              className="input"
              style={{ flex: '1 1 130px' }}
              placeholder="التزام جديد..."
              value={comName}
              onChange={(e) => setComName(e.target.value)}
            />
            <select
              className="select"
              style={{ width: 110 }}
              value={comCat}
              onChange={(e) => setComCat(e.target.value)}
            >
              {COMMITMENT_GROUPS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <input
              className="input num"
              style={{ width: 95 }}
              inputMode="decimal"
              placeholder="المبلغ"
              value={comAmount}
              onChange={(e) => setComAmount(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                if (!comName.trim()) return;
                await upsertCommitment({
                  id: createId('com'),
                  name: comName.trim(),
                  category: comCat,
                  amount: parseAmountInput(comAmount),
                  isPaid: false,
                  order: commitments.length,
                });
                setComName('');
                setComAmount('');
              }}
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* Step 2: Essential Needs */}
      <section className="alloc-step">
        <div className="alloc-step-head">
          <div className="row">
            <span className="alloc-step-num">2</span>
            <div>
              <div className="fw-700 text-sm">الاحتياجات الأساسية</div>
              <div className="text-xs text-muted">طعام، منظفات، أدوية لا يمكن تأجيلها</div>
            </div>
          </div>
          <strong className="num">{formatEGP(plan.step2Essential)}</strong>
        </div>
        <div className="alloc-step-body">
          {essentialNeeds.length === 0 ? (
            <div className="text-sm text-muted">لا توجد احتياجات أساسية بعد.</div>
          ) : (
            essentialNeeds.map(renderNeedRow)
          )}
        </div>
      </section>

      {/* Step 3: Savings */}
      <section className="alloc-step">
        <div className="alloc-step-head">
          <div className="row">
            <span className="alloc-step-num">3</span>
            <div>
              <div className="fw-700 text-sm">الادخار</div>
              <div className="text-xs text-muted">مبلغ أو نسبة من إجمالي الدخل</div>
            </div>
          </div>
          <strong className="num text-accent">{formatEGP(plan.step3Savings)}</strong>
        </div>
        <div className="alloc-step-body">
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <div className="segmented" style={{ width: 150 }}>
              <button
                type="button"
                className={settings.savingsMode === 'percent' ? 'active' : ''}
                onClick={() => updateSettings({ savingsMode: 'percent' })}
              >
                نسبة %
              </button>
              <button
                type="button"
                className={settings.savingsMode === 'amount' ? 'active' : ''}
                onClick={() => updateSettings({ savingsMode: 'amount' })}
              >
                مبلغ
              </button>
            </div>
            <div className="row">
              <input
                className="inline-num-input num"
                inputMode="decimal"
                value={String(settings.savingsValue)}
                onChange={(e) => updateSettings({ savingsValue: parseAmountInput(e.target.value) })}
              />
              <span className="text-xs text-muted">
                {settings.savingsMode === 'percent' ? '%' : 'ج.م'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Step 4: Emergency Fund */}
      <section className="alloc-step">
        <div className="alloc-step-head">
          <div className="row">
            <span className="alloc-step-num">4</span>
            <div>
              <div className="fw-700 text-sm">صندوق الطوارئ</div>
              <div className="text-xs text-muted">الرصيد المتراكم: {formatEGP(settings.emergencyBalance)}</div>
            </div>
          </div>
          <strong className="num text-info">{formatEGP(plan.step4Emergency)}</strong>
        </div>
        <div className="alloc-step-body">
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <div className="segmented" style={{ width: 150 }}>
              <button
                type="button"
                className={settings.emergencyMode === 'percent' ? 'active' : ''}
                onClick={() => updateSettings({ emergencyMode: 'percent' })}
              >
                نسبة %
              </button>
              <button
                type="button"
                className={settings.emergencyMode === 'amount' ? 'active' : ''}
                onClick={() => updateSettings({ emergencyMode: 'amount' })}
              >
                مبلغ
              </button>
            </div>
            <div className="row">
              <input
                className="inline-num-input num"
                inputMode="decimal"
                value={String(settings.emergencyValue)}
                onChange={(e) => updateSettings({ emergencyValue: parseAmountInput(e.target.value) })}
              />
              <span className="text-xs text-muted">
                {settings.emergencyMode === 'percent' ? '%' : 'ج.م'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Step 5: Remainder -> Important then Extras */}
      <section className="alloc-step">
        <div className="alloc-step-head">
          <div className="row">
            <span className="alloc-step-num">5</span>
            <div>
              <div className="fw-700 text-sm">المتبقي: مهم ثم إضافيات</div>
              <div className="text-xs text-muted">
                المتبقي بعد الخطوات 1-4:{' '}
                <span className={`num fw-700 ${plan.remainderAfterCore < 0 ? 'text-danger' : 'text-accent'}`}>
                  {formatEGP(plan.remainderAfterCore)}
                </span>
              </div>
            </div>
          </div>
          <strong className="num">{formatEGP(plan.step5Important + plan.step5CanWait)}</strong>
        </div>
        <div className="alloc-step-body">
          <div className="text-xs fw-700 text-warn">أولاً: احتياجات مهمة ({formatEGP(plan.step5Important)})</div>
          {importantNeeds.length === 0 ? (
            <div className="text-xs text-muted">لا توجد بنود مهمة مضافة.</div>
          ) : (
            importantNeeds.map(renderNeedRow)
          )}

          <div className="text-xs fw-700 text-muted" style={{ marginTop: 8 }}>
            ثانياً: إضافيات / يمكن تأجيله ({formatEGP(plan.step5CanWait)})
          </div>
          {canWaitNeeds.length === 0 ? (
            <div className="text-xs text-muted">لا توجد بنود إضافية مضافة.</div>
          ) : (
            canWaitNeeds.map(renderNeedRow)
          )}
        </div>
      </section>

      {/* Add new Need form */}
      <section className="card stack-sm">
        <h3 className="fw-700 text-sm">إضافة احتياج جديد للخطة</h3>
        <div className="grid-2 stack-sm">
          <input
            className="input"
            placeholder="اسم البند"
            value={needName}
            onChange={(e) => setNeedName(e.target.value)}
          />
          <select
            className="select"
            value={needGroup}
            onChange={(e) => setNeedGroup(e.target.value)}
          >
            {NEED_GROUPS.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </div>
        <div className="grid-3">
          <input
            className="input num"
            inputMode="decimal"
            placeholder="الكمية"
            value={needQty}
            onChange={(e) => setNeedQty(e.target.value)}
          />
          <input
            className="input"
            placeholder="الوحدة"
            value={needUnit}
            onChange={(e) => setNeedUnit(e.target.value)}
          />
          <input
            className="input num"
            inputMode="decimal"
            placeholder="السعر التقديري"
            value={needPrice}
            onChange={(e) => setNeedPrice(e.target.value)}
          />
        </div>
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div className="segmented" style={{ flex: 1, minWidth: 220 }}>
            {(['essential', 'important', 'can_wait'] as NeedPriority[]).map((p) => (
              <button
                key={p}
                type="button"
                className={needPriority === p ? 'active' : ''}
                onClick={() => setNeedPriority(p)}
              >
                {PRIORITY_LABELS[p]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={async () => {
              if (!needName.trim()) return;
              await upsertNeed({
                id: createId('need'),
                name: needName.trim(),
                group: needGroup,
                quantity: Math.max(1, parseAmountInput(needQty) || 1),
                unit: needUnit.trim() || 'وحدة',
                estimatedUnitPrice: parseAmountInput(needPrice),
                priority: needPriority,
                postponed: false,
                order: needs.length,
              });
              setNeedName('');
              setNeedQty('1');
              setNeedPrice('');
              pushToast('تمت إضافة البند لخطة الشهر.', 'success');
            }}
          >
            <Plus size={15} />
            إضافة
          </button>
        </div>
      </section>
    </div>
  );
};
