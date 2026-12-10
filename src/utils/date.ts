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

// 2026~2027 한국 공휴일 (대체공휴일 포함)
export const HOLIDAYS: Record<string, string> = {
  '2026-12-25': '성탄절',
  '2027-01-01': '신정',
  '2027-02-06': '설날 연휴',
  '2027-02-07': '설날',
  '2027-02-08': '설날 연휴',
  '2027-02-09': '대체공휴일',
  '2027-03-01': '삼일절',
  '2027-05-01': '노동절',
  '2027-05-03': '대체공휴일',
  '2027-05-05': '어린이날',
  '2027-05-13': '부처님오신날',
  '2027-06-06': '현충일',
  '2027-07-17': '제헌절',
  '2027-07-19': '대체공휴일',
  '2027-08-15': '광복절',
  '2027-08-16': '대체공휴일',
  '2027-09-14': '추석 연휴',
  '2027-09-15': '추석',
  '2027-09-16': '추석 연휴',
  '2027-10-03': '개천절',
  '2027-10-04': '대체공휴일',
  '2027-10-09': '한글날',
  '2027-10-11': '대체공휴일',
  '2027-12-25': '성탄절',
  '2027-12-27': '대체공휴일',
};
