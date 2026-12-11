import React, { useState } from 'react';
import { Clock, MapPin, Plus, Trash2, User, X } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import { Course } from '../types/schema';

const DAYS = ['월', '화', '수', '목', '금', '토'];
const PALETTE = [
  '#4F46E5',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#8B5CF6',
  '#EF4444',
  '#14B8A6',
  '#6366F1',
  '#F97316',
  '#06B6D4',
  '#84CC16',
];
const HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

interface DraftSlot {
  day: number;
  startTime: string;
  endTime: string;
}

export const TimetablePage: React.FC = () => {
  const { config, addCourse, deleteCourse, addSemester, deleteSemester, setActiveTimetable } =
    usePlanner();

  const activeTT =
    config.timetables.find((t) => t.id === config.activeTimetableId) || config.timetables[0];

  const [newSem, setNewSem] = useState('');
  const [deleteSemOpen, setDeleteSemOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [name, setName] = useState('');
  const [professor, setProfessor] = useState('');
  const [room, setRoom] = useState('');
  const [slots, setSlots] = useState<DraftSlot[]>([{ day: 0, startTime: '09:00', endTime: '10:30' }]);

  const startMin = 9 * 60;
  const totalMin = 12 * 60; // 09:00 ~ 21:00 (20시 수업까지 표시)

  // 같은 과목명이면 동일 색상, 새 과목명은 미사용 랜덤 색상 자동 선택
  const resolveCourseColor = (courseName: string): string => {
    const normalized = courseName.trim().toLowerCase();
    const existing = (activeTT?.courses || []).find(
      (c) => c.name.trim().toLowerCase() === normalized
    );
    if (existing) return existing.color;

    const usedColors = new Set((activeTT?.courses || []).map((c) => c.color));
    const available = PALETTE.filter((c) => !usedColors.has(c));
    const pool = available.length > 0 ? available : PALETTE;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* 학기 선택 & 추가 바 */}
      <section className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 15 }}>대학 시간표</strong>
        <select
          className="select"
          value={activeTT?.id || ''}
          onChange={(e) => setActiveTimetable(e.target.value)}
        >
          {config.timetables.map((t) => (
            <option key={t.id} value={t.id}>
              {t.semester}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="btn-line"
          style={{
            color: config.timetables.length > 1 ? 'var(--danger)' : undefined,
            borderColor: config.timetables.length > 1 ? 'rgba(239, 68, 68, 0.35)' : undefined,
            opacity: config.timetables.length <= 1 ? 0.45 : 1,
          }}
          disabled={config.timetables.length <= 1}
          title={
            config.timetables.length <= 1
              ? '최소 1개의 학기는 유지해야 합니다'
              : '현재 선택한 학기 삭제'
          }
          onClick={() => setDeleteSemOpen(true)}
        >
          <Trash2 size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          학기 삭제
        </button>

        <form
          style={{ display: 'flex', gap: 6, marginLeft: 'auto' }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!newSem.trim()) return;
            addSemester(newSem.trim());
            setNewSem('');
          }}
        >
          <input
            className="input"
            placeholder="새 학기 (예: 2027-2학기)"
            value={newSem}
            onChange={(e) => setNewSem(e.target.value)}
          />
          <button className="btn-line">
            <Plus size={14} style={{ verticalAlign: 'middle' }} /> 학기 추가
          </button>
        </form>
      </section>

      <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr' }}>
        {/* 주간 시간표 그리드 */}
        <section className="card" style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 560 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '54px repeat(6, 1fr)',
                gap: 6,
                marginBottom: 8,
                fontSize: 12.5,
                fontWeight: 700,
                color: 'var(--muted)',
                textAlign: 'center',
              }}
            >
              <div />
              {DAYS.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '54px repeat(6, 1fr)',
                gap: 6,
                height: 624,
              }}
            >
              {/* 시간 축 */}
              <div style={{ position: 'relative' }}>
                {HOURS.map((hr) => (
                  <div
                    key={hr}
                    className="muted"
                    style={{
                      position: 'absolute',
                      top: `${((hr * 60 - startMin) / totalMin) * 100}%`,
                      transform: 'translateY(-45%)',
                      fontSize: 11,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {hr}:00
                  </div>
                ))}
              </div>

              {/* 요일 컬럼 */}
              {DAYS.map((_, dIdx) => (
                <div
                  key={dIdx}
                  style={{
                    position: 'relative',
                    background: 'var(--surface-subtle)',
                    borderRadius: 12,
                    border: '1px solid var(--line)',
                    overflow: 'hidden',
                  }}
                >
                  {/* 에브리타임 스타일 얇은 시간 구분선 */}
                  {HOURS.map((hr) => {
                    const topPct = ((hr * 60 - startMin) / totalMin) * 100;
                    const halfPct = (((hr + 0.5) * 60 - startMin) / totalMin) * 100;
                    return (
                      <React.Fragment key={hr}>
                        {hr > 9 && (
                          <div
                            style={{
                              position: 'absolute',
                              left: 0,
                              right: 0,
                              top: `${topPct}%`,
                              borderTop: '1px solid var(--line)',
                              opacity: 0.85,
                              pointerEvents: 'none',
                            }}
                          />
                        )}
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            top: `${halfPct}%`,
                            borderTop: '1px dashed var(--line)',
                            opacity: 0.45,
                            pointerEvents: 'none',
                          }}
                        />
                      </React.Fragment>
                    );
                  })}

                  {(activeTT?.courses || []).flatMap((course) =>
                    course.slots
                      .filter((s) => s.day === dIdx)
                      .map((slot, i) => {
                        const sM = Math.max(startMin, toMinutes(slot.startTime));
                        const eM = Math.min(startMin + totalMin, toMinutes(slot.endTime));
                        const top = ((sM - startMin) / totalMin) * 100;
                        const height = Math.max(5, ((eM - sM) / totalMin) * 100);
                        return (
                          <div
                            key={`${course.id}-${i}`}
                            role="button"
                            tabIndex={0}
                            title="클릭하여 수업 세부사항 보기"
                            onClick={() => setSelectedCourse(course)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedCourse(course);
                              }
                            }}
                            style={{
                              position: 'absolute',
                              left: 3,
                              right: 3,
                              top: `${top}%`,
                              height: `${height}%`,
                              background: course.color,
                              color: '#fff',
                              borderRadius: 8,
                              padding: '5px 7px',
                              fontSize: 11.5,
                              overflow: 'hidden',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              cursor: 'pointer',
                              transition: 'transform 0.12s ease, filter 0.12s ease',
                            }}
                          >
                            <div>
                              <strong style={{ display: 'block', lineHeight: 1.2 }}>
                                {course.name}
                              </strong>
                              {course.room && (
                                <span style={{ opacity: 0.9, fontSize: 10.5 }}>{course.room}</span>
                              )}
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 수업 추가 & 목록 */}
        <div className="col-stack">
          <section className="card">
            <div className="card-head">
              <h2>수업 추가</h2>
            </div>
            <form
              style={{ display: 'grid', gap: 8 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!name.trim() || slots.length === 0) return;
                addCourse({
                  name: name.trim(),
                  professor: professor.trim(),
                  room: room.trim(),
                  color: resolveCourseColor(name),
                  slots,
                });
                setName('');
                setProfessor('');
                setRoom('');
                setSlots([{ day: 0, startTime: '09:00', endTime: '10:30' }]);
              }}
            >
              <input
                className="input"
                placeholder="과목명 (예: 컴퓨터구조)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input"
                  style={{ flex: 1 }}
                  placeholder="교수명"
                  value={professor}
                  onChange={(e) => setProfessor(e.target.value)}
                />
                <input
                  className="input"
                  style={{ flex: 1 }}
                  placeholder="강의실"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                />
              </div>

              <div style={{ display: 'grid', gap: 6 }}>
                {slots.map((slot, sIdx) => (
                  <div key={sIdx} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <select
                      className="select"
                      value={slot.day}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setSlots((prev) =>
                          prev.map((s, i) => (i === sIdx ? { ...s, day: val } : s))
                        );
                      }}
                    >
                      {DAYS.map((d, i) => (
                        <option key={d} value={i}>
                          {d}요일
                        </option>
                      ))}
                    </select>
                    <input
                      type="time"
                      className="input"
                      style={{ flex: 1, minWidth: 0 }}
                      value={slot.startTime}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSlots((prev) =>
                          prev.map((s, i) => (i === sIdx ? { ...s, startTime: val } : s))
                        );
                      }}
                    />
                    <input
                      type="time"
                      className="input"
                      style={{ flex: 1, minWidth: 0 }}
                      value={slot.endTime}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSlots((prev) =>
                          prev.map((s, i) => (i === sIdx ? { ...s, endTime: val } : s))
                        );
                      }}
                    />
                    {sIdx === slots.length - 1 ? (
                      <button
                        type="button"
                        className="icon-nav"
                        title="다른 요일/시간 추가"
                        aria-label="시간 슬롯 추가"
                        onClick={() =>
                          setSlots((prev) => [
                            ...prev,
                            {
                              day: (slot.day + 2) % DAYS.length,
                              startTime: slot.startTime,
                              endTime: slot.endTime,
                            },
                          ])
                        }
                      >
                        <Plus size={14} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="icon-nav"
                        title="이 시간 삭제"
                        aria-label="시간 슬롯 삭제"
                        onClick={() =>
                          setSlots((prev) => prev.filter((_, i) => i !== sIdx))
                        }
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <span className="muted" style={{ fontSize: 11.5 }}>
                같은 과목명은 같은 색상, 새 과목은 랜덤 색상으로 자동 지정됩니다.
              </span>
              <button className="btn-primary">시간표에 추가</button>
            </form>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>등록된 과목</h2>
              <span className="cnt">{activeTT?.courses.length || 0}과목</span>
            </div>
            {(activeTT?.courses || []).length === 0 ? (
              <p className="empty-msg">등록된 수업이 없습니다.</p>
            ) : (
              activeTT.courses.map((c) => (
                <div className="list-row" key={c.id}>
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      background: c.color,
                      marginTop: 6,
                      flexShrink: 0,
                    }}
                  />
                  <div
                    className="row-body"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedCourse(c)}
                  >
                    <span className="row-title">{c.name}</span>
                    <span className="row-sub">
                      {c.slots.map((s) => `${DAYS[s.day]} ${s.startTime}~${s.endTime}`).join(', ')}
                      {c.room ? ` · ${c.room}` : ''}
                    </span>
                  </div>
                  <button
                    className="del-btn"
                    onClick={() => deleteCourse(c.id)}
                    aria-label="과목 삭제"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </section>
        </div>
      </div>

      {/* 학기 삭제 확인 팝업 */}
      {deleteSemOpen && activeTT && (
        <div className="modal-backdrop" onClick={() => setDeleteSemOpen(false)}>
          <div
            className="modal-box"
            style={{ width: 'min(420px, 100%)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-head">
              <h2>학기 삭제 확인</h2>
              <button
                className="del-btn"
                onClick={() => setDeleteSemOpen(false)}
                aria-label="닫기"
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ fontSize: 14, lineHeight: 1.6, marginTop: 4 }}>
              진짜로 <strong>{activeTT.semester}</strong> 학기를 삭제하시겠습니까?
            </p>
            <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>
              이 학기에 등록된 수업 {activeTT.courses.length}개가 모두 삭제되며 복구할 수 없습니다.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                className="btn-line"
                onClick={() => setDeleteSemOpen(false)}
              >
                취소
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  deleteSemester(activeTT.id);
                  setDeleteSemOpen(false);
                }}
              >
                삭제하기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 수업 세부 사항 팝업 */}
      {selectedCourse && (
        <div className="modal-backdrop" onClick={() => setSelectedCourse(null)}>
          <div
            className="modal-box"
            style={{ width: 'min(420px, 100%)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-head">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    background: selectedCourse.color,
                    display: 'inline-block',
                  }}
                />
                {selectedCourse.name}
              </h2>
              <button
                className="del-btn"
                onClick={() => setSelectedCourse(null)}
                aria-label="닫기"
              >
                <X size={18} />
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gap: 10,
                padding: 14,
                borderRadius: 12,
                background: 'var(--surface-subtle)',
                border: '1px solid var(--line)',
                fontSize: 13.5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <User size={15} className="muted" />
                <span className="muted" style={{ minWidth: 56 }}>
                  교수명
                </span>
                <strong>{selectedCourse.professor || '미입력'}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <MapPin size={15} className="muted" />
                <span className="muted" style={{ minWidth: 56 }}>
                  강의실
                </span>
                <strong>{selectedCourse.room || '미입력'}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                <Clock size={15} className="muted" style={{ marginTop: 2 }} />
                <span className="muted" style={{ minWidth: 56 }}>
                  수업시간
                </span>
                <div style={{ display: 'grid', gap: 4 }}>
                  {selectedCourse.slots.map((s, idx) => (
                    <strong key={idx}>
                      {DAYS[s.day]}요일 {s.startTime} ~ {s.endTime}
                    </strong>
                  ))}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 16 }}>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  deleteCourse(selectedCourse.id);
                  setSelectedCourse(null);
                }}
              >
                <Trash2 size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                수업 삭제
              </button>
              <button
                type="button"
                className="btn-line"
                onClick={() => setSelectedCourse(null)}
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
