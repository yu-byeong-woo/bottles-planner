export type WeatherKind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'thunder';

export interface WeatherLocation {
  name: string;
  lat: number;
  lon: number;
}

export interface WeatherData {
  temp: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  label: string;
  kind: WeatherKind;
  updatedAt: number;
}

const LOC_KEY = 'planner.weather.loc.v1';

export const DEFAULT_WEATHER_LOCATION: WeatherLocation = {
  name: '서울',
  lat: 37.5665,
  lon: 126.978,
};

export const PRESET_CITIES: WeatherLocation[] = [
  { name: '서울', lat: 37.5665, lon: 126.978 },
  { name: '부산', lat: 35.1796, lon: 129.0756 },
  { name: '대전', lat: 36.3504, lon: 127.3845 },
  { name: '전주', lat: 35.8242, lon: 127.148 },
  { name: '익산', lat: 35.9483, lon: 126.9576 },
  { name: '제주', lat: 33.4996, lon: 126.5312 },
];

export function loadWeatherLocation(): WeatherLocation {
  try {
    const raw = localStorage.getItem(LOC_KEY);
    if (!raw) return DEFAULT_WEATHER_LOCATION;
    const parsed = JSON.parse(raw) as Partial<WeatherLocation>;
    if (
      typeof parsed.name === 'string' &&
      typeof parsed.lat === 'number' &&
      typeof parsed.lon === 'number'
    ) {
      return { name: parsed.name, lat: parsed.lat, lon: parsed.lon };
    }
  } catch {
    // ignore
  }
  return DEFAULT_WEATHER_LOCATION;
}

export function saveWeatherLocation(loc: WeatherLocation): void {
  try {
    localStorage.setItem(LOC_KEY, JSON.stringify(loc));
  } catch {
    // ignore
  }
}

export function mapWeatherCode(code: number): { label: string; kind: WeatherKind } {
  if (code === 0) return { label: '맑음', kind: 'clear' };
  if (code === 1 || code === 2) return { label: '구름 조금', kind: 'partly' };
  if (code === 3) return { label: '흐림', kind: 'cloudy' };
  if (code === 45 || code === 48) return { label: '안개', kind: 'fog' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: '비', kind: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: '눈', kind: 'snow' };
  }
  if (code >= 95) return { label: '뇌우', kind: 'thunder' };
  return { label: '맑음', kind: 'clear' };
}

export async function fetchWeather(lat: number, lon: number): Promise<WeatherData> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lon)}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) throw new Error('날씨 정보를 불러오지 못했습니다.');
  const data = (await res.json()) as {
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      relative_humidity_2m?: number;
      wind_speed_10m?: number;
      weather_code?: number;
    };
  };
  const c = data.current || {};
  const code = typeof c.weather_code === 'number' ? c.weather_code : 0;
  const mapped = mapWeatherCode(code);

  return {
    temp: Math.round(c.temperature_2m ?? 0),
    feelsLike: Math.round(c.apparent_temperature ?? c.temperature_2m ?? 0),
    humidity: Math.round(c.relative_humidity_2m ?? 0),
    windSpeed: Math.round((c.wind_speed_10m ?? 0) * 10) / 10,
    weatherCode: code,
    label: mapped.label,
    kind: mapped.kind,
    updatedAt: Date.now(),
  };
}

export async function searchWeatherCity(query: string): Promise<WeatherLocation[]> {
  const clean = query.trim();
  if (!clean) return [];
  const url =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}` +
    `&count=5&language=ko&format=json`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{ name: string; admin1?: string; country?: string; latitude: number; longitude: number }>;
  };
  return (data.results || []).map((r) => ({
    name: r.admin1 && r.admin1 !== r.name ? `${r.name} (${r.admin1})` : r.name,
    lat: r.latitude,
    lon: r.longitude,
  }));
}
