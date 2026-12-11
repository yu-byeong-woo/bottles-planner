import React, { useCallback, useEffect, useState } from 'react';
import {
  ExternalLink,
  Fingerprint,
  Globe,
  GraduationCap,
  Instagram,
  KeyRound,
  LayoutGrid,
  Trash2,
  Youtube,
} from 'lucide-react';
import { QUICK_SITES } from '../data/sites';
import { usePlanner } from '../store/PlannerContext';

const SITE_ICONS: Record<string, React.ReactNode> = {
  학교: <GraduationCap size={18} />,
  와플i: <LayoutGrid size={18} />,
  구글: <Globe size={18} />,
  인스타: <Instagram size={18} />,
  유튜브: <Youtube size={18} />,
};

export const SitesPage: React.FC = () => {
  const { browserTabs, openBrowserTab, showToast } = usePlanner();
  const isDesktop = Boolean(window.electronAPI?.isDesktop);

  const [savedLogins, setSavedLogins] = useState<Array<{ siteKey: string; username: string }>>([]);
  const [siteKey, setSiteKey] = useState(QUICK_SITES[1].key); // 기본 와플i
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const loadSaved = useCallback(async () => {
    if (!window.electronAPI?.listSavedLogins) return;
    const list = await window.electronAPI.listSavedLogins().catch(() => []);
    setSavedLogins(list);
  }, []);

  useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  const handleSaveCreds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!window.electronAPI?.saveLogin) return;
    try {
      await window.electronAPI.saveLogin(siteKey, username, password);
      setUsername('');
      setPassword('');
      await loadSaved();
      showToast(`${siteKey} 계정이 Keychain에 암호화 저장되었습니다.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '계정 저장에 실패했습니다.');
    }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="card">
        <div className="card-head">
          <div>
            <h1 style={{ margin: 0, fontSize: 22 }}>사이트 바로가기</h1>
            <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
              {isDesktop
                ? `클릭하면 상단에 웹 탭으로 열립니다. (최대 5개 · 현재 ${browserTabs.length}/5개 열림)`
                : '클릭하면 새 탭으로 열립니다.'}
            </p>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
            gap: 10,
          }}
        >
          {QUICK_SITES.map((s) => (
            <button
              key={s.key}
              type="button"
              className={`quick-link-btn ${s.cls}`}
              style={{
                justifyContent: 'space-between',
                padding: '14px 16px',
                borderRadius: 16,
                textAlign: 'left',
              }}
              onClick={() => {
                if (isDesktop) {
                  openBrowserTab(s.url, s.label);
                } else {
                  window.open(s.url, '_blank', 'noopener,noreferrer');
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {SITE_ICONS[s.key] || <Globe size={18} />}
                <div>
                  <div style={{ fontWeight: 800, fontSize: 14 }}>{s.label}</div>
                  <div className="muted" style={{ fontSize: 11.5, fontWeight: 500 }}>
                    {s.desc}
                  </div>
                </div>
              </div>
              <ExternalLink size={14} style={{ opacity: 0.6 }} />
            </button>
          ))}
        </div>
      </section>

      {isDesktop && (
        <section className="card">
          <div className="card-head">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Fingerprint size={18} style={{ color: 'var(--primary)' }} />
              Touch ID 자동로그인 계정 관리
            </h2>
          </div>
          <p className="muted" style={{ margin: '0 0 14px', fontSize: 13 }}>
            아이디와 비밀번호는 Mac Keychain으로 암호화되어 내 컴퓨터에만 저장되며, 웹 탭에서{' '}
            <strong>Touch ID 자동입력</strong>을 누를 때 지문 인증 후 자동으로 채워집니다.
          </p>

          <form
            onSubmit={handleSaveCreds}
            style={{
              display: 'grid',
              gridTemplateColumns: '140px 1fr 1fr auto',
              gap: 8,
              alignItems: 'center',
            }}
          >
            <select
              className="select"
              value={siteKey}
              onChange={(e) => setSiteKey(e.target.value)}
            >
              {QUICK_SITES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
            <input
              className="input"
              placeholder="아이디 / 학번 / 이메일"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <input
              className="input"
              type="password"
              placeholder="비밀번호"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit" className="btn-primary">
              <KeyRound size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              암호화 저장
            </button>
          </form>

          {savedLogins.length > 0 && (
            <div style={{ display: 'grid', gap: 6, marginTop: 14 }}>
              {savedLogins.map((item) => (
                <div className="list-row" key={item.siteKey}>
                  <span className="pill-badge">{item.siteKey}</span>
                  <div className="row-body">
                    <span className="row-title">{item.username}</span>
                    <span className="row-sub">Keychain 암호화됨 · Touch ID 보호</span>
                  </div>
                  <button
                    type="button"
                    className="del-btn"
                    aria-label={`${item.siteKey} 저장 계정 삭제`}
                    onClick={async () => {
                      await window.electronAPI?.deleteLogin(item.siteKey);
                      await loadSaved();
                      showToast(`${item.siteKey} 저장 계정이 삭제되었습니다.`);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
