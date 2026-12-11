import React, { useState } from 'react';
import { Download, Lock, RefreshCw, ShieldCheck, Upload, X } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ open, onClose }) => {
  const {
    config,
    authUser,
    setDisplayName,
    setTheme,
    loginGoogle,
    loginDeveloperDemo,
    syncWithDrive,
    setLockPin,
    removeLockPin,
    exportBackup,
    importBackup,
    resetAllData,
    showToast,
  } = usePlanner();

  const [nameInput, setNameInput] = useState(config.profile.displayName);
  const [pinInput, setPinInput] = useState('');
  const [backupPw, setBackupPw] = useState('');
  const [devEmail, setDevEmail] = useState('');
  const [desktopInfo, setDesktopInfo] = useState<{ version: string; dataDir: string } | null>(null);

  React.useEffect(() => {
    if (open && window.electronAPI?.isDesktop) {
      window.electronAPI
        .getAppInfo()
        .then((info) => setDesktopInfo({ version: info.version, dataDir: info.dataDir }))
        .catch(() => null);
    }
  }, [open]);

  if (!open) return null;

  const hasPin = Boolean(config.profile.lockPinHash);

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      await importBackup(text, backupPw || undefined);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : '백업 복원에 실패했습니다.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="card-head">
          <h2>설정 · 보안 · 백업</h2>
          <button className="del-btn" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        {/* 이름 & 테마 */}
        <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
          <label style={{ fontSize: 13, fontWeight: 600 }}>표시 이름</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              style={{ flex: 1 }}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="인사말에 표시할 이름"
              maxLength={24}
            />
            <button
              className="btn-primary"
              onClick={() => {
                setDisplayName(nameInput.trim());
                showToast('이름이 저장되었습니다.');
              }}
            >
              저장
            </button>
          </div>

          <label style={{ fontSize: 13, fontWeight: 600, marginTop: 6 }}>화면 테마</label>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['light', 'dark', 'system'] as const).map((t) => (
              <button
                key={t}
                className={config.profile.theme === t ? 'btn-primary' : 'btn-line'}
                style={{ flex: 1 }}
                onClick={() => setTheme(t)}
              >
                {t === 'light' ? '라이트' : t === 'dark' ? '다크' : '시스템'}
              </button>
            ))}
          </div>
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '18px 0' }} />

        {/* 클라우드 동기화 & 데스크톱 로컬 폴더 */}
        {window.electronAPI?.isDesktop ? (
          <div style={{ display: 'grid', gap: 8 }}>
            <strong style={{ fontSize: 14 }}>
              내 컴퓨터 저장 폴더 (v{desktopInfo?.version || '0.3.2'})
            </strong>
            <p className="muted" style={{ fontSize: 12.5, margin: 0, wordBreak: 'break-all' }}>
              현재 저장 위치: <code>{desktopInfo?.dataDir || '~/Documents/Planner'}</code>
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                className="btn-line"
                onClick={() => window.electronAPI?.openDataDir()}
              >
                폴더 열기
              </button>
              <button
                className="btn-primary"
                onClick={async () => {
                  const res = await window.electronAPI?.chooseDataDir();
                  if (res && !res.canceled) {
                    setDesktopInfo((prev) =>
                      prev ? { ...prev, dataDir: res.dataDir } : { version: '0.3.2', dataDir: res.dataDir }
                    );
                    showToast('저장 폴더가 변경되었습니다.');
                  }
                }}
              >
                저장 위치 변경
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            <strong style={{ fontSize: 14 }}>클라우드 동기화 (Cloudflare D1)</strong>
            <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
              로그인한 계정의 일정·시간표·노트·가계부는 Cloudflare D1에 안전하게 자동 동기화됩니다.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {(authUser?.mode === 'cloud' || authUser?.mode === 'google') ? (
                <button className="btn-line" onClick={() => syncWithDrive()}>
                  <RefreshCw size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                  지금 동기화
                </button>
              ) : (
                <button className="btn-primary" onClick={loginGoogle}>
                  Google 계정 연결 (선택)
                </button>
              )}
            </div>

          {/* 로컬 개발자 모드 테스트 로그인 (OAuth 미설정 상태에서도 개발자 콘솔 확인 가능) */}
          {import.meta.env.DEV && !authUser?.isDeveloper && (
            <div
              style={{
                marginTop: 8,
                padding: 10,
                borderRadius: 12,
                background: 'var(--surface-subtle)',
                display: 'grid',
                gap: 6,
              }}
            >
              <small className="muted">개발 환경 전용: 로컬 개발자 모드 테스트</small>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input"
                  style={{ flex: 1 }}
                  placeholder="개발자 이메일 입력"
                  value={devEmail}
                  onChange={(e) => setDevEmail(e.target.value)}
                />
                <button
                  className="btn-line"
                  onClick={() => devEmail.trim() && loginDeveloperDemo(devEmail)}
                >
                  DEV 진입
                </button>
              </div>
            </div>
          )}
          </div>
        )}

        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '18px 0' }} />

        {/* 로컬 암호화 잠금 (PBKDF2 + AES-GCM) */}
        <div style={{ display: 'grid', gap: 8 }}>
          <strong style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={16} /> 로컬 데이터 암호화 잠금 (AES-GCM)
          </strong>
          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
            비밀번호를 설정하면 브라우저에 저장되는 모든 기록이 PBKDF2 + AES-256-GCM으로 암호화되며 비밀번호는 단방향 해시로만 검증됩니다.
          </p>
          {hasPin ? (
            <button className="btn-line" onClick={removeLockPin}>
              <Lock size={14} style={{ marginRight: 6, verticalAlign: 'middle' }} />
              로컬 암호화 잠금 해제하기
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="password"
                className="input"
                style={{ flex: 1 }}
                placeholder="잠금 비밀번호 (4자 이상)"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
              />
              <button
                className="btn-primary"
                onClick={async () => {
                  if (pinInput.length < 4) {
                    showToast('비밀번호는 4자 이상 입력해 주세요.');
                    return;
                  }
                  await setLockPin(pinInput);
                  setPinInput('');
                }}
              >
                잠금 설정
              </button>
            </div>
          )}
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '18px 0' }} />

        {/* 백업 내보내기 / 가져오기 (구버전 2027플래너.html 호환) */}
        <div style={{ display: 'grid', gap: 8 }}>
          <strong style={{ fontSize: 14 }}>JSON 백업 내보내기 / 가져오기</strong>
          <input
            type="password"
            className="input"
            placeholder="선택: 백업 암호화/복호화 비밀번호 (비우면 일반 JSON)"
            value={backupPw}
            onChange={(e) => setBackupPw(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn-line" onClick={() => exportBackup(backupPw || undefined)}>
              <Download size={14} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              백업 내보내기
            </button>
            <label className="btn-line" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Upload size={14} />
              백업 가져오기 (v1 호환)
              <input type="file" accept="application/json,.json" hidden onChange={handleFileImport} />
            </label>
          </div>
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '18px 0' }} />

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <button
            className="btn-danger"
            onClick={() => {
              if (confirm('모든 로컬 기록을 삭제하고 초기 예시 상태로 되돌릴까요?')) {
                resetAllData();
                onClose();
              }
            }}
          >
            전체 초기화
          </button>
          <button className="btn-primary" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>
    </div>
  );
};
