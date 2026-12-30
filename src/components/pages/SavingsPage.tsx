import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lightbulb,
  PiggyBank,
  Plus,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  calculateGoalMonthlyAmount,
  generateSavingTips,
} from '../../utils/calculations';
import {
  createId,
  formatEGP,
  formatPercent,
  parseAmountInput,
  roundMoney,
} from '../../utils/format';
import { Modal } from '../common/Modal';

export const SavingsPage: React.FC = () => {
  const {
    settings,
    plan,
    expenses,
    shoppingItems,
    savingsGoals,
    upsertSavingsGoal,
    deleteSavingsGoal,
    contributeToGoal,
    closeCycleWithSurplus,
    pushToast,
  } = useApp();

  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [goalMonths, setGoalMonths] = useState('6');

  const [surplusModalOpen, setSurplusModalOpen] = useState(false);
  const [toSavingsAmount, setToSavingsAmount] = useState('0');
  const [toEmergencyAmount, setToEmergencyAmount] = useState('0');
  const [selectedGoalId, setSelectedGoalId] = useState<string>('');

  const [contribGoalId, setContribGoalId] = useState<string | null>(null);
  const [contribAmount, setContribAmount] = useState('');

  const tips = useMemo(
    () => generateSavingTips({ plan, expenses, shoppingItems, goals: savingsGoals }),
    [plan, expenses, shoppingItems, savingsGoals],
  );

  const totalMonthlyRequired = useMemo(
    () =>
      roundMoney(
        savingsGoals.reduce((sum, g) => sum + calculateGoalMonthlyAmount(g).monthlyRequired, 0),
      ),
    [savingsGoals],
  );

  const totalSavedInGoals = useMemo(
    () => roundMoney(savingsGoals.reduce((sum, g) => sum + g.savedAmount, 0)),
    [savingsGoals],
  );

  const openSurplusModal = () => {
    const positiveSurplus = Math.max(0, roundMoney(plan.actualSurplus));
    setToSavingsAmount(String(positiveSurplus));
    setToEmergencyAmount('0');
    setSelectedGoalId(savingsGoals[0]?.id || '');
    setSurplusModalOpen(true);
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseAmountInput(goalTarget);
    const months = Math.max(1, Math.round(parseAmountInput(goalMonths) || 1));
    if (!goalName.trim() || target <= 0) {
      pushToast('أدخل اسم الهدف والمبلغ المستهدف.', 'warning');
      return;
    }

    await upsertSavingsGoal({
      id: createId('goal'),
      name: goalName.trim(),
      targetAmount: target,
      savedAmount: parseAmountInput(goalSaved),
      months,
      createdAt: new Date().toISOString(),
    });
    setGoalName('');
    setGoalTarget('');
    setGoalSaved('');
    setGoalMonths('6');
    pushToast('تمت إضافة هدف الادخار وحساب القسط الشهري المطلوب.', 'success');
  };

  const handleApproveSurplus = async () => {
    const sAmt = parseAmountInput(toSavingsAmount);
    const eAmt = parseAmountInput(toEmergencyAmount);
    const maxSurplus = Math.max(0, plan.actualSurplus);
    if (sAmt + eAmt > maxSurplus + 0.01) {
      pushToast(`إجمالي الترحيل لا يجب أن يتجاوز الفائض (${formatEGP(maxSurplus)}).`, 'warning');
      return;
    }
    await closeCycleWithSurplus({
      moveToGoalId: selectedGoalId || undefined,
      amountToSavings: sAmt,
      amountToEmergency: eAmt,
      approved: true,
    });
    setSurplusModalOpen(false);
  };

  return (
    <div className="stack-md">
      {/* Top Overview Cards */}
      <div className="grid-2">
        <div className="stat-card">
          <span className="stat-label row" style={{ gap: 5 }}>
            <PiggyBank size={14} className="text-accent" />
            ادخار الشهر المخطط
          </span>
          <strong className="stat-value num text-accent">{formatEGP(plan.step3Savings)}</strong>
          <span className="stat-meta">إجمالي أهدافك: {formatEGP(totalSavedInGoals)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label row" style={{ gap: 5 }}>
            <ShieldCheck size={14} className="text-info" />
            صندوق الطوارئ
          </span>
          <strong className="stat-value num text-info">
            {formatEGP(settings.emergencyBalance + plan.step4Emergency)}
          </strong>
          <span className="stat-meta">مساهمة الشهر: {formatEGP(plan.step4Emergency)}</span>
        </div>
      </div>

      {/* Month-end surplus approval card */}
      <section className="card" style={{ borderColor: plan.actualSurplus > 0 ? 'var(--accent)' : 'var(--border)' }}>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 className="section-title">فائض نهاية الشهر</h2>
            <p className="section-subtitle">
              لا يُرحّل أي فائض إلى الادخار إلا بعد موافقتك الصريحة.
            </p>
          </div>
          <strong
            className={`num ${plan.actualSurplus >= 0 ? 'text-accent' : 'text-danger'}`}
            style={{ fontSize: 22 }}
          >
            {plan.actualSurplus >= 0
              ? formatEGP(plan.actualSurplus)
              : `عجز ${formatEGP(Math.abs(plan.actualSurplus))}`}
          </strong>
        </div>

        <div className="row-between" style={{ marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
          <span className="text-xs text-muted">
            (الدخل − المنصرف الفعلي − الادخار المخطط − الطوارئ المخطط)
          </span>
          <button
            type="button"
            id="btn-open-surplus"
            className="btn btn-primary btn-sm"
            onClick={openSurplusModal}
          >
            <CheckCircle2 size={15} />
            مراجعة وإغلاق الشهر
          </button>
        </div>
      </section>

      {/* Savings Goals */}
      <section className="card stack-md">
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="section-title">
              <Target size={18} className="text-accent" />
              أهداف الادخار
            </h2>
            <p className="section-subtitle">
              المطلوب شهرياً لجميع الأهداف:{' '}
              <strong className="num text-accent">{formatEGP(totalMonthlyRequired)}</strong>
            </p>
          </div>
        </div>

        <form className="card" style={{ padding: 12, background: 'var(--bg)' }} onSubmit={handleAddGoal}>
          <div className="stack-sm">
            <div className="grid-2 stack-sm">
              <input
                id="goal-name"
                className="input"
                placeholder="اسم الهدف (مثال: تجديد جهاز، سفر، تعليم...)"
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
              />
              <input
                id="goal-target"
                className="input num"
                inputMode="decimal"
                placeholder="المبلغ المستهدف (ج.م)"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
              />
            </div>
            <div className="grid-3">
              <input
                className="input num"
                inputMode="decimal"
                placeholder="مدخر حالياً"
                value={goalSaved}
                onChange={(e) => setGoalSaved(e.target.value)}
              />
              <div className="input-with-unit">
                <input
                  id="goal-months"
                  className="input num"
                  type="number"
                  min={1}
                  placeholder="المدة"
                  value={goalMonths}
                  onChange={(e) => setGoalMonths(e.target.value)}
                />
                <span className="input-unit">شهر</span>
              </div>
              <button type="submit" id="btn-add-goal" className="btn btn-primary">
                <Plus size={16} />
                إضافة هدف
              </button>
            </div>
          </div>
        </form>

        {savingsGoals.length === 0 ? (
          <div className="empty-state">
            <Target size={32} className="text-muted" />
            <strong>لم تضف أهداف ادخار بعد</strong>
            <p>أضف هدفاً وحدد المدة بالأشهر وسيحسب التطبيق المبلغ الشهري المطلوب تلقائياً.</p>
          </div>
        ) : (
          <div className="stack-sm">
            {savingsGoals.map((goal) => {
              const info = calculateGoalMonthlyAmount(goal);
              return (
                <div key={goal.id} className="card" style={{ padding: 14, background: 'var(--bg)' }}>
                  <div className="row-between">
                    <div>
                      <div className="fw-700 row" style={{ gap: 6 }}>
                        <span>{goal.name}</span>
                        {info.isCompleted && <span className="chip chip-accent">مكتمل</span>}
                      </div>
                      <div className="text-xs text-muted">
                        المدة: {goal.months} شهر · متبقي {formatEGP(info.remaining)}
                      </div>
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setContribGoalId(goal.id);
                          setContribAmount(String(info.monthlyRequired));
                        }}
                      >
                        + إيداع
                      </button>
                      <button
                        type="button"
                        aria-label={`حذف ${goal.name}`}
                        style={{ color: 'var(--text-muted)', padding: 4 }}
                        onClick={() => deleteSavingsGoal(goal.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="progress-track" style={{ marginBlock: 10 }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${info.progressPercent}%` }}
                    />
                  </div>

                  <div className="row-between text-xs">
                    <span>
                      مدخر: <strong className="num">{formatEGP(goal.savedAmount)}</strong> من{' '}
                      <strong className="num">{formatEGP(goal.targetAmount)}</strong> ({formatPercent(info.progressPercent)})
                    </span>
                    <span className="chip chip-accent num">
                      المطلوب شهرياً: {formatEGP(info.monthlyRequired)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Dynamic Saving Tips */}
      <section className="card stack-sm">
        <h2 className="section-title">
          <Lightbulb size={18} className="text-warn" />
          نصائح توفير مبنية على صرفك الفعلي
        </h2>
        <div className="stack-sm">
          {tips.map((tip) => (
            <div
              key={tip.id}
              className={`banner ${
                tip.tone === 'positive'
                  ? 'banner-success'
                  : tip.tone === 'warning'
                  ? 'banner-warn'
                  : 'banner-info'
              }`}
            >
              <div className="banner-body">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                  <div className="banner-title">{tip.title}</div>
                  {tip.impact && <span className="chip chip-neutral num">{tip.impact}</span>}
                </div>
                <p className="text-xs text-secondary">{tip.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Contribute to goal modal */}
      <Modal
        open={Boolean(contribGoalId)}
        onClose={() => setContribGoalId(null)}
        title="إضافة دفعة لهدف الادخار"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setContribGoalId(null)}>
              إلغاء
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                const amt = parseAmountInput(contribAmount);
                if (contribGoalId && amt > 0) {
                  await contributeToGoal(contribGoalId, amt);
                }
                setContribGoalId(null);
              }}
            >
              تأكيد الإضافة
            </button>
          </>
        }
      >
        <div className="field">
          <label htmlFor="contrib-amount">المبلغ المضاف (ج.م)</label>
          <input
            id="contrib-amount"
            className="input input-lg num"
            inputMode="decimal"
            value={contribAmount}
            onChange={(e) => setContribAmount(e.target.value)}
          />
        </div>
      </Modal>

      {/* Month-end surplus approval modal */}
      <Modal
        open={surplusModalOpen}
        onClose={() => setSurplusModalOpen(false)}
        title={`مراجعة وإغلاق دورة ${plan.cycle.label}`}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={async () => {
                await closeCycleWithSurplus({
                  amountToSavings: 0,
                  amountToEmergency: 0,
                  approved: false,
                });
                setSurplusModalOpen(false);
              }}
            >
              حفظ دون ترحيل
            </button>
            <button
              type="button"
              id="btn-approve-surplus"
              className="btn btn-primary"
              onClick={handleApproveSurplus}
            >
              موافقة وترحيل الفائض
            </button>
          </>
        }
      >
        <div className="banner banner-info">
          <div className="banner-body row-between">
            <span className="fw-600">الفائض الصافي المتاح للترحيل:</span>
            <strong className="num">{formatEGP(Math.max(0, plan.actualSurplus))}</strong>
          </div>
        </div>

        <div className="field">
          <label htmlFor="surplus-savings">ترحيل إلى الادخار (ج.م)</label>
          <input
            id="surplus-savings"
            className="input num"
            inputMode="decimal"
            value={toSavingsAmount}
            onChange={(e) => setToSavingsAmount(e.target.value)}
          />
        </div>

        {savingsGoals.length > 0 && (
          <div className="field">
            <label htmlFor="surplus-goal">توجيه مبلغ الادخار إلى الهدف:</label>
            <select
              id="surplus-goal"
              className="select"
              value={selectedGoalId}
              onChange={(e) => setSelectedGoalId(e.target.value)}
            >
              {savingsGoals.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label htmlFor="surplus-emergency">ترحيل إلى صندوق الطوارئ (ج.م)</label>
          <input
            id="surplus-emergency"
            className="input num"
            inputMode="decimal"
            value={toEmergencyAmount}
            onChange={(e) => setToEmergencyAmount(e.target.value)}
          />
        </div>

        <p className="text-xs text-muted">
          سيتم أيضاً أرشفة ملخص هذا الشهر للمقارنة مع الشهور القادمة في صفحة التقارير.
        </p>
      </Modal>
    </div>
  );
};
