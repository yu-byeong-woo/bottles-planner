import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCircle2,
  Globe,
  GraduationCap,
  LogIn,
  LogOut,
  MessageSquarePlus,
  RefreshCw,
  Settings,
  Shield,
  Terminal,
  Wallet,
  X,
} from 'lucide-react';
import { OFFICIAL_NOTICES } from '../data/notices';
import { SEEN_NOTICE_KEY } from '../pages/NoticesPage';
import { usePlanner } from '../store/PlannerContext';
import { TabKey } from '../types/schema';

interface HeaderProps {
  onOpenSettings: () => void;
  onOpenDevConsole: () => void;
  onOpenLogin?: () => void;
}

const TABS: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
  { key: 'today', label: '메인', icon: <CheckCircle2 size={15} /> },
  { key: 'calendar', label: '캘린더', icon: <Calendar size={15} /> },
  { key: 'timetable', label: '시간표', icon: <GraduationCap size={15} /> },
  { key: 'money', label: '가계부', icon: <Wallet size={15} /> },
  { key: 'sites', label: '사이트', icon: <Globe size={15} /> },
];

export const Header: React.FC<HeaderProps> = ({
  onOpenSettings,
  onOpenDevConsole,
  onOpenLogin,
}) => {
  const {
    activeTab,
    setActiveTab,
    browserTabs,
    activeBrowserTabId,
    selectBrowserTab,
    closeBrowserTab,
    authUser,
    config,
    loginGoogle,
    logout,
    syncWithDrive,
  } = usePlanner();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const initial = (authUser?.name || config.profile.displayName || 'P').trim().slice(0, 1);
  const latestNoticeId = OFFICIAL_NOTICES[0]?.id || '';
  const [seenNoticeId, setSeenNoticeId] = useState<string>(() => {
    try {
      return localStorage.getItem(SEEN_NOTICE_KEY) || '';
    } catch {
      return '';
    }
  });

  const hasUnreadNotice = Boolean(latestNoticeId) && seenNoticeId !== latestNoticeId && activeTab !== 'notices';

  const openNotices = () => {
    if (latestNoticeId) {
      setSeenNoticeId(latestNoticeId);
      try {
        localStorage.setItem(SEEN_NOTICE_KEY, latestNoticeId);
      } catch {
        // ignore
      }
    }
    setActiveTab('notices');
  };

  const inSiteMode = activeTab === 'sites' || activeBrowserTabId !== null;
  const baseTabs = inSiteMode
    ? TABS.filter((t) => t.key === 'today' || t.key === 'sites')
    : TABS;
  const visibleTabs = authUser?.isDeveloper
    ? [...baseTabs, { key: 'admin' as TabKey, label: '개발자', icon: <Shield size={15} /> }]
    : baseTabs;

  return (
    <header className="topbar">
      <button
        className="brand-btn"
        onClick={() => {
          selectBrowserTab(null);
          setActiveTab('today');
        }}
      >
        <span className="brand-dot">P</span>
        <span>Planner</span>
      </button>

      <nav className="tabs-nav" aria-label="플래너 메뉴">
        {visibleTabs.map((t) => (
          <button
            key={t.key}
            className={`tab-btn ${!activeBrowserTabId && activeTab === t.key ? 'active' : ''}`}
            onClick={() => {
              selectBrowserTab(null);
              setActiveTab(t.key);
            }}
            aria-current={!activeBrowserTabId && activeTab === t.key ? 'page' : undefined}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}

        {browserTabs.length > 0 && <span className="tabs-divider" aria-hidden="true" />}

        {browserTabs.map((bt) => (
          <div
            key={bt.id}
            className={`tab-btn web-tab ${activeBrowserTabId === bt.id ? 'active' : ''}`}
          >
            <button
              type="button"
              className="web-tab-main"
              onClick={() => selectBrowserTab(bt.id)}
              title={bt.url}
            >
              <Globe size={13} />
              <span>{bt.title}</span>
            </button>
            <button
              type="button"
              className="web-tab-close"
              aria-label={`${bt.title} 탭 닫기`}
              onClick={(e) => {
                e.stopPropagation();
                closeBrowserTab(bt.id);
              }}
            >
              <X size={12} />
            </button>
          </div>
        ))}
      </nav>

      <div className="topbar-right">
        {/* 상단 공지 아이콘 버튼 (새 공지 시 빨간 점) */}
        <button
          className={`icon-nav ${activeTab === 'notices' ? 'active' : ''}`}
          onClick={openNotices}
          title="업데이트 공지"
          aria-label="업데이트 공지"
          style={{
            position: 'relative',
            borderColor: activeTab === 'notices' ? 'var(--primary)' : undefined,
            color: activeTab === 'notices' ? 'var(--primary)' : undefined,
          }}
        >
          <Bell size={15} />
          {hasUnreadNotice && (
            <span
              aria-label="새 공지 있음"
              style={{
                position: 'absolute',
                top: 2,
                right: 2,
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: 'var(--danger)',
                boxShadow: '0 0 0 2px var(--surface)',
              }}
            />
          )}
        </button>

        {/* 상단 피드백 퀵 버튼 */}
        <button
          className="pill-btn feedback-quick"
          onClick={() => {
            selectBrowserTab(null);
            setActiveTab('feedback');
          }}
          title="피드백 보내기"
        >
          <MessageSquarePlus size={14} />
          <span>피드백</span>
        </button>

        <button className="pill-btn" onClick={onOpenSettings}>
          <Settings size={14} />
          <span>설정 · 백업</span>
        </button>

        {/* 오른쪽 상단 프로필 */}
        <div className="profile-wrap" ref={menuRef}>
          {!authUser ? (
            !window.electronAPI?.isDesktop && (
              <button className="pill-btn primary" onClick={() => (onOpenLogin ? onOpenLogin() : loginGoogle())}>
                <LogIn size={14} />
                <span>로그인</span>
              </button>
            )
          ) : (
            <button
              className="avatar-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-expanded={menuOpen}
              aria-label="프로필 메뉴"
            >
              <span className="avatar-circle">
                {authUser.picture ? (
                  <img src={authUser.picture} alt={authUser.name} referrerPolicy="no-referrer" />
                ) : (
                  initial
                )}
              </span>
              <span>{authUser.name}</span>
              {authUser.isDeveloper && <span className="dev-tag">DEV</span>}
            </button>
          )}

          {menuOpen && authUser && (
            <div className="dropdown-menu">
              <div className="dropdown-header">
                <strong>
                  {authUser.name} {authUser.isDeveloper && <span className="dev-tag">개발자</span>}
                </strong>
                <small>{authUser.email}</small>
                <small style={{ display: 'block', marginTop: 4, opacity: 0.7 }}>
                  ID 해시: {authUser.idHash.slice(0, 12)}…
                </small>
              </div>

              {(authUser.mode === 'cloud' || authUser.mode === 'google') && (
                <button
                  className="dropdown-item"
                  onClick={() => {
                    syncWithDrive();
                    setMenuOpen(false);
                  }}
                >
                  <RefreshCw size={14} />
                  <span>지금 동기화</span>
                </button>
              )}

              <button
                className="dropdown-item"
                onClick={() => {
                  onOpenSettings();
                  setMenuOpen(false);
                }}
              >
                <Shield size={14} />
                <span>설정 · 보안 · 백업</span>
              </button>

              {authUser.isDeveloper && (
                <button
                  className="dropdown-item"
                  onClick={() => {
                    onOpenDevConsole();
                    setMenuOpen(false);
                  }}
                >
                  <Terminal size={14} />
                  <span>개발자 DB · 관리 콘솔</span>
                </button>
              )}

              <button
                className="dropdown-item danger"
                onClick={() => {
                  logout();
                  setMenuOpen(false);
                }}
              >
                <LogOut size={14} />
                <span>로그아웃</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
