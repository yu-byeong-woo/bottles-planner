import React, { useState } from 'react';
import { MessageSquarePlus, Send } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import { FeedbackItem } from '../types/schema';

export const FeedbackPage: React.FC = () => {
  const { authUser, feedbacks, submitFeedback, updateFeedbackStatus } = usePlanner();
  const [category, setCategory] = useState<FeedbackItem['category']>('기능요청');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    await submitFeedback(category, message);
    setMessage('');
  };

  return (
    <div className="grid-2">
      <section className="card">
        <div className="card-head">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageSquarePlus size={18} />
            피드백 보내기
          </h2>
        </div>
        <p className="muted" style={{ fontSize: 13.5, marginTop: 0 }}>
          불편한 점, 버그, 추가되었으면 하는 기능을 남겨주세요. 개인 일정/가계부 데이터는 전송되지 않습니다.
        </p>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['기능요청', '버그', '기타'] as const).map((cat) => (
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

          <textarea
            className="textarea"
            style={{ minHeight: 150, resize: 'vertical' }}
            placeholder="내용을 자세히 적어주세요..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />

          <button className="btn-primary" style={{ justifySelf: 'start', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Send size={14} />
            피드백 전송
          </button>
        </form>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{authUser?.isDeveloper ? '개발자 피드백 관리함' : '내 피드백 기록'}</h2>
          <span className="cnt">{feedbacks.length}건</span>
        </div>
        {feedbacks.length === 0 ? (
          <p className="empty-msg">아직 작성된 피드백이 없습니다.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {feedbacks.map((fb) => (
              <div
                key={fb.id}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--line)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div>
                    <span className="badge-soft" style={{ marginRight: 6 }}>
                      {fb.category}
                    </span>
                    <strong style={{ fontSize: 13 }}>{fb.authorLabel}</strong>
                  </div>
                  {authUser?.isDeveloper ? (
                    <select
                      className="select"
                      value={fb.status}
                      onChange={(e) =>
                        updateFeedbackStatus(fb.id, e.target.value as FeedbackItem['status'])
                      }
                    >
                      <option value="접수됨">접수됨</option>
                      <option value="확인중">확인중</option>
                      <option value="반영완료">반영완료</option>
                    </select>
                  ) : (
                    <span className="cnt">{fb.status}</span>
                  )}
                </div>
                <p style={{ margin: '8px 0 4px', fontSize: 13.5, whiteSpace: 'pre-wrap' }}>
                  {fb.message}
                </p>
                <small className="muted">{new Date(fb.createdAt).toLocaleString()}</small>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
