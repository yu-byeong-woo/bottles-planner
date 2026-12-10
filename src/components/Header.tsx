import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Cloud,
  CloudOff,
  GraduationCap,
  LogIn,
  LogOut,
  MessageSquarePlus,
  RefreshCw,
  Settings,
  Shield,
  Terminal,
  Wallet,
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
  { key: 'notes', label: '강의노트', icon: <BookOpen size={15} /> },
  { key: 'money', label: '가계부', icon: <Wallet size={15} /> },
  { key: 'feedback', label: '피드백', icon: <MessageSquarePlus size={15} /> },
];

export const Header: React.FC<HeaderProps> = ({
  onOpenSettings,
  onOpenDevConsole,
  onOpenLogin,
}) => {
  const {
    activeTab,
    setActiveTab,
    authUser,
    config,
    syncStatus,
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

  return (
    <header className="topbar">
      <button className="brand-btn" onClick={() => setActiveTab('today')}>
        <span className="brand-dot">P</span>
        <span>Planner</span>
      </button>

      <nav className="tabs-nav" aria-label="플래너 메뉴">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={`tab-btn ${activeTab === t.key ? 'active' : ''}`}
            onClick={() => setActiveTab(t.key)}
            aria-current={activeTab === t.key ? 'page' : undefined}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      <div className="topbar-right">
        <span className="sync-badge" title="동기화 상태">
          {authUser?.mode === 'cloud' || authUser?.mode === 'google' ? (
            <>
              <Cloud size={14} />
              {syncStatus === 'saving'
                ? '동기화 중…'
                : syncStatus === 'synced'
                  ? authUser.mode === 'cloud'
                    ? '클라우드 동기화됨'
                    : 'Drive 동기화됨'
                  : syncStatus === 'error'
                    ? '동기화 오류'
                    : '연결됨'}
            </>
          ) : (
            <>
              <CloudOff size={14} />
              로컬 저장
            </>
          )}
        </span>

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
          onClick={() => setActiveTab('feedback')}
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
            <button className="pill-btn primary" onClick={() => (onOpenLogin ? onOpenLogin() : loginGoogle())}>
              <LogIn size={14} />
              <span>로그인</span>
            </button>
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
