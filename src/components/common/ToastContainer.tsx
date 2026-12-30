import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  const iconFor = (tone: string) => {
    if (tone === 'success') return <CheckCircle2 size={18} className="text-accent" />;
    if (tone === 'warning') return <AlertTriangle size={18} className="text-warn" />;
    if (tone === 'danger') return <XCircle size={18} className="text-danger" />;
    return <Info size={18} className="text-info" />;
  };

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`}>
          {iconFor(t.tone)}
          <span style={{ flex: 1 }}>{t.message}</span>
          <button
            type="button"
            aria-label="إغلاق التنبيه"
            onClick={() => dismissToast(t.id)}
            style={{ color: 'var(--text-muted)' }}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
};
