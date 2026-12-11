export type TabKey =
  | 'today'
  | 'calendar'
  | 'timetable'
  | 'notes'
  | 'money'
  | 'sites'
  | 'admin'
  | 'notices'
  | 'feedback';

export interface NoticeItem {
  id: string;
  version: string;
  category: '업데이트' | '버그수정' | '안내';
  title: string;
  items: string[];
  createdAt: string;
  pinned?: boolean;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface RecurringSchedule {
  id: string;
  time: string;
  title: string;
  memo?: string;
  days: number[]; // 0(월) ~ 6(일)
}

export interface CourseSlot {
  day: number; // 0(월) ~ 5(토)
  startTime: string; // "09:00"
  endTime: string; // "10:15"
}

export interface Course {
  id: string;
  name: string;
  professor?: string;
  room?: string;
  color: string;
  slots: CourseSlot[];
}

export interface Timetable {
  id: string;
  semester: string;
  courses: Course[];
}

export interface IncomeItem {
  id: string;
  name: string;
  amount: number;
}

export interface BillItem {
  id: string;
  name: string;
  amount: number;
  due: number; // 1~31
  cat: string;
}

export interface ConfigData {
  schemaVersion: 2;
  updatedAt: number;
  profile: {
    displayName: string;
    theme: ThemeMode;
    userIdHash?: string; // SHA-256 해시된 사용자 고유 식별자
    lockPinHash?: string; // PBKDF2 해시 (로컬 잠금 비밀번호 설정 시)
    lockPinSalt?: string;
  };
  recurringSchedules: RecurringSchedule[];
  timetables: Timetable[];
  activeTimetableId: string;
  incomes: IncomeItem[];
  bills: BillItem[];
}

export interface CalendarEvent {
  id: string;
  time: string; // "14:00" or ""
  title: string;
  memo?: string;
  done: boolean;
  source?: 'today' | 'calendar';
}

export interface TodoItem {
  id: string;
  title: string;
  done: boolean;
  priority?: 'high' | 'normal';
}

export interface ExpenseItem {
  id: string;
  date: string; // "YYYY-MM-DD"
  amount: number;
  cat: string;
  memo: string;
}

export interface YearData {
  schemaVersion: 2;
  year: number;
  updatedAt: number;
  events: Record<string, CalendarEvent[]>;
  recurringDone: Record<string, string[]>;
  todos: Record<string, TodoItem[]>;
  notes: Record<string, string>;
  expenses: ExpenseItem[];
  paidBills: Record<string, Record<string, boolean>>;
}

export interface NoteMeta {
  id: string;
  courseName: string;
  title: string;
  updatedAt: number;
  hasHandwriting: boolean;
}

export interface NotesIndex {
  schemaVersion: 2;
  items: NoteMeta[];
}

export interface Stroke {
  id: string;
  color: string;
  width: number;
  tool: 'pen' | 'highlighter';
  points: Array<[number, number, number]>; // [x(0..1000), y(0..1000), pressure]
}

export interface LectureNoteData {
  id: string;
  schemaVersion: 2;
  courseName: string;
  title: string;
  textContent: string;
  strokes: Stroke[];
  canvasHeight: number;
  updatedAt: number;
}

export interface FeedbackItem {
  id: string;
  category: '버그' | '기능요청' | '기타';
  message: string;
  status: '접수됨' | '확인중' | '반영완료';
  createdAt: number;
  authorLabel: string;
}

export interface AuthUser {
  idHash: string; // 평문 sub 대신 SHA-256 해시 보관
  name: string;
  email: string;
  picture?: string;
  isDeveloper: boolean;
  mode: 'cloud' | 'google' | 'dev-local';
}

export interface SyncLogEntry {
  id: string;
  time: number;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export type SyncStatus = 'idle' | 'saving' | 'synced' | 'offline' | 'conflict' | 'error';
