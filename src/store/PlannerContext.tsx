import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AuthUser,
  BillItem,
  CalendarEvent,
  ConfigData,
  Course,
  ExpenseItem,
  FeedbackItem,
  LectureNoteData,
  NotesIndex,
  RecurringSchedule,
  SyncLogEntry,
  SyncStatus,
  TabKey,
  TodoItem,
  YearData,
} from '../types/schema';
import { todayYmd, uid } from '../utils/date';
import {
  encryptJson,
  hashPassword,
  safeJsonParse,
  sha256Hex,
  verifyPassword,
} from '../services/crypto';
import {
  fetchCurrentUser,
  getAccessToken,
  loginWithEmail,
  logoutSession,
  registerWithEmail,
  signInWithGoogle,
  signOutGoogle,
} from '../services/auth';
import { listCloudFiles, readCloudJson, upsertCloudJson } from '../services/cloudSync';
import {
  ConflictError,
  DriveFileMeta,
  listAppDataFiles,
  readDriveJson,
  upsertDriveJson,
} from '../services/driveSync';
import {
  isLocalStorageEncrypted,
  loadFeedbacks,
  loadLocalItem,
  saveFeedbacks,
  saveLocalItem,
  seedConfig,
  seedInitialNote,
  seedYearData,
  storageKeys,
} from '../services/localCache';
import { isLegacyBackup, migrateLegacyBackup } from '../services/migration';

export interface BrowserTabItem {
  id: string;
  title: string;
  url: string;
}

interface PlannerContextValue {
  ready: boolean;
  isLocked: boolean;
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  browserTabs: BrowserTabItem[];
  activeBrowserTabId: string | null;
  openBrowserTab: (url: string, title: string) => void;
  closeBrowserTab: (id: string) => void;
  selectBrowserTab: (id: string | null) => void;
  selectedDate: string;
  setSelectedDate: (d: string) => void;
  config: ConfigData;
  yearData: YearData;
  notesIndex: NotesIndex;
  activeNote: LectureNoteData | null;
  authUser: AuthUser | null;
  syncStatus: SyncStatus;
  syncLogs: SyncLogEntry[];
  driveFiles: DriveFileMeta[];
  feedbacks: FeedbackItem[];
  toastMsg: string | null;
  showToast: (msg: string) => void;

  // Auth & Lock
  loginEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (email: string, password: string, name: string) => Promise<void>;
  loginGoogle: () => Promise<void>;
  loginDeveloperDemo: (emailInput: string) => Promise<void>;
  logout: () => Promise<void>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  setLockPin: (pin: string) => Promise<void>;
  removeLockPin: () => Promise<void>;
  syncWithDrive: (forceOverwrite?: boolean) => Promise<void>;
  conflictRemoteTime: string | null;
  resolveConflict: (choice: 'remote' | 'local') => Promise<void>;

  // Profile / Theme
  setDisplayName: (name: string) => void;
  setTheme: (theme: ConfigData['profile']['theme']) => void;

  // Today <-> Calendar 통합 일정
  addEvent: (date: string, title: string, time?: string, source?: 'today' | 'calendar') => void;
  toggleEventDone: (date: string, id: string) => void;
  updateEvent: (date: string, id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (date: string, id: string) => void;

  // 반복 일정
  addRecurring: (item: Omit<RecurringSchedule, 'id'>) => void;
  toggleRecurringDone: (date: string, id: string) => void;
  deleteRecurring: (id: string) => void;

  // 투두 리스트
  addTodo: (date: string, title: string, priority?: TodoItem['priority']) => void;
  toggleTodo: (date: string, id: string) => void;
  deleteTodo: (date: string, id: string) => void;

  // 일일 메모
  setDailyNote: (date: string, text: string) => void;

  // 대학 시간표
  addCourse: (course: Omit<Course, 'id'>) => void;
  deleteCourse: (courseId: string) => void;
  addSemester: (semester: string) => void;
  deleteSemester: (id: string) => void;
  setActiveTimetable: (id: string) => void;

  // 강의노트 (실제 필기 포함)
  selectNote: (id: string) => Promise<void>;
  createNote: (courseName: string, title: string) => Promise<void>;
  updateActiveNote: (patch: Partial<LectureNoteData>) => void;
  deleteNote: (id: string) => Promise<void>;

  // 가계부
  addIncome: (name: string, amount: number) => void;
  deleteIncome: (id: string) => void;
  addBill: (bill: Omit<BillItem, 'id'>) => void;
  deleteBill: (id: string) => void;
  toggleBillPaid: (ym: string, billId: string) => void;
  addExpense: (exp: Omit<ExpenseItem, 'id'>) => void;
  deleteExpense: (id: string) => void;

  // 피드백
  submitFeedback: (category: FeedbackItem['category'], message: string) => Promise<void>;
  updateFeedbackStatus: (id: string, status: FeedbackItem['status']) => void;

  // 백업 / 초기화
  exportBackup: (encryptPassword?: string) => Promise<void>;
  importBackup: (rawJson: string, decryptPassword?: string) => Promise<void>;
  resetAllData: () => Promise<void>;
}

const PlannerContext = createContext<PlannerContextValue | null>(null);

export const PlannerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const currentYear = Number(todayYmd().slice(0, 4));

