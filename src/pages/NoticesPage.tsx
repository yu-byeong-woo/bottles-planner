import React, { useEffect, useState } from 'react';
import { Check, Copy, Megaphone, Pin, Plus, Trash2 } from 'lucide-react';
import { OFFICIAL_NOTICES } from '../data/notices';
import { usePlanner } from '../store/PlannerContext';
import { NoticeItem } from '../types/schema';
import { todayYmd, uid } from '../utils/date';

const ADMIN_NOTICES_KEY = 'planner.admin.notices.v1';
export const SEEN_NOTICE_KEY = 'planner.notices.seen.v1';

function loadAdminNotices(): NoticeItem[] {
  try {
    const raw = localStorage.getItem(ADMIN_NOTICES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const NoticesPage: React.FC = () => {
  const { authUser } = usePlanner();
  const [adminNotices, setAdminNotices] = useState<NoticeItem[]>(() => loadAdminNotices());

  const [category, setCategory] = useState<NoticeItem['category']>('업데이트');
  const [version, setVersion] = useState('v0.2.1');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const allNotices = [...adminNotices, ...OFFICIAL_NOTICES].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  useEffect(() => {
    if (allNotices[0]) {
      try {
        localStorage.setItem(SEEN_NOTICE_KEY, allNotices[0].id);
      } catch {
        // ignore
      }
    }
  }, [allNotices]);

  const saveAdminList = (next: NoticeItem[]) => {
    setAdminNotices(next);
    try {
      localStorage.setItem(ADMIN_NOTICES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = body
      .split('\n')
      .map((l) => l.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
    if (!title.trim() || lines.length === 0) return;

    const item: NoticeItem = {
      id: `notice-${uid()}`,
      version: version.trim() || 'v0.2.x',
      category,
      title: title.trim(),
      items: lines,
      createdAt: todayYmd(),
      pinned,
    };
    saveAdminList([item, ...adminNotices]);
    setTitle('');
    setBody('');
    setPinned(false);
  };

  const copyNoticeSnippet = async (n: NoticeItem) => {
    const snippet = JSON.stringify(n, null, 2);
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedId(n.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  const categoryBadgeStyle = (cat: NoticeItem['category']): React.CSSProperties => {
    if (cat === '버그수정') {
      return { background: 'var(--danger-soft)', color: 'var(--danger)' };
    }
    if (cat === '업데이트') {
      return { background: 'var(--primary-soft)', color: 'var(--primary)' };
    }
    return { background: 'var(--surface-subtle)', color: 'var(--muted)' };
  };

  return (
    <div
      className={authUser?.isDeveloper ? 'grid-3' : ''}
      style={authUser?.isDeveloper ? { gridTemplateColumns: '360px 1fr' } : { display: 'grid', gap: 16 }}
    >
      {authUser?.isDeveloper && (
        <section className="card">
          <div className="card-head">
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Megaphone size={17} />
              관리자 공지 작성
            </h2>
            <span className="badge-soft">DEV</span>
          </div>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>
            새 업데이트나 버그 수정 내역을 작성하세요. 배포 코드(`src/data/notices.ts`)용 JSON 복사도 지원합니다.
          </p>

          <form onSubmit={handlePublish} style={{ display: 'grid', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(['업데이트', '버그수정', '안내'] as const).map((cat) => (
                <button
                  type="button"
                  key={cat}
                  className={category === cat ? 'pill-btn primary' : 'pill-btn'}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                style={{ width: 96 }}
                placeholder="버전"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
              />
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="공지 제목"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <textarea
              className="textarea"
              style={{ minHeight: 140, resize: 'vertical' }}
              placeholder={'수정된 내용을 한 줄에 하나씩 적어주세요.\n예:\n- 캘린더 일정 추가 오류 수정\n- 시간표 20시까지 확장'}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
            />

            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
              />
              상단 고정 공지
            </label>

            <button className="btn-primary" style={{ justifySelf: 'start', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Plus size={14} /> 공지 등록
            </button>
          </form>
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Megaphone size={18} />
            업데이트 및 공지사항
          </h2>
          <span className="cnt">{allNotices.length}건</span>
        </div>

        <div style={{ display: 'grid', gap: 12 }}>
          {allNotices.map((n) => {
            const isAdminLocal = adminNotices.some((a) => a.id === n.id);
            return (
              <article
                key={n.id}
                style={{
                  padding: '16px 18px',
                  borderRadius: 16,
                  border: '1px solid var(--line)',
                  background: 'var(--surface-subtle)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginBottom: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {n.pinned && (
                      <span className="badge-soft" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Pin size={11} /> 고정
                      </span>
                    )}
                    <span className="badge-soft" style={categoryBadgeStyle(n.category)}>
                      {n.category}
                    </span>
                    <span className="cnt">{n.version}</span>
                    <strong style={{ fontSize: 15 }}>{n.title}</strong>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="muted" style={{ fontSize: 12 }}>
                      {n.createdAt}
                    </span>
                    {authUser?.isDeveloper && (
                      <button
                        type="button"
                        className="pill-btn"
                        style={{ padding: '3px 8px', fontSize: 11.5 }}
                        onClick={() => copyNoticeSnippet(n)}
                        title="notices.ts에 붙여넣을 JSON 복사"
                      >
                        {copiedId === n.id ? <Check size={12} /> : <Copy size={12} />}
                        {copiedId === n.id ? '복사됨' : '코드 복사'}
                      </button>
                    )}
                    {authUser?.isDeveloper && isAdminLocal && (
                      <button
                        type="button"
                        className="del-btn"
                        aria-label="공지 삭제"
                        onClick={() => saveAdminList(adminNotices.filter((a) => a.id !== n.id))}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 5, fontSize: 13.5, lineHeight: 1.6 }}>
                  {n.items.map((line, idx) => (
                    <li key={idx}>{line}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
