export type SkyMode = 'morning' | 'day' | 'sunset' | 'night';

export interface CelestialState {
  skyMode: SkyMode;
  isSun: boolean;
  label: string;
  subLabel: string;
  /** 0.0 (New Moon) ~ 0.5 (Full Moon) ~ 1.0 (Next New Moon) */
  moonPhase: number;
  moonAgeDays: number;
  moonName: string;
}

const SYNODIC_MONTH = 29.53058867;
// Reference New Moon: 2000-01-06 18:14 UTC
const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export function getMoonInfo(date: Date): { phase: number; ageDays: number; name: string } {
  const diffDays = (date.getTime() - NEW_MOON_EPOCH_MS) / 86400000;
  const ageDays = ((diffDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const phase = ageDays / SYNODIC_MONTH;

  let name = '초승달';
  if (ageDays < 1.8 || ageDays >= 27.7) name = '삭 (그믐)';
  else if (ageDays < 6.2) name = '초승달';
  else if (ageDays < 8.8) name = '상현달';
  else if (ageDays < 13.6) name = '차오르는 달';
  else if (ageDays < 16.0) name = '보름달';
  else if (ageDays < 20.8) name = '기우는 달';
  else if (ageDays < 23.4) name = '하현달';
  else name = '그믐달';

  return { phase, ageDays, name };
}

export function getCelestialState(now: Date = new Date()): CelestialState {
  const hr = now.getHours();
  const min = now.getMinutes();
  const timeFloat = hr + min / 60;
  const moon = getMoonInfo(now);

  if (timeFloat >= 6 && timeFloat < 11) {
    return {
      skyMode: 'morning',
      isSun: true,
      label: '아침의 태양',
      subLabel: '상쾌한 하루의 시작',
      moonPhase: moon.phase,
      moonAgeDays: moon.ageDays,
      moonName: moon.name,
    };
  }
  if (timeFloat >= 11 && timeFloat < 17) {
    return {
      skyMode: 'day',
      isSun: true,
      label: '한낮의 태양',
      subLabel: '집중하기 좋은 시간',
      moonPhase: moon.phase,
      moonAgeDays: moon.ageDays,
      moonName: moon.name,
    };
  }
  if (timeFloat >= 17 && timeFloat < 18.5) {
    return {
      skyMode: 'sunset',
      isSun: true,
      label: '노을 지는 저녁',
      subLabel: `곧 ${moon.name}이 떠요`,
      moonPhase: moon.phase,
      moonAgeDays: moon.ageDays,
      moonName: moon.name,
    };
  }

  return {
    skyMode: 'night',
    isSun: false,
    label: moon.name,
    subLabel: `월령 ${Math.round(moon.ageDays)}일차 밤하늘`,
    moonPhase: moon.phase,
    moonAgeDays: moon.ageDays,
    moonName: moon.name,
  };
}

/**
 * Generates an SVG path for the lit portion of a moon circle centered at (cx, cy) with radius r.
 */
export function buildMoonLitPath(phase: number, cx = 40, cy = 40, r = 22): string {
  const p = ((phase % 1) + 1) % 1;
  const topY = cy - r;
  const botY = cy + r;
  const rx = Math.max(0.01, Math.abs(Math.cos(p * 2 * Math.PI)) * r);

  if (p <= 0.5) {
    // Waxing: right side lit
    const innerSweep = p < 0.25 ? 0 : 1;
    return `M ${cx} ${topY} A ${r} ${r} 0 0 1 ${cx} ${botY} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} ${cx} ${topY} Z`;
  }

  // Waning: left side lit
  const innerSweep = p < 0.75 ? 0 : 1;
  return `M ${cx} ${topY} A ${r} ${r} 0 0 0 ${cx} ${botY} A ${rx.toFixed(2)} ${r} 0 0 ${innerSweep} ${cx} ${topY} Z`;
}
