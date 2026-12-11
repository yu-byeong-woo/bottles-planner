import React, { useEffect, useState } from 'react';
import { PlannerProvider, usePlanner } from './store/PlannerContext';
import { Header } from './components/Header';
import { LockScreen } from './components/LockScreen';
import { LoginPage } from './components/LoginPage';
import { SettingsModal } from './components/SettingsModal';
import { DevConsoleModal } from './components/DevConsoleModal';
import { LegalModal } from './components/LegalModal';
import { TodayPage } from './pages/TodayPage';
import { CalendarPage } from './pages/CalendarPage';
import { TimetablePage } from './pages/TimetablePage';
import { MoneyPage } from './pages/MoneyPage';
import { AdminPage } from './pages/AdminPage';
import { NoticesPage } from './pages/NoticesPage';
import { FeedbackPage } from './pages/FeedbackPage';

const PlannerAppShell: React.FC = () => {
  const { ready, isLocked, authUser, activeTab, toastMsg, conflictRemoteTime, resolveConflict } =
    usePlanner();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [localContinue, setLocalContinue] = useState(() => Boolean(window.electronAPI?.isDesktop));
  const [updateInfo, setUpdateInfo] = useState<{ latestVersion: string; releaseUrl: string } | null>(
    null
  );

  useEffect(() => {
    if (!window.electronAPI?.isDesktop) return;
    window.electronAPI
      .checkUpdate()
      .then((res) => {
        if (res.hasUpdate && res.latestVersion && res.releaseUrl) {
          setUpdateInfo({ latestVersion: res.latestVersion, releaseUrl: res.releaseUrl });
        }
      })
      .catch(() => null);
  }, []);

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

  const isSyncedUser = authUser?.mode === 'cloud' || authUser?.mode === 'google';

  if (!isSyncedUser && !localContinue) {
    return (
      <>
        <LoginPage
          onContinueLocal={() => setLocalContinue(true)}
          onOpenLegal={() => setLegalOpen(true)}
        />
        <LegalModal open={legalOpen} onClose={() => setLegalOpen(false)} />
        {toastMsg && (
          <div className="toast" role="status">
            {toastMsg}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="app-shell">
      <Header
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenDevConsole={() => setDevOpen(true)}
        onOpenLogin={() => setLocalContinue(false)}
      />

      {updateInfo && (
        <div className="modal-backdrop" onClick={() => setUpdateInfo(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>새 버전(v{updateInfo.latestVersion}) 업데이트 안내</h2>
            <p className="muted" style={{ fontSize: 13.5, lineHeight: 1.6 }}>
              새로운 버전이 출시되었습니다! 다운로드 후 기존 <strong>Planner</strong> 앱 위에
              덮어쓰기(대치)하시면 내 문서 폴더의 데이터는 그대로 유지된 채 최신 버전으로 업데이트됩니다.
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
              <button type="button" className="btn-line" onClick={() => setUpdateInfo(null)}>
                나중에
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => window.electronAPI?.openExternal(updateInfo.releaseUrl)}
              >
                업데이트 다운로드
              </button>
            </div>
          </div>
        </div>
      )}

      <main key={activeTab} className="page-transition">
        {activeTab === 'today' && <TodayPage />}
        {activeTab === 'calendar' && <CalendarPage />}
        {activeTab === 'timetable' && <TimetablePage />}
        {activeTab === 'money' && <MoneyPage />}
        {activeTab === 'admin' && authUser?.isDeveloper && <AdminPage />}
        {activeTab === 'notices' && <NoticesPage />}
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
        <div>
          개인정보 처리 안내 (비밀번호는 PBKDF2로 암호화되며, 보안 세션 쿠키를 통해 본인 데이터만 안전하게 동기화됩니다)
        </div>
        <div style={{ marginTop: 4 }}>
          <button
            type="button"
            className="muted"
            style={{ textDecoration: 'underline', fontSize: 12 }}
            onClick={() => setLegalOpen(true)}
          >
            개인정보 처리방침 · 이용약관 및 면책 안내
          </button>
          <span style={{ margin: '0 8px', opacity: 0.5 }}>·</span>
          <span style={{ fontSize: 12 }}>Weather data by Open-Meteo.com (CC-BY 4.0)</span>
        </div>
      </footer>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <DevConsoleModal open={devOpen} onClose={() => setDevOpen(false)} />
      <LegalModal open={legalOpen} onClose={() => setLegalOpen(false)} />

      {conflictRemoteTime && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <h2 style={{ marginTop: 0 }}>다른 기기에서 먼저 수정된 기록이 있습니다</h2>
            <p className="muted" style={{ fontSize: 13.5 }}>
              클라우드에 더 최신 변경사항(
              {new Date(conflictRemoteTime).toLocaleString()})이 감지되었습니다. 어떤 기록을 유지할까요?
            </p>
            <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
              <button className="btn-primary" onClick={() => resolveConflict('remote')}>
                클라우드 최신 데이터 불러오기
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
