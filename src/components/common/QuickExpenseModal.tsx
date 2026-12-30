import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ExpenseCategory } from '../../types';
import {
  CATEGORY_LABELS,
  COMMITMENT_GROUPS,
  formatEGP,
  NEED_GROUPS,
  parseAmountInput,
  todayStr,
} from '../../utils/format';
import { Modal } from './Modal';

interface QuickExpenseModalProps {
  open: boolean;
  onClose: () => void;
}

const CAT_OPTIONS: Array<{ key: ExpenseCategory; hint: string }> = [
  { key: 'essential', hint: 'طعام، منظفات، أدوية' },
  { key: 'important', hint: 'احتياجات مهمة' },
  { key: 'commitment', hint: 'فواتير، إيجار، مواصلات' },
  { key: 'can_wait', hint: 'إضافيات أو ترفيه' },
  { key: 'other', hint: 'مصروفات أخرى' },
];

export const QuickExpenseModal: React.FC<QuickExpenseModalProps> = ({ open, onClose }) => {
  const { plan, addExpense, pushToast } = useApp();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('essential');
  const [group, setGroup] = useState('طعام');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayStr());
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setAmount('');
    setCategory('essential');
    setGroup('طعام');
    setTitle('');
    setDate(todayStr());
    setTimeout(() => amountRef.current?.focus(), 80);
  }, [open]);

  const groupChoices = category === 'commitment' ? COMMITMENT_GROUPS : NEED_GROUPS;

  useEffect(() => {
    if (!groupChoices.includes(group)) {
      setGroup(groupChoices[0]);
    }
  }, [category, group, groupChoices]);

  const parsedAmount = parseAmountInput(amount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedAmount <= 0) {
      pushToast('من فضلك أدخل مبلغ المصروف أولاً.', 'warning');
      return;
    }

    await addExpense({
      title: title.trim() || group || CATEGORY_LABELS[category],
      amount: parsedAmount,
      category,
      group,
      date,
    });

    pushToast(`تم تسجيل ${formatEGP(parsedAmount)} في «${CATEGORY_LABELS[category]}».`, 'success');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="تسجيل مصروف سريع"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            إلغاء
          </button>
          <button
            type="submit"
            form="quick-expense-form"
            id="btn-save-expense"
            className="btn btn-primary"
            disabled={parsedAmount <= 0}
          >
            <Check size={17} />
            حفظ المصروف
          </button>
        </>
      }
    >
      {/* 2-step flow: Step 1 enter amount & choose category, Step 2 tap Save */}
      <form id="quick-expense-form" className="stack-md" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="exp-amount">١. المبلغ (ج.م)</label>
          <div className="input-with-unit">
            <input
              ref={amountRef}
              id="exp-amount"
              className="input input-lg num"
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <span className="input-unit">ج.م</span>
          </div>
          <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 4 }}>
            {[50, 100, 200, 500].map((quick) => (
              <button
                key={quick}
                type="button"
                className="chip chip-neutral"
                style={{ cursor: 'pointer', height: 28, paddingInline: 12 }}
                onClick={() => setAmount(String(parsedAmount + quick))}
              >
                +{quick}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>اختر الفئة</label>
          <div className="cat-pill-grid">
            {CAT_OPTIONS.map((opt) => {
              const summary = plan.categories.find((c) => c.key === opt.key);
              const active = category === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  id={`exp-cat-${opt.key}`}
                  className={`cat-pill ${active ? 'active' : ''}`}
                  onClick={() => setCategory(opt.key)}
                >
                  <strong>{CATEGORY_LABELS[opt.key]}</strong>
                  <span>
                    {summary ? `متبقي ${formatEGP(summary.remaining)}` : opt.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <details style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          <summary className="text-sm fw-600 text-secondary" style={{ cursor: 'pointer' }}>
            تفاصيل اختيارية (البند، الملاحظة، التاريخ)
          </summary>
          <div className="stack-sm" style={{ marginTop: 10 }}>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="exp-group">البند الفرعي</label>
                <select
                  id="exp-group"
                  className="select"
                  value={group}
                  onChange={(e) => setGroup(e.target.value)}
                >
                  {groupChoices.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="exp-date">التاريخ</label>
                <input
                  id="exp-date"
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="exp-title">وصف مختصر</label>
              <input
                id="exp-title"
                className="input"
                placeholder="مثال: مشتريات السوبرماركت"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
          </div>
        </details>
      </form>
    </Modal>
  );
};
