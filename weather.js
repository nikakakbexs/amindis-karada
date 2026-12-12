// ამინდი Open-Meteo-დან (უფასო, გასაღები არ სჭირდება): მხოლოდ შემდეგი 24 საათი.
// WEATHER_MOCK=1 გამოიყენება მხოლოდ ტესტისთვის, როცა ინტერნეტი მიუწვდომელია.

const cache = new Map(); // key -> { at, data }

const CODES = {
  0: 'clear', 1: 'clear', 2: 'partly_cloudy', 3: 'cloudy', 45: 'fog', 48: 'fog',
  51: 'drizzle', 53: 'drizzle', 55: 'drizzle', 56: 'drizzle', 57: 'drizzle',
  61: 'rain', 63: 'rain', 65: 'heavy_rain', 66: 'rain', 67: 'heavy_rain',
  71: 'snow', 73: 'snow', 75: 'snow', 77: 'snow', 80: 'rain', 81: 'rain', 82: 'heavy_rain',
  85: 'snow', 86: 'snow', 95: 'storm', 96: 'storm', 99: 'storm',
};
// რაც უფრო მაღალია, მით უფრო მნიშვნელოვანია ჩაცმისთვის
const SEVERITY = ['clear', 'partly_cloudy', 'cloudy', 'fog', 'drizzle', 'rain', 'heavy_rain', 'snow', 'storm'];

export async function getForecast(lat, lon) {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 20 * 60 * 1000) return hit.data;

  let raw;
  if (process.env.WEATHER_MOCK === '1') {
    raw = mockRaw();
  } else {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: lat, longitude: lon, timezone: 'auto', forecast_hours: '24',
      current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m',
      hourly: 'temperature_2m,apparent_temperature,precipitation_probability,weather_code,wind_speed_10m',
      daily: 'sunrise,sunset', forecast_days: '2',
    });
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error(`weather ${res.status}`);
    raw = await res.json();
  }
  const data = normalize(raw);
  cache.set(key, { at: Date.now(), data });
  return data;
}

export function normalize(raw) {
  const h = raw.hourly;
  const hours = h.time.slice(0, 24).map((time, i) => ({
    time, // ადგილობრივი დრო, მაგ. "2026-11-27T21:00"
    temp: h.temperature_2m[i],
    feels_like: h.apparent_temperature[i],
    rain_chance: h.precipitation_probability[i] ?? 0,
    condition: CODES[h.weather_code[i]] || 'cloudy',
    wind: h.wind_speed_10m[i],
  }));
  const min = k => Math.min(...hours.map(x => x[k]));
  const max = k => Math.max(...hours.map(x => x[k]));
  // მთავარი მდგომარეობა: ყველაზე „მძიმე“, რომელიც მინიმუმ 2 საათი გრძელდება
  const counts = {};
  hours.forEach(x => { counts[x.condition] = (counts[x.condition] || 0) + 1; });
  const condition = SEVERITY.filter(c => (counts[c] || 0) >= 2).pop()
    || Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  return {
    timezone: raw.timezone,
    current: {
      temp: raw.current.temperature_2m,
      feels_like: raw.current.apparent_temperature,
      condition: CODES[raw.current.weather_code] || 'cloudy',
      wind: raw.current.wind_speed_10m,
      humidity: raw.current.relative_humidity_2m,
      time: raw.current.time, // ადგილობრივი დრო (სცენის დღე/ღამისთვის)
    },
    // მზის ამოსვლა/ჩასვლა დღეს (ადგილობრივი დრო): სცენაში განთიადი, დაისი და ღამე
    sun: raw.daily ? { rise: raw.daily.sunrise?.[0], set: raw.daily.sunset?.[0] } : null,
    next24: {
      from: hours[0]?.time, to: hours.at(-1)?.time, condition,
      t_min: min('temp'), t_max: max('temp'),
      feels_min: min('feels_like'), feels_max: max('feels_like'),
      rain_chance: max('rain_chance'), wind_max: max('wind'),
      rainy_hours: hours.filter(x => x.rain_chance >= 50).length,
    },
    hours,
  };
}

function mockRaw() {
  const start = new Date(); start.setMinutes(0, 0, 0);
  const time = [], temp = [], code = [], rain = [];
  for (let i = 0; i < 24; i++) {
    const d = new Date(start.getTime() + i * 3600e3);
    time.push(d.toISOString().slice(0, 16));
    const hr = d.getHours();
    temp.push(Math.round((7 + 4 * Math.sin((hr - 9) / 24 * 2 * Math.PI)) * 10) / 10);
    code.push(i > 8 && i < 16 ? 61 : 3);
    rain.push(i > 8 && i < 16 ? 80 : 20);
  }
  return {
    timezone: 'Asia/Tbilisi',
    daily: { sunrise: [time[0].slice(0, 11) + '07:40'], sunset: [time[0].slice(0, 11) + '17:10'] },
    current: { time: time[0], temperature_2m: temp[0], apparent_temperature: temp[0] - 2.5, weather_code: 3, wind_speed_10m: 14, relative_humidity_2m: 81 },
    hourly: { time, temperature_2m: temp, apparent_temperature: temp.map(t => t - 2.5),
      precipitation_probability: rain, weather_code: code, wind_speed_10m: temp.map(() => 12) },
  };
}