  const [ready, setReady] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [pinSecret, setPinSecret] = useState<string | undefined>(undefined);

  const [activeTab, setActiveTab] = useState<TabKey>('today');
  const [browserTabs, setBrowserTabs] = useState<BrowserTabItem[]>([]);
  const [activeBrowserTabId, setActiveBrowserTabId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(todayYmd());

  const [config, setConfig] = useState<ConfigData>(() => seedConfig());
  const [yearData, setYearData] = useState<YearData>(() => seedYearData(currentYear));
  const [notesIndex, setNotesIndex] = useState<NotesIndex>(() => seedInitialNote().index);
  const [activeNote, setActiveNote] = useState<LectureNoteData | null>(() => seedInitialNote().note);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [conflictRemoteTime, setConflictRemoteTime] = useState<string | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveFileMeta[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>(() => loadFeedbacks());
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const driveMetaRef = useRef<Record<string, { id: string; modifiedTime: string }>>({});
  const toastTimer = useRef<number | undefined>(undefined);
  const saveTimer = useRef<number | undefined>(undefined);
  const driveSyncTimer = useRef<number | undefined>(undefined);

  const addLog = useCallback((level: SyncLogEntry['level'], message: string) => {
    setSyncLogs((prev) => [{ id: uid(), time: Date.now(), level, message }, ...prev].slice(0, 40));
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2600);
  }, []);

  // 초기 로컬 캐시 로드
  useEffect(() => {
    (async () => {
      if (isLocalStorageEncrypted()) {
        setIsLocked(true);
        setReady(true);
        return;
      }
      const [cLocal, yLocal, ni, sessionUser, cDesktop, yDesktop] = await Promise.all([
        loadLocalItem<ConfigData>(storageKeys.config),
        loadLocalItem<YearData>(`${storageKeys.yearPrefix}${currentYear}`),
        loadLocalItem<NotesIndex>(storageKeys.notesIndex),
        window.electronAPI?.isDesktop ? Promise.resolve(null) : fetchCurrentUser(),
        window.electronAPI?.isDesktop
          ? window.electronAPI.readJson<ConfigData>('config.json').catch(() => null)
          : Promise.resolve(null),
        window.electronAPI?.isDesktop
          ? window.electronAPI.readJson<YearData>(`year-${currentYear}.json`).catch(() => null)
          : Promise.resolve(null),
      ]);
      const c = cDesktop && (!cLocal || cDesktop.updatedAt >= cLocal.updatedAt) ? cDesktop : cLocal;
      const y = yDesktop && (!yLocal || yDesktop.updatedAt >= yLocal.updatedAt) ? yDesktop : yLocal;
      if (sessionUser) {
        setAuthUser(sessionUser);
      }
      if (c) setConfig(c);
      if (y) setYearData(y);
      if (ni && ni.items.length > 0) {
        setNotesIndex(ni);
        const firstNote = await loadLocalItem<LectureNoteData>(
          `${storageKeys.notePrefix}${ni.items[0].id}`
        );
        if (firstNote) setActiveNote(firstNote);
      } else {
        const seeded = seedInitialNote();
        setNotesIndex(seeded.index);
        setActiveNote(seeded.note);
        await saveLocalItem(storageKeys.notesIndex, seeded.index);
        await saveLocalItem(`${storageKeys.notePrefix}${seeded.note.id}`, seeded.note);
      }
      setReady(true);
    })();
  }, [currentYear]);

  // 테마 적용
  useEffect(() => {
    const theme = config.profile.theme;
    const isDark =
      theme === 'dark' ||
      (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  }, [config.profile.theme]);

  // 로컬 캐시 디바운스 저장
  useEffect(() => {
    if (!ready || isLocked) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      await saveLocalItem(storageKeys.config, config, pinSecret);
      await saveLocalItem(`${storageKeys.yearPrefix}${yearData.year}`, yearData, pinSecret);
      await saveLocalItem(storageKeys.notesIndex, notesIndex, pinSecret);
      if (activeNote) {
        await saveLocalItem(`${storageKeys.notePrefix}${activeNote.id}`, activeNote, pinSecret);
      }
      if (window.electronAPI?.isDesktop) {
        await Promise.all([
          window.electronAPI.writeJson('config.json', config).catch(() => null),
          window.electronAPI.writeJson(`year-${yearData.year}.json`, yearData).catch(() => null),
        ]);
      }
    }, 300);
  }, [ready, isLocked, config, yearData, notesIndex, activeNote, pinSecret]);

