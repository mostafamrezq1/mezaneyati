import React, { useMemo, useState } from 'react';
import { Check, Plus, RefreshCw, ShoppingCart, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { NeedPriority } from '../../types';
import {
  formatEGP,
  NEED_GROUPS,
  parseAmountInput,
  PRIORITY_LABELS,
  roundMoney,
} from '../../utils/format';

export const ShoppingPage: React.FC = () => {
  const {
    plan,
    shoppingItems,
    addShoppingItem,
    toggleShoppingItem,
    updateShoppingActualPrice,
    deleteShoppingItem,
    syncNeedsToShopping,
  } = useApp();

  const [filter, setFilter] = useState<'all' | 'pending' | 'done'>('all');
  const [name, setName] = useState('');
  const [group, setGroup] = useState('طعام');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('وحدة');
  const [estPrice, setEstPrice] = useState('');
  const [priority, setPriority] = useState<NeedPriority>('essential');

  const cycleItems = useMemo(
    () => shoppingItems.filter((s) => s.cycleId === plan.cycle.id),
    [shoppingItems, plan.cycle.id],
  );

  const visibleItems = useMemo(() => {
    if (filter === 'pending') return cycleItems.filter((i) => !i.checked);
    if (filter === 'done') return cycleItems.filter((i) => i.checked);
    return cycleItems;
  }, [cycleItems, filter]);

  const stats = useMemo(() => {
    const estAll = roundMoney(cycleItems.reduce((s, i) => s + i.estimatedPrice, 0));
    const checked = cycleItems.filter((i) => i.checked);
    const estChecked = roundMoney(checked.reduce((s, i) => s + i.estimatedPrice, 0));
    const actualChecked = roundMoney(
      checked.reduce((s, i) => s + (i.actualPrice ?? i.estimatedPrice), 0),
    );
    const diff = roundMoney(actualChecked - estChecked);
    return { totalCount: cycleItems.length, doneCount: checked.length, estAll, estChecked, actualChecked, diff };
  }, [cycleItems]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addShoppingItem({
      name: name.trim(),
      group,
      quantity: Math.max(1, parseAmountInput(qty) || 1),
      unit: unit.trim() || 'وحدة',
      estimatedPrice: parseAmountInput(estPrice),
      priority,
    });
    setName('');
    setQty('1');
    setEstPrice('');
  };

  return (
    <div className="stack-md">
      {/* Summary Stats */}
      <div className="grid-3">
        <div className="stat-card">
          <span className="stat-label">تم شراؤه</span>
          <strong className="stat-value num">
            {stats.doneCount}/{stats.totalCount}
          </strong>
          <span className="stat-meta">عنصر</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">المدفوع فعلياً</span>
          <strong className="stat-value num">{formatEGP(stats.actualChecked)}</strong>
          <span className="stat-meta">من تقديري {formatEGP(stats.estChecked)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">الفارق</span>
          <strong
            className={`stat-value num ${
              stats.diff > 0 ? 'text-danger' : stats.diff < 0 ? 'text-accent' : ''
            }`}
          >
            {stats.diff > 0
              ? `+${formatEGP(stats.diff)}`
              : stats.diff < 0
              ? `-${formatEGP(Math.abs(stats.diff))}`
              : '0 ج.م'}
          </strong>
          <span className="stat-meta">
            {stats.diff > 0 ? 'زيادة عن التقدير' : stats.diff < 0 ? 'توفير ممتاز' : 'مطابق للتقدير'}
          </span>
        </div>
      </div>

      {/* Add item form */}
      <form className="card stack-sm" onSubmit={handleAdd}>
        <div className="row-between">
          <h2 className="section-title">
            <ShoppingCart size={18} className="text-accent" />
            إضافة عنصر لقائمة التسوق
          </h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={syncNeedsToShopping}
          >
            <RefreshCw size={14} />
            مزامنة الاحتياجات
          </button>
        </div>

        <div className="grid-2 stack-sm">
          <input
            className="input"
            placeholder="اسم الصنف"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <select
            className="select"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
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
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          <input
            className="input"
            placeholder="الوحدة"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          />
          <input
            className="input num"
            inputMode="decimal"
            placeholder="السعر التقديري"
            value={estPrice}
            onChange={(e) => setEstPrice(e.target.value)}
          />
        </div>

        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div className="segmented" style={{ flex: 1, minWidth: 210 }}>
            {(['essential', 'important', 'can_wait'] as NeedPriority[]).map((p) => (
              <button
                key={p}
                type="button"
                className={priority === p ? 'active' : ''}
                onClick={() => setPriority(p)}
              >
                {PRIORITY_LABELS[p]}
              </button>
            ))}
          </div>
          <button type="submit" className="btn btn-primary btn-sm">
            <Plus size={15} />
            إضافة
          </button>
        </div>
      </form>

      {/* Filter Tabs */}
      <div className="segmented">
        <button
          type="button"
          className={filter === 'all' ? 'active' : ''}
          onClick={() => setFilter('all')}
        >
          الكل ({cycleItems.length})
        </button>
        <button
          type="button"
          className={filter === 'pending' ? 'active' : ''}
          onClick={() => setFilter('pending')}
        >
          متبقي ({stats.totalCount - stats.doneCount})
        </button>
        <button
          type="button"
          className={filter === 'done' ? 'active' : ''}
          onClick={() => setFilter('done')}
        >
          تم الشراء ({stats.doneCount})
        </button>
      </div>

      {/* Shopping Items */}
      <section className="card">
        {visibleItems.length === 0 ? (
          <div className="empty-state">
            <ShoppingCart size={32} className="text-muted" />
            <strong>لا توجد عناصر في هذا العرض</strong>
            <p>يمكنك إضافة عنصر جديد بالأعلى أو مزامنة احتياجاتك الشهرية.</p>
          </div>
        ) : (
          <div className="list">
            {visibleItems.map((item) => {
              const actual = item.actualPrice ?? item.estimatedPrice;
              const diff = roundMoney(actual - item.estimatedPrice);
              return (
                <div
                  key={item.id}
                  className="list-row"
                  style={{ flexWrap: 'wrap', opacity: item.checked ? 0.86 : 1 }}
                >
                  <button
                    type="button"
                    id={`shop-check-${item.id}`}
                    className={`checkbox-btn ${item.checked ? 'checked' : ''}`}
                    aria-label={item.checked ? `إلغاء شراء ${item.name}` : `تحديد شراء ${item.name}`}
                    onClick={() => toggleShoppingItem(item.id, !item.checked, actual)}
                  >
                    {item.checked && <Check size={14} strokeWidth={3} />}
                  </button>

                  <div className="list-row-main">
                    <div className="list-row-title">
                      <span className={item.checked ? 'strike' : ''}>{item.name}</span>
                      <span
                        className={`chip ${
                          item.priority === 'essential'
                            ? 'chip-accent'
                            : item.priority === 'important'
                            ? 'chip-warn'
                            : 'chip-neutral'
                        }`}
                      >
                        {PRIORITY_LABELS[item.priority]}
                      </span>
                    </div>
                    <div className="list-row-meta">
                      {item.quantity} {item.unit} · تقديري: {formatEGP(item.estimatedPrice)}
                      {item.checked && diff !== 0 && (
                        <span className={diff > 0 ? ' text-danger fw-600' : ' text-accent fw-600'}>
                          {' '}· {diff > 0 ? `زيادة ${formatEGP(diff)}` : `توفير ${formatEGP(Math.abs(diff))}`}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="row" style={{ gap: 6 }}>
                    <div className="stack-xs" style={{ alignItems: 'center', gap: 2 }}>
                      <span className="text-xs text-muted">الفعلي</span>
                      <input
                        className="inline-num-input num"
                        inputMode="decimal"
                        aria-label={`السعر الفعلي لـ ${item.name}`}
                        value={
                          typeof item.actualPrice === 'number'
                            ? String(item.actualPrice)
                            : String(item.estimatedPrice)
                        }
                        onChange={(e) =>
                          updateShoppingActualPrice(item.id, parseAmountInput(e.target.value))
                        }
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`حذف ${item.name}`}
                      style={{ color: 'var(--text-muted)', padding: 4 }}
                      onClick={() => deleteShoppingItem(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="row-between text-xs text-muted" style={{ marginTop: 12 }}>
          <span>عند تعليم أي عنصر كـ «تم الشراء» يُسجّل السعر الفعلي تلقائياً في المصروفات دون تكرار.</span>
          <strong className="num">التقديري الكلي: {formatEGP(stats.estAll)}</strong>
        </div>
      </section>
    </div>
  );
};
