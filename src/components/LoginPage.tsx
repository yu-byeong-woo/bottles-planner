import React, { useState } from 'react';
import { Cloud, Laptop, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';

interface LoginPageProps {
  onContinueLocal: () => void;
  onOpenLegal: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onContinueLocal, onOpenLegal }) => {
  const { loginEmail, registerEmail } = usePlanner();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await loginEmail(email, password);
      } else {
        await registerEmail(email, password, name);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '요청을 처리하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-shell">
      <div className="card login-card">
        <div className="login-brand">
          <span className="brand-dot" style={{ width: 38, height: 38, fontSize: 17 }}>
            P
          </span>
          <div>
            <strong style={{ fontSize: 18, letterSpacing: '-0.4px' }}>Planner</strong>
            <div className="muted" style={{ fontSize: 12 }}>
              Cloudflare D1 Personal Workspace
            </div>
          </div>
        </div>

        <h1 className="login-title">
          PC와 모바일 어디서나
          <br />
          안전하게 동기화되는 개인 플래너
        </h1>
        <p className="muted login-sub">
          계정으로 로그인하면 일정·시간표·마크다운 강의노트·가계부가 Cloudflare D1에 안전하게 자동 동기화됩니다.
        </p>

        <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
          <button
            type="button"
            className={mode === 'login' ? 'pill-btn primary' : 'pill-btn'}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setMode('login');
              setErrorMsg(null);
            }}
          >
            로그인
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'pill-btn primary' : 'pill-btn'}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => {
              setMode('register');
              setErrorMsg(null);
            }}
          >
            회원가입
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 10 }}>
          {mode === 'register' && (
            <label style={{ display: 'grid', gap: 4 }}>
              <span className="muted" style={{ fontSize: 12 }}>
                이름 (닉네임)
              </span>
              <div style={{ position: 'relative' }}>
                <User
                  size={15}
                  style={{
                    position: 'absolute',
                    left: 11,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    opacity: 0.55,
                  }}
                />
                <input
                  className="input"
                  type="text"
                  placeholder="홍길동"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  style={{ paddingLeft: 34, width: '100%' }}
                  maxLength={30}
                />
              </div>
            </label>
          )}

          <label style={{ display: 'grid', gap: 4 }}>
            <span className="muted" style={{ fontSize: 12 }}>
              이메일
            </span>
            <div style={{ position: 'relative' }}>
              <Mail
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  opacity: 0.55,
                }}
              />
              <input
                className="input"
                type="email"
                required
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ paddingLeft: 34, width: '100%' }}
              />
            </div>
          </label>

          <label style={{ display: 'grid', gap: 4 }}>
            <span className="muted" style={{ fontSize: 12 }}>
              비밀번호 {mode === 'register' && '(8자 이상)'}
            </span>
            <div style={{ position: 'relative' }}>
              <Lock
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  opacity: 0.55,
                }}
              />
              <input
                className="input"
                type="password"
                required
                minLength={8}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ paddingLeft: 34, width: '100%' }}
              />
            </div>
          </label>

          {errorMsg && (
            <div
              role="alert"
              style={{
                fontSize: 12.5,
                color: 'var(--danger)',
                background: 'rgba(239, 68, 68, 0.08)',
                borderRadius: 8,
                padding: '8px 10px',
              }}
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            style={{ width: '100%', justifyContent: 'center', marginTop: 2 }}
            disabled={busy}
          >
            {busy
              ? mode === 'login'
                ? '로그인 중…'
                : '계정 생성 중…'
              : mode === 'login'
                ? '이메일로 로그인'
                : '회원가입하고 시작하기'}
          </button>
        </form>

        <div className="login-actions" style={{ marginTop: 10 }}>
          <button type="button" className="btn-line login-local-btn" onClick={onContinueLocal}>
            로그인 없이 로컬에서 먼저 써보기
          </button>
        </div>

        <div className="login-features">
          <div className="login-feature-item">
            <ShieldCheck size={16} className="login-feat-icon" />
            <div>
              <strong>HttpOnly 세션 보안</strong>
              <span className="muted">브라우저 JS에서 접근 불가한 보안 쿠키 인증</span>
            </div>
          </div>
          <div className="login-feature-item">
            <Cloud size={16} className="login-feat-icon" />
            <div>
              <strong>Cloudflare D1 자동 동기화</strong>
              <span className="muted">새로고침해도 로그인 유지 · 변경 즉시 백업</span>
            </div>
          </div>
          <div className="login-feature-item">
            <Laptop size={16} className="login-feat-icon" />
            <div>
              <strong>PC · 모바일 실시간 연동</strong>
              <span className="muted">일정 · 시간표 · 마크다운 노트 · 가계부</span>
            </div>
          </div>
        </div>

        <div className="login-footer">
          <button
            type="button"
            className="muted"
            style={{ fontSize: 12, textDecoration: 'underline', marginTop: 6 }}
            onClick={onOpenLegal}
          >
            개인정보 처리방침 · 이용약관 및 면책 안내
          </button>
        </div>
      </div>
    </div>
  );
};
