import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import {
  HOLIDAYS,
  SUN_WEEKDAYS,
  addDays,
  formatMd,
  formatMdw,
  pad,
  parseDate,
  shiftMonth,
  sundayWeekStart,
  sundayWeekdayIndex,
  todayYmd,
} from '../utils/date';

export const CalendarPage: React.FC = () => {
  const {
    yearData,
    selectedDate,
    setSelectedDate,
    setActiveTab,
    addEvent,
    toggleEventDone,
    deleteEvent,
  } = usePlanner();

  const [calMonth, setCalMonth] = useState(() => selectedDate.slice(0, 7));
  const [evTitle, setEvTitle] = useState('');
  const [evTime, setEvTime] = useState('');

  // 애플 캘린더 스타일 빠른 일정 추가 모달
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState(selectedDate);
  const [modalTitle, setModalTitle] = useState('');
  const [modalAllDay, setModalAllDay] = useState(false);
  const [modalTime, setModalTime] = useState('09:00');

  const openQuickAdd = (date: string) => {
    setSelectedDate(date);
    setModalDate(date);
    setModalTitle('');
    setModalAllDay(false);
    setModalTime('09:00');
    setModalOpen(true);
  };

  const today = todayYmd();
  const [y, m] = calMonth.split('-').map(Number);
  const firstDay = `${y}-${pad(m)}-01`;
  const start = sundayWeekStart(firstDay);
  const daysInMonth = new Date(y, m, 0).getDate();
  const weeks = Math.ceil((sundayWeekdayIndex(firstDay) + daysInMonth) / 7);

  const selectedEvents = (yearData.events[selectedDate] || [])
    .slice()
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

  const monthHolidays = Object.entries(HOLIDAYS).filter(([d]) => d.startsWith(calMonth));

  return (
    <>
      <div className="wkbar" style={{ marginBottom: 14 }}>
        <button
          className="icon-nav"
          onClick={() => setCalMonth(shiftMonth(calMonth, -1))}
          aria-label="이전 달"
        >
          <ChevronLeft size={16} />
        </button>
        <h1 style={{ margin: '0 6px', fontSize: 24, fontWeight: 800 }}>
          {y}년 {m}월
        </h1>
        <button
          className="icon-nav"
          onClick={() => setCalMonth(shiftMonth(calMonth, 1))}
          aria-label="다음 달"
        >
          <ChevronRight size={16} />
        </button>
        <button
          className="pill-btn"
          onClick={() => {
            setCalMonth(today.slice(0, 7));
            setSelectedDate(today);
          }}
        >
          이번 달
        </button>
      </div>

      <div className="grid-3" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <section className="card">
          <div className="cal-grid">
            {SUN_WEEKDAYS.map((w, i) => (
              <div key={w} className={`cal-dow ${i === 0 ? 'red' : ''}`}>
                {w}
              </div>
            ))}
            {Array.from({ length: weeks * 7 }, (_, i) => {
              const d = addDays(start, i);
              const evs = yearData.events[d] || [];
              const out = d.slice(0, 7) !== calMonth;
              return (
                <div
                  key={d}
                  role="button"
                  tabIndex={0}
                  className={`cal-cell ${out ? 'out' : ''} ${d === today ? 'today' : ''} ${d === selectedDate ? 'selected' : ''}`}
                  onClick={() => setSelectedDate(d)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedDate(d);
                    }
                  }}
                >
                  <div className="cal-cell-head">
                    <span
                      className={`cal-num ${sundayWeekdayIndex(d) === 0 || HOLIDAYS[d] ? 'red' : ''}`}
                    >
                      {parseDate(d).getDate()}
                    </span>
                    <button
                      type="button"
                      className="cal-add-btn"
                      aria-label={`${formatMd(d)} 일정 추가`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openQuickAdd(d);
                      }}
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                  {HOLIDAYS[d] && <span className="cal-hol">{HOLIDAYS[d]}</span>}
                  {evs.slice(0, 3).map((ev) => (
                    <span key={ev.id} className="cal-ev">
                      {ev.title}
                    </span>
                  ))}
                  {evs.length > 3 && (
                    <span className="muted" style={{ fontSize: 10.5 }}>
                      +{evs.length - 3}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="col-stack">
          <section className="card">
            <div className="card-head">
              <h2>
                {formatMd(selectedDate)} ({SUN_WEEKDAYS[sundayWeekdayIndex(selectedDate)]})
              </h2>
              <button className="pill-btn primary" onClick={() => setActiveTab('today')}>
                메인 탭에서 보기
              </button>
            </div>
            {HOLIDAYS[selectedDate] && (
              <p className="red" style={{ fontWeight: 700, fontSize: 13.5, margin: '0 0 8px' }}>
                {HOLIDAYS[selectedDate]}
              </p>
            )}

            {selectedEvents.length === 0 ? (
              <p className="empty-msg">
                일정이 없습니다. 아래에서 추가하면 메인(오늘) 탭에도 자동 연동됩니다.
              </p>
            ) : (
              <div>
                {selectedEvents.map((ev) => (
                  <div className="list-row" key={ev.id}>
                    <button
                      className={`ck-btn ${ev.done ? 'checked' : ''}`}
                      onClick={() => toggleEventDone(selectedDate, ev.id)}
                      aria-label="완료"
                    />
                    <span className="time-col">{ev.time || '--:--'}</span>
                    <div className={`row-body ${ev.done ? 'done' : ''}`}>
                      <span className="row-title">{ev.title}</span>
                    </div>
                    <button
                      className="del-btn"
                      onClick={() => deleteEvent(selectedDate, ev.id)}
                      aria-label="삭제"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form
              className="inline-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!evTitle.trim()) return;
                addEvent(selectedDate, evTitle.trim(), evTime, 'calendar');
                setEvTitle('');
                setEvTime('');
              }}
            >
              <input
                type="time"
                className="input"
                style={{ flex: '0 0 112px' }}
                value={evTime}
                onChange={(e) => setEvTime(e.target.value)}
              />
              <input
                className="input"
                placeholder="일정 이름 (오늘 탭 자동 연동)"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                maxLength={80}
                required
              />
              <button className="btn-primary">추가</button>
            </form>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>이번 달 공휴일</h2>
              <span className="cnt">{monthHolidays.length}일</span>
            </div>
            {monthHolidays.length === 0 ? (
              <p className="empty-msg">이번 달은 공휴일이 없습니다.</p>
            ) : (
              monthHolidays.map(([d, name]) => (
                <div className="list-row" key={d}>
                  <strong style={{ minWidth: 74, fontSize: 12.5, color: 'var(--muted)' }}>
                    {formatMdw(d)}
                  </strong>
                  <span className="red" style={{ fontSize: 13.5 }}>
                    {name}
                  </span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div
            className="modal-box"
            style={{ width: 'min(420px, 100%)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-head">
              <h2>새로운 이벤트</h2>
              <button className="del-btn" onClick={() => setModalOpen(false)} aria-label="닫기">
                <X size={18} />
              </button>
            </div>
            <form
              style={{ display: 'grid', gap: 12 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (!modalTitle.trim()) return;
                addEvent(modalDate, modalTitle.trim(), modalAllDay ? '' : modalTime, 'calendar');
                setSelectedDate(modalDate);
                setModalOpen(false);
              }}
            >
              <input
                className="input"
                placeholder="제목"
                value={modalTitle}
                onChange={(e) => setModalTitle(e.target.value)}
                maxLength={80}
                autoFocus
                required
              />

              <div
                style={{
                  display: 'grid',
                  gap: 10,
                  padding: 12,
                  borderRadius: 12,
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--line)',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 13.5,
                  }}
                >
                  <span>날짜</span>
                  <input
                    type="date"
                    className="input"
                    value={modalDate}
                    onChange={(e) => setModalDate(e.target.value)}
                  />
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 13.5,
                  }}
                >
                  <span>하루 종일</span>
                  <input
                    type="checkbox"
                    checked={modalAllDay}
                    onChange={(e) => setModalAllDay(e.target.checked)}
                  />
                </label>

                {!modalAllDay && (
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 13.5,
                    }}
                  >
                    <span>시간</span>
                    <input
                      type="time"
                      className="input"
                      value={modalTime}
                      onChange={(e) => setModalTime(e.target.value)}
                    />
                  </label>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-line" onClick={() => setModalOpen(false)}>
                  취소
                </button>
                <button className="btn-primary">추가</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
