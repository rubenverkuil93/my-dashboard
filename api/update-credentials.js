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

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const cookies = parseCookies(req);
    const token = cookies.token;
    if (!token) return res.status(401).json({ error: 'Not authenticated' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { currentPassword, newUsername, newPassword } = req.body;

    const { rows } = await sql`SELECT * FROM users WHERE id = ${decoded.userId} LIMIT 1`;
    if (!rows.length) return res.status(404).json({ error: 'User not found' });

    const user = rows[0];
    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Current password is incorrect' });

    const updatedUsername = newUsername || user.username;
    const updatedHash = newPassword ? await bcrypt.hash(newPassword, 12) : user.password_hash;

    await sql`UPDATE users SET username = ${updatedUsername}, password_hash = ${updatedHash} WHERE id = ${decoded.userId}`;

    const newToken = jwt.sign(
      { userId: decoded.userId, username: updatedUsername },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.setHeader('Set-Cookie', `token=${newToken}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${60 * 60 * 24 * 7}`);
    return res.status(200).json({ ok: true, username: updatedUsername });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
};
