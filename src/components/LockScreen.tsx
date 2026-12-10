import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';

const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 30_000;

export const LockScreen: React.FC = () => {
  const { unlockWithPin, resetAllData } = usePlanner();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [failedCount, setFailedCount] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);
  const [remainSec, setRemainSec] = useState(0);

  useEffect(() => {
    if (!lockUntil) return;
    const tick = () => {
      const diff = Math.ceil((lockUntil - Date.now()) / 1000);
      if (diff <= 0) {
        setLockUntil(0);
        setRemainSec(0);
        setFailedCount(0);
      } else {
        setRemainSec(diff);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [lockUntil]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (remainSec > 0) return;
    setError('');
    setBusy(true);
    const ok = await unlockWithPin(pin);
    setBusy(false);
    if (!ok) {
      const nextFails = failedCount + 1;
      setFailedCount(nextFails);
      setPin('');
      if (nextFails >= MAX_ATTEMPTS) {
        setLockUntil(Date.now() + COOLDOWN_MS);
        setError(`비밀번호를 ${MAX_ATTEMPTS}회 연속 틀려 30초간 입력이 제한됩니다.`);
      } else {
        setError(`비밀번호가 올바르지 않습니다. (${nextFails}/${MAX_ATTEMPTS})`);
      }
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div className="card" style={{ width: 'min(380px, 100%)', textAlign: 'center' }}>
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            background: 'var(--primary-soft)',
            color: 'var(--primary)',
            display: 'grid',
            placeItems: 'center',
            margin: '0 auto 14px',
          }}
        >
          <Lock size={22} />
        </div>
        <h2 style={{ margin: '0 0 6px' }}>암호화된 플래너 잠금 해제</h2>
        <p className="muted" style={{ fontSize: 13.5, margin: '0 0 18px' }}>
          AES-GCM으로 암호화 저장된 로컬 데이터를 복호화하려면 비밀번호를 입력하세요.
        </p>
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 10 }}>
          <input
            type="password"
            className="input"
            placeholder="잠금 비밀번호"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            required
            autoFocus
          />
          {error && (
            <div className="red" style={{ fontSize: 13 }}>
              {error}
            </div>
          )}
          <button className="btn-primary" disabled={busy || remainSec > 0}>
            {remainSec > 0 ? `${remainSec}초 후 다시 시도` : busy ? '복호화 중…' : '잠금 해제'}
          </button>
        </form>
        <button
          className="muted"
          style={{ fontSize: 12.5, marginTop: 16, textDecoration: 'underline' }}
          onClick={() => {
            if (confirm('비밀번호를 잊으셨나요? 로컬 데이터를 모두 초기화합니다.')) {
              resetAllData();
            }
          }}
        >
          비밀번호 분실 시 데이터 초기화
        </button>
      </div>
    </div>
  );
};