  const syncWithDrive = useCallback(
    async (forceOverwrite = false) => {
      if (!authUser || (authUser.mode !== 'cloud' && authUser.mode !== 'google')) {
        showToast('로그인 후 동기화할 수 있어요.');
        return;
      }
      const isCloud = authUser.mode === 'cloud';
      const listRemote = isCloud ? listCloudFiles : listAppDataFiles;
      const readRemote = <T,>(meta: DriveFileMeta) =>
        isCloud ? readCloudJson<T>(meta.name) : readDriveJson<T>(meta.id);
      const upsertRemote = (
        fileName: string,
        payload: unknown,
        knownId?: string,
        lastKnownModifiedTime?: string,
        force = false
      ) =>
        isCloud
          ? upsertCloudJson(fileName, payload, lastKnownModifiedTime, force)
          : upsertDriveJson(fileName, payload, knownId, lastKnownModifiedTime, force);

      setSyncStatus('saving');
      try {
        const files = await listRemote();
        setDriveFiles(files);
        const map: Record<string, DriveFileMeta> = {};
        files.forEach((f) => {
          map[f.name] = f;
        });

        const cfgFile = map['config.json'];
        let nextCfg = config;
        if (cfgFile && !forceOverwrite) {
          const remoteCfg = await readRemote<ConfigData>(cfgFile);
          if (remoteCfg.updatedAt > config.updatedAt) {
            nextCfg = remoteCfg;
            setConfig(remoteCfg);
            addLog('info', '클라우드에서 최신 config.json을 불러왔습니다.');
          }
        }
        const savedCfg = await upsertRemote(
          'config.json',
          nextCfg,
          cfgFile?.id,
          driveMetaRef.current['config.json']?.modifiedTime,
          forceOverwrite
        );
        driveMetaRef.current['config.json'] = {
          id: savedCfg.id,
          modifiedTime: savedCfg.modifiedTime,
        };

        const yearFileName = `year-${yearData.year}.json`;
        const yFile = map[yearFileName];
        let nextYear = yearData;
        if (yFile && !forceOverwrite) {
          const remoteYear = await readRemote<YearData>(yFile);
          if (remoteYear.updatedAt > yearData.updatedAt) {
            nextYear = remoteYear;
            setYearData(remoteYear);
            addLog('info', `클라우드에서 최신 ${yearFileName}을 불러왔습니다.`);
          }
        }
        const savedYear = await upsertRemote(
          yearFileName,
          nextYear,
          yFile?.id,
          driveMetaRef.current[yearFileName]?.modifiedTime,
          forceOverwrite
        );
        driveMetaRef.current[yearFileName] = {
          id: savedYear.id,
          modifiedTime: savedYear.modifiedTime,
        };

        const savedIdx = await upsertRemote(
          'notes-index.json',
          notesIndex,
          map['notes-index.json']?.id
        );
        driveMetaRef.current['notes-index.json'] = {
          id: savedIdx.id,
          modifiedTime: savedIdx.modifiedTime,
        };

        if (activeNote) {
          const noteName = `note-${activeNote.id}.json`;
          await upsertRemote(noteName, activeNote, map[noteName]?.id);
        }

        const refreshed = await listRemote();
        setDriveFiles(refreshed);
        setConflictRemoteTime(null);
        setSyncStatus('synced');
        addLog('info', isCloud ? 'Cloudflare D1 동기화 완료' : 'Google Drive 동기화 완료');
      } catch (err) {
        if (err instanceof ConflictError) {
          setSyncStatus('conflict');
          setConflictRemoteTime(err.remoteModifiedTime);
          addLog('warn', `동시 수정 충돌 감지 (${err.remoteModifiedTime})`);
          return;
        }
        setSyncStatus('error');
        const msg = err instanceof Error ? err.message : '동기화 오류';
        addLog('error', msg);
        showToast(msg);
      }
    },
    [authUser, config, yearData, notesIndex, activeNote, addLog, showToast]
  );

