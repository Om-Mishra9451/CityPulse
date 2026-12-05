export const config = {
  api: {
    bodyParser: false,
  },
};

async function readRawBody(req) {
  if (Buffer.isBuffer(req.body)) {
    return req.body;
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

function buildTargetUrl(baseUrl, path) {
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return new URL(path.replace(/^\//, ''), normalizedBase);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const aiServiceUrl = (process.env.AI_SERVICE_URL || '').trim();
  if (!aiServiceUrl) {
    return res.status(503).json({
      error: 'AI_SERVICE_URL service binding is not configured at runtime.',
    });
  }

  try {
    const rawBody = await readRawBody(req);
    const targetUrl = buildTargetUrl(aiServiceUrl, 'api/v1/ai/analyze');
    const headers = {};
    if (req.headers['content-type']) {
      headers['content-type'] = req.headers['content-type'];
    }

    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers,
      body: rawBody,
    });

    const text = await upstream.text();
    const contentType = upstream.headers.get('content-type') || 'application/json';
    res.setHeader('Content-Type', contentType);
    return res.status(upstream.status).send(text);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to reach internal ai-service.',
    });
  }
}
