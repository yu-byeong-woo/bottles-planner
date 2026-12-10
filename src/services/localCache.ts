import {
  ConfigData,
  FeedbackItem,
  LectureNoteData,
  NotesIndex,
  YearData,
} from '../types/schema';
import { todayYmd, uid } from '../utils/date';
import { EncryptedPayload, decryptJson, encryptJson, safeJsonParse } from './crypto';

const KEYS = {
  config: 'planner.v2.config',
  yearPrefix: 'planner.v2.year.',
  notesIndex: 'planner.v2.notesIndex',
  notePrefix: 'planner.v2.note.',
  feedbacks: 'planner.v2.feedbacks',
  encryptedFlag: 'planner.v2.encrypted',
};

export function seedConfig(): ConfigData {
  const ttId = uid();
  return {
    schemaVersion: 2,
    updatedAt: Date.now(),
    profile: {
      displayName: '',
      theme: 'light',
    },
    recurringSchedules: [
      { id: uid(), time: '08:30', title: '등교 · 하루 계획 확인', memo: '오늘 투두 3개 고르기', days: [0, 1, 2, 3, 4] },
      { id: uid(), time: '22:00', title: '내일 일정 · 가방 챙기기', memo: '', days: [0, 1, 2, 3, 4, 5, 6] },
    ],
    timetables: [
      {
        id: ttId,
        semester: '2027-1학기',
        courses: [
          {
            id: uid(),
            name: '자료구조와 알고리즘',
            professor: '김교수',
            room: '공학관 301',
            color: '#4F46E5',
            slots: [
              { day: 0, startTime: '09:00', endTime: '10:30' },
              { day: 2, startTime: '09:00', endTime: '10:30' },
            ],
          },
          {
            id: uid(),
            name: '운영체제',
            professor: '이교수',
            room: '공학관 402',
            color: '#0EA5E9',
            slots: [
              { day: 1, startTime: '10:30', endTime: '12:00' },
              { day: 3, startTime: '10:30', endTime: '12:00' },
            ],
          },
          {
            id: uid(),
            name: '데이터베이스 설계',
            professor: '박교수',
            room: '정보관 205',
            color: '#10B981',
            slots: [{ day: 3, startTime: '14:00', endTime: '16:00' }],
          },
        ],
      },
    ],
    activeTimetableId: ttId,
    incomes: [{ id: uid(), name: '용돈 / 아르바이트', amount: 1200000 }],
    bills: [
      { id: uid(), name: '월세 · 관리비', amount: 450000, due: 25, cat: '주거' },
      { id: uid(), name: '통신비', amount: 45000, due: 15, cat: '통신·구독' },
      { id: uid(), name: '교통비', amount: 65000, due: 1, cat: '교통' },
    ],
  };
}

export function seedYearData(year: number): YearData {
  const today = todayYmd();
  return {
    schemaVersion: 2,
    year,
    updatedAt: Date.now(),
    events: {
      [today]: [
        {
          id: uid(),
          time: '15:00',
          title: '팀 프로젝트 회의 (캘린더 자동 연동)',
          memo: '메인·캘린더 어디서 수정해도 같이 바뀝니다',
          done: false,
          source: 'today',
        },
      ],
    },
    recurringDone: {},
    todos: {
      [today]: [
        { id: uid(), title: '강의노트 필기 테스트해 보기', done: false, priority: 'high' },
        { id: uid(), title: '이번 학기 시간표 내 수업으로 수정하기', done: false, priority: 'normal' },
        { id: uid(), title: 'Google Drive 동기화 연결하기', done: false, priority: 'normal' },
      ],
    },
    notes: {},
    expenses: [],
    paidBills: {},
  };
}

export function seedInitialNote(): { index: NotesIndex; note: LectureNoteData } {
  const id = uid();
  const now = Date.now();
  const note: LectureNoteData = {
    id,
    schemaVersion: 2,
    courseName: '자료구조와 알고리즘',
    title: '1주차 — 시간 복잡도와 Big-O 표기법',
    textContent: '• 상수 시간 O(1), 로그 시간 O(log N), 선형 시간 O(N)\n• 아래 캔버스 영역에 펜이나 마우스로 직접 필기할 수 있습니다.',
    strokes: [],
    canvasHeight: 520,
    updatedAt: now,
  };
  const index: NotesIndex = {
    schemaVersion: 2,
    items: [
      {
        id,
        courseName: note.courseName,
        title: note.title,
        updatedAt: now,
        hasHandwriting: false,
      },
    ],
  };
  return { index, note };
}

export function isLocalStorageEncrypted(): boolean {
  return localStorage.getItem(KEYS.encryptedFlag) === '1';
}

export async function saveLocalItem(key: string, data: unknown, pinSecret?: string): Promise<void> {
  if (pinSecret) {
    const encrypted = await encryptJson(data, pinSecret);
    localStorage.setItem(key, JSON.stringify(encrypted));
  } else {
    localStorage.setItem(key, JSON.stringify(data));
  }
}

export async function loadLocalItem<T>(key: string, pinSecret?: string): Promise<T | null> {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    const parsed = safeJsonParse<unknown>(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      'alg' in parsed &&
      (parsed as EncryptedPayload).alg === 'AES-GCM'
    ) {
      if (!pinSecret) return null;
      return await decryptJson<T>(parsed as EncryptedPayload, pinSecret);
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export const storageKeys = KEYS;

export function loadFeedbacks(): FeedbackItem[] {
  const raw = localStorage.getItem(KEYS.feedbacks);
  if (!raw) return [];
  try {
    const parsed = safeJsonParse<FeedbackItem[]>(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFeedbacks(items: FeedbackItem[]): void {
  localStorage.setItem(KEYS.feedbacks, JSON.stringify(items));
}