  const resolveConflict = useCallback(
    async (choice: 'remote' | 'local') => {
      if (choice === 'local') {
        await syncWithDrive(true);
        showToast('내 변경사항으로 클라우드를 업데이트했습니다.');
        return;
      }
      // remote 선택 시 원격 최신 데이터를 강제 로드
      const isCloud = authUser?.mode === 'cloud';
      try {
        const files = isCloud ? await listCloudFiles() : await listAppDataFiles();
        const cfgFile = files.find((f) => f.name === 'config.json');
        const yFile = files.find((f) => f.name === `year-${yearData.year}.json`);
        if (cfgFile) {
          const remoteCfg = isCloud
            ? await readCloudJson<ConfigData>(cfgFile.name)
            : await readDriveJson<ConfigData>(cfgFile.id);
          setConfig(remoteCfg);
          driveMetaRef.current['config.json'] = {
            id: cfgFile.id,
            modifiedTime: cfgFile.modifiedTime,
          };
        }
        if (yFile) {
          const remoteYear = isCloud
            ? await readCloudJson<YearData>(yFile.name)
            : await readDriveJson<YearData>(yFile.id);
          setYearData(remoteYear);
          driveMetaRef.current[`year-${yearData.year}.json`] = {
            id: yFile.id,
            modifiedTime: yFile.modifiedTime,
          };
        }
        setConflictRemoteTime(null);
        setSyncStatus('synced');
        showToast('클라우드의 최신 데이터를 불러왔습니다.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : '원격 데이터 불러오기 실패');
      }
    },
    [authUser, syncWithDrive, yearData.year, showToast]
  );

  // 로그인 상태일 때 변경 후 2.5초 디바운싱 자동 동기화
  useEffect(() => {
    if (
      !ready ||
      isLocked ||
      (authUser?.mode !== 'cloud' && authUser?.mode !== 'google') ||
      syncStatus === 'conflict'
    ) {
      return;
    }
    window.clearTimeout(driveSyncTimer.current);
    driveSyncTimer.current = window.setTimeout(() => {
      syncWithDrive(false);
    }, 2500);
    return () => window.clearTimeout(driveSyncTimer.current);
  }, [ready, isLocked, authUser, config, yearData, notesIndex, activeNote, syncStatus, syncWithDrive]);

  const applyAuthenticatedUser = useCallback(
    (user: AuthUser, label: string) => {
      setAuthUser(user);
      setConfig((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        profile: {
          ...prev.profile,
          displayName: prev.profile.displayName || user.name,
          userIdHash: user.idHash,
        },
      }));
      addLog('info', `${label} (${user.isDeveloper ? '개발자 모드' : '일반 사용자'})`);
      showToast(
        user.isDeveloper ? '개발자 계정으로 로그인했습니다.' : `${user.name}님 환영합니다.`
      );
    },
    [addLog, showToast]
  );

  const loginEmail = useCallback(
    async (email: string, password: string) => {
      const user = await loginWithEmail(email, password);
      applyAuthenticatedUser(user, '이메일 로그인 성공');
    },
    [applyAuthenticatedUser]
  );

  const registerEmail = useCallback(
    async (email: string, password: string, name: string) => {
      const user = await registerWithEmail(email, password, name);
      applyAuthenticatedUser(user, '회원가입 및 로그인 성공');
    },
    [applyAuthenticatedUser]
  );

  const loginGoogle = useCallback(async () => {
    try {
      const user = await signInWithGoogle();
      applyAuthenticatedUser(user, 'Google 로그인 성공');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '로그인에 실패했습니다.';
      addLog('error', msg);
      showToast(msg);
    }
  }, [applyAuthenticatedUser, addLog, showToast]);

  const loginDeveloperDemo = useCallback(
    async (emailInput: string) => {
      const clean = emailInput.trim();
      if (!clean) return;
      const idHash = await sha256Hex(clean.toLowerCase());
      setAuthUser({
        idHash,
        name: '개발자(로컬)',
        email: clean,
        isDeveloper: true,
        mode: 'dev-local',
      });
      addLog('info', '로컬 개발자 모드로 전환되었습니다.');
      showToast('개발자 모드가 활성화되었습니다.');
    },
    [addLog, showToast]
  );

  const logout = useCallback(async () => {
    await Promise.all([logoutSession(), signOutGoogle()]);
    setAuthUser(null);
    setSyncStatus('idle');
    showToast('로그아웃되었습니다.');
  }, [showToast]);

