import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import {
  HOLIDAYS,
  WEEKDAYS,
  addDays,
  formatMd,
  formatMdw,
  pad,
  parseDate,
  shiftMonth,
  todayYmd,
  weekStart,
  weekdayIndex,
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

  const today = todayYmd();
  const [y, m] = calMonth.split('-').map(Number);
  const firstDay = `${y}-${pad(m)}-01`;
  const start = weekStart(firstDay);
  const daysInMonth = new Date(y, m, 0).getDate();
  const weeks = Math.ceil((weekdayIndex(firstDay) + daysInMonth) / 7);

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
            {WEEKDAYS.map((w, i) => (
              <div key={w} className={`cal-dow ${i === 6 ? 'red' : ''}`}>
                {w}
              </div>
            ))}
            {Array.from({ length: weeks * 7 }, (_, i) => {
              const d = addDays(start, i);
              const evs = yearData.events[d] || [];
              const out = d.slice(0, 7) !== calMonth;
              return (
                <button
                  key={d}
                  className={`cal-cell ${out ? 'out' : ''} ${d === today ? 'today' : ''} ${d === selectedDate ? 'selected' : ''}`}
                  onClick={() => setSelectedDate(d)}
                >
                  <span className={`cal-num ${weekdayIndex(d) === 6 || HOLIDAYS[d] ? 'red' : ''}`}>
                    {parseDate(d).getDate()}
                  </span>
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
                </button>
              );
            })}
          </div>
        </section>

        <div className="col-stack">
          <section className="card">
            <div className="card-head">
              <h2>
                {formatMd(selectedDate)} ({WEEKDAYS[weekdayIndex(selectedDate)]})
              </h2>
              <button className="pill-btn primary" onClick={() => setActiveTab('today')}>
                오늘 탭에서 보기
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
    </>
  );
};
