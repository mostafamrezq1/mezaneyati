import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppSettings,
  BackupData,
  BudgetAlert,
  ExpenseEntry,
  ExtraIncome,
  FixedCommitment,
  MonthlyNeed,
  MonthlySnapshot,
  SavingsGoal,
  ShoppingItem,
} from '../types';
import { getCycleInfo } from '../utils/calculations';

const DB_NAME = 'mezaneyati-db';
const DB_VERSION = 1;

interface MezaneyatiSchema extends DBSchema {
  settings: { key: string; value: AppSettings };
  extraIncomes: { key: string; value: ExtraIncome };
  commitments: { key: string; value: FixedCommitment };
  needs: { key: string; value: MonthlyNeed };
  expenses: { key: string; value: ExpenseEntry };
  shoppingItems: { key: string; value: ShoppingItem };
  savingsGoals: { key: string; value: SavingsGoal };
  snapshots: { key: string; value: MonthlySnapshot };
  alerts: { key: string; value: BudgetAlert };
}

let dbPromise: Promise<IDBPDatabase<MezaneyatiSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<MezaneyatiSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<MezaneyatiSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('extraIncomes')) {
          db.createObjectStore('extraIncomes', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('commitments')) {
          db.createObjectStore('commitments', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('needs')) {
          db.createObjectStore('needs', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('expenses')) {
          db.createObjectStore('expenses', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('shoppingItems')) {
          db.createObjectStore('shoppingItems', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('savingsGoals')) {
          db.createObjectStore('savingsGoals', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('alerts')) {
          db.createObjectStore('alerts', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export function createDefaultSettings(): AppSettings {
  const now = new Date().toISOString();
  const cycle = getCycleInfo(1);
  return {
    id: 'main',
    onboardingCompleted: false,
    salary: 0,
    payday: 1,
    savingsMode: 'percent',
    savingsValue: 10,
    emergencyMode: 'percent',
    emergencyValue: 5, // User explicitly requested 5% default
    emergencyBalance: 0,
    theme: 'dark',
    notificationsEnabled: false,
    currentCycleId: cycle.id,
    createdAt: now,
    updatedAt: now,
  };
}

export interface FullDBState {
  settings: AppSettings;
  extraIncomes: ExtraIncome[];
  commitments: FixedCommitment[];
  needs: MonthlyNeed[];
  expenses: ExpenseEntry[];
  shoppingItems: ShoppingItem[];
  savingsGoals: SavingsGoal[];
  snapshots: MonthlySnapshot[];
  alerts: BudgetAlert[];
}

export async function loadAllData(): Promise<FullDBState> {
  const db = await getDB();
  let settings = await db.get('settings', 'main');
  if (!settings) {
    settings = createDefaultSettings();
    await db.put('settings', settings);
  }

  const [
    extraIncomes,
    commitments,
    needs,
    expenses,
    shoppingItems,
    savingsGoals,
    snapshots,
    alerts,
  ] = await Promise.all([
    db.getAll('extraIncomes'),
    db.getAll('commitments'),
    db.getAll('needs'),
    db.getAll('expenses'),
    db.getAll('shoppingItems'),
    db.getAll('savingsGoals'),
    db.getAll('snapshots'),
    db.getAll('alerts'),
  ]);

  return {
    settings,
    extraIncomes,
    commitments: commitments.sort((a, b) => a.order - b.order),
    needs: needs.sort((a, b) => a.order - b.order),
    expenses: expenses.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    shoppingItems: shoppingItems.sort((a, b) => Number(a.checked) - Number(b.checked) || a.createdAt.localeCompare(b.createdAt)),
    savingsGoals: savingsGoals.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    snapshots: snapshots.sort((a, b) => b.startDate.localeCompare(a.startDate)),
    alerts: alerts.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

type StoreKey =
  | 'extraIncomes'
  | 'commitments'
  | 'needs'
  | 'expenses'
  | 'shoppingItems'
  | 'savingsGoals'
  | 'snapshots'
  | 'alerts';

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', { ...settings, id: 'main', updatedAt: new Date().toISOString() });
}

export async function putRecord<K extends StoreKey>(
  store: K,
  value: MezaneyatiSchema[K]['value'],
): Promise<void> {
  const db = await getDB();
  await db.put(store, value);
}

export async function putMany<K extends StoreKey>(
  store: K,
  values: MezaneyatiSchema[K]['value'][],
): Promise<void> {
  if (values.length === 0) return;
  const db = await getDB();
  const tx = db.transaction(store, 'readwrite');
  for (const v of values) {
    await tx.store.put(v);
  }
  await tx.done;
}

export async function deleteRecord<K extends StoreKey>(store: K, key: string): Promise<void> {
  const db = await getDB();
  await db.delete(store, key);
}

export async function exportBackup(): Promise<BackupData> {
  const state = await loadAllData();
  return {
    version: 1,
    appName: 'ميزانيتي',
    exportedAt: new Date().toISOString(),
    ...state,
  };
}

export function validateBackup(raw: unknown): raw is BackupData {
  if (!raw || typeof raw !== 'object') return false;
  const data = raw as Partial<BackupData>;
  return (
    typeof data.version === 'number' &&
    Boolean(data.settings && typeof data.settings === 'object') &&
    Array.isArray(data.commitments) &&
    Array.isArray(data.needs) &&
    Array.isArray(data.expenses) &&
    Array.isArray(data.shoppingItems) &&
    Array.isArray(data.savingsGoals) &&
    Array.isArray(data.snapshots)
  );
}

export async function restoreBackup(backup: BackupData): Promise<void> {
  const db = await getDB();
  const storeNames = [
    'settings',
    'extraIncomes',
    'commitments',
    'needs',
    'expenses',
    'shoppingItems',
    'savingsGoals',
    'snapshots',
    'alerts',
  ] as const;
  const tx = db.transaction(storeNames, 'readwrite');
  for (const name of storeNames) {
    await tx.objectStore(name).clear();
  }
  await tx.objectStore('settings').put({ ...backup.settings, id: 'main' });
  for (const i of backup.extraIncomes || []) await tx.objectStore('extraIncomes').put(i);
  for (const c of backup.commitments || []) await tx.objectStore('commitments').put(c);
  for (const n of backup.needs || []) await tx.objectStore('needs').put(n);
  for (const e of backup.expenses || []) await tx.objectStore('expenses').put(e);
  for (const s of backup.shoppingItems || []) await tx.objectStore('shoppingItems').put(s);
  for (const g of backup.savingsGoals || []) await tx.objectStore('savingsGoals').put(g);
  for (const sn of backup.snapshots || []) await tx.objectStore('snapshots').put(sn);
  for (const a of backup.alerts || []) await tx.objectStore('alerts').put(a);
  await tx.done;
}

export async function clearAllData(): Promise<void> {
  const db = await getDB();
  const storeNames = [
    'settings',
    'extraIncomes',
    'commitments',
    'needs',
    'expenses',
    'shoppingItems',
    'savingsGoals',
    'snapshots',
    'alerts',
  ] as const;
  const tx = db.transaction(storeNames, 'readwrite');
  for (const name of storeNames) {
    await tx.objectStore(name).clear();
  }
  await tx.objectStore('settings').put(createDefaultSettings());
  await tx.done;
}
