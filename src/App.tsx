import { useEffect, useState } from 'react';
import { useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { SetupWizard } from './components/onboarding/SetupWizard';
import { HomePage } from './components/pages/HomePage';
import { AllocationPage } from './components/pages/AllocationPage';
import { ShoppingPage } from './components/pages/ShoppingPage';
import { SavingsPage } from './components/pages/SavingsPage';
import { ReportsPage } from './components/pages/ReportsPage';
import { QuickExpenseModal } from './components/common/QuickExpenseModal';
import { AlertsDrawer } from './components/common/AlertsDrawer';
import { SettingsModal } from './components/common/SettingsModal';
import { ToastContainer } from './components/common/ToastContainer';

export default function App() {
  const { loaded, settings, activeTab } = useApp();
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeTab, settings.onboardingCompleted]);

  if (!loaded) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 12,
          color: 'var(--text-secondary)',
        }}
      >
        <img
          src="./pwa-192x192.png"
          alt="ميزانيتي"
          style={{ width: 56, height: 56, borderRadius: 14 }}
        />
        <span className="fw-600">جارٍ تحميل ميزانيتي...</span>
      </div>
    );
  }

  return (
    <>
      {!settings.onboardingCompleted ? (
        <SetupWizard />
      ) : (
        <AppShell
          onOpenExpense={() => setExpenseOpen(true)}
          onOpenAlerts={() => setAlertsOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
        >
          {activeTab === 'home' && <HomePage onOpenExpense={() => setExpenseOpen(true)} />}
          {activeTab === 'allocation' && <AllocationPage />}
          {activeTab === 'shopping' && <ShoppingPage />}
          {activeTab === 'savings' && <SavingsPage />}
          {activeTab === 'reports' && <ReportsPage />}
        </AppShell>
      )}

      <QuickExpenseModal open={expenseOpen} onClose={() => setExpenseOpen(false)} />
      <AlertsDrawer open={alertsOpen} onClose={() => setAlertsOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ToastContainer />
    </>
  );
}
