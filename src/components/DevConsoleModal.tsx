import React, { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw, Terminal, X } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';

interface AdminStats {
  totalUsers: number;
  todaySignups: number;
  activeSessions: number;
  totalDocuments: number;
  totalBytes: number;
  totalFeedbacks: number;
}

interface DevConsoleModalProps {
  open: boolean;
  onClose: () => void;
}

export const DevConsoleModal: React.FC<DevConsoleModalProps> = ({ open, onClose }) => {
  const {
    authUser,
    config,
    yearData,
    driveFiles,
    syncLogs,
    feedbacks,
    syncWithDrive,
    updateFeedbackStatus,
  } = usePlanner();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const res = await fetch('/api/admin/stats', { credentials: 'same-origin' });
      if (res.ok) {
        setStats((await res.json()) as AdminStats);
      }
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && authUser?.isDeveloper) {
      loadStats();
    }
  }, [open, authUser?.isDeveloper, loadStats]);

  if (!open || !authUser?.isDeveloper) return null;

  const totalEvents = Object.values(yearData.events).reduce((acc, a) => acc + a.length, 0);
  const totalTodos = Object.values(yearData.todos).reduce((acc, a) => acc + a.length, 0);
  const formatBytes = (b: number) =>
    b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(2)} MB`;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        style={{ width: 'min(720px, 100%)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="card-head">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Terminal size={18} />
            개발자 전용 관리 콘솔
          </h2>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button className="pill-btn" onClick={loadStats} disabled={statsLoading}>
              <RefreshCw size={13} /> {statsLoading ? '조회 중…' : '통계 새로고침'}
            </button>
            <button className="del-btn" onClick={onClose} aria-label="닫기">
              <X size={18} />
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
            marginBottom: 16,
          }}
        >
          <div className="card" style={{ padding: 12 }}>
            <small className="muted">가입자 (오늘 신규)</small>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {stats ? `${stats.totalUsers}명 (+${stats.todaySignups})` : '-'}
            </div>
          </div>
          <div className="card" style={{ padding: 12 }}>
            <small className="muted">활성 로그인 세션</small>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {stats ? `${stats.activeSessions}개` : '-'}
            </div>
          </div>
          <div className="card" style={{ padding: 12 }}>
            <small className="muted">D1 저장 문서 / 용량</small>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {stats ? `${stats.totalDocuments}개 (${formatBytes(stats.totalBytes)})` : '-'}
            </div>
          </div>
          <div className="card" style={{ padding: 12 }}>
            <small className="muted">내 일정 · 투두 · 과목</small>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {totalEvents} / {totalTodos} / {config.timetables[0]?.courses.length || 0}
            </div>
          </div>
        </div>

        {/* 클라우드 동기화 파일 현황 */}
        <div style={{ marginBottom: 16 }}>
          <div className="card-head">
            <strong style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Database size={15} /> 클라우드 동기화 문서 목록
            </strong>
            {(authUser.mode === 'cloud' || authUser.mode === 'google') && (
              <button className="pill-btn" onClick={() => syncWithDrive()}>
                <RefreshCw size={13} /> 새로고침
              </button>
            )}
          </div>
          {driveFiles.length === 0 ? (
            <p className="empty-msg">
              아직 조회된 동기화 문서가 없습니다. (로그인 후 동기화를 실행하세요)
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 6 }}>
              {driveFiles.map((f) => (
                <div
                  key={f.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12.5,
                    padding: '6px 10px',
                    background: 'var(--surface-subtle)',
                    borderRadius: 8,
                  }}
                >
                  <span>{f.name}</span>
                  <span className="muted">
                    {f.size ? `${f.size} B` : '-'} · {new Date(f.modifiedTime).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 피드백 관리 */}
        <div style={{ marginBottom: 16 }}>
          <strong style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>
            피드백 관리 ({feedbacks.length})
          </strong>
          {feedbacks.length === 0 ? (
            <p className="empty-msg">접수된 피드백이 없습니다.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {feedbacks.map((fb) => (
                <div
                  key={fb.id}
                  style={{
                    padding: 10,
                    borderRadius: 10,
                    background: 'var(--surface-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                    alignItems: 'center',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <span className="badge-soft" style={{ marginRight: 6 }}>
                      {fb.category}
                    </span>
                    <strong style={{ fontSize: 13 }}>{fb.authorLabel}</strong>
                    <div style={{ fontSize: 13, marginTop: 4 }}>{fb.message}</div>
                  </div>
                  <select
                    className="select"
                    value={fb.status}
                    onChange={(e) =>
                      updateFeedbackStatus(fb.id, e.target.value as typeof fb.status)
                    }
                  >
                    <option value="접수됨">접수됨</option>
                    <option value="확인중">확인중</option>
                    <option value="반영완료">반영완료</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 동기화 로그 */}
        <div>
          <strong style={{ fontSize: 14, display: 'block', marginBottom: 6 }}>최근 동기화 로그</strong>
          <div
            style={{
              maxHeight: 140,
              overflowY: 'auto',
              background: 'var(--surface-subtle)',
              borderRadius: 10,
              padding: 10,
              fontSize: 12,
              display: 'grid',
              gap: 4,
            }}
          >
            {syncLogs.length === 0 ? (
              <span className="muted">로그가 없습니다.</span>
            ) : (
              syncLogs.map((l) => (
                <div key={l.id} className={l.level === 'error' ? 'red' : 'muted'}>
                  [{new Date(l.time).toLocaleTimeString()}] {l.message}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
