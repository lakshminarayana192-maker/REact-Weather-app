import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSun,
  Droplets, Eye, Gauge, LocateFixed, MapPin, Navigation, Search,
  Sun, Sunrise, Sunset, Umbrella, Wind, X
} from 'lucide-react';
import './styles.css';

const WEATHER = {
  0: ['Clear sky', Sun], 1: ['Mainly clear', Sun], 2: ['Partly cloudy', CloudSun],
  3: ['Overcast', Cloud], 45: ['Foggy', CloudFog], 48: ['Rime fog', CloudFog],
  51: ['Light drizzle', CloudDrizzle], 53: ['Drizzle', CloudDrizzle], 55: ['Heavy drizzle', CloudRain],
  61: ['Light rain', CloudRain], 63: ['Rain', CloudRain], 65: ['Heavy rain', CloudRain],
  71: ['Light snow', Cloud], 73: ['Snow', Cloud], 75: ['Heavy snow', Cloud], 77: ['Snow grains', Cloud],
  80: ['Rain showers', CloudRain], 81: ['Rain showers', CloudRain], 82: ['Heavy showers', CloudRain],
  85: ['Snow showers', Cloud], 86: ['Heavy snow showers', Cloud],
  95: ['Thunderstorm', CloudLightning], 96: ['Storm with hail', CloudLightning], 99: ['Storm with hail', CloudLightning]
};

const fallback = {
  location: { name: 'Bengaluru', admin1: 'Karnataka', country: 'India', latitude: 12.9716, longitude: 77.5946 },
  current: { temperature_2m: 24, apparent_temperature: 25, relative_humidity_2m: 71, weather_code: 2, wind_speed_10m: 12, wind_direction_10m: 235, surface_pressure: 1012, visibility: 10000, precipitation: 0 },
  daily: {
    time: ['2026-07-19','2026-07-20','2026-07-21','2026-07-22','2026-07-23','2026-07-24','2026-07-25'],
    weather_code: [2,61,3,1,2,80,1], temperature_2m_max: [29,27,28,30,29,27,30], temperature_2m_min: [20,20,19,20,21,20,20], precipitation_probability_max: [18,72,29,8,24,68,9], sunrise: ['2026-07-19T06:02'], sunset: ['2026-07-19T18:51']
  },
  hourly: {
    time: Array.from({length: 24}, (_, i) => `2026-07-19T${String(i).padStart(2,'0')}:00`),
    temperature_2m: [20,20,20,20,20,20,21,22,23,24,25,26,27,28,28,27,27,26,25,24,23,22,22,21],
    weather_code: [2,2,2,2,2,2,2,2,1,1,2,2,2,2,3,3,2,2,2,2,2,2,2,2],
    precipitation_probability: [5,5,5,5,5,5,5,6,8,10,10,12,14,18,20,24,20,16,13,10,9,8,7,6]
  }
};

