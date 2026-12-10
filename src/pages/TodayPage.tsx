import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import {
  HOLIDAYS,
  WEEKDAYS,
  addDays,
  formatMd,
  formatMdw,
  parseDate,
  todayYmd,
  weekStart,
  weekdayIndex,
} from '../utils/date';

export const TodayPage: React.FC = () => {
  const {
    config,
    yearData,
    selectedDate,
    setSelectedDate,
    setActiveTab,
    addEvent,
    toggleEventDone,
    deleteEvent,
    addRecurring,
    toggleRecurringDone,
    deleteRecurring,
    addTodo,
    toggleTodo,
    deleteTodo,
    setDailyNote,
  } = usePlanner();

  const [schedTitle, setSchedTitle] = useState('');
  const [schedTime, setSchedTime] = useState('09:00');
  const [schedRepeat, setSchedRepeat] = useState(false);
  const [todoTitle, setTodoTitle] = useState('');
  const [todoPriority, setTodoPriority] = useState<'normal' | 'high'>('normal');

  const today = todayYmd();
  const wIdx = weekdayIndex(selectedDate);
  const ws = weekStart(selectedDate);

  // 해당 날짜의 투두 + 일정 진행률 계산
  const getDayStats = (d: string) => {
    const wd = weekdayIndex(d);
    const rec = config.recurringSchedules.filter((r) => r.days.includes(wd));
    const recDoneIds = yearData.recurringDone[d] || [];
    const recDoneCount = rec.filter((r) => recDoneIds.includes(r.id)).length;

    const evs = yearData.events[d] || [];
    const evDoneCount = evs.filter((e) => e.done).length;

    const todos = yearData.todos[d] || [];
    const todoDoneCount = todos.filter((t) => t.done).length;

    const total = rec.length + evs.length + todos.length;
    const done = recDoneCount + evDoneCount + todoDoneCount;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return {
      pct,
      done,
      total,
      todoDone: todoDoneCount,
      todoTotal: todos.length,
      schedDone: recDoneCount + evDoneCount,
      schedTotal: rec.length + evs.length,
    };
  };

  const stats = getDayStats(selectedDate);
  const todos = yearData.todos[selectedDate] || [];
  const dayEvents = yearData.events[selectedDate] || [];
  const dayRecurring = config.recurringSchedules.filter((r) => r.days.includes(wIdx));
  const recDoneSet = new Set(yearData.recurringDone[selectedDate] || []);

  // 시간순 정렬된 통합 일정 목록
  const combinedSchedule = [
    ...dayRecurring.map((r) => ({
      kind: 'recurring' as const,
      id: r.id,
      time: r.time,
      title: r.title,
      memo: r.memo,
      done: recDoneSet.has(r.id),
    })),
    ...dayEvents.map((e) => ({
      kind: 'event' as const,
      id: e.id,
      time: e.time,
      title: e.title,
      memo: e.memo,
      done: e.done,
    })),
  ].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));

  // 오늘 요일의 대학 시간표 수업
  const activeTT = config.timetables.find((t) => t.id === config.activeTimetableId);
  const todayClasses = (activeTT?.courses || [])
    .flatMap((c) =>
      c.slots
        .filter((s) => s.day === wIdx)
        .map((s) => ({ ...s, courseName: c.name, room: c.room, color: c.color }))
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  // 다가오는 일정 (7일)
  const upcoming: Array<{ date: string; time: string; title: string; isHol?: boolean }> = [];
  for (let i = 0; i < 8; i++) {
    const d = addDays(selectedDate, i);
    if (HOLIDAYS[d]) upcoming.push({ date: d, time: '', title: HOLIDAYS[d], isHol: true });
    (yearData.events[d] || []).forEach((e) =>
      upcoming.push({ date: d, time: e.time, title: e.title })
    );
  }

  const hr = new Date().getHours();
  const greet =
    selectedDate !== today
      ? `${formatMd(selectedDate)}의 계획`
      : hr < 12
        ? '좋은 아침이에요'
        : hr < 18
          ? '좋은 오후예요'
          : '좋은 저녁이에요';

  const schedPct = stats.total ? (stats.schedDone / stats.total) * 100 : 0;
  const todoPct = stats.total ? (stats.todoDone / stats.total) * 100 : 0;

  return (
    <>
      {/* 상단 히어로 + 투두·일정 진행률 도넛 */}
      <section className="card hero-card">
        <div>
          <h1>
            {greet}
            {config.profile.displayName && selectedDate === today
              ? `, ${config.profile.displayName}님`
              : ''}
          </h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            {formatMd(selectedDate)} {WEEKDAYS[wIdx]}요일
            {HOLIDAYS[selectedDate] ? ` · ${HOLIDAYS[selectedDate]}` : ''}
            {todayClasses.length > 0 ? ` · 오늘 수업 ${todayClasses.length}개` : ''}
          </p>
        </div>

        <div
          className="donut"
          style={{
            background: stats.total
              ? `conic-gradient(var(--primary) 0% ${todoPct}%, #0EA5E9 ${todoPct}% ${todoPct + schedPct}%, var(--line) ${todoPct + schedPct}% 100%)`
              : 'var(--line)',
          }}
        >
          <div className="donut-inner">
            <strong>
              {stats.done}/{stats.total}
            </strong>
            완료
          </div>
        </div>

        <div>
          <div className="big-pct">{stats.pct}%</div>
          <div style={{ display: 'grid', gap: 6, marginTop: 12, fontSize: 13.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <i
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: 'var(--primary)',
                    display: 'inline-block',
                  }}
                />
                투두 리스트
              </span>
              <span className="cnt">
                {stats.todoDone}/{stats.todoTotal}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <i
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: '#0EA5E9',
                    display: 'inline-block',
                  }}
                />
                오늘 일정
              </span>
              <span className="cnt">
                {stats.schedDone}/{stats.schedTotal}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 주간 날짜 이동 바 */}
      <div className="wkbar">
        <button
          className="icon-nav"
          onClick={() => setSelectedDate(addDays(selectedDate, -7))}
          aria-label="이전 주"
        >
          <ChevronLeft size={16} />
        </button>
        <span>
          {formatMd(ws)} – {formatMd(addDays(ws, 6))}
        </span>
        <button
          className="icon-nav"
          onClick={() => setSelectedDate(addDays(selectedDate, 7))}
          aria-label="다음 주"
        >
          <ChevronRight size={16} />
        </button>
        {selectedDate !== today && (
          <button className="pill-btn" onClick={() => setSelectedDate(today)}>
            오늘로
          </button>
        )}
      </div>

      <div className="week-strip">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(ws, i);
          const s = getDayStats(d);
          return (
            <button
              key={d}
              className={`wday-btn ${d === selectedDate ? 'selected' : ''} ${d === today ? 'today' : ''}`}
              onClick={() => setSelectedDate(d)}
            >
              <span className={i === 6 || HOLIDAYS[d] ? 'red' : ''}>{WEEKDAYS[i]}</span>
              <i className="wday-ring" style={{ '--p': s.pct } as React.CSSProperties}>
                <em>{parseDate(d).getDate()}</em>
              </i>
            </button>
          );
        })}
      </div>

      {/* 3컬럼 본문 */}
      <div className="grid-3">
        {/* 1열: 요일 일정 (캘린더 양방향 연동) */}
        <section className="card">
          <div className="card-head">
            <h2>{WEEKDAYS[wIdx]}요일 일정</h2>
            <span className="cnt">
              {stats.schedDone}/{stats.schedTotal}
            </span>
          </div>
          {combinedSchedule.length === 0 ? (
            <p className="empty-msg">등록된 일정이 없습니다. 아래에서 추가하면 캘린더에도 연동됩니다.</p>
          ) : (
            <div>
              {combinedSchedule.map((item) => (
                <div className="list-row" key={`${item.kind}-${item.id}`}>
                  <button
                    className={`ck-btn ${item.done ? 'checked' : ''}`}
                    onClick={() =>
                      item.kind === 'recurring'
                        ? toggleRecurringDone(selectedDate, item.id)
                        : toggleEventDone(selectedDate, item.id)
                    }
                    aria-label="완료"
                  />
                  <span className="time-col">{item.time || '--:--'}</span>
                  <div className={`row-body ${item.done ? 'done' : ''}`}>
                    <span className="row-title">{item.title}</span>
                    {item.memo && <span className="row-sub">{item.memo}</span>}
                  </div>
                  <span className="badge-soft">
                    {item.kind === 'recurring' ? '반복' : '캘린더 연동'}
                  </span>
                  <button
                    className="del-btn"
                    onClick={() =>
                      item.kind === 'recurring'
                        ? deleteRecurring(item.id)
                        : deleteEvent(selectedDate, item.id)
                    }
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
              if (!schedTitle.trim()) return;
              if (schedRepeat) {
                addRecurring({
                  time: schedTime || '09:00',
                  title: schedTitle.trim(),
                  days: [wIdx],
                });
              } else {
                addEvent(selectedDate, schedTitle.trim(), schedTime, 'today');
              }
              setSchedTitle('');
            }}
          >
            <input
              type="time"
              className="input"
              style={{ flex: '0 0 112px' }}
              value={schedTime}
              onChange={(e) => setSchedTime(e.target.value)}
            />
            <input
              className="input"
              placeholder="일정 추가 (캘린더 자동 연동)"
              value={schedTitle}
              onChange={(e) => setSchedTitle(e.target.value)}
              maxLength={80}
              required
            />
            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12.5,
                color: 'var(--muted)',
              }}
            >
              <input
                type="checkbox"
                checked={schedRepeat}
                onChange={(e) => setSchedRepeat(e.target.checked)}
              />
              매주 {WEEKDAYS[wIdx]}
            </label>
            <button className="btn-primary">추가</button>
          </form>
        </section>

        {/* 2열: 투두 리스트 + 오늘의 대학 시간표 */}
        <div className="col-stack">
          <section className="card">
            <div className="card-head">
              <h2>투두 리스트</h2>
              <span className="cnt">
                {stats.todoDone}/{stats.todoTotal}
              </span>
            </div>
            {todos.length === 0 ? (
              <p className="empty-msg">오늘 꼭 끝낼 할 일을 추가해 진행률을 확인해 보세요.</p>
            ) : (
              <div>
                {todos.map((t) => (
                  <div className="list-row" key={t.id}>
                    <button
                      className={`ck-btn ${t.done ? 'checked' : ''}`}
                      onClick={() => toggleTodo(selectedDate, t.id)}
                      aria-label="완료"
                    />
                    <div className={`row-body ${t.done ? 'done' : ''}`}>
                      <span className="row-title">{t.title}</span>
                    </div>
                    {t.priority === 'high' && <span className="badge-soft">중요</span>}
                    <button
                      className="del-btn"
                      onClick={() => deleteTodo(selectedDate, t.id)}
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
                if (!todoTitle.trim()) return;
                addTodo(selectedDate, todoTitle, todoPriority);
                setTodoTitle('');
              }}
            >
              <input
                className="input"
                placeholder="할 일 추가"
                value={todoTitle}
                onChange={(e) => setTodoTitle(e.target.value)}
                maxLength={100}
                required
              />
              <select
                className="select"
                value={todoPriority}
                onChange={(e) => setTodoPriority(e.target.value as 'normal' | 'high')}
              >
                <option value="normal">일반</option>
                <option value="high">중요</option>
              </select>
              <button className="btn-primary">추가</button>
            </form>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>오늘의 대학 시간표</h2>
              <button className="pill-btn" onClick={() => setActiveTab('timetable')}>
                시간표 관리
              </button>
            </div>
            {todayClasses.length === 0 ? (
              <p className="empty-msg">{WEEKDAYS[wIdx]}요일에는 등록된 강의가 없습니다.</p>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {todayClasses.map((c, idx) => (
                  <div
                    key={`${c.courseName}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'var(--surface-subtle)',
                      borderLeft: `4px solid ${c.color}`,
                    }}
                  >
                    <span className="cnt">
                      {c.startTime}–{c.endTime}
                    </span>
                    <strong style={{ fontSize: 13.5 }}>{c.courseName}</strong>
                    {c.room && (
                      <span className="muted" style={{ marginLeft: 'auto', fontSize: 12 }}>
                        {c.room}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* 3열: 다가오는 일정 + 오늘 메모 */}
        <div className="col-stack">
          <section className="card">
            <div className="card-head">
              <h2>다가오는 일정</h2>
              <button className="pill-btn" onClick={() => setActiveTab('calendar')}>
                캘린더
              </button>
            </div>
            {upcoming.length === 0 ? (
              <p className="empty-msg">앞으로 7일 동안 예정된 일정이 없습니다.</p>
            ) : (
              <div>
                {upcoming.map((u, i) => (
                  <div
                    key={`${u.date}-${i}`}
                    className="list-row"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedDate(u.date)}
                  >
                    <strong style={{ minWidth: 74, fontSize: 12.5, color: 'var(--muted)' }}>
                      {formatMdw(u.date)}
                    </strong>
                    <span className={u.isHol ? 'red' : ''} style={{ fontSize: 13.5 }}>
                      {u.time ? `${u.time} ` : ''}
                      {u.title}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>{formatMd(selectedDate)} 메모</h2>
            </div>
            <textarea
              className="textarea"
              style={{ width: '100%', minHeight: 120, resize: 'vertical' }}
              placeholder="오늘 떠오른 생각, 간단 기록"
              value={yearData.notes[selectedDate] || ''}
              onChange={(e) => setDailyNote(selectedDate, e.target.value)}
            />
          </section>
        </div>
      </div>
    </>
  );
};
