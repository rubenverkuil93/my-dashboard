const { sql } = require('@vercel/postgres');
const bcrypt = require('bcryptjs');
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

function getToken(req) {
  const cookies = parseCookies(req);
  return cookies.token;
}

function verifyAdmin(req) {
  const token = getToken(req);
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.isAdmin) return null;
    return decoded;
  } catch (e) { return null; }
}

module.exports = async (req, res) => {
  const admin = verifyAdmin(req);
  if (!admin) return res.status(403).json({ error: 'Admin access required' });

  // GET /api/users — list all users
  if (req.method === 'GET') {
    try {
      const { rows } = await sql`SELECT id, username, is_admin, created_at FROM users ORDER BY created_at ASC`;
      return res.status(200).json({ ok: true, users: rows });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  // POST /api/users — create a new user
  if (req.method === 'POST') {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
    try {
      const hash = await bcrypt.hash(password, 12);
      await sql`INSERT INTO users (username, password_hash, is_admin) VALUES (${username}, ${hash}, FALSE)`;
      return res.status(200).json({ ok: true, message: 'User created' });
    } catch (err) {
      if (err.message.includes('unique')) return res.status(409).json({ error: 'Username already exists' });
      return res.status(500).json({ error: err.message });
    }
  }

  // DELETE /api/users — delete a user by id
  if (req.method === 'DELETE') {
    const { id } = req.body;
    if (!id) return res.status(400).json({ error: 'User ID required' });
    if (id === admin.userId) return res.status(400).json({ error: 'Cannot delete your own account' });
    try {
      await sql`DELETE FROM users WHERE id = ${id} AND is_admin = FALSE`;
      return res.status(200).json({ ok: true, message: 'User deleted' });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
};