const apiWeather = async (location) => {
  const params = new URLSearchParams({
    latitude: location.latitude, longitude: location.longitude,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m,visibility',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max',
    timezone: 'auto', forecast_days: '7'
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!res.ok) throw new Error('Could not load forecast');
  return { ...(await res.json()), location };
};

const searchCities = async (query) => {
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=en&format=json`);
  if (!res.ok) throw new Error('Search unavailable');
  return (await res.json()).results || [];
};

const iconFor = (code, size = 24) => {
  const Icon = (WEATHER[code] || WEATHER[3])[1];
  return <Icon size={size} strokeWidth={1.7} />;
};
const labelFor = (code) => (WEATHER[code] || WEATHER[3])[0];
const dayName = (date, index) => index === 0 ? 'Today' : new Date(`${date}T12:00:00`).toLocaleDateString('en', { weekday: 'short' });
const time = (iso) => new Date(iso).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
const windDirection = (deg) => ['N','NE','E','SE','S','SW','W','NW'][Math.round(deg / 45) % 8];

function App() {
  const [data, setData] = useState(fallback);
  const [unit, setUnit] = useState('C');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  const cToUnit = (c) => Math.round(unit === 'C' ? c : c * 9 / 5 + 32);
  const unitMark = `°${unit}`;

  useEffect(() => {
    apiWeather(fallback.location).then(setData).catch(() => setError('Live data unavailable — showing a sample forecast.')).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); return; }
    const timer = setTimeout(async () => {
      setSearching(true);
      try { setResults(await searchCities(query.trim())); } catch { setError('City search is unavailable right now.'); }
      setSearching(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const chooseLocation = async (location) => {
    setQuery(''); setResults([]); setLoading(true); setError('');
    try { setData(await apiWeather(location)); } catch { setError('Could not update the forecast. Please try again.'); }
    setLoading(false);
  };

  const useLocation = () => {
    if (!navigator.geolocation) return setError('Geolocation is not supported in this browser.');
    setLoading(true); setError('');
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      let location = { name: 'Current location', country: '', latitude: coords.latitude, longitude: coords.longitude };
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/reverse?latitude=${coords.latitude}&longitude=${coords.longitude}&count=1&language=en&format=json`);
        const found = (await r.json()).results?.[0]; if (found) location = found;
      } catch { /* coordinates still work */ }
      await chooseLocation(location);
    }, () => { setLoading(false); setError('Location permission was not granted.'); }, { timeout: 8000 });
  };

  const currentHour = new Date().getHours();
  const hourly = useMemo(() => {
    const entries = data.hourly.time.map((t, i) => ({ t, temp: data.hourly.temperature_2m[i], code: data.hourly.weather_code[i], rain: data.hourly.precipitation_probability[i] }));
    const future = entries.filter(x => new Date(x.t) >= new Date(Date.now() - 60 * 60 * 1000));
    return (future.length >= 8 ? future : entries.slice(currentHour)).slice(0, 8);
  }, [data, currentHour]);

  const c = data.current;
  return (
    <div className="app-shell">
      <header>
        <a className="brand" href="#top" aria-label="Aura weather home"><span className="brand-mark"><CloudSun size={24}/></span><span>Aura</span></a>
        <div className="header-actions">
          <div className="search-wrap">
            <Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search city..." aria-label="Search for a city" />
            {query && <button className="clear" onClick={() => {setQuery('');setResults([])}} aria-label="Clear search"><X size={16}/></button>}
            {(results.length > 0 || searching) && <div className="search-results">
              {searching ? <p>Searching…</p> : results.map(city => <button key={city.id} onClick={() => chooseLocation(city)}><MapPin size={16}/><span>{city.name}<small>{[city.admin1, city.country].filter(Boolean).join(', ')}</small></span></button>)}
            </div>}
          </div>
          <button className="location-btn" onClick={useLocation} title="Use my location"><LocateFixed size={18}/><span>My location</span></button>
          <div className="unit-toggle"><button className={unit === 'C' ? 'active' : ''} onClick={() => setUnit('C')}>°C</button><button className={unit === 'F' ? 'active' : ''} onClick={() => setUnit('F')}>°F</button></div>
        </div>
      </header>

      <main id="top" className={loading ? 'loading' : ''}>
        {error && <div className="notice" role="status">{error}<button onClick={() => setError('')}><X size={15}/></button></div>}
        <section className="location-heading">
          <div><span className="eyebrow"><MapPin size={14}/> CURRENT WEATHER</span><h1>{data.location.name}</h1><p>{[data.location.admin1, data.location.country].filter(Boolean).join(', ')} · Updated just now</p></div>
          <p className="date">{new Date().toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </section>

        <section className="hero-grid">
          <article className="current-card">
            <div className="sky-art"><span className="orb orb-one"/><span className="orb orb-two"/>{iconFor(c.weather_code, 132)}</div>
            <div className="current-copy"><p className="condition">{labelFor(c.weather_code)}</p><div className="big-temp">{cToUnit(c.temperature_2m)}<sup>°</sup></div><p>Feels like {cToUnit(c.apparent_temperature)}{unitMark}</p><div className="high-low"><span>H: {cToUnit(data.daily.temperature_2m_max[0])}°</span><span>L: {cToUnit(data.daily.temperature_2m_min[0])}°</span></div></div>
          </article>
          <article className="details-card">
            <div className="card-title"><h2>Today’s details</h2><span>Now</span></div>
            <div className="metric-grid">
              <Metric icon={<Wind/>} label="Wind" value={`${Math.round(c.wind_speed_10m)} km/h`} note={windDirection(c.wind_direction_10m)} />
              <Metric icon={<Droplets/>} label="Humidity" value={`${c.relative_humidity_2m}%`} note="Comfortable" />
              <Metric icon={<Umbrella/>} label="Rain chance" value={`${data.daily.precipitation_probability_max[0]}%`} note={`${c.precipitation} mm now`} />
              <Metric icon={<Eye/>} label="Visibility" value={`${Math.round(c.visibility / 1000)} km`} note="Clear" />
              <Metric icon={<Gauge/>} label="Pressure" value={`${Math.round(c.surface_pressure)} hPa`} note="Steady" />
              <Metric icon={<Navigation/>} label="Coordinates" value={`${Math.abs(data.latitude || data.location.latitude).toFixed(1)}°`} note={`${Math.abs(data.longitude || data.location.longitude).toFixed(1)}°`} />
            </div>
          </article>
        </section>

        <section className="content-section hourly-section">
          <div className="section-heading"><div><span className="eyebrow">HOURLY FORECAST</span><h2>The day ahead</h2></div><p>Temperature and precipitation</p></div>
          <div className="hourly-row">{hourly.map((item, i) => <div className={`hour-item ${i === 0 ? 'active' : ''}`} key={item.t}><span>{i === 0 ? 'Now' : time(item.t).replace(':00','')}</span><div className="hour-icon">{iconFor(item.code, 28)}</div><strong>{cToUnit(item.temp)}°</strong><small><Droplets size={12}/>{item.rain}%</small></div>)}</div>
        </section>

        <section className="bottom-grid">
          <article className="content-section forecast-section">
            <div className="section-heading"><div><span className="eyebrow">NEXT 7 DAYS</span><h2>Weekly forecast</h2></div></div>
            <div className="forecast-list">{data.daily.time.map((date, i) => <div className="forecast-row" key={date}><strong>{dayName(date, i)}</strong><div className="weather-label">{iconFor(data.daily.weather_code[i], 24)}<span>{labelFor(data.daily.weather_code[i])}</span></div><small><Droplets size={12}/>{data.daily.precipitation_probability_max[i]}%</small><div className="temps"><span>{cToUnit(data.daily.temperature_2m_max[i])}°</span><em>{cToUnit(data.daily.temperature_2m_min[i])}°</em></div></div>)}</div>
          </article>
          <aside className="side-stack">
            <article className="sun-card"><div><span className="eyebrow">SUN & DAYLIGHT</span><h2>Golden hours</h2></div><div className="sun-arc"><span className="arc-dot"/><div className="arc"/></div><div className="sun-times"><div><Sunrise size={22}/><span>Sunrise<strong>{time(data.daily.sunrise[0])}</strong></span></div><div><Sunset size={22}/><span>Sunset<strong>{time(data.daily.sunset[0])}</strong></span></div></div></article>
            <article className="tip-card"><div className="tip-icon">{data.daily.precipitation_probability_max[0] > 50 ? <Umbrella/> : <Sun/>}</div><div><span className="eyebrow">TODAY’S TIP</span><h3>{data.daily.precipitation_probability_max[0] > 50 ? 'Keep an umbrella close' : 'A lovely day to step outside'}</h3><p>{data.daily.precipitation_probability_max[0] > 50 ? 'Showers are likely later today.' : 'Conditions look pleasant, with a low chance of rain.'}</p></div></article>
          </aside>
        </section>
      </main>
      <footer><span><CloudSun size={18}/> Aura Weather</span><p>Forecast data by Open‑Meteo · Weather, beautifully simple.</p></footer>
    </div>
  );
}

function Metric({ icon, label, value, note }) { return <div className="metric"><div className="metric-icon">{icon}</div><div><span>{label}</span><strong>{value}</strong><small>{note}</small></div></div>; }

createRoot(document.getElementById('root')).render(<React.StrictMode><App/></React.StrictMode>);
