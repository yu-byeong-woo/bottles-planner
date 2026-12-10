import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Database,
  HardDrive,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';

interface DocBreakdownItem {
  label: string;
  count: number;
  bytes: number;
}

interface RecentUserItem {
  name: string;
  emailMasked: string;
  createdAt: number;
  docCount: number;
  totalBytes: number;
}

interface RecentFeedbackItem {
  id: string;
  category: string;
  message: string;
  status: string;
  authorLabel: string;
  createdAt: number;
}

interface AdminStatsResponse {
  totalUsers: number;
  todaySignups: number;
  weekSignups: number;
  activeSessions: number;
  todayActiveUsers: number;
  totalDocuments: number;
  totalBytes: number;
  totalFeedbacks: number;
  docBreakdown: DocBreakdownItem[];
  recentUsers: RecentUserItem[];
  recentFeedbacks: RecentFeedbackItem[];
  checkedAt: number;
}

const D1_FREE_QUOTA_BYTES = 5 * 1024 * 1024 * 1024; // 5 GB

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const AdminPage: React.FC = () => {
  const { authUser, syncLogs, setActiveTab } = usePlanner();
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/stats', { credentials: 'same-origin' });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `통계 조회 실패 (${res.status})`);
      }
      setStats((await res.json()) as AdminStatsResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : '통계를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authUser?.isDeveloper) {
      loadStats();
    }
  }, [authUser?.isDeveloper, loadStats]);

  if (!authUser?.isDeveloper) {
    return (
      <section className="card">
        <h2>접근 권한이 없습니다</h2>
        <p className="muted">개발자 계정으로 로그인한 경우에만 접근할 수 있습니다.</p>
      </section>
    );
  }

  const quotaPct = stats
    ? Math.min(100, Math.max(0.01, (stats.totalBytes / D1_FREE_QUOTA_BYTES) * 100))
    : 0;
  const avgBytesPerUser =
    stats && stats.totalUsers > 0 ? Math.round(stats.totalBytes / stats.totalUsers) : 0;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* 상단 운영 헤더 */}
      <section className="card admin-hero">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span className="dev-tag">ADMIN OPS</span>
            <span className="muted" style={{ fontSize: 12.5 }}>
              Cloudflare D1 실시간 운영 대시보드
            </span>
          </div>
          <h1 style={{ margin: '4px 0', fontSize: 22 }}>서비스 지표 & 사용자 현황</h1>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {stats?.checkedAt
              ? `마지막 갱신: ${new Date(stats.checkedAt).toLocaleString()}`
              : '실시간 데이터를 불러오는 중입니다.'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="pill-btn" onClick={() => setActiveTab('notices')}>
            공지 작성하기
          </button>
          <button className="pill-btn primary" onClick={loadStats} disabled={loading}>
            <RefreshCw size={14} />
            <span>{loading ? '갱신 중…' : '새로고침'}</span>
          </button>
        </div>
      </section>

      {error && (
        <section className="card" style={{ borderColor: 'var(--danger)' }}>
          <strong style={{ color: 'var(--danger)' }}>오류: {error}</strong>
        </section>
      )}

      {/* 핵심 KPI 4종 */}
      <section className="admin-kpi-grid">
        <div className="card admin-kpi-card">
          <div className="admin-kpi-head">
            <span className="muted">전체 가입자</span>
            <Users size={16} style={{ color: 'var(--primary)' }} />
          </div>
          <div className="admin-kpi-value">{stats ? `${stats.totalUsers}명` : '-'}</div>
          <div className="muted" style={{ fontSize: 12.5 }}>
            오늘 +{stats?.todaySignups ?? 0}명 · 최근 7일 +{stats?.weekSignups ?? 0}명
          </div>
        </div>

        <div className="card admin-kpi-card">
          <div className="admin-kpi-head">
            <span className="muted">활성 세션 / 24h 활성</span>
            <Activity size={16} style={{ color: 'var(--success)' }} />
          </div>
          <div className="admin-kpi-value">
            {stats ? `${stats.activeSessions} / ${stats.todayActiveUsers}명` : '-'}
          </div>
          <div className="muted" style={{ fontSize: 12.5 }}>
            유효 로그인 쿠키 · 최근 24시간 접속
          </div>
        </div>

        <div className="card admin-kpi-card">
          <div className="admin-kpi-head">
            <span className="muted">D1 DB 사용량 (5GB 한도)</span>
            <HardDrive size={16} style={{ color: 'var(--warning)' }} />
          </div>
          <div className="admin-kpi-value">
            {stats ? formatBytes(stats.totalBytes) : '-'}
          </div>
          <div className="admin-bar-track" style={{ marginTop: 6, marginBottom: 4 }}>
            <div className="admin-bar-fill" style={{ width: `${quotaPct}%` }} />
          </div>
          <div className="muted" style={{ fontSize: 12 }}>
            문서 {stats?.totalDocuments ?? 0}개 · 1인당 평균 {formatBytes(avgBytesPerUser)}
          </div>
        </div>

        <div className="card admin-kpi-card">
          <div className="admin-kpi-head">
            <span className="muted">접수된 피드백</span>
            <MessageSquare size={16} style={{ color: 'var(--primary)' }} />
          </div>
          <div className="admin-kpi-value">{stats ? `${stats.totalFeedbacks}건` : '-'}</div>
          <div className="muted" style={{ fontSize: 12.5 }}>
            보안 상태: <ShieldCheck size={12} style={{ verticalAlign: 'middle' }} /> HttpOnly · D1
          </div>
        </div>
      </section>

      {/* 중간 2열: 문서 유형별 점유율 + 최근 피드백 */}
      <div className="admin-two-col">
        <section className="card">
          <div className="card-head">
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Database size={16} /> 저장소 문서 분포
            </strong>
          </div>
          {!stats || stats.docBreakdown.length === 0 ? (
            <p className="empty-msg">저장된 문서가 아직 없습니다.</p>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {stats.docBreakdown.map((item) => {
                const ratio = stats.totalBytes > 0 ? (item.bytes / stats.totalBytes) * 100 : 0;
                return (
                  <div key={item.label} style={{ display: 'grid', gap: 5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                      <span>{item.label}</span>
                      <span className="muted">
                        {item.count}개 · {formatBytes(item.bytes)} ({ratio.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="admin-bar-track">
                      <div className="admin-bar-fill" style={{ width: `${Math.max(2, ratio)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <MessageSquare size={16} /> 최근 접수된 피드백
            </strong>
          </div>
          {!stats || stats.recentFeedbacks.length === 0 ? (
            <p className="empty-msg">접수된 피드백이 아직 없습니다.</p>
          ) : (
            <div style={{ display: 'grid', gap: 8, maxHeight: 260, overflowY: 'auto' }}>
              {stats.recentFeedbacks.map((fb) => (
                <div key={fb.id} className="admin-list-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span className="pill-badge">{fb.category}</span>
                    <span className="muted">
                      {fb.authorLabel} · {new Date(fb.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <div style={{ fontSize: 13.5, marginTop: 4 }}>{fb.message}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 하단: 최근 가입 회원 현황 */}
      <section className="card">
        <div className="card-head">
          <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Users size={16} /> 최근 가입 회원 현황 (이메일 마스킹 보호)
          </strong>
          <span className="muted" style={{ fontSize: 12 }}>
            최근 15명 기준
          </span>
        </div>
        {!stats || stats.recentUsers.length === 0 ? (
          <p className="empty-msg">가입한 회원이 아직 없습니다.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>닉네임</th>
                  <th>이메일 (마스킹)</th>
                  <th>가입 일시</th>
                  <th>저장 문서</th>
                  <th>사용 용량</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentUsers.map((u, idx) => (
                  <tr key={`${u.emailMasked}-${idx}`}>
                    <td style={{ fontWeight: 600 }}>{u.name}</td>
                    <td className="muted">{u.emailMasked}</td>
                    <td className="muted">{new Date(u.createdAt).toLocaleString()}</td>
                    <td>{u.docCount}개</td>
                    <td>{formatBytes(u.totalBytes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 최근 동기화 로그 */}
      <section className="card">
        <div className="card-head">
          <strong>내 세션 동기화 로그</strong>
        </div>
        {syncLogs.length === 0 ? (
          <p className="empty-msg">최근 동기화 로그가 없습니다.</p>
        ) : (
          <div style={{ display: 'grid', gap: 4, maxHeight: 160, overflowY: 'auto', fontSize: 12.5 }}>
            {syncLogs.slice(0, 15).map((log) => (
              <div key={log.id} className="muted">
                [{new Date(log.time).toLocaleTimeString()}] {log.message}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
