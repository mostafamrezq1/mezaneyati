import type { FixedCommitment, MonthlyNeed } from '../types';
import { createId } from '../utils/format';

export function buildPresetCommitments(): FixedCommitment[] {
  const items: Array<{ name: string; category: string; amount: number; dueDay?: number }> = [
    { name: 'إيجار السكن', category: 'إيجار', amount: 3000, dueDay: 1 },
    { name: 'فاتورة الكهرباء', category: 'كهرباء', amount: 450, dueDay: 10 },
    { name: 'فاتورة المياه', category: 'مياه', amount: 120, dueDay: 12 },
    { name: 'فاتورة الغاز', category: 'غاز', amount: 100, dueDay: 15 },
    { name: 'اشتراك الإنترنت المنزلي', category: 'إنترنت', amount: 300, dueDay: 5 },
    { name: 'أقساط شهرية', category: 'أقساط', amount: 0, dueDay: 15 },
    { name: 'مواصلات يومية', category: 'مواصلات', amount: 800 },
  ];

  return items.map((item, idx) => ({
    id: createId('com'),
    name: item.name,
    category: item.category,
    amount: item.amount,
    dueDay: item.dueDay,
    isPaid: false,
    order: idx,
  }));
}

export function buildPresetNeeds(): MonthlyNeed[] {
  const items: Array<{
    name: string;
    group: string;
    quantity: number;
    unit: string;
    estimatedUnitPrice: number;
    priority: 'essential' | 'important' | 'can_wait';
  }> = [
    { name: 'خضار وفاكهة أسبوعية', group: 'طعام', quantity: 4, unit: 'أسبوع', estimatedUnitPrice: 250, priority: 'essential' },
    { name: 'أرز ومكرونة وحبوب', group: 'طعام', quantity: 1, unit: 'شهري', estimatedUnitPrice: 450, priority: 'essential' },
    { name: 'لحوم ودواجن وبيض', group: 'طعام', quantity: 1, unit: 'شهري', estimatedUnitPrice: 1200, priority: 'essential' },
    { name: 'ألبان وأجبان', group: 'طعام', quantity: 1, unit: 'شهري', estimatedUnitPrice: 500, priority: 'essential' },
    { name: 'خبز وزيت وسكر', group: 'طعام', quantity: 1, unit: 'شهري', estimatedUnitPrice: 400, priority: 'essential' },
    { name: 'منظفات ومسحوق غسيل', group: 'منظفات', quantity: 1, unit: 'شهري', estimatedUnitPrice: 350, priority: 'essential' },
    { name: 'أدوية ومستلزمات طبية', group: 'أدوية', quantity: 1, unit: 'شهري', estimatedUnitPrice: 300, priority: 'essential' },
    { name: 'مستلزمات عناية شخصية', group: 'عناية شخصية', quantity: 1, unit: 'شهري', estimatedUnitPrice: 250, priority: 'important' },
    { name: 'مشروبات ومقرمشات', group: 'طعام', quantity: 1, unit: 'شهري', estimatedUnitPrice: 200, priority: 'important' },
    { name: 'أدوات مطبخ وتنظيم إضافية', group: 'مستلزمات البيت', quantity: 1, unit: 'شهري', estimatedUnitPrice: 300, priority: 'can_wait' },
    { name: 'طلبات خارجية أو ترفيه', group: 'أخرى', quantity: 1, unit: 'شهري', estimatedUnitPrice: 400, priority: 'can_wait' },
  ];

  return items.map((item, idx) => ({
    id: createId('need'),
    name: item.name,
    group: item.group,
    quantity: item.quantity,
    unit: item.unit,
    estimatedUnitPrice: item.estimatedUnitPrice,
    priority: item.priority,
    postponed: false,
    order: idx,
  }));
}