  const unlockWithPin = useCallback(
    async (pin: string): Promise<boolean> => {
      const rawCfg = localStorage.getItem(storageKeys.config);
      if (!rawCfg) return false;
      const loadedCfg = await loadLocalItem<ConfigData>(storageKeys.config, pin);
      if (!loadedCfg) return false;
      if (loadedCfg.profile.lockPinHash && loadedCfg.profile.lockPinSalt) {
        const ok = await verifyPassword(
          pin,
          loadedCfg.profile.lockPinSalt,
          loadedCfg.profile.lockPinHash
        );
        if (!ok) return false;
      }
      setPinSecret(pin);
      setConfig(loadedCfg);
      const y = await loadLocalItem<YearData>(`${storageKeys.yearPrefix}${currentYear}`, pin);
      if (y) setYearData(y);
      const ni = await loadLocalItem<NotesIndex>(storageKeys.notesIndex, pin);
      if (ni) {
        setNotesIndex(ni);
        if (ni.items[0]) {
          const n = await loadLocalItem<LectureNoteData>(
            `${storageKeys.notePrefix}${ni.items[0].id}`,
            pin
          );
          if (n) setActiveNote(n);
        }
      }
      setIsLocked(false);
      return true;
    },
    [currentYear]
  );

  const setLockPin = useCallback(
    async (pin: string) => {
      const { hash, salt } = await hashPassword(pin);
      const nextCfg: ConfigData = {
        ...config,
        updatedAt: Date.now(),
        profile: { ...config.profile, lockPinHash: hash, lockPinSalt: salt },
      };
      setConfig(nextCfg);
      setPinSecret(pin);
      localStorage.setItem(storageKeys.encryptedFlag, '1');
      await saveLocalItem(storageKeys.config, nextCfg, pin);
      await saveLocalItem(`${storageKeys.yearPrefix}${yearData.year}`, yearData, pin);
      await saveLocalItem(storageKeys.notesIndex, notesIndex, pin);
      if (activeNote) {
        await saveLocalItem(`${storageKeys.notePrefix}${activeNote.id}`, activeNote, pin);
      }
      showToast('로컬 잠금 비밀번호(AES-GCM 암호화)가 설정되었습니다.');
    },
    [config, yearData, notesIndex, activeNote, showToast]
  );

  const removeLockPin = useCallback(async () => {
    const nextCfg: ConfigData = {
      ...config,
      updatedAt: Date.now(),
      profile: { ...config.profile, lockPinHash: undefined, lockPinSalt: undefined },
    };
    setConfig(nextCfg);
    setPinSecret(undefined);
    localStorage.removeItem(storageKeys.encryptedFlag);
    await saveLocalItem(storageKeys.config, nextCfg);
    await saveLocalItem(`${storageKeys.yearPrefix}${yearData.year}`, yearData);
    await saveLocalItem(storageKeys.notesIndex, notesIndex);
    if (activeNote) {
      await saveLocalItem(`${storageKeys.notePrefix}${activeNote.id}`, activeNote);
    }
    showToast('로컬 잠금 비밀번호가 해제되었습니다.');
  }, [config, yearData, notesIndex, activeNote, showToast]);

