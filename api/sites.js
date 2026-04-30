const { sql } = require('@vercel/postgres');
const jwt = require('jsonwebtoken');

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

module.exports = async (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });

  // GET - list all sites
  if (req.method === 'GET') {
    try {
      await sql`
        CREATE TABLE IF NOT EXISTS sites (
          id SERIAL PRIMARY KEY,
          url TEXT UNIQUE NOT NULL,
          status VARCHAR(20) DEFAULT 'unknown',
          response_time INT,
          last_checked TIMESTAMP,
          uptime_pct INT DEFAULT NULL,
          history TEXT DEFAULT '[]',
          added_by VARCHAR(100),
          sort_order INT DEFAULT 0,
          created_at TIMESTAMP DEFAULT NOW()
        )
      `;
      try { await sql`ALTER TABLE sites ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0`; } catch(e) {}
      const { rows } = await sql`SELECT * FROM sites ORDER BY sort_order ASC, created_at ASC`;
      return res.status(200).json({ ok: true, sites: rows });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // POST - add a site OR reorder
  if (req.method === 'POST') {
    // Reorder: body has { order: [id, id, id, ...] }
    if (req.body.order) {
      const { order } = req.body;
      try {
        for (let i = 0; i < order.length; i++) {
          await sql`UPDATE sites SET sort_order = ${i} WHERE id = ${order[i]}`;
        }
        return res.status(200).json({ ok: true });
      } catch (err) {
        return res.status(500).json({ error: err.message });
      }
    }

    // Add site
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: 'URL required' });
    try {
      const { rows: countRows } = await sql`SELECT COUNT(*) as c FROM sites`;
      const sortOrder = parseInt(countRows[0].c);
      const { rows } = await sql`
        INSERT INTO sites (url, added_by, sort_order) VALUES (${url}, ${user.username}, ${sortOrder})
        ON CONFLICT (url) DO NOTHING
        RETURNING *
      `;
      if (!rows.length) return res.status(409).json({ error: 'Site already exists' });
      return res.status(200).json({ ok: true, site: rows[0] });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // DELETE - remove a site
  if (req.method === 'DELETE') {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'ID required' });
    try {
      await sql`DELETE FROM sites WHERE id = ${id}`;
      return res.status(200).json({ ok: true });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
