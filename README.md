# Blood Buddy (MERN)

Privacy-first, real-time emergency blood donor matching.
**M**ongoDB (Mongoose) · **E**xpress · **R**eact (Vite) · **N**ode.js, plus Socket.io, Tailwind CSS and Google Maps.

This is the same app, UI and API as the original AI-generated project, reorganised into a standard MERN layout and written in plain JavaScript.

## Live demo

**[bloodbuddy-mern.onrender.com](https://bloodbuddy-mern.onrender.com)**

Hosted on Render's free tier for this academic project — it's a college demo, not a real medical service.

> ⚠️ The free tier sleeps after ~15 minutes of inactivity. The first request afterwards can take 30–60 seconds to wake it up.

## Quick start

You need Node 20+ and a MongoDB (local install, or a free [Atlas](https://www.mongodb.com/atlas) cluster).

```bash
npm run install:all                 # installs root, server/ and client/

cp server/.env.example server/.env  # then edit it (see below)
cp client/.env.example client/.env  # optional

npm run dev                         # API on :5000 + React on :5173
```

Open http://localhost:5173. On the first start the server seeds demo data automatically.

**Demo logins** (password for all: `BloodBuddy123!`)
`ananya.seeker@bloodbuddy.demo` (seeker), `rahul.donor@bloodbuddy.demo` (O+ donor), plus priya / vikram / meera / arjun / sneha / kabir `.donor@bloodbuddy.demo`.
The app also has a one-click "Demo Switcher" bar.

### Environment (`server/.env`)

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Mongo connection string. Default `mongodb://127.0.0.1:27017/bloodbuddy` |
| `JWT_SECRET` | Signs login tokens. **Set it**, otherwise every restart logs everyone out |
| `ADMIN_EMAIL` | The ONE account that is admin (sees Reset Seed Data, Report Notes and the Admin tab). **Register this account first** - the email is not verified, so whoever registers it first becomes admin |
| `DEMO_MODE` | `true` shows the one-click Demo Switcher (no password). Set `false` for a public deployment |
| `PHONE_ENCRYPTION_KEY` | Any long secret; encrypts phone numbers. **Set it**, otherwise phones become unreadable after a restart |
| `GOOGLE_MAPS_API_KEY` | Maps/Places/Routes browser key (enable those APIs in Google Cloud). Without it the map views show a fallback |
| `CLIENT_URL` / `PORT` | CORS origin (default `http://localhost:5173`) / API port (default `5000`) |

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API (auto-restarts on change) + React dev server |
| `npm run seed` | Wipes the database and reloads the demo data |
| `npm run build` | Builds the React app into `client/dist` |
| `npm start` | Production: serves the API **and** the built React app from one port |

## Project structure

```
bloodbuddy-mern/
├── client/                      React app (Vite + Tailwind v4)
│   ├── vite.config.js           dev proxy: /api, /uploads, /socket.io -> :5000
│   └── src/
│       ├── main.jsx             entry; wraps App in AuthProvider + SocketProvider
│       ├── App.jsx              tabs, live feed, data fetching, socket event wiring
│       ├── context/             AuthContext (login, JWT, profile), SocketContext (Socket.io)
│       ├── components/          one file per screen/feature (see table below)
│       ├── utils/               blood compatibility, PDF certificate (jsPDF)
│       └── data/functionNotes.js  text for the in-app "Report Notes" tab
├── server/                      Express + Socket.io + Mongoose
│   ├── server.js                entry: DB connect, seed, routes, sockets, cron
│   ├── models/                  User, BloodRequest, EphemeralChat, Certificate (Mongoose schemas)
│   ├── db/connect.js            mongoose.connect + index sync
│   ├── db/store.js              data-access layer (every DB call lives here)
│   ├── routes/api.js            all REST endpoints
│   ├── services/matchingService.js   matching, escalation, vetting, QR handshake, cancel
│   ├── services/ocrService.js   multer upload + Tesseract.js slip check
│   ├── socket/handlers.js       rooms, live GPS, chat
│   ├── middleware/auth.js       JWT sign/verify, strips private fields
│   ├── utils/bloodCompatibility.js   ABO/Rh matrix, distance, honor rank, phone encryption
│   └── seed.js                  demo hospitals, users, requests
└── docs/                        original architecture notes and college report
```

### Where to change what

| I want to change… | Look at |
|---|---|
| A screen's look or text | `client/src/components/<Name>.jsx` (Tailwind classes inline) |
| Which tab/screen shows, live feed behaviour | `client/src/App.jsx` |
| Login / register form | `AuthModal.jsx`, `context/AuthContext.jsx` |
| The 4 medical questions or deferral days | `VettingBotModal.jsx` + `evaluateDonorVettingBot` in `matchingService.js` |
| Search radius / escalation timing (2→5→10 km, 5 and 10 min) | `escalateUnclaimedRequests` in `matchingService.js` |
| Honor points (+100) or ranks | `confirmDonationOutcome` in `matchingService.js` + `calculateHonorRank` in `utils/bloodCompatibility.js` |
| Hospital check-in / donation confirmation rules | `checkInDonorArrival` and `confirmDonationOutcome` in `matchingService.js`, panels in `LiveMatchRoom.jsx` |
| A field on a user/request | the model in `server/models/`, the seed, and the UI that shows it |
| A new API endpoint | `server/routes/api.js` (+ a method in `db/store.js` if it needs data) |

### Component guide

| File | Screen |
|---|---|
| `PreLandingGate` | landing page / entry |
| `Navbar`, `LoadingSplash` | top bar, splash |
| `AuthModal` | sign in / join |
| `EmergencyRequestForm`, `HospitalAutocompleteInput` | raise a request, slip upload, hospital search |
| `LiveEmergencyMap`, `RouteTrackerMap` | Google Maps feed map and donor route |
| `VettingBotModal` | donor safety questions |
| `LiveMatchRoom` | matched chat, GPS, QR scan/check-in |
| `DonorDashboard`, `LeaderboardView` | profile, certificates, rankings |
| `ArchitectureReportNotes` | in-app academic notes |

## What changed from the original

| Original | Now |
|---|---|
| TypeScript | Plain JavaScript (`.js` / `.jsx`). Logic and comments unchanged |
| One folder, Express also ran Vite | Separate `client/` and `server/`, each with its own `package.json` |
| Users in Mongo **or** `data/users.json`; requests, chats, certificates in `data/bloodbuddy.db.json` | Everything in MongoDB through Mongoose models. No JSON files |
| Chats deleted by a cron loop only | A real MongoDB **TTL index** on `EphemeralChat.expiresAt` (the cron also purges, so it is deterministic) |
| Donor search filtered in JS | `$near` query on a `2dsphere` index, also filtering the 90-day cooldown in the query |
| Chat appended by rewriting the whole message array | Atomic `$push` (`appendChatMessage`) |
| Sync request/chat store, errors could crash the process | All DB calls `async`; routes wrapped in `asyncHandler`, socket handlers in try/catch, plus a JSON error middleware |
| `/api/health` reported `local_file` fallback | Reports `mongodb` / `disconnected` |
| QR scan completed the donation immediately | QR scan only records arrival; the seeker then confirms the donation or marks the donor unable (see Donation flow) |

Records keep a readable string `id` (`user-ab12cd34`, `req-…`) next to Mongo's `_id`, so the React app and the API responses are identical to before.

**Removed because unused:** `@google/genai` + Gemini env vars (never called), the 7 MB demo `.mp4` in `public/` (never referenced), AI Studio attribution props on the map components, `bun.lock`, `render.yaml`, `metadata.json`, `.gmp_cache/`.

## Donation flow (hospital check-in, then seeker confirmation)

1. **Match:** the donor passes the vetting bot and is matched. The seeker gets a QR token.
2. **Check-in (`verify-qr`):** at the hospital the donor scans or types the token. This only marks the donor **ARRIVED**. No points, certificate or cooldown yet.
3. **Outcome (`confirm-outcome`, seeker only):**
   - **Donation Completed:** +100 Honor Points, 90-day cooldown, certificate, chat deleted after 24 h.
   - **Donor Unable to Donate:** nothing is awarded and there is no cooldown, so the donor stays available. The request reopens (back to ACTIVE), that donor is excluded from it, the chat is cleared and other nearby donors are alerted again.
   - The declined donor **never sees that request again**: it is removed from their feed live, hidden from the API and live updates (`declinedDonors` on the request), and they get a 403 if they try to respond.

## API summary

`POST /api/auth/register | login | demo-login` · `GET|DELETE /api/auth/me` · `PATCH /api/users/availability`
`GET /api/requests` · `GET /api/requests/:id` · `POST /api/requests` (multipart, slip image)
`POST /api/requests/:id/escalate | respond | cancel | en-route | verify-qr | confirm-outcome`
`GET /api/leaderboard` · `GET /api/config/public` · `GET /api/health` · `POST /api/seed/reset`

Socket events: `join_user_room`, `join_request_room`, `donor_location_update`, `chat_message` (client → server); `new_blood_alert`, `feed_request_updated`, `request_matched`, `request_state_sync`, `chat_message_received`, `donor_location_synced`, `donation_completed`, `request_reopened`, `request_cancelled`, `feed_reset` (server → client).

## Security summary

- 5 wrong passwords lock that account for 15 minutes (counter clears on a good login).
- Per-IP rate limits on login, register, demo-login and reports; `helmet` security headers.
- `demo-login` only works for `@bloodbuddy.demo` accounts and only when `DEMO_MODE` is not `false`.
- `POST /api/seed/reset` and all `/api/admin/*` routes are admin-only (`ADMIN_EMAIL`). Reset replaces demo users and all requests but keeps real registered users.
- The donation QR token goes only to the seeker; donors, feeds and sockets never receive it. Only the seeker and the matched donor can join a request's live room.
- Users can report a suspicious request; the admin reviews, dismisses or cancels it.

## Deploying (academic demo)

1. `npm run build` then `npm start` serves the client and API from one Node service (Render, Railway, etc.).
2. Set env vars: `MONGODB_URI`, `JWT_SECRET`, `PHONE_ENCRYPTION_KEY`, `ADMIN_EMAIL`, `DEMO_MODE=false`, `CLIENT_URL`, `GOOGLE_MAPS_API_KEY`.
3. Known limits: uploaded slips live on local disk (lost on redeploy), OCR needs ~512 MB RAM, free tiers sleep when idle, slip OCR is keyword matching and SMS alerts are simulated. Fine for a demo, not for real medical use.

## Notes

- Tesseract.js downloads its English language data the first time a slip is scanned, so that first request needs internet.
- Uploaded slips are saved to `server/uploads/` (git-ignored).
- The `POST /api/seed/reset` endpoint and "Reset Seed Data" button are demo conveniences; remove them before any real deployment.
