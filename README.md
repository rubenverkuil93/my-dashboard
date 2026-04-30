# Site Monitor

A personal website uptime dashboard with secure login, powered by Vercel + Postgres.

## Setup

### 1. Deploy to Vercel
Push this repo to GitHub, then import it in Vercel.

### 2. Add Vercel Postgres
In your Vercel project dashboard:
- Go to **Storage** → **Create Database** → **Postgres**
- Connect it to your project
- Vercel will automatically add the `POSTGRES_URL` environment variable

### 3. Add environment variables
In Vercel → Settings → Environment Variables, add:

| Variable | Value |
|----------|-------|
| `JWT_SECRET` | A long random string (e.g. run `openssl rand -base64 32`) |
| `SETUP_KEY` | A secret key you choose (e.g. `mysecretsetup123`) |
| `INITIAL_USERNAME` | Your desired username (e.g. `admin`) |
| `INITIAL_PASSWORD` | Your desired password |

### 4. Run setup
After deploying, visit:
```
https://your-app.vercel.app/api/setup?key=YOUR_SETUP_KEY
```
This creates the database table and your initial user account.

### 5. Log in
Go to your app URL and sign in with your username and password.
You can change both from the Settings panel inside the dashboard.
