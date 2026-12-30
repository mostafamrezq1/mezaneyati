import React from 'react';
import { AlertTriangle, Bell, Check, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatEGP } from '../../utils/format';
import { Modal } from './Modal';

interface AlertsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const AlertsDrawer: React.FC<AlertsDrawerProps> = ({ open, onClose }) => {
  const {
    alerts,
    plan,
    dismissAlert,
    dismissAllAlerts,
    settings,
    requestNotificationPermission,
  } = useApp();

  const cycleAlerts = alerts.filter((a) => a.cycleId === plan.cycle.id);
  const unreadCount = cycleAlerts.filter((a) => !a.dismissed).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="مركز التنبيهات"
      footer={
        unreadCount > 0 ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={dismissAllAlerts}>
            <Check size={15} />
            تحديد الكل كمقروء
          </button>
        ) : undefined
      }
    >
      <div className="list-row" style={{ background: 'var(--bg-subtle)' }}>
        <div className="list-row-main">
          <div className="list-row-title">
            <Bell size={16} className="text-accent" />
            <span>إشعارات المتصفح عند 80% و100%</span>
          </div>
          <div className="list-row-meta">
            {settings.notificationsEnabled
              ? 'مفعّلة — ستصلك إشعارات عند الاقتراب أو التجاوز'
              : 'التنبيهات تظهر داخل التطبيق دائماً؛ يمكنك تفعيل إشعارات الجهاز أيضاً.'}
          </div>
        </div>
        {!settings.notificationsEnabled && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={requestNotificationPermission}
          >
            تفعيل
          </button>
        )}
      </div>

      {cycleAlerts.length === 0 ? (
        <div className="empty-state">
          <Check size={34} className="text-accent" />
          <strong>ممتاز! لا توجد تنبيهات حالياً</strong>
          <p>سيتم تنبيهك تلقائياً فور وصول أي فئة إلى 80% أو 100% من ميزانيتها.</p>
        </div>
      ) : (
        <div className="list">
          {cycleAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`banner ${alert.level === 100 ? 'banner-danger' : 'banner-warn'}`}
              style={{ opacity: alert.dismissed ? 0.6 : 1 }}
            >
              {alert.level === 100 ? <XCircle size={20} /> : <AlertTriangle size={20} />}
              <div className="banner-body">
                <div className="banner-title">
                  {alert.level === 100
                    ? `تجاوز ميزانية «${alert.categoryLabel}»`
                    : `اقتربت من حد «${alert.categoryLabel}» (${Math.round(alert.percentUsed)}%)`}
                </div>
                <div className="text-xs text-secondary">
                  تم صرف <span className="num fw-700">{formatEGP(alert.spent)}</span> من أصل{' '}
                  <span className="num fw-700">{formatEGP(alert.budget)}</span>
                </div>
              </div>
              {!alert.dismissed && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => dismissAlert(alert.id)}
                >
                  تم
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};
