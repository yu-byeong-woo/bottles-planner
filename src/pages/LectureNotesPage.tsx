import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Highlighter, Pen, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import { Stroke } from '../types/schema';
import { uid } from '../utils/date';

const PEN_COLORS = ['#0F172A', '#4F46E5', '#EF4444', '#10B981', '#F59E0B'];

export const LectureNotesPage: React.FC = () => {
  const { config, notesIndex, activeNote, selectNote, createNote, updateActiveNote, deleteNote } =
    usePlanner();

  const activeTT = config.timetables.find((t) => t.id === config.activeTimetableId);
  const courseOptions = activeTT?.courses.map((c) => c.name) || [];

  const [newCourse, setNewCourse] = useState(courseOptions[0] || '일반 강의');
  const [newTitle, setNewTitle] = useState('');

  // 필기 도구 상태
  const [tool, setTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [penColor, setPenColor] = useState(PEN_COLORS[0]);
  const [penWidth, setPenWidth] = useState(3);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef<Stroke | null>(null);

  // 캔버스 렌더링 (정규화 좌표 0..1000 -> 실제 캔버스 픽셀)
  const drawStrokes = (strokes: Stroke[], preview?: Stroke | null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 노트 줄 가이드라인
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1;
    for (let y = 36; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    const all = preview ? [...strokes, preview] : strokes;
    for (const s of all) {
      if (s.points.length < 2) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = s.tool === 'highlighter' ? 0.35 : 1;
      ctx.lineWidth = s.tool === 'highlighter' ? s.width * 4 : s.width;
      ctx.beginPath();
      ctx.moveTo((s.points[0][0] / 1000) * w, (s.points[0][1] / 1000) * h);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo((s.points[i][0] / 1000) * w, (s.points[i][1] / 1000) * h);
      }
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    drawStrokes(activeNote?.strokes || []);
  }, [activeNote]);

  const toNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>): [number, number, number] => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1000, ((e.clientX - rect.left) / rect.width) * 1000));
    const y = Math.max(0, Math.min(1000, ((e.clientY - rect.top) / rect.height) * 1000));
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, e.pressure || 0.5];
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeNote) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalizedPoint(e);

    if (tool === 'eraser') {
      // 터치 지점 근처 스트로크 제거
      const filtered = activeNote.strokes.filter(
        (s) => !s.points.some(([px, py]) => Math.hypot(px - pt[0], py - pt[1]) < 24)
      );
      if (filtered.length !== activeNote.strokes.length) {
        updateActiveNote({ strokes: filtered });
      }
      return;
    }

    drawingRef.current = {
      id: uid(),
      color: penColor,
      width: penWidth,
      tool,
      points: [pt],
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeNote) return;
    if (tool === 'eraser' && e.buttons > 0) {
      const pt = toNormalizedPoint(e);
      const filtered = activeNote.strokes.filter(
        (s) => !s.points.some(([px, py]) => Math.hypot(px - pt[0], py - pt[1]) < 24)
      );
      if (filtered.length !== activeNote.strokes.length) {
        updateActiveNote({ strokes: filtered });
      }
      return;
    }
    if (!drawingRef.current) return;
    const pt = toNormalizedPoint(e);
    drawingRef.current.points.push(pt);
    drawStrokes(activeNote.strokes, drawingRef.current);
  };

  const handlePointerUp = () => {
    if (!activeNote || !drawingRef.current) return;
    const finished = drawingRef.current;
    drawingRef.current = null;
    if (finished.points.length >= 2) {
      updateActiveNote({ strokes: [...activeNote.strokes, finished] });
    }
  };

  return (
    <div className="grid-3" style={{ gridTemplateColumns: '280px 1fr' }}>
      {/* 왼쪽: 강의노트 목록 */}
      <section className="card">
        <div className="card-head">
          <h2>강의노트 목록</h2>
          <span className="cnt">{notesIndex.items.length}개</span>
        </div>

        <form
          style={{ display: 'grid', gap: 6, marginBottom: 12 }}
          onSubmit={async (e) => {
            e.preventDefault();
            await createNote(newCourse, newTitle.trim() || '새 강의노트');
            setNewTitle('');
          }}
        >
          <input
            className="input"
            list="course-suggestions"
            placeholder="과목명"
            value={newCourse}
            onChange={(e) => setNewCourse(e.target.value)}
          />
          <datalist id="course-suggestions">
            {courseOptions.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              className="input"
              style={{ flex: 1 }}
              placeholder="노트 제목"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
            <button className="btn-primary" aria-label="노트 생성">
              <Plus size={16} />
            </button>
          </div>
        </form>

        <div style={{ display: 'grid', gap: 6 }}>
          {notesIndex.items.map((item) => {
            const selected = activeNote?.id === item.id;
            return (
              <button
                key={item.id}
                onClick={() => selectNote(item.id)}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid var(--line)',
                  background: selected ? 'var(--primary)' : 'var(--surface-subtle)',
                  color: selected ? '#fff' : 'var(--ink)',
                }}
              >
                <div style={{ fontSize: 11, opacity: 0.8, fontWeight: 600 }}>{item.courseName}</div>
                <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 2 }}>{item.title}</div>
                <div style={{ fontSize: 11, opacity: 0.75, marginTop: 3 }}>
                  {new Date(item.updatedAt).toLocaleDateString()}
                  {item.hasHandwriting ? ' · ✏️ 필기 포함' : ''}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 오른쪽: 텍스트 + 실제 필기 캔버스 에디터 */}
      <section className="card">
        {!activeNote ? (
          <p className="empty-msg">왼쪽에서 강의노트를 선택하거나 새로 만들어 주세요.</p>
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ width: 160, fontWeight: 600 }}
                value={activeNote.courseName}
                onChange={(e) => updateActiveNote({ courseName: e.target.value })}
                placeholder="과목명"
              />
              <input
                className="input"
                style={{ flex: 1, fontWeight: 700, fontSize: 16 }}
                value={activeNote.title}
                onChange={(e) => updateActiveNote({ title: e.target.value })}
                placeholder="강의노트 제목"
              />
              <button
                className="btn-danger"
                onClick={() => {
                  if (confirm('이 강의노트를 삭제할까요?')) deleteNote(activeNote.id);
                }}
                aria-label="노트 삭제"
              >
                <Trash2 size={15} />
              </button>
            </div>

            <textarea
              className="textarea"
              style={{ width: '100%', minHeight: 110, resize: 'vertical' }}
              placeholder="키보드로 강의 요약이나 핵심 개념을 적어두세요."
              value={activeNote.textContent}
              onChange={(e) => updateActiveNote({ textContent: e.target.value })}
            />

            {/* 필기 툴바 */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
                padding: '8px 12px',
                borderRadius: 12,
                background: 'var(--surface-subtle)',
                border: '1px solid var(--line)',
              }}
            >
              <button
                className={tool === 'pen' ? 'pill-btn primary' : 'pill-btn'}
                onClick={() => setTool('pen')}
              >
                <Pen size={13} /> 펜
              </button>
              <button
                className={tool === 'highlighter' ? 'pill-btn primary' : 'pill-btn'}
                onClick={() => setTool('highlighter')}
              >
                <Highlighter size={13} /> 형광펜
              </button>
              <button
                className={tool === 'eraser' ? 'pill-btn primary' : 'pill-btn'}
                onClick={() => setTool('eraser')}
              >
                <Eraser size={13} /> 지우개
              </button>

              <div style={{ display: 'flex', gap: 5, marginLeft: 4 }}>
                {PEN_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setPenColor(c);
                      if (tool === 'eraser') setTool('pen');
                    }}
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      background: c,
                      border: penColor === c ? '2px solid var(--primary)' : '1px solid var(--line)',
                    }}
                    aria-label={`펜 색상 ${c}`}
                  />
                ))}
              </div>

              <select
                className="select"
                value={penWidth}
                onChange={(e) => setPenWidth(Number(e.target.value))}
                aria-label="펜 굵기"
              >
                <option value={2}>얇게</option>
                <option value={3}>보통</option>
                <option value={6}>굵게</option>
              </select>

              <button
                className="pill-btn"
                style={{ marginLeft: 'auto' }}
                onClick={() =>
                  updateActiveNote({ strokes: activeNote.strokes.slice(0, -1) })
                }
                disabled={activeNote.strokes.length === 0}
              >
                <RotateCcw size={13} /> 실행 취소
              </button>
              <button
                className="pill-btn"
                onClick={() => {
                  if (confirm('필기 내용을 모두 지울까요?')) updateActiveNote({ strokes: [] });
                }}
                disabled={activeNote.strokes.length === 0}
              >
                전체 지우기
              </button>
            </div>

            {/* 실제 필기 캔버스 */}
            <div
              style={{
                border: '1px solid var(--line)',
                borderRadius: 14,
                overflow: 'hidden',
                background: '#FFFFFF',
              }}
            >
              <canvas
                ref={canvasRef}
                width={1000}
                height={activeNote.canvasHeight || 520}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{
                  width: '100%',
                  height: 460,
                  display: 'block',
                  touchAction: 'none',
                  cursor: tool === 'eraser' ? 'cell' : 'crosshair',
                }}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
