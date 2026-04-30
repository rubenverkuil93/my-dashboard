const { sql } = require('@vercel/postgres');
const bcrypt = require('bcryptjs');

module.exports = async (req, res) => {
  const setupKey = req.query.key;
  if (setupKey !== process.env.SETUP_KEY) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `;

    const { rows } = await sql`SELECT COUNT(*) as count FROM users`;
    if (parseInt(rows[0].count) > 0) {
      return res.status(200).json({ ok: true, message: 'Already set up' });
    }

    const hash = await bcrypt.hash(process.env.INITIAL_PASSWORD, 12);
    await sql`INSERT INTO users (username, password_hash) VALUES (${process.env.INITIAL_USERNAME}, ${hash})`;

    return res.status(200).json({ ok: true, message: 'Setup complete! You can now log in.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
};
