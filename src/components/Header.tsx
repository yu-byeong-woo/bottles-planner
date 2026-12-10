import React, { useEffect, useRef, useState } from 'react';
import {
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
import { usePlanner } from '../store/PlannerContext';
import { TabKey } from '../types/schema';

interface HeaderProps {
  onOpenSettings: () => void;
  onOpenDevConsole: () => void;
}

const TABS: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
  { key: 'today', label: '오늘', icon: <CheckCircle2 size={15} /> },
  { key: 'calendar', label: '캘린더', icon: <Calendar size={15} /> },
  { key: 'timetable', label: '시간표', icon: <GraduationCap size={15} /> },
  { key: 'notes', label: '강의노트', icon: <BookOpen size={15} /> },
  { key: 'money', label: '가계부', icon: <Wallet size={15} /> },
  { key: 'feedback', label: '피드백', icon: <MessageSquarePlus size={15} /> },
];

export const Header: React.FC<HeaderProps> = ({ onOpenSettings, onOpenDevConsole }) => {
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
          {authUser?.mode === 'google' ? (
            <>
              <Cloud size={14} />
              {syncStatus === 'saving'
                ? '동기화 중…'
                : syncStatus === 'synced'
                  ? 'Drive 동기화됨'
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
            <button className="pill-btn primary" onClick={loginGoogle}>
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

              {authUser.mode === 'google' && (
                <button
                  className="dropdown-item"
                  onClick={() => {
                    syncWithDrive();
                    setMenuOpen(false);
                  }}
                >
                  <RefreshCw size={14} />
                  <span>지금 Drive 동기화</span>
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
