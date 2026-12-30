import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  BackupData,
  BudgetAlert,
  BudgetPlan,
  ExpenseCategory,
  ExpenseEntry,
  ExtraIncome,
  FixedCommitment,
  MonthlyNeed,
  MonthlySnapshot,
  NeedPriority,
  SavingsGoal,
  ShoppingItem,
  ThemeMode,
} from '../types';
import {
  clearAllData,
  createDefaultSettings,
  deleteRecord,
  loadAllData,
  putMany,
  putRecord,
  restoreBackup,
  saveSettings,
} from '../db';
import { calculateBudgetPlan, getCycleInfo, getNeedBudget } from '../utils/calculations';
import { createId, formatEGP, roundMoney, todayStr } from '../utils/format';

export type AppTab = 'home' | 'allocation' | 'shopping' | 'savings' | 'reports';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'warning' | 'danger' | 'info';
}

interface AppContextValue {
  loaded: boolean;
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  settings: AppSettings;
  extraIncomes: ExtraIncome[];
  commitments: FixedCommitment[];
  needs: MonthlyNeed[];
  expenses: ExpenseEntry[];
  shoppingItems: ShoppingItem[];
  savingsGoals: SavingsGoal[];
  snapshots: MonthlySnapshot[];
  alerts: BudgetAlert[];
  unreadAlertsCount: number;
  plan: BudgetPlan;
  toasts: ToastItem[];
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;

  // Settings & Setup
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  toggleTheme: () => Promise<void>;
  completeOnboarding: (payload: {
    salary: number;
    payday: number;
    extraIncomes: Array<{ title: string; amount: number }>;
    commitments: FixedCommitment[];
    needs: MonthlyNeed[];
    savingsMode: 'amount' | 'percent';
    savingsValue: number;
    emergencyMode: 'amount' | 'percent';
    emergencyValue: number;
  }) => Promise<void>;

  // Extra incomes
  addExtraIncome: (title: string, amount: number) => Promise<void>;
  deleteExtraIncome: (id: string) => Promise<void>;

  // Commitments
  upsertCommitment: (item: FixedCommitment) => Promise<void>;
  deleteCommitment: (id: string) => Promise<void>;
  toggleCommitmentPaid: (item: FixedCommitment) => Promise<void>;

  // Needs
  upsertNeed: (item: MonthlyNeed) => Promise<void>;
  deleteNeed: (id: string) => Promise<void>;
  setNeedPostponed: (id: string, postponed: boolean) => Promise<void>;
  syncNeedsToShopping: () => Promise<number>;

  // Expenses
  addExpense: (payload: {
    title: string;
    amount: number;
    category: ExpenseCategory;
    group: string;
    date?: string;
    note?: string;
    linkedCommitmentId?: string;
    linkedNeedId?: string;
    linkedShoppingItemId?: string;
  }) => Promise<ExpenseEntry>;
  deleteExpense: (id: string) => Promise<void>;

  // Shopping
  addShoppingItem: (payload: {
    name: string;
    group: string;
    quantity: number;
    unit: string;
    estimatedPrice: number;
    priority: NeedPriority;
  }) => Promise<void>;
  toggleShoppingItem: (id: string, checked: boolean, actualPrice?: number) => Promise<void>;
  updateShoppingActualPrice: (id: string, actualPrice: number) => Promise<void>;
  deleteShoppingItem: (id: string) => Promise<void>;

  // Savings Goals
  upsertSavingsGoal: (goal: SavingsGoal) => Promise<void>;
  deleteSavingsGoal: (id: string) => Promise<void>;
  contributeToGoal: (goalId: string, amount: number) => Promise<void>;

  // Month-end surplus approval
  closeCycleWithSurplus: (payload: {
    moveToGoalId?: string;
    amountToSavings: number;
    amountToEmergency: number;
    approved: boolean;
  }) => Promise<void>;

  // Alerts
  dismissAlert: (id: string) => Promise<void>;
  dismissAllAlerts: () => Promise<void>;
  requestNotificationPermission: () => Promise<boolean>;

