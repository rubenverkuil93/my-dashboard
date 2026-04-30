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
        is_admin BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `;

    // Add is_admin column if it doesn't exist (for existing installs)
    try {
      await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE`;
    } catch(e) {}

    const { rows } = await sql`SELECT COUNT(*) as count FROM users`;
    if (parseInt(rows[0].count) > 0) {
      // Make sure first user is admin
      await sql`UPDATE users SET is_admin = TRUE WHERE id = (SELECT MIN(id) FROM users)`;
      return res.status(200).json({ ok: true, message: 'Already set up. Admin flag ensured.' });
    }

    const hash = await bcrypt.hash(process.env.INITIAL_PASSWORD, 12);
    await sql`INSERT INTO users (username, password_hash, is_admin) VALUES (${process.env.INITIAL_USERNAME}, ${hash}, TRUE)`;

    return res.status(200).json({ ok: true, message: 'Setup complete! You can now log in as admin.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: err.message });
  }
};