  const setDisplayName = (name: string) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      profile: { ...prev.profile, displayName: name },
    }));

  const setTheme = (theme: ConfigData['profile']['theme']) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      profile: { ...prev.profile, theme },
    }));

  // 양방향 통합 일정
  const addEvent = (
    date: string,
    title: string,
    time = '',
    source: 'today' | 'calendar' = 'today'
  ) => {
    const clean = title.trim();
    if (!clean) return;
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      events: {
        ...prev.events,
        [date]: [
          ...(prev.events[date] || []),
          { id: uid(), time, title: clean, done: false, source },
        ],
      },
    }));
  };

  const toggleEventDone = (date: string, id: string) =>
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      events: {
        ...prev.events,
        [date]: (prev.events[date] || []).map((e) => (e.id === id ? { ...e, done: !e.done } : e)),
      },
    }));

  const updateEvent = (date: string, id: string, patch: Partial<CalendarEvent>) =>
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      events: {
        ...prev.events,
        [date]: (prev.events[date] || []).map((e) => (e.id === id ? { ...e, ...patch } : e)),
      },
    }));

  const deleteEvent = (date: string, id: string) =>
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      events: {
        ...prev.events,
        [date]: (prev.events[date] || []).filter((e) => e.id !== id),
      },
    }));

  // 반복 일정
  const addRecurring = (item: Omit<RecurringSchedule, 'id'>) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      recurringSchedules: [...prev.recurringSchedules, { ...item, id: uid() }],
    }));

  const toggleRecurringDone = (date: string, id: string) =>
    setYearData((prev) => {
      const cur = prev.recurringDone[date] || [];
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      return {
        ...prev,
        updatedAt: Date.now(),
        recurringDone: { ...prev.recurringDone, [date]: next },
      };
    });

  const deleteRecurring = (id: string) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      recurringSchedules: prev.recurringSchedules.filter((r) => r.id !== id),
    }));

  // 투두 리스트
  const addTodo = (date: string, title: string, priority: TodoItem['priority'] = 'normal') => {
    const clean = title.trim();
    if (!clean) return;
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      todos: {
        ...prev.todos,
        [date]: [...(prev.todos[date] || []), { id: uid(), title: clean, done: false, priority }],
      },
    }));
  };

  const toggleTodo = (date: string, id: string) =>
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      todos: {
        ...prev.todos,
        [date]: (prev.todos[date] || []).map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
      },
    }));

  const deleteTodo = (date: string, id: string) =>
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      todos: {
        ...prev.todos,
        [date]: (prev.todos[date] || []).filter((t) => t.id !== id),
      },
    }));

  const setDailyNote = (date: string, text: string) =>
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      notes: { ...prev.notes, [date]: text },
    }));

  // 대학 시간표
  const addCourse = (course: Omit<Course, 'id'>) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      timetables: prev.timetables.map((tt) =>
        tt.id === prev.activeTimetableId
          ? { ...tt, courses: [...tt.courses, { ...course, id: uid() }] }
          : tt
      ),
    }));

  const deleteCourse = (courseId: string) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      timetables: prev.timetables.map((tt) =>
        tt.id === prev.activeTimetableId
          ? { ...tt, courses: tt.courses.filter((c) => c.id !== courseId) }
          : tt
      ),
    }));

  const addSemester = (semester: string) => {
    const id = uid();
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      activeTimetableId: id,
      timetables: [...prev.timetables, { id, semester, courses: [] }],
    }));
  };

  const deleteSemester = (id: string) => {
    setConfig((prev) => {
      if (prev.timetables.length <= 1) return prev;
      const next = prev.timetables.filter((t) => t.id !== id);
      const nextActive =
        prev.activeTimetableId === id ? next[0]?.id || '' : prev.activeTimetableId;
      return {
        ...prev,
        updatedAt: Date.now(),
        activeTimetableId: nextActive,
        timetables: next,
      };
    });
  };

  const setActiveTimetable = (id: string) =>
    setConfig((prev) => ({ ...prev, updatedAt: Date.now(), activeTimetableId: id }));

  // 강의노트
  const selectNote = async (id: string) => {
    const loaded = await loadLocalItem<LectureNoteData>(`${storageKeys.notePrefix}${id}`, pinSecret);
    if (loaded) setActiveNote(loaded);
  };

  const createNote = async (courseName: string, title: string) => {
    const id = uid();
    const now = Date.now();
    const newNote: LectureNoteData = {
      id,
      schemaVersion: 2,
      courseName: courseName || '일반 강의',
      title: title || '새 강의노트',
      textContent: '',
      strokes: [],
      canvasHeight: 520,
      updatedAt: now,
    };
    setNotesIndex((prev) => ({
      ...prev,
      items: [
        {
          id,
          courseName: newNote.courseName,
          title: newNote.title,
          updatedAt: now,
          hasHandwriting: false,
        },
        ...prev.items,
      ],
    }));
    setActiveNote(newNote);
    await saveLocalItem(`${storageKeys.notePrefix}${id}`, newNote, pinSecret);
  };

  const updateActiveNote = (patch: Partial<LectureNoteData>) => {
    setActiveNote((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...patch, updatedAt: Date.now() };
      setNotesIndex((idx) => ({
        ...idx,
        items: idx.items.map((m) =>
          m.id === updated.id
            ? {
                ...m,
                courseName: updated.courseName,
                title: updated.title,
                updatedAt: updated.updatedAt,
                hasHandwriting: updated.strokes.length > 0,
              }
            : m
        ),
      }));
      return updated;
    });
  };

  const deleteNote = async (id: string) => {
    localStorage.removeItem(`${storageKeys.notePrefix}${id}`);
    const remaining = notesIndex.items.filter((m) => m.id !== id);
    setNotesIndex({ ...notesIndex, items: remaining });
    if (activeNote?.id === id) {
      if (remaining[0]) {
        await selectNote(remaining[0].id);
      } else {
        setActiveNote(null);
      }
    }
  };

  // 가계부
  const addIncome = (name: string, amount: number) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      incomes: [...prev.incomes, { id: uid(), name, amount }],
    }));

  const deleteIncome = (id: string) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      incomes: prev.incomes.filter((i) => i.id !== id),
    }));

  const addBill = (bill: Omit<BillItem, 'id'>) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      bills: [...prev.bills, { ...bill, id: uid() }],
    }));

  const deleteBill = (id: string) =>
    setConfig((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      bills: prev.bills.filter((b) => b.id !== id),
    }));

  const toggleBillPaid = (ym: string, billId: string) =>
    setYearData((prev) => {
      const monthMap = { ...(prev.paidBills[ym] || {}) };
      if (monthMap[billId]) delete monthMap[billId];
      else monthMap[billId] = true;
      return {
        ...prev,
        updatedAt: Date.now(),
        paidBills: { ...prev.paidBills, [ym]: monthMap },
      };
    });

  const addExpense = (exp: Omit<ExpenseItem, 'id'>) =>
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      expenses: [{ ...exp, id: uid() }, ...prev.expenses],
    }));

  const deleteExpense = (id: string) =>
    setYearData((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));

  // 개발자 로그인 시 Spring Boot 백엔드에서 피드백 목록 조회
  useEffect(() => {
    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const token = getAccessToken();
    if (!backendUrl || !authUser?.isDeveloper || !token) return;
    fetch(`${backendUrl}/api/admin/feedback`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((list: FeedbackItem[] | null) => {
        if (Array.isArray(list)) {
          setFeedbacks(list);
          saveFeedbacks(list);
        }
      })
      .catch(() => {});
  }, [authUser]);

  // 피드백
  const submitFeedback = async (category: FeedbackItem['category'], message: string) => {
    const clean = message.trim();
    if (!clean) return;
    let item: FeedbackItem = {
      id: uid(),
      category,
      message: clean,
      status: '접수됨',
      createdAt: Date.now(),
      authorLabel: authUser?.name || config.profile.displayName || '익명 사용자',
    };

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    if (backendUrl) {
      try {
        const token = getAccessToken();
        const res = await fetch(`${backendUrl}/api/feedback`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            category: item.category,
            message: item.message,
            authorLabel: item.authorLabel,
          }),
        });
        if (res.ok) {
          item = (await res.json()) as FeedbackItem;
        }
      } catch {
        // 백엔드 미실행 시 로컬 저장으로 폴백
      }
    }

    const next = [item, ...feedbacks];
    setFeedbacks(next);
    saveFeedbacks(next);

    const webhook = import.meta.env.VITE_FEEDBACK_WEBHOOK_URL;
    if (webhook) {
      try {
        await fetch(webhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: item.category,
            message: item.message,
            createdAt: item.createdAt,
            appVersion: '0.1.0',
          }),
        });
      } catch {
        // 웹훅 실패 시에도 로컬 기록은 유지
      }
    }
    showToast('소중한 피드백이 접수되었습니다.');
  };

  const updateFeedbackStatus = (id: string, status: FeedbackItem['status']) => {
    const next = feedbacks.map((f) => (f.id === id ? { ...f, status } : f));
    setFeedbacks(next);
    saveFeedbacks(next);

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const token = getAccessToken();
    if (backendUrl && token) {
      fetch(`${backendUrl}/api/admin/feedback/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      }).catch(() => {});
    }
  };

  // 백업 내보내기 / 가져오기
  const exportBackup = async (encryptPassword?: string) => {
    const notes: Record<string, LectureNoteData> = {};
    for (const m of notesIndex.items) {
      const n = await loadLocalItem<LectureNoteData>(`${storageKeys.notePrefix}${m.id}`, pinSecret);
      if (n) notes[m.id] = n;
    }
    const bundle = { schemaVersion: 2, exportedAt: Date.now(), config, yearData, notesIndex, notes };
    const out = encryptPassword ? await encryptJson(bundle, encryptPassword) : bundle;

    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `planner-backup-${todayYmd()}${encryptPassword ? '.enc' : ''}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    showToast(encryptPassword ? '암호화된 백업 파일을 내려받았습니다.' : '백업 파일을 내려받았습니다.');
  };

  const importBackup = async (rawJson: string, decryptPassword?: string) => {
    const parsed = safeJsonParse<Record<string, unknown>>(rawJson);
    if (parsed && parsed.alg === 'AES-GCM') {
      if (!decryptPassword) throw new Error('암호화된 백업 파일입니다. 비밀번호를 입력해 주세요.');
      const { decryptJson } = await import('../services/crypto');
      const dec = await decryptJson<{
        config: ConfigData;
        yearData: YearData;
        notesIndex?: NotesIndex;
        notes?: Record<string, LectureNoteData>;
      }>(parsed as never, decryptPassword);
      setConfig(dec.config);
      setYearData(dec.yearData);
      if (dec.notesIndex) setNotesIndex(dec.notesIndex);
      if (dec.notes) {
        for (const [id, note] of Object.entries(dec.notes)) {
          await saveLocalItem(`${storageKeys.notePrefix}${id}`, note, pinSecret);
        }
      }
      showToast('암호화된 백업을 복원했습니다.');
      return;
    }

    if (isLegacyBackup(parsed)) {
      const migrated = migrateLegacyBackup(parsed, currentYear);
      setConfig(migrated.config);
      setYearData(migrated.yearData);
      showToast('기존 2027플래너 백업을 새 버전으로 변환해 불러왔습니다.');
      return;
    }

    const v2 = parsed as Record<string, unknown>;
    if (v2 && v2.schemaVersion === 2 && v2.config && v2.yearData) {
      setConfig(v2.config as ConfigData);
      setYearData(v2.yearData as YearData);
      if (v2.notesIndex) setNotesIndex(v2.notesIndex as NotesIndex);
      showToast('백업을 불러왔습니다.');
      return;
    }

    throw new Error('지원하지 않는 백업 파일 형식입니다.');
  };

  const resetAllData = async () => {
    localStorage.clear();
    setPinSecret(undefined);
    setIsLocked(false);
    const c = seedConfig();
    const y = seedYearData(currentYear);
    const s = seedInitialNote();
    setConfig(c);
    setYearData(y);
    setNotesIndex(s.index);
    setActiveNote(s.note);
    showToast('모든 기록을 초기 상태로 되돌렸습니다.');
  };

  const openBrowserTab = useCallback(
    (url: string, title: string) => {
      setBrowserTabs((prev) => {
        const existing = prev.find((t) => t.title === title);
        if (existing) {
          setActiveBrowserTabId(existing.id);
          return prev;
        }
        if (prev.length >= 5) {
          showToast('웹 탭은 최대 5개까지 띄울 수 있습니다. 기존 탭을 닫고 다시 열어주세요.');
          return prev;
        }
        const next = { id: uid(), title, url };
        setActiveBrowserTabId(next.id);
        return [...prev, next];
      });
    },
    [showToast]
  );

  const closeBrowserTab = useCallback((id: string) => {
    setBrowserTabs((prev) => prev.filter((t) => t.id !== id));
    setActiveBrowserTabId((curr) => (curr === id ? null : curr));
  }, []);

  const selectBrowserTab = useCallback((id: string | null) => {
    setActiveBrowserTabId(id);
  }, []);

  return (
    <PlannerContext.Provider
      value={{
        ready,
        isLocked,
        activeTab,
        setActiveTab,
        browserTabs,
        activeBrowserTabId,
        openBrowserTab,
        closeBrowserTab,
        selectBrowserTab,
        selectedDate,
        setSelectedDate,
        config,
        yearData,
        notesIndex,
        activeNote,
        authUser,
        syncStatus,
        syncLogs,
        driveFiles,
        feedbacks,
        toastMsg,
        showToast,
        loginEmail,
        registerEmail,
        loginGoogle,
        loginDeveloperDemo,
        logout,
        unlockWithPin,
        setLockPin,
        removeLockPin,
        syncWithDrive,
        conflictRemoteTime,
        resolveConflict,
        setDisplayName,
        setTheme,
        addEvent,
        toggleEventDone,
        updateEvent,
        deleteEvent,
        addRecurring,
        toggleRecurringDone,
        deleteRecurring,
        addTodo,
        toggleTodo,
        deleteTodo,
        setDailyNote,
        addCourse,
        deleteCourse,
        addSemester,
        deleteSemester,
        setActiveTimetable,
        selectNote,
        createNote,
        updateActiveNote,
        deleteNote,
        addIncome,
        deleteIncome,
        addBill,
        deleteBill,
        toggleBillPaid,
        addExpense,
        deleteExpense,
        submitFeedback,
        updateFeedbackStatus,
        exportBackup,
        importBackup,
        resetAllData,
      }}
    >
      {children}
    </PlannerContext.Provider>
  );
};

export function usePlanner(): PlannerContextValue {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error('usePlanner must be used within PlannerProvider');
  return ctx;
}
