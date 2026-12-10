import React, { useState } from 'react';
import { Cloud, Laptop, ShieldCheck, Sparkles } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';

interface LoginPageProps {
  onContinueLocal: () => void;
  onOpenLegal: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onContinueLocal, onOpenLegal }) => {
  const { loginGoogle } = usePlanner();
  const [busy, setBusy] = useState(false);

  const handleGoogleLogin = async () => {
    setBusy(true);
    try {
      await loginGoogle();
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
              BYOS Personal Workspace
            </div>
          </div>
        </div>

        <h1 className="login-title">
          내 Google Drive에만 저장되는
          <br />
          안전한 개인 플래너
        </h1>
        <p className="muted login-sub">
          별도 서버나 공용 DB 없이, PC와 모바일에서 일정·시간표·마크다운 강의노트·가계부를 실시간으로 동기화하세요.
        </p>

        <div className="login-actions">
          <button
            type="button"
            className="btn-primary login-google-btn"
            onClick={handleGoogleLogin}
            disabled={busy}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>{busy ? 'Google 연결 중…' : 'Google 계정으로 시작하기'}</span>
          </button>

          <button type="button" className="btn-line login-local-btn" onClick={onContinueLocal}>
            로그인 없이 로컬에서 먼저 써보기
          </button>
        </div>

        <div className="login-features">
          <div className="login-feature-item">
            <ShieldCheck size={16} className="login-feat-icon" />
            <div>
              <strong>Zero-DB 보안</strong>
              <span className="muted">개발자 서버에 개인정보를 저장하지 않음</span>
            </div>
          </div>
          <div className="login-feature-item">
            <Cloud size={16} className="login-feat-icon" />
            <div>
              <strong>내 Drive 자동 동기화</strong>
              <span className="muted">본인 Google Drive 숨김 폴더에만 보관</span>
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
          <div className="muted" style={{ fontSize: 12, lineHeight: 1.55 }}>
            <Sparkles size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            개인정보 처리 안내 (서버에 개인정보를 수집·저장하지 않으며, 모든 데이터는 사용자 본인의 Google Drive에만 보관됩니다)
          </div>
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
