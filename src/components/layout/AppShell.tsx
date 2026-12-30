import React from 'react';
import {
  BarChart3,
  Bell,
  Home,
  Layers,
  Moon,
  PiggyBank,
  Plus,
  Settings,
  ShoppingCart,
  Sun,
} from 'lucide-react';
import { type AppTab, useApp } from '../../context/AppContext';

interface AppShellProps {
  children: React.ReactNode;
  onOpenExpense: () => void;
  onOpenAlerts: () => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
  { id: 'home', label: 'الرئيسية', icon: <Home size={20} /> },
  { id: 'allocation', label: 'التوزيع', icon: <Layers size={20} /> },
  { id: 'shopping', label: 'التسوق', icon: <ShoppingCart size={20} /> },
  { id: 'savings', label: 'الادخار', icon: <PiggyBank size={20} /> },
  { id: 'reports', label: 'التقارير', icon: <BarChart3 size={20} /> },
];

export const AppShell: React.FC<AppShellProps> = ({
  children,
  onOpenExpense,
  onOpenAlerts,
  onOpenSettings,
}) => {
  const { activeTab, setActiveTab, settings, toggleTheme, unreadAlertsCount, plan } = useApp();
  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-mark">
              <img src="./pwa-192x192.png" alt="ميزانيتي" />
            </div>
            <div className="brand-text">
              <h1>ميزانيتي</h1>
              <span>دورة {plan.cycle.label} · متبقي {plan.cycle.remainingDays} يوم</span>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              id="btn-alerts"
              className="icon-btn"
              aria-label="التنبيهات"
              onClick={onOpenAlerts}
            >
              <Bell size={18} />
              {unreadAlertsCount > 0 && <span className="badge-dot">{unreadAlertsCount}</span>}
            </button>
            <button
              type="button"
              id="btn-theme-toggle"
              className="icon-btn"
              aria-label={isDark ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
              onClick={toggleTheme}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              type="button"
              id="btn-settings"
              className="icon-btn"
              aria-label="الإعدادات"
              onClick={onOpenSettings}
            >
              <Settings size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">{children}</main>

      <button
        type="button"
        id="fab-add-expense"
        className="fab"
        onClick={onOpenExpense}
      >
        <Plus size={19} strokeWidth={2.5} />
        <span>مصروف</span>
      </button>

      <nav className="bottom-nav" aria-label="التنقل الرئيسي">
        <div className="bottom-nav-inner">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              id={`nav-${item.id}`}
              className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
              aria-current={activeTab === item.id ? 'page' : undefined}
              onClick={() => setActiveTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
};
