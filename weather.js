// ამინდი Open-Meteo-დან (უფასო, გასაღები არ სჭირდება).
// WEATHER_MOCK=1 გამოიყენება მხოლოდ ტესტისთვის, როცა ინტერნეტი მიუწვდომელია.

const cache = new Map(); // key -> { at, data }

const CODES = {
  0: 'clear', 1: 'clear', 2: 'partly_cloudy', 3: 'cloudy', 45: 'fog', 48: 'fog',
  51: 'drizzle', 53: 'drizzle', 55: 'drizzle', 56: 'drizzle', 57: 'drizzle',
  61: 'rain', 63: 'rain', 65: 'heavy_rain', 66: 'rain', 67: 'heavy_rain',
  71: 'snow', 73: 'snow', 75: 'snow', 77: 'snow', 80: 'rain', 81: 'rain', 82: 'heavy_rain',
  85: 'snow', 86: 'snow', 95: 'storm', 96: 'storm', 99: 'storm',
};

export async function getForecast(lat, lon) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit.data;

  let raw;
  if (process.env.WEATHER_MOCK === '1') {
    raw = mockRaw();
  } else {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: lat, longitude: lon, timezone: 'auto', forecast_days: '3',
      current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,precipitation',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,wind_speed_10m_max,uv_index_max',
    });
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`weather ${res.status}`);
    raw = await res.json();
  }

  const d = raw.daily;
  const data = {
    timezone: raw.timezone,
    current: {
      temp: raw.current.temperature_2m,
      feels_like: raw.current.apparent_temperature,
      condition: CODES[raw.current.weather_code] || 'cloudy',
      wind: raw.current.wind_speed_10m,
      humidity: raw.current.relative_humidity_2m,
    },
    days: d.time.map((date, i) => ({
      date,
      condition: CODES[d.weather_code[i]] || 'cloudy',
      t_max: d.temperature_2m_max[i],
      t_min: d.temperature_2m_min[i],
      feels_max: d.apparent_temperature_max[i],
      feels_min: d.apparent_temperature_min[i],
      rain_chance: d.precipitation_probability_max[i],
      wind_max: d.wind_speed_10m_max[i],
      uv: d.uv_index_max[i],
    })),
  };
  cache.set(key, { at: Date.now(), data });
  return data;
}

function mockRaw() {
  const today = new Date();
  const dates = [0, 1, 2].map(n => new Date(today.getTime() + n * 864e5).toISOString().slice(0, 10));
  return {
    timezone: 'Asia/Tbilisi',
    current: { temperature_2m: 8.4, apparent_temperature: 5.9, weather_code: 61, wind_speed_10m: 14, relative_humidity_2m: 81, precipitation: 0.4 },
    daily: {
      time: dates, weather_code: [61, 3, 0],
      temperature_2m_max: [10, 12, 15], temperature_2m_min: [4, 5, 6],
      apparent_temperature_max: [8, 10, 14], apparent_temperature_min: [1, 3, 4],
      precipitation_probability_max: [80, 30, 5], wind_speed_10m_max: [18, 12, 8], uv_index_max: [1.5, 2.5, 3.2],
    },
  };
}
