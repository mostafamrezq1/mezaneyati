import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AllocationMode, FixedCommitment, MonthlyNeed, NeedPriority } from '../../types';
import { buildPresetCommitments, buildPresetNeeds } from '../../data/presets';
import {
  calculateAllocationTarget,
  getNeedEstimatedTotal,
} from '../../utils/calculations';
import {
  COMMITMENT_GROUPS,
  createId,
  formatEGP,
  NEED_GROUPS,
  parseAmountInput,
  PRIORITY_LABELS,
} from '../../utils/format';

export const SetupWizard: React.FC = () => {
  const { settings, completeOnboarding, pushToast } = useApp();

  const [step, setStep] = useState(1);
  const [salary, setSalary] = useState(settings.salary > 0 ? String(settings.salary) : '');
  const [payday, setPayday] = useState(String(settings.payday || 1));
  const [extras, setExtras] = useState<Array<{ id: string; title: string; amount: string }>>([]);

  const [commitments, setCommitments] = useState<FixedCommitment[]>([
    { id: createId('com'), name: 'إيجار', category: 'إيجار', amount: 0, isPaid: false, order: 0 },
    { id: createId('com'), name: 'كهرباء', category: 'كهرباء', amount: 0, isPaid: false, order: 1 },
    { id: createId('com'), name: 'مياه', category: 'مياه', amount: 0, isPaid: false, order: 2 },
    { id: createId('com'), name: 'غاز', category: 'غاز', amount: 0, isPaid: false, order: 3 },
    { id: createId('com'), name: 'إنترنت', category: 'إنترنت', amount: 0, isPaid: false, order: 4 },
    { id: createId('com'), name: 'أقساط', category: 'أقساط', amount: 0, isPaid: false, order: 5 },
    { id: createId('com'), name: 'مواصلات', category: 'مواصلات', amount: 0, isPaid: false, order: 6 },
  ]);
  const [newComName, setNewComName] = useState('');
  const [newComCat, setNewComCat] = useState('أخرى');
  const [newComAmount, setNewComAmount] = useState('');

  const [needs, setNeeds] = useState<MonthlyNeed[]>([]);
  const [newNeedName, setNewNeedName] = useState('');
  const [newNeedGroup, setNewNeedGroup] = useState('طعام');
  const [newNeedQty, setNewNeedQty] = useState('1');
  const [newNeedUnit, setNewNeedUnit] = useState('شهري');
  const [newNeedPrice, setNewNeedPrice] = useState('');
  const [newNeedPriority, setNewNeedPriority] = useState<NeedPriority>('essential');

  const [savingsMode, setSavingsMode] = useState<AllocationMode>(settings.savingsMode || 'percent');
  const [savingsValue, setSavingsValue] = useState(String(settings.savingsValue ?? 10));
  const [emergencyMode, setEmergencyMode] = useState<AllocationMode>(settings.emergencyMode || 'percent');
  const [emergencyValue, setEmergencyValue] = useState(String(settings.emergencyValue ?? 5));

  const parsedSalary = parseAmountInput(salary);
  const parsedExtrasTotal = extras.reduce((s, e) => s + parseAmountInput(e.amount), 0);
  const totalIncome = parsedSalary + parsedExtrasTotal;

  const preview = useMemo(() => {
    const step1 = commitments.reduce((s, c) => s + Math.max(0, c.amount), 0);
    const step2 = needs
      .filter((n) => n.priority === 'essential')
      .reduce((s, n) => s + getNeedEstimatedTotal(n), 0);
    const step3 = calculateAllocationTarget(totalIncome, savingsMode, parseAmountInput(savingsValue));
    const step4 = calculateAllocationTarget(totalIncome, emergencyMode, parseAmountInput(emergencyValue));
    const step5Imp = needs
      .filter((n) => n.priority === 'important')
      .reduce((s, n) => s + getNeedEstimatedTotal(n), 0);
    const step5Cw = needs
      .filter((n) => n.priority === 'can_wait')
      .reduce((s, n) => s + getNeedEstimatedTotal(n), 0);
    const totalReq = step1 + step2 + step3 + step4 + step5Imp + step5Cw;
    const diff = totalIncome - totalReq;
    return { step1, step2, step3, step4, step5Imp, step5Cw, totalReq, diff };
  }, [commitments, needs, totalIncome, savingsMode, savingsValue, emergencyMode, emergencyValue]);

  const handleLoadPresets = () => {
    setCommitments(buildPresetCommitments());
    setNeeds(buildPresetNeeds());
    pushToast('تمت تعبئة أمثلة احتياجات والتزامات — يمكنك تعديلها أو حذف أي بند.', 'info');
  };

  const handleAddCommitment = () => {
    if (!newComName.trim()) return;
    setCommitments((prev) => [
      ...prev,
      {
        id: createId('com'),
        name: newComName.trim(),
        category: newComCat,
        amount: parseAmountInput(newComAmount),
        isPaid: false,
        order: prev.length,
      },
    ]);
    setNewComName('');
    setNewComAmount('');
  };

  const handleAddNeed = () => {
    if (!newNeedName.trim()) return;
    const qty = Math.max(1, parseAmountInput(newNeedQty) || 1);
    const unitPrice = parseAmountInput(newNeedPrice);
    setNeeds((prev) => [
      ...prev,
      {
        id: createId('need'),
        name: newNeedName.trim(),
        group: newNeedGroup,
        quantity: qty,
        unit: newNeedUnit.trim() || 'وحدة',
        estimatedUnitPrice: unitPrice,
        priority: newNeedPriority,
        postponed: false,
        order: prev.length,
      },
    ]);
    setNewNeedName('');
    setNewNeedQty('1');
    setNewNeedPrice('');
  };

  const handleNext = () => {
    if (step === 1 && parsedSalary <= 0) {
      pushToast('أدخل قيمة الراتب الشهري للمتابعة.', 'warning');
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleFinish = async () => {
    const safePayday = Math.min(31, Math.max(1, Math.round(parseAmountInput(payday) || 1)));
    await completeOnboarding({
      salary: parsedSalary,
      payday: safePayday,
      extraIncomes: extras.map((e) => ({ title: e.title, amount: parseAmountInput(e.amount) })),
      commitments: commitments.filter((c) => c.name.trim() && c.amount > 0),
      needs: needs.filter((n) => n.name.trim()),
      savingsMode,
      savingsValue: parseAmountInput(savingsValue),
      emergencyMode,
      emergencyValue: parseAmountInput(emergencyValue),
    });
  };

  const stepTitles = [
    'الدخل ويوم القبض',
    'الالتزامات الثابتة',
    'الأساسيات والاحتياجات',
    'الادخار والطوارئ',
  ];

  return (
    <div className="wizard-shell">
      <div className="wizard-container">
        <div className="row-between">
          <div className="brand">
            <div className="brand-mark">
              <img src="./pwa-192x192.png" alt="ميزانيتي" />
            </div>
            <div className="brand-text">
              <h1>مرحباً بك في ميزانيتي</h1>
              <span>الخطوة {step} من 4 — {stepTitles[step - 1]}</span>
            </div>
          </div>
          <button
            type="button"
            id="btn-load-presets"
            className="btn btn-secondary btn-sm"
            onClick={handleLoadPresets}
          >
            <Sparkles size={15} />
            تعبئة أمثلة
          </button>
        </div>

        <div className="wizard-steps" aria-label="تقدم الإعداد">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className={`wizard-step-bar ${idx <= step ? 'done' : ''}`} />
          ))}
        </div>

        {step === 1 && (
          <div className="card stack-md">
            <div>
              <h2 className="section-title">دخلك الشهري ويوم القبض</h2>
              <p className="section-subtitle">
                كل بياناتك تُحفظ محلياً على جهازك فقط، ولا يوجد تسجيل دخول.
              </p>
            </div>

            <div className="grid-2 stack-sm">
              <div className="field">
                <label htmlFor="wiz-salary">الراتب الأساسي (ج.م)</label>
                <div className="input-with-unit">
                  <input
                    id="wiz-salary"
                    className="input num"
                    inputMode="decimal"
                    placeholder="مثال: 15000"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                  />
                  <span className="input-unit">ج.م</span>
                </div>
              </div>
              <div className="field">
                <label htmlFor="wiz-payday">يوم القبض من كل شهر</label>
                <input
                  id="wiz-payday"
                  className="input num"
                  type="number"
                  min={1}
                  max={31}
                  value={payday}
                  onChange={(e) => setPayday(e.target.value)}
                />
              </div>
            </div>

            <div className="stack-sm">
              <div className="row-between">
                <span className="text-sm fw-600">دخل إضافي (اختياري)</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setExtras((prev) => [...prev, { id: createId('ex'), title: '', amount: '' }])
                  }
                >
                  <Plus size={15} />
                  إضافة مصدر دخل
                </button>
              </div>
              {extras.map((ex) => (
                <div key={ex.id} className="row" style={{ gap: 8 }}>
                  <input
                    className="input"
                    placeholder="الوصف (مكافأة، عمل حر...)"
                    value={ex.title}
                    onChange={(e) =>
                      setExtras((prev) =>
                        prev.map((i) => (i.id === ex.id ? { ...i, title: e.target.value } : i)),
                      )
                    }
                  />
                  <input
                    className="input num"
                    style={{ width: 130 }}
                    inputMode="decimal"
                    placeholder="المبلغ"
                    value={ex.amount}
                    onChange={(e) =>
                      setExtras((prev) =>
                        prev.map((i) => (i.id === ex.id ? { ...i, amount: e.target.value } : i)),
                      )
                    }
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="حذف"
                    onClick={() => setExtras((prev) => prev.filter((i) => i.id !== ex.id))}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>

            <div className="banner banner-info">
              <div className="banner-body row-between">
                <span>إجمالي الدخل الشهري المتاح:</span>
                <strong className="num">{formatEGP(totalIncome)}</strong>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="card stack-md">
            <div className="row-between" style={{ flexWrap: 'wrap' }}>
              <div>
                <h2 className="section-title">الالتزامات الثابتة</h2>
                <p className="section-subtitle">تُخصم أولاً من الراتب (تجاهل أي بند قيمته صفر).</p>
              </div>
              <span className="chip chip-accent num">الإجمالي: {formatEGP(preview.step1)}</span>
            </div>

            <div className="list">
              {commitments.map((c) => (
                <div key={c.id} className="list-row">
                  <div className="list-row-main">
                    <div className="list-row-title">{c.name}</div>
                    <div className="list-row-meta">{c.category}</div>
                  </div>
                  <div className="row">
                    <input
                      className="inline-num-input num"
                      inputMode="decimal"
                      aria-label={`قيمة ${c.name}`}
                      value={c.amount === 0 ? '' : String(c.amount)}
                      placeholder="0"
                      onChange={(e) => {
                        const val = parseAmountInput(e.target.value);
                        setCommitments((prev) =>
                          prev.map((item) => (item.id === c.id ? { ...item, amount: val } : item)),
                        );
                      }}
                    />
                    <span className="text-xs text-muted">ج.م</span>
                    <button
                      type="button"
                      aria-label={`حذف ${c.name}`}
                      style={{ color: 'var(--text-muted)', padding: 4 }}
                      onClick={() => setCommitments((prev) => prev.filter((item) => item.id !== c.id))}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="card" style={{ padding: 12, background: 'var(--bg)' }}>
              <div className="text-xs fw-600 text-secondary" style={{ marginBottom: 8 }}>
                إضافة التزام آخر
              </div>
              <div className="grid-3 stack-sm">
                <input
                  className="input"
                  placeholder="اسم الالتزام"
                  value={newComName}
                  onChange={(e) => setNewComName(e.target.value)}
                />
                <select
                  className="select"
                  value={newComCat}
                  onChange={(e) => setNewComCat(e.target.value)}
                >
                  {COMMITMENT_GROUPS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <div className="row">
                  <input
                    className="input num"
                    inputMode="decimal"
                    placeholder="المبلغ"
                    value={newComAmount}
                    onChange={(e) => setNewComAmount(e.target.value)}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleAddCommitment}>
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="card stack-md">
            <div className="row-between" style={{ flexWrap: 'wrap' }}>
              <div>
                <h2 className="section-title">الأساسيات والاحتياجات الشهرية</h2>
                <p className="section-subtitle">
                  حدد الكمية والسعر التقديري والأولوية (أساسي / مهم / يمكن تأجيله).
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setNeeds(buildPresetNeeds());
                  pushToast('تمت إضافة أمثلة احتياجات والتزامات قابلة للتعديل.', 'info');
                }}
              >
                <Sparkles size={14} />
                تعبئة أمثلة احتياجات
              </button>
            </div>

            <div className="card" style={{ padding: 12, background: 'var(--bg)' }}>
              <div className="stack-sm">
                <div className="grid-2 stack-sm">
                  <input
                    id="wiz-need-name"
                    className="input"
                    placeholder="مثال: خضار وفاكهة، منظفات، أدوية..."
                    value={newNeedName}
                    onChange={(e) => setNewNeedName(e.target.value)}
                  />
                  <select
                    className="select"
                    value={newNeedGroup}
                    onChange={(e) => setNewNeedGroup(e.target.value)}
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
                    value={newNeedQty}
                    onChange={(e) => setNewNeedQty(e.target.value)}
                  />
                  <input
                    className="input"
                    placeholder="الوحدة (شهري/كيلو)"
                    value={newNeedUnit}
                    onChange={(e) => setNewNeedUnit(e.target.value)}
                  />
                  <input
                    className="input num"
                    inputMode="decimal"
                    placeholder="سعر الوحدة"
                    value={newNeedPrice}
                    onChange={(e) => setNewNeedPrice(e.target.value)}
                  />
                </div>
                <div className="row-between" style={{ flexWrap: 'wrap' }}>
                  <div className="segmented" style={{ flex: 1, minWidth: 220 }}>
                    {(['essential', 'important', 'can_wait'] as NeedPriority[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        className={newNeedPriority === p ? 'active' : ''}
                        onClick={() => setNewNeedPriority(p)}
                      >
                        {PRIORITY_LABELS[p]}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleAddNeed}>
                    <Plus size={15} />
                    إضافة بند
                  </button>
                </div>
              </div>
            </div>

            {needs.length === 0 ? (
              <div className="empty-state">
                <p>لا توجد احتياجات مضافة بعد. يمكنك الإضافة يدوياً أو الضغط على «تعبئة أمثلة» بالأعلى.</p>
              </div>
            ) : (
              <div className="list">
                {needs.map((n) => (
                  <div key={n.id} className="list-row">
                    <div className="list-row-main">
                      <div className="list-row-title">
                        <span>{n.name}</span>
                        <span
                          className={`chip ${
                            n.priority === 'essential'
                              ? 'chip-accent'
                              : n.priority === 'important'
                              ? 'chip-warn'
                              : 'chip-neutral'
                          }`}
                        >
                          {PRIORITY_LABELS[n.priority]}
                        </span>
                      </div>
                      <div className="list-row-meta">
                        {n.group} · {n.quantity} {n.unit} × {formatEGP(n.estimatedUnitPrice)}
                      </div>
                    </div>
                    <div className="row">
                      <strong className="list-row-amount num">
                        {formatEGP(getNeedEstimatedTotal(n))}
                      </strong>
                      <button
                        type="button"
                        aria-label={`حذف ${n.name}`}
                        style={{ color: 'var(--text-muted)', padding: 4 }}
                        onClick={() => setNeeds((prev) => prev.filter((item) => item.id !== n.id))}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="card stack-md">
            <div>
              <h2 className="section-title">الادخار وصندوق الطوارئ</h2>
              <p className="section-subtitle">
                يمكنك تعديل كل المبالغ والنسب لاحقاً من شاشة التوزيع أو الإعدادات.
              </p>
            </div>

            <div className="card" style={{ padding: 14, background: 'var(--bg)' }}>
              <div className="stack-sm">
                <div className="row-between">
                  <span className="fw-600 text-sm">هدف الادخار الشهري</span>
                  <div className="segmented" style={{ width: 150 }}>
                    <button
                      type="button"
                      className={savingsMode === 'percent' ? 'active' : ''}
                      onClick={() => setSavingsMode('percent')}
                    >
                      نسبة %
                    </button>
                    <button
                      type="button"
                      className={savingsMode === 'amount' ? 'active' : ''}
                      onClick={() => setSavingsMode('amount')}
                    >
                      مبلغ
                    </button>
                  </div>
                </div>
                <div className="input-with-unit">
                  <input
                    className="input num"
                    inputMode="decimal"
                    value={savingsValue}
                    onChange={(e) => setSavingsValue(e.target.value)}
                  />
                  <span className="input-unit">{savingsMode === 'percent' ? '%' : 'ج.م'}</span>
                </div>
                <div className="text-xs text-muted">
                  يعادل <strong className="num text-accent">{formatEGP(preview.step3)}</strong> شهرياً
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: 14, background: 'var(--bg)' }}>
              <div className="stack-sm">
                <div className="row-between">
                  <span className="fw-600 text-sm">صندوق الطوارئ (الافتراضي 5%)</span>
                  <div className="segmented" style={{ width: 150 }}>
                    <button
                      type="button"
                      className={emergencyMode === 'percent' ? 'active' : ''}
                      onClick={() => setEmergencyMode('percent')}
                    >
                      نسبة %
                    </button>
                    <button
                      type="button"
                      className={emergencyMode === 'amount' ? 'active' : ''}
                      onClick={() => setEmergencyMode('amount')}
                    >
                      مبلغ
                    </button>
                  </div>
                </div>
                <div className="input-with-unit">
                  <input
                    className="input num"
                    inputMode="decimal"
                    value={emergencyValue}
                    onChange={(e) => setEmergencyValue(e.target.value)}
                  />
                  <span className="input-unit">{emergencyMode === 'percent' ? '%' : 'ج.م'}</span>
                </div>
                <div className="text-xs text-muted">
                  يعادل <strong className="num text-info">{formatEGP(preview.step4)}</strong> شهرياً
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: 14 }}>
              <div className="fw-700 text-sm" style={{ marginBottom: 8 }}>
                معاينة ترتيب توزيع الراتب ({formatEGP(totalIncome)})
              </div>
              <div className="stack-xs text-sm">
                <div className="row-between"><span>١. الالتزامات الثابتة</span><strong className="num">{formatEGP(preview.step1)}</strong></div>
                <div className="row-between"><span>٢. الاحتياجات الأساسية</span><strong className="num">{formatEGP(preview.step2)}</strong></div>
                <div className="row-between"><span>٣. الادخار</span><strong className="num text-accent">{formatEGP(preview.step3)}</strong></div>
                <div className="row-between"><span>٤. صندوق الطوارئ</span><strong className="num text-info">{formatEGP(preview.step4)}</strong></div>
                <div className="row-between"><span>٥. مهم + إضافيات</span><strong className="num">{formatEGP(preview.step5Imp + preview.step5Cw)}</strong></div>
              </div>

              <div
                className={`banner ${preview.diff < 0 ? 'banner-danger' : 'banner-success'}`}
                style={{ marginTop: 12 }}
              >
                {preview.diff < 0 && <AlertTriangle size={18} />}
                <div className="banner-body row-between">
                  <span className="fw-600">
                    {preview.diff < 0 ? 'عجز متوقع (لن يتم حذف أي بند تلقائياً)' : 'فائض غير مخصص'}
                  </span>
                  <strong className="num">{formatEGP(Math.abs(preview.diff))}</strong>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="row-between">
          {step > 1 ? (
            <button type="button" className="btn btn-secondary" onClick={() => setStep((s) => s - 1)}>
              <ArrowRight size={17} />
              السابق
            </button>
          ) : (
            <div />
          )}

          {step < 4 ? (
            <button type="button" id="btn-wiz-next" className="btn btn-primary" onClick={handleNext}>
              التالي
              <ArrowLeft size={17} />
            </button>
          ) : (
            <button type="button" id="btn-wiz-finish" className="btn btn-primary" onClick={handleFinish}>
              <Check size={17} />
              اعتماد الميزانية والبدء
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
