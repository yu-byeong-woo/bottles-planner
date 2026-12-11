import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Globe,
  GraduationCap,
  Instagram,
  LayoutGrid,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Trash2,
  Youtube,
} from 'lucide-react';
import { usePlanner } from '../store/PlannerContext';
import {
  PRESET_CITIES,
  WeatherData,
  WeatherKind,
  WeatherLocation,
  fetchWeather,
  loadWeatherLocation,
  saveWeatherLocation,
  searchWeatherCity,
} from '../services/weather';
import { buildMoonLitPath, getCelestialState } from '../utils/celestial';
import {
  HOLIDAYS,
  SUN_WEEKDAYS,
  WEEKDAYS,
  addDays,
  formatMd,
  formatMdw,
  getDayToneClass,
  parseDate,
  shiftMonth,
  sundayWeekStart,
  sundayWeekdayIndex,
  todayYmd,
  weekdayIndex,
} from '../utils/date';

const renderWeatherSvg = (kind: WeatherKind) => {
  if (kind === 'clear') {
    return (
      <svg width="38" height="38" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="10" fill="#F59E0B" />
        <g stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round">
          <line x1="24" y1="4" x2="24" y2="9" />
          <line x1="24" y1="39" x2="24" y2="44" />
          <line x1="4" y1="24" x2="9" y2="24" />
          <line x1="39" y1="24" x2="44" y2="24" />
          <line x1="10" y1="10" x2="14" y2="14" />
          <line x1="34" y1="34" x2="38" y2="38" />
          <line x1="38" y1="10" x2="34" y2="14" />
          <line x1="14" y1="34" x2="10" y2="38" />
        </g>
      </svg>
    );
  }
  if (kind === 'partly') {
    return (
      <svg width="38" height="38" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="18" cy="18" r="8" fill="#FBBF24" />
        <path
          d="M16 36h18a7 7 0 0 0 1-13.9A9 9 0 0 0 17.5 21 6.5 6.5 0 0 0 16 36Z"
          fill="#CBD5E1"
        />
      </svg>
    );
  }
  if (kind === 'rain' || kind === 'thunder') {
    return (
      <svg width="38" height="38" viewBox="0 0 48 48" aria-hidden="true">
        <path
          d="M14 29h20a7 7 0 0 0 1-13.9A9 9 0 0 0 17.5 14 6.5 6.5 0 0 0 14 29Z"
          fill="#94A3B8"
        />
        <g stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round">
          <line x1="18" y1="33" x2="16" y2="40" />
          <line x1="25" y1="33" x2="23" y2="40" />
          <line x1="32" y1="33" x2="30" y2="40" />
        </g>
      </svg>
    );
  }
  if (kind === 'snow') {
    return (
      <svg width="38" height="38" viewBox="0 0 48 48" aria-hidden="true">
        <path
          d="M14 29h20a7 7 0 0 0 1-13.9A9 9 0 0 0 17.5 14 6.5 6.5 0 0 0 14 29Z"
          fill="#CBD5E1"
        />
        <circle cx="18" cy="36" r="2.2" fill="#7DD3FC" />
        <circle cx="25" cy="39" r="2.2" fill="#7DD3FC" />
        <circle cx="32" cy="36" r="2.2" fill="#7DD3FC" />
      </svg>
    );
  }
  return (
    <svg width="38" height="38" viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M14 33h20a7 7 0 0 0 1-13.9A9 9 0 0 0 17.5 18 6.5 6.5 0 0 0 14 33Z"
        fill="#94A3B8"
      />
    </svg>
  );
};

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
  const [now, setNow] = useState(() => new Date());
  const weekStripRef = useRef<HTMLDivElement | null>(null);
  const selectedDayRef = useRef<HTMLButtonElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const weatherRef = useRef<HTMLDivElement | null>(null);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYm, setPickerYm] = useState(() => selectedDate.slice(0, 7));

  const [weatherLoc, setWeatherLoc] = useState<WeatherLocation>(() => loadWeatherLocation());
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherOpen, setWeatherOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<WeatherLocation[]>([]);
  const [weatherLoading, setWeatherLoading] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const loadWeatherNow = async (loc: WeatherLocation) => {
    setWeatherLoading(true);
    try {
      const data = await fetchWeather(loc.lat, loc.lon);
      setWeather(data);
    } catch {
      // keep previous weather if offline
    } finally {
      setWeatherLoading(false);
    }
  };

  // 서버(앱) 켜져있는 동안 5분 간격 실시간 날씨 자동 업데이트
  useEffect(() => {
    loadWeatherNow(weatherLoc);
    const id = window.setInterval(() => loadWeatherNow(weatherLoc), 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [weatherLoc]);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
      if (weatherRef.current && !weatherRef.current.contains(e.target as Node)) {
        setWeatherOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const today = todayYmd();
  const wIdx = weekdayIndex(selectedDate);
  const ws = sundayWeekStart(selectedDate);
  const [stripAnchor, setStripAnchor] = useState(() => sundayWeekStart(todayYmd()));

  useEffect(() => {
    const startBound = addDays(stripAnchor, -14);
    const endBound = addDays(stripAnchor, 20);
    if (selectedDate < startBound || selectedDate > endBound) {
      setStripAnchor(ws);
    }
  }, [selectedDate, stripAnchor, ws]);

  useEffect(() => {
    selectedDayRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [selectedDate, stripAnchor]);

  const scrollStrip = (dir: -1 | 1) => {
    const el = weekStripRef.current;
    if (!el) return;
    const step = Math.max(240, el.clientWidth * 0.75);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const stripDays = Array.from({ length: 35 }, (_, i) => addDays(stripAnchor, i - 14));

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

  const hr = now.getHours();
  const timeText = `${String(hr).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const celestial = getCelestialState(now);

  const greet =
    selectedDate !== today
      ? formatMd(selectedDate)
      : hr < 12
        ? '좋은 아침입니다'
        : hr < 18
          ? '좋은 오후입니다'
          : '좋은 저녁입니다';

  const schedPct = stats.total ? (stats.schedDone / stats.total) * 100 : 0;
  const todoPct = stats.total ? (stats.todoDone / stats.total) * 100 : 0;

  return (
    <>
      {/* 상단 히어로 + 시간대별 태양·달 위상 위젯 */}
      <section className="card hero-card">
        <div>
          <h1>{greet}</h1>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            {formatMd(selectedDate)} {WEEKDAYS[wIdx]}요일
            {HOLIDAYS[selectedDate] ? ` · ${HOLIDAYS[selectedDate]}` : ''}
            {todayClasses.length > 0 ? ` · 오늘 수업 ${todayClasses.length}개` : ''}
          </p>
        </div>

        <div className="hero-widgets">
          <div className={`celestial-widget sky-${celestial.skyMode}`} aria-label={celestial.label}>
          {celestial.isSun ? (
            <svg width="56" height="56" viewBox="0 0 80 80" aria-hidden="true">
              <defs>
                <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
                  <stop
                    offset="0%"
                    stopColor={celestial.skyMode === 'sunset' ? '#FB923C' : '#FDE047'}
                  />
                  <stop
                    offset="100%"
                    stopColor={celestial.skyMode === 'sunset' ? '#EA580C' : '#F59E0B'}
                  />
                </radialGradient>
              </defs>
              <g
                stroke={celestial.skyMode === 'sunset' ? '#FB923C' : '#F59E0B'}
                strokeWidth="3.2"
                strokeLinecap="round"
                opacity="0.85"
              >
                <line x1="40" y1="6" x2="40" y2="14" />
                <line x1="40" y1="66" x2="40" y2="74" />
                <line x1="6" y1="40" x2="14" y2="40" />
                <line x1="66" y1="40" x2="74" y2="40" />
                <line x1="16" y1="16" x2="22" y2="22" />
                <line x1="58" y1="58" x2="64" y2="64" />
                <line x1="64" y1="16" x2="58" y2="22" />
                <line x1="22" y1="58" x2="16" y2="64" />
              </g>
              <circle cx="40" cy="40" r="19" fill="url(#sunGlow)" />
            </svg>
          ) : (
            <svg width="56" height="56" viewBox="0 0 80 80" aria-hidden="true">
              <circle cx="15" cy="18" r="1.4" fill="#E2E8F0" opacity="0.8" />
              <circle cx="66" cy="20" r="1.8" fill="#FDE68A" opacity="0.9" />
              <circle cx="62" cy="60" r="1.2" fill="#E2E8F0" opacity="0.7" />
              <circle cx="20" cy="63" r="1.5" fill="#CBD5E1" opacity="0.7" />
              <circle cx="40" cy="40" r="22" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
              <path d={buildMoonLitPath(celestial.moonPhase, 40, 40, 22)} fill="#FEF08A" />
            </svg>
          )}
          <div className="celestial-meta">
            <strong>
              {timeText} · {celestial.label}
            </strong>
            <span className="muted">{celestial.subLabel}</span>
          </div>
        </div>

        <div className="hero-right" ref={weatherRef}>
          <button
            type="button"
            className="weather-widget"
            onClick={() => setWeatherOpen((v) => !v)}
            title="클릭하여 위치 변경 및 실시간 날씨 새로고침"
          >
            {renderWeatherSvg(weather?.kind || 'clear')}
            <div className="celestial-meta">
              <strong style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <MapPin size={13} />
                {weatherLoc.name} · {weather ? `${weather.temp}°C` : '로딩중'}
              </strong>
              <span className="muted">
                {weather
                  ? `${weather.label} · 체감 ${weather.feelsLike}° · 습도 ${weather.humidity}%`
                  : '실시간 날씨 연결 중'}
              </span>
            </div>
          </button>

          {weatherOpen && (
            <div className="weather-popover">
              <div className="card-head" style={{ marginBottom: 10, paddingBottom: 8 }}>
                <strong style={{ fontSize: 13.5 }}>실시간 날씨 위치 설정</strong>
                <button
                  type="button"
                  className="pill-btn"
                  style={{ padding: '4px 9px', fontSize: 12 }}
                  onClick={() => loadWeatherNow(weatherLoc)}
                >
                  <RefreshCw size={12} className={weatherLoading ? 'spin' : ''} /> 갱신
                </button>
              </div>

              <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                <input
                  className="input"
                  style={{ flex: 1, padding: '6px 10px', fontSize: 13 }}
                  placeholder="도시 검색 (예: 서울, 익산, 부산)"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setCityResults(await searchWeatherCity(cityQuery));
                    }
                  }}
                />
                <button
                  type="button"
                  className="pill-btn"
                  onClick={async () => setCityResults(await searchWeatherCity(cityQuery))}
                  aria-label="도시 검색"
                >
                  <Search size={13} />
                </button>
              </div>

              {cityResults.length > 0 && (
                <div style={{ display: 'grid', gap: 4, marginBottom: 8 }}>
                  {cityResults.map((c, idx) => (
                    <button
                      key={`${c.name}-${idx}`}
                      type="button"
                      className="pill-btn"
                      style={{ justifyContent: 'space-between', borderRadius: 10 }}
                      onClick={() => {
                        setWeatherLoc(c);
                        saveWeatherLocation(c);
                        setCityResults([]);
                        setCityQuery('');
                        setWeatherOpen(false);
                      }}
                    >
                      <span>{c.name}</span>
                      <span className="muted" style={{ fontSize: 11 }}>
                        선택
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                {PRESET_CITIES.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    className={`pill-btn ${weatherLoc.name === c.name ? 'primary' : ''}`}
                    style={{ padding: '4px 10px', fontSize: 12 }}
                    onClick={() => {
                      setWeatherLoc(c);
                      saveWeatherLocation(c);
                      setWeatherOpen(false);
                    }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="pill-btn"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => {
                  if (!navigator.geolocation) return;
                  navigator.geolocation.getCurrentPosition((pos) => {
                    const loc: WeatherLocation = {
                      name: '현재 위치',
                      lat: Math.round(pos.coords.latitude * 1000) / 1000,
                      lon: Math.round(pos.coords.longitude * 1000) / 1000,
                    };
                    setWeatherLoc(loc);
                    saveWeatherLocation(loc);
                    setWeatherOpen(false);
                  });
                }}
              >
                <LocateFixed size={13} /> 현재 GPS 위치 사용
              </button>

              {weather && (
                <div className="muted" style={{ fontSize: 11, marginTop: 8, textAlign: 'right' }}>
                  5분마다 자동 갱신 · 최근{' '}
                  {new Date(weather.updatedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              )}
            </div>
          )}
          </div>
        </div>

        <div className="hero-quick-links" aria-label="바로가기">
          <div className="quick-link-row">
            {[
              { label: '학교', href: 'https://www.wku.ac.kr', cls: 'school', icon: <GraduationCap size={15} /> },
              {
                label: '와플i',
                href: 'https://lxp.wku.ac.kr/home/view/std/dashBoard',
                cls: 'waffle',
                icon: <LayoutGrid size={15} />,
              },
              { label: '구글', href: 'https://www.google.com', cls: 'google', icon: <Globe size={15} /> },
            ].map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`quick-link-btn ${link.cls}`}
                onClick={(e) => {
                  if (window.electronAPI?.openInAppBrowser) {
                    e.preventDefault();
                    window.electronAPI.openInAppBrowser(link.href, link.label);
                  }
                }}
              >
                {link.icon}
                <span>{link.label}</span>
              </a>
            ))}
          </div>
          <div className="quick-link-row">
            {[
              { label: '인스타', href: 'https://www.instagram.com', cls: 'insta', icon: <Instagram size={15} /> },
              { label: '유튜브', href: 'https://www.youtube.com', cls: 'youtube', icon: <Youtube size={15} /> },
            ].map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`quick-link-btn ${link.cls}`}
                onClick={(e) => {
                  if (window.electronAPI?.openInAppBrowser) {
                    e.preventDefault();
                    window.electronAPI.openInAppBrowser(link.href, link.label);
                  }
                }}
              >
                {link.icon}
                <span>{link.label}</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 주간 날짜 이동 바 + 날짜 선택 미니 캘린더 */}
      <div className="wkbar">
        <div className="wkbar-left" ref={pickerRef} style={{ position: 'relative' }}>
          <button
            className="icon-nav"
            onClick={() => scrollStrip(-1)}
            aria-label="이전 날짜로 부드럽게 이동"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="wk-range-btn"
            onClick={() => {
              setPickerYm(selectedDate.slice(0, 7));
              setPickerOpen((v) => !v);
            }}
            title="클릭하여 캘린더에서 날짜 바로 선택"
          >
            <CalendarIcon size={14} />
            <span>
              {formatMd(ws)} – {formatMd(addDays(ws, 6))}
            </span>
          </button>
          <button
            className="icon-nav"
            onClick={() => scrollStrip(1)}
            aria-label="다음 날짜로 부드럽게 이동"
          >
            <ChevronRight size={16} />
          </button>
          {selectedDate !== today && (
            <button className="pill-btn" onClick={() => setSelectedDate(today)}>
              Now
            </button>
          )}

          {pickerOpen && (
            <div className="date-picker-popover">
              <div className="card-head" style={{ marginBottom: 6, paddingBottom: 8 }}>
                <button
                  type="button"
                  className="icon-nav"
                  onClick={() => setPickerYm(shiftMonth(pickerYm, -1))}
                  aria-label="이전 달"
                >
                  <ChevronLeft size={14} />
                </button>
                <strong style={{ fontSize: 13.5 }}>
                  {pickerYm.slice(0, 4)}년 {Number(pickerYm.slice(5, 7))}월
                </strong>
                <button
                  type="button"
                  className="icon-nav"
                  onClick={() => setPickerYm(shiftMonth(pickerYm, 1))}
                  aria-label="다음 달"
                >
                  <ChevronRight size={14} />
                </button>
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
                  const firstDay = `${pickerYm}-01`;
                  const gridStart = sundayWeekStart(firstDay);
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

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <button
                  type="button"
                  className="pill-btn"
                  style={{ fontSize: 12, padding: '4px 10px' }}
                  onClick={() => {
                    setSelectedDate(today);
                    setPickerOpen(false);
                  }}
                >
                  Now
                </button>
              </div>
            </div>
          )}
        </div>
        <span className="muted" style={{ fontSize: 12, fontWeight: 500 }}>
          좌우 스크롤로 다른 날짜 보기
        </span>
      </div>

      <div className="week-strip" ref={weekStripRef}>
        {stripDays.map((d) => {
          const sunIdx = sundayWeekdayIndex(d);
          const isSelected = d === selectedDate;
          const isToday = d === today;
          return (
            <button
              key={d}
              ref={isSelected ? selectedDayRef : undefined}
              className={`wday-btn ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
              onClick={() => setSelectedDate(d)}
            >
              <span className={sunIdx === 0 || HOLIDAYS[d] ? 'red' : ''}>
                {SUN_WEEKDAYS[sunIdx]}
              </span>
              <span className="wday-num">{parseDate(d).getDate()}</span>
              {isToday && <span className="wday-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {/* 3컬럼 본문 */}
      <div className="grid-3">
        {/* 1열: 오늘의 대학 시간표 + 오늘 메모 */}
        <div className="col-stack">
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

          <section className="card">
            <div className="card-head">
              <h2>{formatMd(selectedDate)} 메모</h2>
            </div>
            <textarea
              className="textarea"
              style={{ width: '100%', minHeight: 140, resize: 'vertical' }}
              placeholder="오늘 떠오른 생각, 간단 기록"
              value={yearData.notes[selectedDate] || ''}
              onChange={(e) => setDailyNote(selectedDate, e.target.value)}
            />
          </section>
        </div>

        {/* 2열: 요일 일정 (캘린더 양방향 연동) */}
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

        {/* 3열: 투두 리스트 + 오늘 진행률 + 다가오는 일정 */}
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
              <h2>오늘 진행률</h2>
              <span className="cnt">
                {stats.done}/{stats.total} 완료
              </span>
            </div>
            <div className="progress-summary">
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

              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="big-pct">{stats.pct}%</div>
                <div style={{ display: 'grid', gap: 6, marginTop: 10, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <i
                        style={{
                          width: 8,
                          height: 8,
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <i
                        style={{
                          width: 8,
                          height: 8,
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
            </div>
          </section>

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
        </div>
      </div>
    </>
  );
};
