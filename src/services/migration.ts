import { CalendarEvent, ConfigData, TodoItem, YearData } from '../types/schema';
import { todayYmd, uid } from '../utils/date';
import { seedConfig, seedYearData } from './localCache';

interface LegacyPlannerV1 {
  name?: string;
  schedule?: Array<{ id?: string; time?: string; title?: string; sub?: string }>;
  oneoff?: Record<string, Array<{ id?: string; time?: string; title?: string; sub?: string }>>;
  events?: Record<string, Array<{ id?: string; time?: string; title?: string }>>;
  reminders?: Array<{ id?: string; title?: string; done?: boolean }>;
  done?: Record<string, Record<string, number | boolean>>;
  notes?: Record<string, string>;
  incomes?: Array<{ id?: string; name?: string; amount?: number }>;
  bills?: Array<{ id?: string; name?: string; amount?: number; due?: number; cat?: string }>;
  paid?: Record<string, Record<string, number | boolean>>;
  expenses?: Array<{ id?: string; date?: string; amount?: number; cat?: string; memo?: string }>;
}

export function isLegacyBackup(obj: unknown): obj is LegacyPlannerV1 {
  return Boolean(
    obj &&
      typeof obj === 'object' &&
      'schedule' in obj &&
      Array.isArray((obj as LegacyPlannerV1).schedule) &&
      !('schemaVersion' in obj)
  );
}

/**
 * 기존 2027플래너.html (planner2027.v1) 백업 파일을 새 v2 스키마로 안전하게 변환
 */
export function migrateLegacyBackup(
  legacy: LegacyPlannerV1,
  targetYear: number
): { config: ConfigData; yearData: YearData } {
  const config = seedConfig();
  config.profile.displayName = typeof legacy.name === 'string' ? legacy.name.slice(0, 30) : '';

  if (Array.isArray(legacy.schedule)) {
    config.recurringSchedules = legacy.schedule
      .filter((s) => s && typeof s.title === 'string')
      .map((s) => ({
        id: s.id || uid(),
        time: s.time || '09:00',
        title: String(s.title).slice(0, 120),
        memo: s.sub ? String(s.sub).slice(0, 200) : '',
        days: [0, 1, 2, 3, 4, 5, 6],
      }));
  }

  if (Array.isArray(legacy.incomes)) {
    config.incomes = legacy.incomes.map((i) => ({
      id: i.id || uid(),
      name: String(i.name || '수입').slice(0, 40),
      amount: Number(i.amount) || 0,
    }));
  }

  if (Array.isArray(legacy.bills)) {
    config.bills = legacy.bills.map((b) => ({
      id: b.id || uid(),
      name: String(b.name || '고정지출').slice(0, 40),
      amount: Number(b.amount) || 0,
      due: Math.min(31, Math.max(1, Number(b.due) || 1)),
      cat: String(b.cat || '기타'),
    }));
  }

  const yearData = seedYearData(targetYear);
  yearData.events = {};
  yearData.todos = {};

  const mergeEventList = (
    src: Record<string, Array<{ id?: string; time?: string; title?: string; sub?: string }>> | undefined,
    sourceTag: 'today' | 'calendar'
  ) => {
    if (!src || typeof src !== 'object') return;
    for (const [date, list] of Object.entries(src)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(list)) continue;
      if (!yearData.events[date]) yearData.events[date] = [];
      for (const item of list) {
        if (!item || !item.title) continue;
        const doneMap = legacy.done?.[date] || {};
        const ev: CalendarEvent = {
          id: item.id || uid(),
          time: item.time || '',
          title: String(item.title).slice(0, 120),
          memo: item.sub ? String(item.sub).slice(0, 200) : undefined,
          done: Boolean(item.id && doneMap[item.id]),
          source: sourceTag,
        };
        yearData.events[date].push(ev);
      }
    }
  };

  mergeEventList(legacy.oneoff, 'today');
  mergeEventList(legacy.events, 'calendar');

  if (Array.isArray(legacy.reminders)) {
    const today = todayYmd();
    yearData.todos[today] = legacy.reminders
      .filter((r) => r && r.title)
      .map(
        (r): TodoItem => ({
          id: r.id || uid(),
          title: String(r.title).slice(0, 120),
          done: Boolean(r.done),
          priority: 'normal',
        })
      );
  }

  if (legacy.notes && typeof legacy.notes === 'object') {
    for (const [k, v] of Object.entries(legacy.notes)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'string') {
        yearData.notes[k] = v;
      }
    }
  }

  if (Array.isArray(legacy.expenses)) {
    yearData.expenses = legacy.expenses
      .filter((e) => e && e.date)
      .map((e) => ({
        id: e.id || uid(),
        date: String(e.date),
        amount: Number(e.amount) || 0,
        cat: String(e.cat || '기타'),
        memo: String(e.memo || ''),
      }));
  }

  if (legacy.paid && typeof legacy.paid === 'object') {
    for (const [ym, map] of Object.entries(legacy.paid)) {
      if (!/^\d{4}-\d{2}$/.test(ym) || !map || typeof map !== 'object') continue;
      yearData.paidBills[ym] = {};
      for (const [bid, val] of Object.entries(map)) {
        if (val) yearData.paidBills[ym][bid] = true;
      }
    }
  }

  return { config, yearData };
}
