const LUCKNOW_LOCALITIES = [
  'Shaheed Path', 'Hazratganj', 'Gomti Nagar', 'Alambagh', 'Charbagh',
  'Indira Nagar', 'Aliganj', 'Sitapur Road', 'Faizabad Road', 'Kanpur Road',
  'Raebareli Road', 'Awadh Crossing', 'Polytechnic', 'Munshi Pulia',
  'Tedhi Pulia', 'Vidhan Sabha', 'Chinhat', 'Vikas Nagar', 'Mahanagar',
  'Aminabad', 'Kisan Path', 'VIP Road', 'Para', 'Ayodhya', 'Lucknow-Ayodhya'
];

function buildQuery(category, city, rawQuery) {
  if (rawQuery && rawQuery.trim()) return `${city} AND (${rawQuery.trim()})`;
  switch (category) {
    case 'ROAD_ACCIDENTS': return `${city} AND (accident OR crash OR collision)`;
    case 'ROAD_INFRASTRUCTURE': return `${city} AND (road OR highway OR flyover OR underpass)`;
    case 'ROAD_CONSTRUCTION': return `${city} AND (construction OR underpass OR flyover OR expressway)`;
    case 'ROAD_REPAIRS': return `${city} AND (repair OR pothole OR resurfacing)`;
    case 'TRAFFIC_ALERTS': return `${city} AND (traffic OR jam OR diversion)`;
    case 'ROAD_SAFETY': return `${city} AND (safety OR traffic OR helmet)`;
    default: return `${city} AND (road OR traffic OR accident)`;
  }
}

function classifyArticle(text) {
  const t = text.toLowerCase();
  if (/(accident|crash|collision|killed|injured)/.test(t)) return 'ROAD_ACCIDENTS';
  if (/(construction|underpass|flyover|expressway)/.test(t)) return 'ROAD_CONSTRUCTION';
  if (/(repair|pothole|resurfacing|waterlogging)/.test(t)) return 'ROAD_REPAIRS';
  if (/(traffic|diversion|jam|congestion)/.test(t)) return 'TRAFFIC_ALERTS';
  if (/(safety|challan|helmet|speed)/.test(t)) return 'ROAD_SAFETY';
  return 'ROAD_INFRASTRUCTURE';
}

function classifyAccidentType(text) {
  const t = text.toLowerCase();
  if (/(highway|expressway|shaheed path)/.test(t)) return 'Highway / Corridor Incident';
  if (/(two-wheeler|bike|scooter)/.test(t)) return 'Two-Wheeler Collision';
  if (/(truck|bus|dumper)/.test(t)) return 'Heavy Vehicle Collision';
  if (/(pedestrian|crossing)/.test(t)) return 'Pedestrian / Crossing Incident';
  if (/(accident|crash|collision)/.test(t)) return 'Road Traffic Collision';
  return 'Road Incident Update';
}

function extractLocationHint(text, city) {
  const lower = text.toLowerCase();
  for (const loc of LUCKNOW_LOCALITIES) {
    if (lower.includes(loc.toLowerCase())) return `${loc}, ${city}`;
  }
  return `${city}, Uttar Pradesh`;
}

export default async function handler(req, res) {
  const apiKey = (process.env.GNEWS_API_KEY || '').trim();
  const category = String(req.query.category || 'ALL').toUpperCase();
  const city = String(req.query.city || 'Lucknow').trim() || 'Lucknow';
  const rawQuery = req.query.q ? String(req.query.q) : '';
  const max = Math.max(1, Math.min(10, Number(req.query.max || 9)));

  if (!apiKey) {
    return res.status(200).json({
      configured: false,
      liveSource: true,
      category,
      city,
      totalArticles: 0,
      articles: [],
      fetchedAt: new Date().toISOString(),
      errorMessage: 'GNEWS_API_KEY is not configured in Vercel Environment Variables.',
    });
  }

  try {
    const searchQuery = buildQuery(category, city, rawQuery);
    const url = new URL('https://gnews.io/api/v4/search');
    url.searchParams.set('q', searchQuery);
    url.searchParams.set('lang', 'en');
    url.searchParams.set('country', 'in');
    url.searchParams.set('max', String(max));
    url.searchParams.set('apikey', apiKey);

    const upstream = await fetch(url.toString());
    if (!upstream.ok) {
      const errText = await upstream.text();
      return res.status(200).json({
        configured: true,
        liveSource: true,
        category,
        city,
        totalArticles: 0,
        articles: [],
        fetchedAt: new Date().toISOString(),
        errorMessage: `GNews error (${upstream.status}): ${errText}`,
      });
    }

    const data = await upstream.json();
    const articles = (data.articles || []).map((a) => {
      const combined = `${a.title || ''} ${a.description || ''}`;
      return {
        id: a.id || a.url,
        title: a.title || '',
        description: a.description || '',
        url: a.url || '',
        image: a.image || '',
        publishedAt: a.publishedAt || '',
        sourceName: a.source?.name || 'News Desk',
        sourceUrl: a.source?.url || '',
        category: category === 'ALL' ? classifyArticle(combined) : category,
        locationHint: extractLocationHint(combined, city),
        accidentCategory: classifyAccidentType(combined),
      };
    });

    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=60');
    return res.status(200).json({
      configured: true,
      liveSource: true,
      category,
      city,
      query: searchQuery,
      totalArticles: articles.length,
      articles,
      fetchedAt: new Date().toISOString(),
      errorMessage: null,
    });
  } catch (err) {
    return res.status(200).json({
      configured: true,
      liveSource: true,
      category,
      city,
      totalArticles: 0,
      articles: [],
      fetchedAt: new Date().toISOString(),
      errorMessage: err instanceof Error ? err.message : 'Unable to fetch GNews feed.',
    });
  }
}
