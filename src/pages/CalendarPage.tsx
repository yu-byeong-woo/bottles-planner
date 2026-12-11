import React, { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import {
  HOLIDAYS,
  SUN_WEEKDAYS,
  addDays,
  formatMd,
  formatMdw,
  getDayToneClass,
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

  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [calMonth, setCalMonth] = useState(() => selectedDate.slice(0, 7));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYm, setPickerYm] = useState(() => selectedDate.slice(0, 7));
  const [evTitle, setEvTitle] = useState('');
  const [evTime, setEvTime] = useState('');

  // 빠른 일정 추가 모달
  const [modalOpen, setModalOpen] = useState(false);
  const [modalDate, setModalDate] = useState(selectedDate);
  const [modalTitle, setModalTitle] = useState('');
  const [modalAllDay, setModalAllDay] = useState(false);
  const [modalTime, setModalTime] = useState('09:00');

  const openQuickAdd = (date: string) => {
    setSelectedDate(date);
    setCalMonth(date.slice(0, 7));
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

  const weekStartDate = sundayWeekStart(selectedDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStartDate, i));

  const selectedEvents = (yearData.events[selectedDate] || [])
    .slice()
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

  const monthHolidays = Object.entries(HOLIDAYS).filter(([d]) => d.startsWith(calMonth));

  const jumpToNow = () => {
    setCalMonth(today.slice(0, 7));
    setSelectedDate(today);
    setPickerYm(today.slice(0, 7));
    setPickerOpen(false);
  };

  const handleStep = (dir: -1 | 1) => {
    if (viewMode === 'week') {
      const nextDate = addDays(selectedDate, dir * 7);
      setSelectedDate(nextDate);
      setCalMonth(nextDate.slice(0, 7));
    } else {
      setCalMonth(shiftMonth(calMonth, dir));
    }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* 상단 3분할 캘린더 툴바: 왼쪽(월별/주별 + Now) · 가운데(< 년 월 ▾ >) · 오른쪽(+ 일정 추가) */}
      <div className="cal-toolbar">
        <div className="cal-toolbar-left">
          <div className="cal-view-switch" role="tablist" aria-label="캘린더 보기 방식">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'month'}
              className={`cal-view-btn ${viewMode === 'month' ? 'active' : ''}`}
              onClick={() => setViewMode('month')}
            >
              월별
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'week'}
              className={`cal-view-btn ${viewMode === 'week' ? 'active' : ''}`}
              onClick={() => setViewMode('week')}
            >
              주별
            </button>
          </div>
          <button type="button" className="pill-btn" onClick={jumpToNow}>
            Now
          </button>
        </div>

        <div className="cal-toolbar-center">
          <button
            type="button"
            className="icon-nav"
            onClick={() => handleStep(-1)}
            aria-label={viewMode === 'week' ? '이전 주' : '이전 달'}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="pill-btn"
            style={{ fontSize: 18, fontWeight: 800, padding: '6px 14px' }}
            onClick={() => {
              setPickerYm(calMonth);
              setPickerOpen((v) => !v);
            }}
            aria-expanded={pickerOpen}
            title="원하는 연·월·일 선택"
          >
            <span>
              {y}년 {m}월
            </span>
            <ChevronDown size={16} style={{ opacity: 0.7 }} />
          </button>
          <button
            type="button"
            className="icon-nav"
            onClick={() => handleStep(1)}
            aria-label={viewMode === 'week' ? '다음 주' : '다음 달'}
          >
            <ChevronRight size={16} />
          </button>

          {pickerOpen && (
            <div
              className="date-picker-popover"
              style={{ width: 300, left: '50%', transform: 'translateX(-50%)' }}
            >
              <div className="card-head" style={{ marginBottom: 8, paddingBottom: 8 }}>
                <button
                  type="button"
                  className="icon-nav"
                  onClick={() => setPickerYm(shiftMonth(pickerYm, -12))}
                  aria-label="이전 해"
                >
                  <ChevronLeft size={14} />
                </button>
                <strong style={{ fontSize: 14 }}>{pickerYm.slice(0, 4)}년</strong>
                <button
                  type="button"
                  className="icon-nav"
                  onClick={() => setPickerYm(shiftMonth(pickerYm, 12))}
                  aria-label="다음 해"
                >
                  <ChevronRight size={14} />
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 4,
                  marginBottom: 10,
                }}
              >
                {Array.from({ length: 12 }, (_, idx) => {
                  const monthNum = idx + 1;
                  const ym = `${pickerYm.slice(0, 4)}-${pad(monthNum)}`;
                  const isActive = ym === pickerYm;
                  return (
                    <button
                      key={ym}
                      type="button"
                      className={isActive ? 'pill-btn primary' : 'pill-btn'}
                      style={{
                        padding: '4px 0',
                        fontSize: 12,
                        justifyContent: 'center',
                        boxShadow: 'none',
                      }}
                      onClick={() => {
                        setPickerYm(ym);
                        setCalMonth(ym);
                      }}
                    >
                      {monthNum}월
                    </button>
                  );
                })}
              </div>

              <div className="mini-cal-grid">
                {SUN_WEEKDAYS.map((w, i) => (
                  <div
                    key={w}
                    className={i === 0 ? 'red' : i === 6 ? 'sat' : 'muted'}
                    style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, paddingBottom: 4 }}
                  >
                    {w}
                  </div>
                ))}
                {(() => {
                  const firstPickerDay = `${pickerYm}-01`;
                  const gridStart = sundayWeekStart(firstPickerDay);
                  return Array.from({ length: 42 }, (_, idx) => {
                    const d = addDays(gridStart, idx);
                    const inMonth = d.slice(0, 7) === pickerYm;
                    const tone = getDayToneClass(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        title={HOLIDAYS[d] || undefined}
                        className={`mini-cal-day ${tone} ${d === selectedDate ? 'selected' : ''} ${d === today ? 'today' : ''} ${!inMonth ? 'outside' : ''}`}
                        onClick={() => {
                          setCalMonth(d.slice(0, 7));
                          setSelectedDate(d);
                          setPickerOpen(false);
                        }}
                      >
                        {parseDate(d).getDate()}
                      </button>
                    );
                  });
                })()}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 8 }}>
                <button
                  type="button"
                  className="pill-btn"
                  style={{ fontSize: 12, padding: '4px 10px' }}
                  onClick={jumpToNow}
                >
                  Now
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  style={{ fontSize: 12, padding: '4px 10px' }}
                  onClick={() => setPickerOpen(false)}
                >
                  닫기
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="cal-toolbar-right">
          <button
            type="button"
            className="pill-btn primary"
            onClick={() => openQuickAdd(selectedDate)}
            aria-label="일정 추가"
          >
            <Plus size={16} />
            <span>일정 추가</span>
          </button>
        </div>
      </div>

      {/* 풀와이드 캘린더 본체 (월별 / 주별) */}
      <section className="card">
        {viewMode === 'month' ? (
          <div className="cal-grid">
            {SUN_WEEKDAYS.map((w, i) => (
              <div key={w} className={`cal-dow ${i === 0 ? 'red' : i === 6 ? 'sat' : ''}`}>
                {w}
              </div>
            ))}
            {Array.from({ length: weeks * 7 }, (_, i) => {
              const d = addDays(start, i);
              const evs = yearData.events[d] || [];
              const out = d.slice(0, 7) !== calMonth;
              const tone = getDayToneClass(d);
              return (
                <div
                  key={d}
                  role="button"
                  tabIndex={0}
                  title="클릭하여 선택 · 우클릭하여 일정 추가"
                  className={`cal-cell ${out ? 'out' : ''} ${d === today ? 'today' : ''} ${d === selectedDate ? 'selected' : ''}`}
                  onClick={() => setSelectedDate(d)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    openQuickAdd(d);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedDate(d);
                    }
                  }}
                >
                  <div className="cal-cell-head">
                    <span className={`cal-num ${tone}`}>{parseDate(d).getDate()}</span>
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
                      {ev.time ? `${ev.time} ` : ''}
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
        ) : (
          <div className="cal-week-grid">
            {weekDays.map((d, idx) => {
              const evs = (yearData.events[d] || [])
                .slice()
                .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
              const tone = getDayToneClass(d);
              return (
                <div
                  key={d}
                  className={`cal-week-col ${d === today ? 'today' : ''} ${d === selectedDate ? 'selected' : ''}`}
                  onClick={() => setSelectedDate(d)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    openQuickAdd(d);
                  }}
                  title="우클릭하여 일정 추가"
                >
                  <div className="cal-week-col-head">
                    <div>
                      <span className={`cal-week-dow ${idx === 0 ? 'red' : idx === 6 ? 'sat' : 'muted'}`}>
                        {SUN_WEEKDAYS[idx]}
                      </span>
                      <strong className={`cal-week-daynum ${tone}`}>{parseDate(d).getDate()}</strong>
                    </div>
                    <button
                      type="button"
                      className="cal-add-btn"
                      style={{ opacity: 1 }}
                      aria-label={`${formatMd(d)} 일정 추가`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openQuickAdd(d);
                      }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                  {HOLIDAYS[d] && (
                    <div className="cal-hol" style={{ marginBottom: 6 }}>
                      {HOLIDAYS[d]}
                    </div>
                  )}
                  <div className="cal-week-events">
                    {evs.length === 0 ? (
                      <span className="muted" style={{ fontSize: 11.5, opacity: 0.6 }}>
                        일정 없음
                      </span>
                    ) : (
                      evs.map((ev) => (
                        <div
                          key={ev.id}
                          className="cal-week-ev"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleEventDone(d, ev.id);
                          }}
                        >
                          <span style={{ fontSize: 10.5, opacity: 0.75 }}>{ev.time || '종일'}</span>
                          <span style={{ textDecoration: ev.done ? 'line-through' : 'none' }}>
                            {ev.title}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 하단: 선택 날짜 상세 일정 & 이번 달 공휴일 */}
      <div className="grid-2">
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
              일정이 없습니다. 날짜를 우클릭하거나 아래에서 추가하면 메인 탭에도 자동 연동됩니다.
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
                <strong style={{ minWidth: 82, fontSize: 12.5, color: 'var(--muted)' }}>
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
                setCalMonth(modalDate.slice(0, 7));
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
    </div>
  );
};
