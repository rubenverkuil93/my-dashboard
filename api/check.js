const { sql } = require('@vercel/postgres');
const jwt = require('jsonwebtoken');
const https = require('https');
const http = require('http');

function parseCookies(req) {
  const list = {};
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return list;
  cookieHeader.split(';').forEach(cookie => {
    const [key, ...v] = cookie.split('=');
    list[key.trim()] = v.join('=').trim();
  });
  return list;
}

function getUser(req) {
  try {
    const token = parseCookies(req).token;
    if (!token) return null;
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (e) { return null; }
}

function checkUrl(url) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const lib = url.startsWith('https') ? https : http;
    try {
      const req = lib.get(url, {
        timeout: 8000,
        headers: { 'User-Agent': 'SiteMonitor/1.0' }
      }, (res) => {
        const ms = Date.now() - t0;
        res.destroy();
        resolve({ up: res.statusCode < 400, ms, statusCode: res.statusCode });
      });
      req.on('error', () => resolve({ up: false, ms: null, statusCode: null }));
      req.on('timeout', () => { req.destroy(); resolve({ up: false, ms: null, statusCode: null }); });
    } catch (e) {
      resolve({ up: false, ms: null, statusCode: null });
    }
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const user = getUser(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });

  const { id, url } = req.body;
  if (!id || !url) return res.status(400).json({ error: 'id and url required' });

  const result = await checkUrl(url);
  const status = result.up ? 'online' : 'offline';

  try {
    // Get current history
    const { rows } = await sql`SELECT history FROM sites WHERE id = ${id}`;
    let history = [];
    if (rows.length) {
      try { history = JSON.parse(rows[0].history || '[]'); } catch(e) {}
    }
    history.push(result.up ? 1 : 0);
    if (history.length > 30) history = history.slice(-30);
    const uptime = Math.round(history.filter(x => x === 1).length / history.length * 100);

    await sql`
      UPDATE sites SET
        status = ${status},
        response_time = ${result.ms},
        last_checked = NOW(),
        history = ${JSON.stringify(history)},
        uptime_pct = ${uptime}
      WHERE id = ${id}
    `;

    return res.status(200).json({
      ok: true,
      status,
      responseTime: result.ms,
      uptime,
      history,
      statusCode: result.statusCode
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