  // Backup / Reset
  importFullBackup: (backup: BackupData) => Promise<void>;
  resetEverything: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loaded, setLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings());
  const [extraIncomes, setExtraIncomes] = useState<ExtraIncome[]>([]);
  const [commitments, setCommitments] = useState<FixedCommitment[]>([]);
  const [needs, setNeeds] = useState<MonthlyNeed[]>([]);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [snapshots, setSnapshots] = useState<MonthlySnapshot[]>([]);
  const [alerts, setAlerts] = useState<BudgetAlert[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const checkingAlertsRef = useRef(false);

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = createId('tst');
    setToasts((prev) => [{ id, message, tone }, ...prev.slice(0, 3)]);
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      toastTimersRef.current.delete(id);
    }, 4500);
    toastTimersRef.current.set(id, timer);
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) window.clearTimeout(timer);
    toastTimersRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Hydrate from IndexedDB on mount
  useEffect(() => {
    let active = true;
    loadAllData().then((data) => {
      if (!active) return;
      setSettings(data.settings);
      setExtraIncomes(data.extraIncomes);
      setCommitments(data.commitments);
      setNeeds(data.needs);
      setExpenses(data.expenses);
      setShoppingItems(data.shoppingItems);
      setSavingsGoals(data.savingsGoals);
      setSnapshots(data.snapshots);
      setAlerts(data.alerts);
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Apply theme attribute to document root
  useEffect(() => {
    const apply = (mode: ThemeMode) => {
      let resolved: 'light' | 'dark' = 'dark';
      if (mode === 'system') {
        resolved = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      } else {
        resolved = mode;
      }
      document.documentElement.setAttribute('data-theme', resolved);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', resolved === 'dark' ? '#0F1412' : '#0E7C66');
      }
    };
    apply(settings.theme);
  }, [settings.theme]);

  const plan = useMemo(
    () =>
      calculateBudgetPlan({
        settings,
        extraIncomes,
        commitments,
        needs,
        expenses,
      }),
    [settings, extraIncomes, commitments, needs, expenses],
  );

  // Sync 80% / 100% category alerts automatically
  useEffect(() => {
    if (!loaded || !settings.onboardingCompleted || checkingAlertsRef.current) return;

    const existingIds = new Set(alerts.map((a) => a.id));
    const newAlerts: BudgetAlert[] = [];

    for (const cat of plan.categories) {
      if (cat.planned <= 0) continue;
      if (cat.percentUsed >= 100) {
        const id = `${plan.cycle.id}:${cat.key}:100`;
        if (!existingIds.has(id)) {
          newAlerts.push({
            id,
            cycleId: plan.cycle.id,
            category: cat.key,
            categoryLabel: cat.label,
            level: 100,
            percentUsed: cat.percentUsed,
            spent: cat.spent,
            budget: cat.planned,
            dismissed: false,
            createdAt: new Date().toISOString(),
          });
        }
      } else if (cat.percentUsed >= 80) {
        const id = `${plan.cycle.id}:${cat.key}:80`;
        if (!existingIds.has(id)) {
          newAlerts.push({
            id,
            cycleId: plan.cycle.id,
            category: cat.key,
            categoryLabel: cat.label,
            level: 80,
            percentUsed: cat.percentUsed,
            spent: cat.spent,
            budget: cat.planned,
            dismissed: false,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    if (newAlerts.length > 0) {
      checkingAlertsRef.current = true;
      putMany('alerts', newAlerts).then(() => {
        setAlerts((prev) => [...newAlerts, ...prev]);
        for (const alert of newAlerts) {
          const msg =
            alert.level === 100
              ? `تجاوزت ميزانية «${alert.categoryLabel}» (${Math.round(alert.percentUsed)}%)!`
              : `تنبيه: وصلت إلى ${Math.round(alert.percentUsed)}% من ميزانية «${alert.categoryLabel}».`;
          pushToast(msg, alert.level === 100 ? 'danger' : 'warning');

          if (
            settings.notificationsEnabled &&
            typeof Notification !== 'undefined' &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification('ميزانيتي — تنبيه الميزانية', {
                body: `${msg} (${formatEGP(alert.spent)} من ${formatEGP(alert.budget)})`,
                icon: './pwa-192x192.png',
                dir: 'rtl',
                lang: 'ar',
              });
            } catch {
              // Silent fallback on restricted browsers
            }
          }
        }
        checkingAlertsRef.current = false;
      });
    }
  }, [loaded, settings.onboardingCompleted, settings.notificationsEnabled, plan.categories, plan.cycle.id, alerts, pushToast]);

  const unreadAlertsCount = useMemo(
    () => alerts.filter((a) => a.cycleId === plan.cycle.id && !a.dismissed).length,
    [alerts, plan.cycle.id],
  );

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next: AppSettings = { ...prev, ...patch, id: 'main', updatedAt: new Date().toISOString() };
      void saveSettings(next);
      return next;
    });
  }, []);

  const toggleTheme = useCallback(async () => {
    const current = document.documentElement.getAttribute('data-theme');
    const nextTheme: ThemeMode = current === 'dark' ? 'light' : 'dark';
    await updateSettings({ theme: nextTheme });
  }, [updateSettings]);

  const completeOnboarding: AppContextValue['completeOnboarding'] = useCallback(
    async (payload) => {
      const cycle = getCycleInfo(payload.payday);
      const nextSettings: AppSettings = {
        ...settings,
        onboardingCompleted: true,
        salary: roundMoney(payload.salary),
        payday: payload.payday,
        savingsMode: payload.savingsMode,
        savingsValue: roundMoney(payload.savingsValue),
        emergencyMode: payload.emergencyMode,
        emergencyValue: roundMoney(payload.emergencyValue),
        currentCycleId: cycle.id,
        updatedAt: new Date().toISOString(),
      };

      const extras: ExtraIncome[] = payload.extraIncomes
        .filter((e) => e.title.trim() && e.amount > 0)
        .map((e) => ({
          id: createId('inc'),
          cycleId: cycle.id,
          title: e.title.trim(),
          amount: roundMoney(e.amount),
          date: todayStr(),
        }));

      const shopping: ShoppingItem[] = payload.needs
        .filter((n) => !n.postponed)
        .map((n) => ({
          id: createId('shp'),
          cycleId: cycle.id,
          name: n.name,
          group: n.group,
          quantity: n.quantity,
          unit: n.unit,
          estimatedPrice: getNeedBudget(n),
          checked: false,
          priority: n.priority,
          linkedNeedId: n.id,
          createdAt: new Date().toISOString(),
        }));

      await saveSettings(nextSettings);
      await putMany('extraIncomes', extras);
      await putMany('commitments', payload.commitments);
      await putMany('needs', payload.needs);
      await putMany('shoppingItems', shopping);

      setSettings(nextSettings);
      setExtraIncomes((prev) => [...prev, ...extras]);
      setCommitments(payload.commitments);
      setNeeds(payload.needs);
      setShoppingItems((prev) => [...prev, ...shopping]);
      setActiveTab('home');
      pushToast('تم إعداد ميزانيتك بنجاح وحفظ البيانات على جهازك!', 'success');
    },
    [settings, pushToast],
  );

  const addExtraIncome = useCallback(
    async (title: string, amount: number) => {
      const entry: ExtraIncome = {
        id: createId('inc'),
        cycleId: plan.cycle.id,
        title: title.trim() || 'دخل إضافي',
        amount: roundMoney(amount),
        date: todayStr(),
      };
      await putRecord('extraIncomes', entry);
      setExtraIncomes((prev) => [...prev, entry]);
      pushToast(`تمت إضافة دخل إضافي بقيمة ${formatEGP(entry.amount)}`, 'success');
    },
    [plan.cycle.id, pushToast],
  );

  const deleteExtraIncome = useCallback(async (id: string) => {
    await deleteRecord('extraIncomes', id);
    setExtraIncomes((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const upsertCommitment = useCallback(async (item: FixedCommitment) => {
    await putRecord('commitments', item);
    setCommitments((prev) => {
      const exists = prev.some((c) => c.id === item.id);
      const next = exists ? prev.map((c) => (c.id === item.id ? item : c)) : [...prev, item];
      return next.sort((a, b) => a.order - b.order);
    });
  }, []);

  const deleteCommitment = useCallback(async (id: string) => {
    await deleteRecord('commitments', id);
    setCommitments((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const addExpense: AppContextValue['addExpense'] = useCallback(
    async (payload) => {
      const entry: ExpenseEntry = {
        id: createId('exp'),
        cycleId: plan.cycle.id,
        title: payload.title.trim() || 'مصروف',
        amount: roundMoney(payload.amount),
        category: payload.category,
        group: payload.group || 'أخرى',
        date: payload.date || todayStr(),
        note: payload.note?.trim() || undefined,
        linkedCommitmentId: payload.linkedCommitmentId,
        linkedNeedId: payload.linkedNeedId,
        linkedShoppingItemId: payload.linkedShoppingItemId,
        createdAt: new Date().toISOString(),
      };
      await putRecord('expenses', entry);
      setExpenses((prev) => [entry, ...prev].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)));
      return entry;
    },
    [plan.cycle.id],
  );

  const deleteExpense = useCallback(async (id: string) => {
    await deleteRecord('expenses', id);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const toggleCommitmentPaid = useCallback(
    async (item: FixedCommitment) => {
      if (!item.isPaid) {
        const exp = await addExpense({
          title: item.name,
          amount: item.amount,
          category: 'commitment',
          group: item.category,
          linkedCommitmentId: item.id,
        });
        const updated: FixedCommitment = {
          ...item,
          isPaid: true,
          paidAmount: item.amount,
          expenseId: exp.id,
        };
        await upsertCommitment(updated);
        pushToast(`تم تعليم «${item.name}» كمدفوع`, 'success');
      } else {
        if (item.expenseId) {
          await deleteExpense(item.expenseId);
        }
        const updated: FixedCommitment = {
          ...item,
          isPaid: false,
          paidAmount: undefined,
          expenseId: undefined,
        };
        await upsertCommitment(updated);
      }
    },
    [addExpense, deleteExpense, upsertCommitment, pushToast],
  );

  const upsertNeed = useCallback(async (item: MonthlyNeed) => {
    await putRecord('needs', item);
    setNeeds((prev) => {
      const exists = prev.some((n) => n.id === item.id);
      const next = exists ? prev.map((n) => (n.id === item.id ? item : n)) : [...prev, item];
      return next.sort((a, b) => a.order - b.order);
    });
  }, []);

  const deleteNeed = useCallback(async (id: string) => {
    await deleteRecord('needs', id);
    setNeeds((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const setNeedPostponed = useCallback(
    async (id: string, postponed: boolean) => {
      const target = needs.find((n) => n.id === id);
      if (!target) return;
      await upsertNeed({ ...target, postponed });
      pushToast(
        postponed ? `تم تأجيل «${target.name}» للشهر القادم` : `تمت إعادة «${target.name}» لخطة الشهر`,
        'info',
      );
    },
    [needs, upsertNeed, pushToast],
  );

  const syncNeedsToShopping = useCallback(async () => {
    const existingLinked = new Set(
      shoppingItems.filter((s) => s.cycleId === plan.cycle.id && s.linkedNeedId).map((s) => s.linkedNeedId),
    );
    const toAdd: ShoppingItem[] = needs
      .filter((n) => !n.postponed && !existingLinked.has(n.id))
      .map((n) => ({
        id: createId('shp'),
        cycleId: plan.cycle.id,
        name: n.name,
        group: n.group,
        quantity: n.quantity,
        unit: n.unit,
        estimatedPrice: getNeedBudget(n),
        checked: false,
        priority: n.priority,
        linkedNeedId: n.id,
        createdAt: new Date().toISOString(),
      }));

    if (toAdd.length > 0) {
      await putMany('shoppingItems', toAdd);
      setShoppingItems((prev) => [...prev, ...toAdd]);
      pushToast(`تمت مزامنة ${toAdd.length} عنصر من الاحتياجات لقائمة التسوق`, 'success');
    } else {
      pushToast('قائمة التسوق محدّثة بالفعل بجميع الاحتياجات', 'info');
    }
    return toAdd.length;
  }, [needs, shoppingItems, plan.cycle.id, pushToast]);

  const addShoppingItem: AppContextValue['addShoppingItem'] = useCallback(
    async (payload) => {
      const item: ShoppingItem = {
        id: createId('shp'),
        cycleId: plan.cycle.id,
        name: payload.name.trim(),
        group: payload.group || 'طعام',
        quantity: Math.max(1, payload.quantity || 1),
        unit: payload.unit || 'وحدة',
        estimatedPrice: roundMoney(payload.estimatedPrice),
        checked: false,
        priority: payload.priority,
        createdAt: new Date().toISOString(),
      };
      await putRecord('shoppingItems', item);
      setShoppingItems((prev) => [...prev, item]);
      pushToast(`تمت إضافة «${item.name}» لقائمة التسوق`, 'success');
    },
    [plan.cycle.id, pushToast],
  );

  const toggleShoppingItem = useCallback(
    async (id: string, checked: boolean, actualPrice?: number) => {
      const item = shoppingItems.find((s) => s.id === id);
      if (!item) return;

      if (checked) {
        const finalActual = roundMoney(
          typeof actualPrice === 'number' && Number.isFinite(actualPrice)
            ? actualPrice
            : item.actualPrice ?? item.estimatedPrice,
        );
        let expenseId = item.expenseId;
        if (expenseId) {
          const existing = expenses.find((e) => e.id === expenseId);
          if (existing) {
            const updatedExp = { ...existing, amount: finalActual };
            await putRecord('expenses', updatedExp);
            setExpenses((prev) => prev.map((e) => (e.id === expenseId ? updatedExp : e)));
          } else {
            const exp = await addExpense({
              title: item.name,
              amount: finalActual,
              category: item.priority,
              group: item.group,
              linkedShoppingItemId: item.id,
              linkedNeedId: item.linkedNeedId,
            });
            expenseId = exp.id;
          }
        } else if (finalActual > 0) {
          const exp = await addExpense({
            title: item.name,
            amount: finalActual,
            category: item.priority,
            group: item.group,
            linkedShoppingItemId: item.id,
            linkedNeedId: item.linkedNeedId,
          });
          expenseId = exp.id;
        }
        const updated: ShoppingItem = { ...item, checked: true, actualPrice: finalActual, expenseId };
        await putRecord('shoppingItems', updated);
        setShoppingItems((prev) =>
          prev
            .map((s) => (s.id === id ? updated : s))
            .sort((a, b) => Number(a.checked) - Number(b.checked)),
        );
      } else {
        if (item.expenseId) {
          await deleteExpense(item.expenseId);
        }
        const updated: ShoppingItem = { ...item, checked: false, expenseId: undefined };
        await putRecord('shoppingItems', updated);
        setShoppingItems((prev) =>
          prev
            .map((s) => (s.id === id ? updated : s))
            .sort((a, b) => Number(a.checked) - Number(b.checked)),
        );
      }
    },
    [shoppingItems, expenses, addExpense, deleteExpense],
  );

  const updateShoppingActualPrice = useCallback(
    async (id: string, actualPrice: number) => {
      const item = shoppingItems.find((s) => s.id === id);
      if (!item) return;
      const safePrice = roundMoney(Math.max(0, actualPrice));
      let expenseId = item.expenseId;

      if (item.checked) {
        if (expenseId) {
          const existing = expenses.find((e) => e.id === expenseId);
          if (existing) {
            const updatedExp = { ...existing, amount: safePrice };
            await putRecord('expenses', updatedExp);
            setExpenses((prev) => prev.map((e) => (e.id === expenseId ? updatedExp : e)));
          }
        } else if (safePrice > 0) {
          const exp = await addExpense({
            title: item.name,
            amount: safePrice,
            category: item.priority,
            group: item.group,
            linkedShoppingItemId: item.id,
            linkedNeedId: item.linkedNeedId,
          });
          expenseId = exp.id;
        }
      }

      const updated: ShoppingItem = { ...item, actualPrice: safePrice, expenseId };
      await putRecord('shoppingItems', updated);
      setShoppingItems((prev) => prev.map((s) => (s.id === id ? updated : s)));
    },
    [shoppingItems, expenses, addExpense],
  );

  const deleteShoppingItem = useCallback(
    async (id: string) => {
      const item = shoppingItems.find((s) => s.id === id);
      if (item?.expenseId) {
        await deleteExpense(item.expenseId);
      }
      await deleteRecord('shoppingItems', id);
      setShoppingItems((prev) => prev.filter((s) => s.id !== id));
    },
    [shoppingItems, deleteExpense],
  );

  const upsertSavingsGoal = useCallback(async (goal: SavingsGoal) => {
    await putRecord('savingsGoals', goal);
    setSavingsGoals((prev) => {
      const exists = prev.some((g) => g.id === goal.id);
      return exists ? prev.map((g) => (g.id === goal.id ? goal : g)) : [...prev, goal];
    });
  }, []);

  const deleteSavingsGoal = useCallback(async (id: string) => {
    await deleteRecord('savingsGoals', id);
    setSavingsGoals((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const contributeToGoal = useCallback(
    async (goalId: string, amount: number) => {
      const goal = savingsGoals.find((g) => g.id === goalId);
      if (!goal || amount <= 0) return;
      const updated: SavingsGoal = {
        ...goal,
        savedAmount: roundMoney(goal.savedAmount + amount),
      };
      await upsertSavingsGoal(updated);
      pushToast(`تمت إضافة ${formatEGP(amount)} لهدف «${goal.name}»`, 'success');
    },
    [savingsGoals, upsertSavingsGoal, pushToast],
  );

  const closeCycleWithSurplus: AppContextValue['closeCycleWithSurplus'] = useCallback(
    async ({ moveToGoalId, amountToSavings, amountToEmergency, approved }) => {
      const catSpent = (key: ExpenseCategory) =>
        plan.categories.find((c) => c.key === key)?.spent ?? 0;

      const snapshot: MonthlySnapshot = {
        id: plan.cycle.id,
        label: plan.cycle.label,
        startDate: plan.cycle.startDateStr,
        endDate: plan.cycle.endDateStr,
        totalIncome: plan.totalIncome,
        totalAllocated: plan.totalRequired,
        totalSpent: plan.totalSpent,
        commitmentsPlanned: plan.step1Commitments,
        commitmentsSpent: catSpent('commitment'),
        essentialPlanned: plan.step2Essential,
        essentialSpent: catSpent('essential'),
        importantPlanned: plan.step5Important,
        importantSpent: catSpent('important'),
        canWaitPlanned: plan.step5CanWait,
        canWaitSpent: catSpent('can_wait'),
        otherSpent: catSpent('other'),
        savingsPlanned: plan.step3Savings,
        savingsActual: roundMoney(plan.step3Savings + (approved ? amountToSavings : 0)),
        emergencyPlanned: plan.step4Emergency,
        emergencyTransferred: roundMoney(plan.step4Emergency + (approved ? amountToEmergency : 0)),
        surplusAmount: roundMoney(Math.max(0, plan.actualSurplus)),
        surplusApproved: approved,
        closedAt: new Date().toISOString(),
      };

      await putRecord('snapshots', snapshot);
      setSnapshots((prev) => {
        const filtered = prev.filter((s) => s.id !== snapshot.id);
        return [snapshot, ...filtered].sort((a, b) => b.startDate.localeCompare(a.startDate));
      });

      if (approved) {
        if (amountToEmergency > 0) {
          await updateSettings({
            emergencyBalance: roundMoney(settings.emergencyBalance + amountToEmergency),
          });
        }
        if (amountToSavings > 0 && moveToGoalId) {
          await contributeToGoal(moveToGoalId, amountToSavings);
        }
        pushToast('تم حفظ تقرير الشهر وترحيل الفائض بنجاح بعد موافقتك!', 'success');
      } else {
        pushToast('تم حفظ تقرير الشهر دون ترحيل الفائض.', 'info');
      }
    },
    [plan, settings.emergencyBalance, updateSettings, contributeToGoal, pushToast],
  );

  const dismissAlert = useCallback(async (id: string) => {
    const target = alerts.find((a) => a.id === id);
    if (!target) return;
    const updated = { ...target, dismissed: true };
    await putRecord('alerts', updated);
    setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
  }, [alerts]);

  const dismissAllAlerts = useCallback(async () => {
    const updated = alerts.map((a) => ({ ...a, dismissed: true }));
    await putMany('alerts', updated);
    setAlerts(updated);
  }, [alerts]);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof Notification === 'undefined') {
      pushToast('المتصفح لا يدعم الإشعارات، ستبقى التنبيهات ظاهرة داخل التطبيق.', 'info');
      return false;
    }
    const result = await Notification.requestPermission();
    const granted = result === 'granted';
    await updateSettings({ notificationsEnabled: granted });
    pushToast(
      granted ? 'تم تفعيل إشعارات التنبيه عند 80% و100%.' : 'تم الإبقاء على التنبيهات داخل التطبيق فقط.',
      granted ? 'success' : 'info',
    );
    return granted;
  }, [updateSettings, pushToast]);

  const importFullBackup = useCallback(
    async (backup: BackupData) => {
      await restoreBackup(backup);
      const data = await loadAllData();
      setSettings(data.settings);
      setExtraIncomes(data.extraIncomes);
      setCommitments(data.commitments);
      setNeeds(data.needs);
      setExpenses(data.expenses);
      setShoppingItems(data.shoppingItems);
      setSavingsGoals(data.savingsGoals);
      setSnapshots(data.snapshots);
      setAlerts(data.alerts);
      pushToast('تمت استعادة النسخة الاحتياطية بنجاح!', 'success');
    },
    [pushToast],
  );

  const resetEverything = useCallback(async () => {
    await clearAllData();
    const fresh = createDefaultSettings();
    setSettings(fresh);
    setExtraIncomes([]);
    setCommitments([]);
    setNeeds([]);
    setExpenses([]);
    setShoppingItems([]);
    setSavingsGoals([]);
    setSnapshots([]);
    setAlerts([]);
    setActiveTab('home');
    pushToast('تم مسح البيانات وبدء حساب جديد.', 'info');
  }, [pushToast]);

  const value: AppContextValue = {
    loaded,
    activeTab,
    setActiveTab,
    settings,
    extraIncomes,
    commitments,
    needs,
    expenses,
    shoppingItems,
    savingsGoals,
    snapshots,
    alerts,
    unreadAlertsCount,
    plan,
    toasts,
    pushToast,
    dismissToast,
    updateSettings,
    toggleTheme,
    completeOnboarding,
    addExtraIncome,
    deleteExtraIncome,
    upsertCommitment,
    deleteCommitment,
    toggleCommitmentPaid,
    upsertNeed,
    deleteNeed,
    setNeedPostponed,
    syncNeedsToShopping,
    addExpense,
    deleteExpense,
    addShoppingItem,
    toggleShoppingItem,
    updateShoppingActualPrice,
    deleteShoppingItem,
    upsertSavingsGoal,
    deleteSavingsGoal,
    contributeToGoal,
    closeCycleWithSurplus,
    dismissAlert,
    dismissAllAlerts,
    requestNotificationPermission,
    importFullBackup,
    resetEverything,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
