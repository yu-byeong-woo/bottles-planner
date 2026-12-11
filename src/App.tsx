import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, Fingerprint, RotateCw, X } from 'lucide-react';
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
import { SitesPage } from './pages/SitesPage';
import { AdminPage } from './pages/AdminPage';
import { NoticesPage } from './pages/NoticesPage';
import { FeedbackPage } from './pages/FeedbackPage';

const PlannerAppShell: React.FC = () => {
  const {
    ready,
    isLocked,
    authUser,
    activeTab,
    browserTabs,
    activeBrowserTabId,
    closeBrowserTab,
    selectBrowserTab,
    toastMsg,
    showToast,
    conflictRemoteTime,
    resolveConflict,
  } = usePlanner();
  const webviewRefs = useRef<Record<string, any>>({});

  const handleTouchIdAutofill = async (siteTitle: string) => {
    const activeRef = activeBrowserTabId ? webviewRefs.current[activeBrowserTabId] : null;
    if (!activeRef || !window.electronAPI?.getLoginWithAuth) return;
    try {
      const creds = await window.electronAPI.getLoginWithAuth(siteTitle);
      const uJson = JSON.stringify(creds.username);
      const pJson = JSON.stringify(creds.password);
      const filled = await activeRef.executeJavaScript(`(() => {
        const setVal = (el, val) => {
          const proto = window.HTMLInputElement.prototype;
          const desc = Object.getOwnPropertyDescriptor(proto, 'value');
          if (desc && desc.set) desc.set.call(el, val);
          else el.value = val;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        };
        const passEl = Array.from(document.querySelectorAll('input[type="password"]')).find((el) => el.offsetParent !== null);
        const userEl = Array.from(document.querySelectorAll('input[type="text"], input[type="email"], input:not([type])'))
          .find((el) => el.offsetParent !== null && !el.disabled && !el.readOnly);
        if (userEl) setVal(userEl, ${uJson});
        if (passEl) setVal(passEl, ${pJson});
        return Boolean(userEl || passEl);
      })()`);
      if (filled) {
        showToast('Touch ID 인증 완료 — 로그인 정보를 입력했습니다.');
      } else {
        showToast('현재 화면에서 로그인 입력칸을 찾지 못했습니다.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Touch ID 인증이 취소되었거나 실패했습니다.');
    }
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [devOpen, setDevOpen] = useState(false);
  const [legalOpen, setLegalOpen] = useState(false);
  const [localContinue, setLocalContinue] = useState(() => Boolean(window.electronAPI?.isDesktop));
  const [updateInfo, setUpdateInfo] = useState<{
    latestVersion: string;
    releaseUrl: string;
    dmgUrl?: string | null;
    dmgName?: string | null;
  } | null>(null);
  const [downloadPct, setDownloadPct] = useState<number | null>(null);
  const [downloadErr, setDownloadErr] = useState<string | null>(null);

  useEffect(() => {
    if (!window.electronAPI?.isDesktop) return;
    const unsub = window.electronAPI.onDownloadProgress((p) => {
      setDownloadPct(p.percent);
    });
    window.electronAPI
      .checkUpdate()
      .then((res) => {
        if (res.hasUpdate && res.latestVersion && res.releaseUrl) {
          setUpdateInfo({
            latestVersion: res.latestVersion,
            releaseUrl: res.releaseUrl,
            dmgUrl: res.dmgUrl,
            dmgName: res.dmgName,
          });
        }
      })
      .catch(() => null);
    return () => unsub();
  }, []);

  const handleDirectUpdate = async () => {
    if (!updateInfo) return;
    if (!updateInfo.dmgUrl || !window.electronAPI?.downloadAndOpenUpdate) {
      window.electronAPI?.openExternal(updateInfo.releaseUrl);
      return;
    }
    setDownloadErr(null);
    setDownloadPct(0);
    try {
      await window.electronAPI.downloadAndOpenUpdate(updateInfo.dmgUrl, updateInfo.dmgName);
      setDownloadPct(100);
    } catch (err) {
      setDownloadErr(err instanceof Error ? err.message : '다운로드에 실패했습니다.');
      setDownloadPct(null);
    }
  };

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
        <div className="modal-backdrop" onClick={() => downloadPct === null && setUpdateInfo(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>새 버전(v{updateInfo.latestVersion}) 업데이트</h2>
            <p className="muted" style={{ fontSize: 13.5, lineHeight: 1.6 }}>
              버튼을 누르면 최신 설치 파일이 바로 다운로드되고 설치 창이 자동으로 열립니다.
              열린 창에서 기존 <strong>Planner</strong> 위로 드래그해 <strong>대치</strong>하세요.
            </p>
            {downloadPct !== null && (
              <div style={{ marginTop: 12 }}>
                <div className="admin-bar-track">
                  <div className="admin-bar-fill" style={{ width: `${downloadPct}%` }} />
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                  {downloadPct < 100
                    ? `다운로드 중… ${downloadPct}%`
                    : '다운로드 완료! 설치 창이 열리면 Applications로 드래그하세요.'}
                </div>
              </div>
            )}
            {downloadErr && (
              <p style={{ color: 'var(--danger)', fontSize: 12.5, marginTop: 8 }}>{downloadErr}</p>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-line"
                disabled={downloadPct !== null && downloadPct < 100}
                onClick={() => setUpdateInfo(null)}
              >
                나중에
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={downloadPct !== null && downloadPct < 100}
                onClick={handleDirectUpdate}
              >
                {downloadPct !== null && downloadPct < 100 ? `받는 중 (${downloadPct}%)` : '지금 업데이트'}
              </button>
            </div>
          </div>
        </div>
      )}

      {browserTabs.length > 0 && (
        <div
          className="webview-shell card"
          style={{ display: activeBrowserTabId ? 'flex' : 'none' }}
        >
          {(() => {
            const currentWebTab = browserTabs.find((t) => t.id === activeBrowserTabId);
            const activeRef = activeBrowserTabId ? webviewRefs.current[activeBrowserTabId] : null;
            return (
              <div className="webview-bar">
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="icon-nav"
                    aria-label="뒤로"
                    onClick={() => activeRef?.canGoBack?.() && activeRef.goBack()}
                  >
                    <ArrowLeft size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-nav"
                    aria-label="앞으로"
                    onClick={() => activeRef?.canGoForward?.() && activeRef.goForward()}
                  >
                    <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    className="icon-nav"
                    aria-label="새로고침"
                    onClick={() => activeRef?.reload?.()}
                  >
                    <RotateCw size={14} />
                  </button>
                </div>
                <span className="webview-url muted">
                  {currentWebTab ? `${currentWebTab.title} · ${currentWebTab.url}` : ''}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {currentWebTab && window.electronAPI?.isDesktop && (
                    <button
                      type="button"
                      className="pill-btn primary"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => handleTouchIdAutofill(currentWebTab.title)}
                      title="Touch ID 인증 후 저장된 아이디/비밀번호 자동 입력"
                    >
                      <Fingerprint size={13} />
                      <span>Touch ID 자동입력</span>
                    </button>
                  )}
                  {currentWebTab && (
                    <button
                      type="button"
                      className="pill-btn"
                      style={{ padding: '4px 10px', fontSize: 12 }}
                      onClick={() => window.electronAPI?.openExternal(currentWebTab.url)}
                    >
                      <ExternalLink size={12} />
                      <span>크롬으로 열기</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="pill-btn"
                    style={{ padding: '4px 10px', fontSize: 12 }}
                    onClick={() => selectBrowserTab(null)}
                  >
                    플래너로
                  </button>
                  {currentWebTab && (
                    <button
                      type="button"
                      className="icon-nav"
                      aria-label="탭 닫기"
                      onClick={() => closeBrowserTab(currentWebTab.id)}
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="webview-stage">
            {browserTabs.map((bt) => (
              <webview
                key={bt.id}
                ref={(el: any) => {
                  if (el) webviewRefs.current[bt.id] = el;
                  else delete webviewRefs.current[bt.id];
                }}
                src={bt.url}
                partition="persist:planner-web"
                allowpopups={true}
                style={{
                  width: '100%',
                  height: '100%',
                  display: bt.id === activeBrowserTabId ? 'flex' : 'none',
                }}
              />
            ))}
          </div>
        </div>
      )}

      <main
        key={activeTab}
        className="page-transition"
        style={{ display: activeBrowserTabId ? 'none' : undefined }}
      >
        {activeTab === 'today' && <TodayPage />}
        {activeTab === 'calendar' && <CalendarPage />}
        {activeTab === 'timetable' && <TimetablePage />}
        {activeTab === 'money' && <MoneyPage />}
        {activeTab === 'sites' && <SitesPage />}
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
