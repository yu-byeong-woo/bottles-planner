export const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'] as const;
export const SUN_WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

export const pad = (n: number): string => String(n).padStart(2, '0');

export const ymd = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseDate = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (s: string, n: number): string => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

// 월=0 ... 일=6
export const weekdayIndex = (s: string): number => (parseDate(s).getDay() + 6) % 7;

export const weekStart = (s: string): string => addDays(s, -weekdayIndex(s));

// 일=0 ... 토=6 (달력/주간 시작 일요일 기준)
export const sundayWeekdayIndex = (s: string): number => parseDate(s).getDay();

export const sundayWeekStart = (s: string): string => addDays(s, -sundayWeekdayIndex(s));

export const formatMd = (s: string): string => {
  const d = parseDate(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
};

export const formatMdw = (s: string): string => {
  const d = parseDate(s);
  return `${d.getMonth() + 1}/${d.getDate()} (${WEEKDAYS[weekdayIndex(s)]})`;
};

export const shiftMonth = (ym: string, delta: number): string => {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7));
  return ymd(new Date(y, m - 1 + delta, 1)).slice(0, 7);
};

export const todayYmd = (): string => ymd(new Date());

export const uid = (): string =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().slice(0, 12)
    : Math.random().toString(36).slice(2, 12);

export const parseNumber = (v: string | number): number =>
  Number(String(v).replace(/[^\d]/g, '')) || 0;

export const formatWon = (n: number): string =>
  `${(Math.round(n) || 0).toLocaleString('ko-KR')}원`;

export const EXPENSE_CATEGORIES: Array<[string, string]> = [
  ['식비', '#4F46E5'],
  ['주거', '#0F172A'],
  ['교통', '#0EA5E9'],
  ['통신·구독', '#8B5CF6'],
  ['카드·대출', '#EC4899'],
  ['쇼핑', '#F59E0B'],
  ['여가', '#10B981'],
  ['기타', '#64748B'],
];

export const categoryColor = (cat: string): string =>
  (EXPENSE_CATEGORIES.find(([c]) => c === cat) ?? EXPENSE_CATEGORIES[7])[1];

// 2025~2028 대한민국 법정 공휴일 (주말 겹침 대체공휴일 포함)
export const HOLIDAYS: Record<string, string> = {
  // 2025
  '2025-01-01': '신정',
  '2025-01-28': '설날 연휴',
  '2025-01-29': '설날',
  '2025-01-30': '설날 연휴',
  '2025-03-01': '삼일절',
  '2025-03-03': '대체공휴일(삼일절)',
  '2025-05-05': '어린이날·부처님오신날',
  '2025-05-06': '대체공휴일(어린이날)',
  '2025-06-06': '현충일',
  '2025-08-15': '광복절',
  '2025-10-03': '개천절',
  '2025-10-05': '추석 연휴',
  '2025-10-06': '추석',
  '2025-10-07': '추석 연휴',
  '2025-10-08': '대체공휴일(추석)',
  '2025-10-09': '한글날',
  '2025-12-25': '성탄절',

  // 2026
  '2026-01-01': '신정',
  '2026-02-16': '설날 연휴',
  '2026-02-17': '설날',
  '2026-02-18': '설날 연휴',
  '2026-03-01': '삼일절',
  '2026-03-02': '대체공휴일(삼일절)',
  '2026-05-05': '어린이날',
  '2026-05-24': '부처님오신날',
  '2026-05-25': '대체공휴일(부처님오신날)',
  '2026-06-03': '지방선거일',
  '2026-06-06': '현충일',
  '2026-08-15': '광복절',
  '2026-08-17': '대체공휴일(광복절)',
  '2026-09-24': '추석 연휴',
  '2026-09-25': '추석',
  '2026-09-26': '추석 연휴',
  '2026-10-03': '개천절',
  '2026-10-05': '대체공휴일(개천절)',
  '2026-10-09': '한글날',
  '2026-12-25': '성탄절',

  // 2027
  '2027-01-01': '신정',
  '2027-02-06': '설날 연휴',
  '2027-02-07': '설날',
  '2027-02-08': '설날 연휴',
  '2027-02-09': '대체공휴일(설날)',
  '2027-03-01': '삼일절',
  '2027-05-05': '어린이날',
  '2027-05-13': '부처님오신날',
  '2027-06-06': '현충일',
  '2027-08-15': '광복절',
  '2027-08-16': '대체공휴일(광복절)',
  '2027-09-14': '추석 연휴',
  '2027-09-15': '추석',
  '2027-09-16': '추석 연휴',
  '2027-10-03': '개천절',
  '2027-10-04': '대체공휴일(개천절)',
  '2027-10-09': '한글날',
  '2027-10-11': '대체공휴일(한글날)',
  '2027-12-25': '성탄절',
  '2027-12-27': '대체공휴일(성탄절)',

  // 2028
  '2028-01-01': '신정',
  '2028-01-26': '설날 연휴',
  '2028-01-27': '설날',
  '2028-01-28': '설날 연휴',
  '2028-03-01': '삼일절',
  '2028-04-12': '국회의원선거일',
  '2028-05-02': '부처님오신날',
  '2028-05-05': '어린이날',
  '2028-06-06': '현충일',
  '2028-08-15': '광복절',
  '2028-10-02': '추석 연휴',
  '2028-10-03': '추석·개천절',
  '2028-10-04': '추석 연휴',
  '2028-10-05': '대체공휴일(개천절)',
  '2028-10-09': '한글날',
  '2028-12-25': '성탄절',
};

export const getDayToneClass = (d: string): string => {
  if (HOLIDAYS[d]) return 'red';
  const dow = sundayWeekdayIndex(d);
  if (dow === 0) return 'red';
  if (dow === 6) return 'sat';
  return '';
};
