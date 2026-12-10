import React, { useState } from 'react';
import { PlannerProvider, usePlanner } from './store/PlannerContext';
import { Header } from './components/Header';
import { LockScreen } from './components/LockScreen';
import { SettingsModal } from './components/SettingsModal';
import { DevConsoleModal } from './components/DevConsoleModal';
import { TodayPage } from './pages/TodayPage';
import { CalendarPage } from './pages/CalendarPage';
import { TimetablePage } from './pages/TimetablePage';
import { LectureNotesPage } from './pages/LectureNotesPage';
import { MoneyPage } from './pages/MoneyPage';
import { FeedbackPage } from './pages/FeedbackPage';

const PlannerAppShell: React.FC = () => {
  const { ready, isLocked, activeTab, toastMsg, conflictRemoteTime, resolveConflict } =
    usePlanner();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [devOpen, setDevOpen] = useState(false);

  if (!ready) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <span className="muted">불러오는 중…</span>
      </div>
    );
  }

  if (isLocked) {
    return <LockScreen />;
  }

  return (
    <div className="app-shell">
      <Header
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenDevConsole={() => setDevOpen(true)}
      />

      <main>
        {activeTab === 'today' && <TodayPage />}
        {activeTab === 'calendar' && <CalendarPage />}
        {activeTab === 'timetable' && <TimetablePage />}
        {activeTab === 'notes' && <LectureNotesPage />}
        {activeTab === 'money' && <MoneyPage />}
        {activeTab === 'feedback' && <FeedbackPage />}
      </main>

      <footer
        style={{
          textAlign: 'center',
          fontSize: 12.5,
          color: 'var(--muted)',
          marginTop: 40,
          lineHeight: 1.7,
        }}
      >
        모든 기록은 이 브라우저 캐시 및 사용자 본인의 Google Drive(`appDataFolder`)에만 안전하게 저장됩니다.
      </footer>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <DevConsoleModal open={devOpen} onClose={() => setDevOpen(false)} />

      {conflictRemoteTime && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h2 style={{ marginTop: 0 }}>다른 기기에서 먼저 수정된 기록이 있습니다</h2>
            <p className="muted" style={{ fontSize: 13.5 }}>
              Google Drive에 더 최신 변경사항(
              {new Date(conflictRemoteTime).toLocaleString()})이 감지되었습니다. 어떤 기록을 유지할까요?
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
              <button className="btn-primary" onClick={() => resolveConflict('remote')}>
                Drive 최신 데이터 불러오기
              </button>
              <button className="btn-danger" onClick={() => resolveConflict('local')}>
                내 현재 변경사항으로 덮어쓰기
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => (
  <PlannerProvider>
    <PlannerAppShell />
  </PlannerProvider>
);

export default App;
