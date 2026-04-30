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

module.exports = async (req, res) => {
  try {
    const cookies = parseCookies(req);
    const token = cookies.token;
    if (!token) return res.status(401).json({ error: 'Not authenticated' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const { rows } = await sql`SELECT username, is_admin FROM users WHERE id = ${decoded.userId} LIMIT 1`;
    if (!rows.length) return res.status(401).json({ error: 'User not found' });

    return res.status(200).json({ ok: true, username: rows[0].username, isAdmin: rows[0].is_admin });
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};
