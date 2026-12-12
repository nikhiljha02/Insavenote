# InSaveNote API

This API uses Express and MongoDB through Mongoose. The Mongoose models in `model/` replace the PostgreSQL tables and SQL queries. The routes preserve the endpoints and JSON fields used by the React frontend.

## Run locally

1. From this directory, copy `.env.example` to `.env` and set the MongoDB URI, Google client ID, and secrets.
2. Keep `NOTES_ENCRYPTION_KEY` the same anywhere existing encrypted notes are moved. Generate new keys with `openssl rand -base64 32`.
3. Install and start the API:

   ```sh
   npm install
   npm start
   ```

The API listens on port `8080` by default. `GET /api/health` reports whether MongoDB is connected.

The frontend calls `http://localhost:8080` by default in development. Set `VITE_API_URL` in the frontend build environment when the API runs at another URL, and add the deployed frontend origin to `FRONTEND_URL` or `FRONTEND_LIVE_URL` on the backend. If the frontend and API are on separate sites, set `COOKIE_SAME_SITE=None`; production cookies then require HTTPS.

## Frontend routes

- `POST /api/auth/google`, `GET /api/auth/getMe`, `POST /api/auth/logout`
- `GET /note/notes`, `PUT /note/state`, `POST /note/entry`, `PATCH /note/edit`, `DELETE /note/delete`
- `POST /note/lock`, `POST /note/unlock`, `POST /note/forget-password`, `POST /note/reset-password`

Sessions use a random HTTP-only cookie backed by MongoDB, with a seven-day expiry and server-side revocation on logout. Notes are encrypted with AES-256-GCM before they are stored. Note lock passwords/PINs are bcrypt hashes. Reset tokens are stored as SHA-256 hashes, expire after five minutes, and are one-time use. The active `NotesApp.jsx` screen syncs notes and sections through `PUT /note/state`; the other frontend's per-note endpoints remain available.

`RESEND_API_KEY` and `RESEND_FROM` are optional until users need password reset emails. Set a verified sender address with your Resend account.

## Existing PostgreSQL data

This backend connects to MongoDB and does not copy rows from PostgreSQL automatically. Export/import existing users and notes separately if you need to retain them; keep each user's MongoDB ID consistent across their notes. Encrypted note text can be read when the same `NOTES_ENCRYPTION_KEY` is configured.
