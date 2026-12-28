const TRIVIAL_GREETINGS =
  /^(привет|здравствуй|здравствуйте|хай|прив|добрый день|доброе утро|добрый вечер|как дела|спасибо|благодарю|ок|окей|пока|hello|hi|thanks|ok|да|нет)[!?.😊👋\s]*$/i;

const WEATHER_RE = /(погод|температур|градус|дожд|снег|прогноз|weather|forecast)/i;
const CURRENCY_RE = /(курс|доллар|евро|рубл|сум|тенге|валют|usd|eur|rub|uzs|kzt|биткоин|bitcoin|btc|эфир|eth|крипт)/i;
const NEWS_GENERAL_RE =
  /^(какие|что|расскажи|дай|покажи|главные|свежие|последние|актуальные|новости|сегодня|в мире|в россии|news|\s)+$/i;

function decodeHtml(text) {
  return (text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanQuery(raw) {
  return (raw || '')
    .replace(/\[Прикреплённые файлы:[^\]]*\]/g, '')
    .replace(/[^\p{L}\p{N}\s.,-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchGoogleNews(query) {
  const cleaned = cleanQuery(query);
  const isGeneral = !cleaned || NEWS_GENERAL_RE.test(cleaned);
  const url = isGeneral
    ? 'https://news.google.com/rss?hl=ru&gl=RU&ceid=RU:ru'
    : `https://news.google.com/rss/search?q=${encodeURIComponent(cleaned)}&hl=ru&gl=RU&ceid=RU:ru`;

  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const xml = await r.text();
    const matches = [
      ...xml.matchAll(
        /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>[\s\S]*?<pubDate>([\s\S]*?)<\/pubDate>/g
      ),
    ].slice(0, 6);

    if (matches.length === 0) return null;
    return matches
      .map((m, i) => `${i + 1}. ${decodeHtml(m[1])} (${m[2].trim()})`)
      .join('\n');
  } catch {
    return null;
  }
}

async function fetchWikipedia(query) {
  const cleaned = cleanQuery(query);
  if (!cleaned || cleaned.length < 3) return null;

  try {
    const searchUrl =
      'https://ru.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=3&utf8=1&srsearch=' +
      encodeURIComponent(cleaned);
    const r = await fetch(searchUrl, {
      headers: { 'User-Agent': 'AI-Jivo/1.0' },
      signal: AbortSignal.timeout(3500),
    });
    if (!r.ok) return null;
    const data = await r.json();
    const hits = data?.query?.search || [];
    if (hits.length === 0) return null;

    const lines = hits.map(
      (h, i) => `${i + 1}. ${h.title}: ${decodeHtml(h.snippet)}`
    );
    return lines.join('\n');
  } catch {
    return null;
  }
}

function extractCityName(query) {
  const match = query.match(/(?:в|во|по|для|in)\s+([А-ЯЁA-Zа-яёa-z-]{3,})/i);
  if (match && match[1]) {
    const raw = match[1].trim();
    // Strip common Russian prepositional endings (-е/-и) gently if needed during geocoding fallback
    return raw;
  }
  return 'Москва';
}

async function fetchWeather(query) {
  const rawCity = extractCityName(query);
  const candidates = [rawCity];
  if (/[еиу]$/i.test(rawCity) && rawCity.length > 4) {
    candidates.push(rawCity.slice(0, -1));
    candidates.push(rawCity.slice(0, -1) + 'а');
  }

  try {
    let place = null;
    for (const name of candidates) {
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        name
      )}&count=1&language=ru`;
      const g = await fetch(geoUrl, { signal: AbortSignal.timeout(3500) });
      if (!g.ok) continue;
      const gd = await g.json();
      if (gd?.results?.[0]) {
        place = gd.results[0];
        break;
      }
    }
    if (!place) return null;

    const forecastUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code' +
      '&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=2';
    const w = await fetch(forecastUrl, { signal: AbortSignal.timeout(3500) });
    if (!w.ok) return null;
    const wd = await w.json();
    const cur = wd?.current;
    const daily = wd?.daily;
    if (!cur) return null;

    return (
      `Город: ${place.name}${place.country ? `, ${place.country}` : ''}\n` +
      `Сейчас: ${cur.temperature_2m}°C (ощущается как ${cur.apparent_temperature}°C), ` +
      `влажность ${cur.relative_humidity_2m}%, ветер ${cur.wind_speed_10m} км/ч.\n` +
      (daily
        ? `Сегодня: от ${daily.temperature_2m_min[0]}°C до ${daily.temperature_2m_max[0]}°C. ` +
          `Завтра: от ${daily.temperature_2m_min[1]}°C до ${daily.temperature_2m_max[1]}°C.`
        : '')
    );
  } catch {
    return null;
  }
}

async function fetchCurrencyRates() {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: AbortSignal.timeout(3500),
    });
    if (!r.ok) return null;
    const data = await r.json();
    const rates = data?.rates;
    if (!rates) return null;

    const eurToRub = rates.RUB && rates.EUR ? (rates.RUB / rates.EUR).toFixed(2) : null;
    const eurToUzs = rates.UZS && rates.EUR ? (rates.UZS / rates.EUR).toFixed(0) : null;

    return (
      `Актуальные курсы валют (обновлено: ${data.time_last_update_utc || 'сегодня'}):\n` +
      `• 1 USD = ${rates.RUB?.toFixed(2)} RUB | ${rates.UZS?.toFixed(0)} UZS | ${rates.KZT?.toFixed(2)} KZT | ${rates.EUR?.toFixed(4)} EUR\n` +
      (eurToRub ? `• 1 EUR ≈ ${eurToRub} RUB | ${eurToUzs} UZS` : '')
    );
  } catch {
    return null;
  }
}

async function fetchTavily(query, tavilyKey) {
  if (!tavilyKey) return null;
  try {
    const r = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: tavilyKey,
        query,
        max_results: 5,
        search_depth: 'basic',
      }),
      signal: AbortSignal.timeout(4500),
    });
    if (!r.ok) return null;
    const data = await r.json();
    const results = data?.results || [];
    if (results.length === 0) return null;
    return results
      .map((item, i) => `${i + 1}. ${item.title} (${item.url})\n   ${(item.content || '').slice(0, 260)}`)
      .join('\n');
  } catch {
    return null;
  }
}

export async function gatherWebContext(query, env = {}) {
  const cleaned = cleanQuery(query);
  if (!cleaned || cleaned.length < 3 || TRIVIAL_GREETINGS.test(cleaned)) {
    return null;
  }

  const tasks = [];
  const tavilyKey = (env.TAVILY_API_KEY || process.env.TAVILY_API_KEY || '').trim();

  if (tavilyKey) {
    tasks.push(
      fetchTavily(cleaned, tavilyKey).then((res) => (res ? `[Веб-поиск Tavily]\n${res}` : null))
    );
  }

  if (WEATHER_RE.test(cleaned)) {
    tasks.push(
      fetchWeather(cleaned).then((res) => (res ? `[Актуальная погода (Open-Meteo)]\n${res}` : null))
    );
  }

  if (CURRENCY_RE.test(cleaned)) {
    tasks.push(
      fetchCurrencyRates().then((res) => (res ? `[Актуальные курсы валют]\n${res}` : null))
    );
  }

  // Always run live news/web topic search + Wikipedia lookup in parallel for broad coverage
  tasks.push(
    fetchGoogleNews(cleaned).then((res) => (res ? `[Свежие публикации и новости (Google News)]\n${res}` : null))
  );
  tasks.push(
    fetchWikipedia(cleaned).then((res) => (res ? `[Справка из Википедии]\n${res}` : null))
  );

  const settled = await Promise.all(tasks);
  const blocks = settled.filter(Boolean);
  return blocks.length > 0 ? blocks.join('\n\n') : null;
}
