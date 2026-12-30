import React, { useEffect, useState } from 'react';
import { RefreshCcw, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AllocationMode, ThemeMode } from '../../types';
import { parseAmountInput } from '../../utils/format';
import { Modal } from './Modal';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const { settings, updateSettings, pushToast, resetEverything } = useApp();

  const [salary, setSalary] = useState(String(settings.salary));
  const [payday, setPayday] = useState(String(settings.payday));
  const [savingsMode, setSavingsMode] = useState<AllocationMode>(settings.savingsMode);
  const [savingsValue, setSavingsValue] = useState(String(settings.savingsValue));
  const [emergencyMode, setEmergencyMode] = useState<AllocationMode>(settings.emergencyMode);
  const [emergencyValue, setEmergencyValue] = useState(String(settings.emergencyValue));
  const [theme, setTheme] = useState<ThemeMode>(settings.theme);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSalary(String(settings.salary));
    setPayday(String(settings.payday));
    setSavingsMode(settings.savingsMode);
    setSavingsValue(String(settings.savingsValue));
    setEmergencyMode(settings.emergencyMode);
    setEmergencyValue(String(settings.emergencyValue));
    setTheme(settings.theme);
    setConfirmReset(false);
  }, [open, settings]);

  const handleSave = async () => {
    const safePayday = Math.min(31, Math.max(1, Math.round(parseAmountInput(payday) || 1)));
    await updateSettings({
      salary: parseAmountInput(salary),
      payday: safePayday,
      savingsMode,
      savingsValue: parseAmountInput(savingsValue),
      emergencyMode,
      emergencyValue: parseAmountInput(emergencyValue),
      theme,
    });
    pushToast('تم حفظ الإعدادات وتحديث الميزانية فوراً.', 'success');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="الإعدادات"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            إلغاء
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave}>
            حفظ التغييرات
          </button>
        </>
      }
    >
      <div className="field">
        <label>المظهر</label>
        <div className="segmented">
          {(
            [
              { id: 'dark', label: 'داكن' },
              { id: 'light', label: 'فاتح' },
              { id: 'system', label: 'النظام' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              className={theme === t.id ? 'active' : ''}
              onClick={() => setTheme(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="set-salary">الراتب الأساسي (ج.م)</label>
          <input
            id="set-salary"
            className="input"
            inputMode="decimal"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="set-payday">يوم القبض (1 - 31)</label>
          <input
            id="set-payday"
            className="input"
            type="number"
            min={1}
            max={31}
            value={payday}
            onChange={(e) => setPayday(e.target.value)}
          />
        </div>
      </div>

      <div className="card" style={{ padding: 14, background: 'var(--bg)' }}>
        <div className="stack-sm">
          <div className="row-between">
            <span className="fw-600 text-sm">هدف الادخار الشهري</span>
            <div className="segmented" style={{ width: 140 }}>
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
              className="input"
              inputMode="decimal"
              value={savingsValue}
              onChange={(e) => setSavingsValue(e.target.value)}
            />
            <span className="input-unit">{savingsMode === 'percent' ? '%' : 'ج.م'}</span>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 14, background: 'var(--bg)' }}>
        <div className="stack-sm">
          <div className="row-between">
            <span className="fw-600 text-sm">صندوق الطوارئ</span>
            <div className="segmented" style={{ width: 140 }}>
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
              className="input"
              inputMode="decimal"
              value={emergencyValue}
              onChange={(e) => setEmergencyValue(e.target.value)}
            />
            <span className="input-unit">{emergencyMode === 'percent' ? '%' : 'ج.م'}</span>
          </div>
        </div>
      </div>

      <div className="row-wrap" style={{ paddingTop: 6, borderTop: '1px solid var(--border)' }}>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={async () => {
            await updateSettings({ onboardingCompleted: false });
            onClose();
          }}
        >
          <RefreshCcw size={15} />
          إعادة فتح معالج الإعداد
        </button>

        {!confirmReset ? (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => setConfirmReset(true)}
          >
            <Trash2 size={15} />
            مسح كل البيانات
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={async () => {
              await resetEverything();
              onClose();
            }}
          >
            تأكيد المسح النهائي
          </button>
        )}
      </div>
    </Modal>
  );
};
