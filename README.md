# Nkosuo Server

Production-grade backend API for **Nkosuo** — a digital susu (group savings) platform built for Ghana. Built with Node.js, Express, Socket.IO, and MongoDB.

---

## Features

- **Group Savings (Susu)** — rotating pot, goal savings, investment, and individual models
- **Payments** — Paystack integration for card payments and MoMo transfers
- **SMS Notifications** — Arkesel gateway for OTPs, reminders, and confirmations
- **Real-time** — Socket.IO for live contribution feeds and group chat
- **SusuAI** — 7 AI features powered by Claude (chat, reports, predictions, anomaly detection)
- **Push Notifications** — Expo push notification support
- **Cron Jobs** — Automated reminders, overdue tracking, and fraud detection

---

## Local Setup

### Prerequisites

- Node.js 18+
- MongoDB Atlas account
- Upstash Redis account

### Installation

```bash
git clone <repo>
cd nkosuo-server
npm install
cp .env.example .env
# Fill in all environment variables in .env
npm run dev
```

The server starts on `http://localhost:5000`.

---

## Environment Variables

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default: 5000) |
| `NODE_ENV` | `development` or `production` |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret for signing access tokens (15m expiry) |
| `JWT_REFRESH_SECRET` | Secret for signing refresh tokens (30d expiry) |
| `GOOGLE_CLIENT_ID` | Google OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth Client Secret |
| `PAYSTACK_SECRET_KEY` | Paystack secret key (`sk_live_...` or `sk_test_...`) |
| `PAYSTACK_PUBLIC_KEY` | Paystack public key |
| `ARKESEL_API_KEY` | Arkesel SMS gateway API key |
| `ARKESEL_SENDER_ID` | SMS sender name (e.g. `Nkosuo`) |
| `ANTHROPIC_API_KEY` | Anthropic API key for Claude |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `UPSTASH_REDIS_URL` | Upstash Redis REST URL |
| `UPSTASH_REDIS_TOKEN` | Upstash Redis REST token |
| `RESEND_API_KEY` | Resend email API key |
| `EMAIL_FROM` | From address for emails |
| `WEB_URL` | Frontend web URL (CORS + links) |
| `MOBILE_URL` | Expo mobile URL (CORS) |
| `CLIENT_URL` | Additional CORS origin |

---

## API Endpoints

### Auth — `/api/auth`

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/register` | Register with email + phone + password | — |
| POST | `/login` | Login with email + password | — |
| POST | `/google` | Google Sign-In with idToken | — |
| POST | `/verify-phone` | Send OTP to phone | — |
| POST | `/verify-otp` | Verify OTP | — |
| POST | `/refresh` | Refresh access token | — |
| POST | `/forgot-password` | Send password reset OTP | — |
| POST | `/reset-password` | Reset password with OTP | — |

### Groups — `/api/groups`

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/` | Create a new group | ✓ |
| GET | `/` | List user's groups | ✓ |
| GET | `/:id` | Group details + member contribution status | ✓ |
| POST | `/:id/join` | Join group via invite code | ✓ |
| GET | `/:id/invite` | Get invite code + link | ✓ |
| PATCH | `/:id/draw` | Set payout order (admin only) | ✓ |

### Contributions — `/api/contributions`

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/cash` | Record cash contribution (admin) | ✓ |
| POST | `/paystack` | Initialize Paystack payment | ✓ |
| PATCH | `/:id/confirm` | Confirm cash contribution (admin) | ✓ |

### Payouts — `/api/payouts`

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/request` | Member requests payout (rotating model) | ✓ |
| PATCH | `/:id/approve` | Admin approves + initiates MoMo transfer | ✓ |
| GET | `/group/:groupId` | List group payouts | ✓ |

### SusuAI — `/api/ai` (requires AI addon)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/chat` | Conversational AI assistant |
| GET | `/report/:groupId` | Group health report |
| GET | `/insight/:groupId` | Quick motivational insight |
| GET | `/prediction/:groupId` | Payment likelihood predictions |
| POST | `/group-setup` | AI-suggested group configuration |
| GET | `/anomaly/:groupId` | Fraud and anomaly detection |
| GET | `/payout-order/:groupId` | Suggested fair payout order |

### Notifications — `/api/notifications`

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/` | List notifications (paginated) | ✓ |
| PATCH | `/read-all` | Mark all as read | ✓ |
| PATCH | `/push-token` | Update Expo push token | ✓ |

### Webhooks — `/api/webhooks`

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/paystack` | Paystack webhook (charge, transfer, subscription events) |

---

## Socket.IO Events

### Client → Server

| Event | Payload | Description |
|-------|---------|-------------|
| `group:join` | `groupId: string` | Join a group chat room |
| `group:leave` | `groupId: string` | Leave a group chat room |
| `message:send` | `{ groupId, text }` | Send a chat message |
| `contributions:subscribe` | `groupId: string` | Subscribe to contribution events |

### Server → Client

| Event | Description |
|-------|-------------|
| `message:new` | New group chat message |
| `contribution:new` | New contribution recorded |
| `contribution:confirmed` | Contribution confirmed |
| `member:joined` | New member joined group |
| `payout:completed` | Payout transfer completed |

### Authentication

Send JWT access token in the handshake:
```js
const socket = io(SERVER_URL, {
  auth: { token: accessToken }
})
```

---

## Subscription Plans

| Plan | Max Groups | Max Members | SMS/Month |
|------|-----------|-------------|-----------|
| Free | 1 | 10 | 0 |
| Starter | 3 | 20 | 50 |
| Pro | Unlimited | Unlimited | 200 |
| Business | Unlimited | Unlimited | Unlimited |

AI features require the **SusuAI addon** on any paid plan.

---

## Deployment (Railway)

1. Push to GitHub
2. Create a new Railway project → **Deploy from GitHub repo**
3. Add all environment variables in the Railway dashboard
4. Set the start command: `npm run build && npm start`
5. Railway auto-assigns a public URL

**Paystack Webhook URL:** `https://your-railway-url.railway.app/api/webhooks/paystack`

Set this in your Paystack dashboard under Settings → API Keys & Webhooks.

---

## Project Structure

```
src/
├── index.ts              # Entry point
├── app.ts                # Express app + middleware
├── socket.ts             # Socket.IO server factory
├── config/
│   ├── db.ts             # MongoDB connection
│   ├── redis.ts          # Upstash Redis client
│   ├── cloudinary.ts     # Cloudinary config
│   └── constants.ts      # App-wide constants
├── middleware/
│   ├── auth.middleware.ts
│   ├── aiAccess.middleware.ts
│   ├── rateLimit.middleware.ts
│   ├── upload.middleware.ts
│   └── error.middleware.ts
├── models/               # Mongoose models
├── controllers/          # Route handlers
├── routes/               # Express routers
├── services/             # Business logic + external APIs
│   ├── arkesel.service.ts
│   ├── paystack.service.ts
│   ├── claude.service.ts
│   ├── notification.service.ts
│   └── cron.service.ts
├── socket/               # Socket.IO handlers
└── utils/                # Helpers (jwt, response, ids, phone)
```

---

## Tech Stack

- **Runtime:** Node.js + TypeScript
- **Framework:** Express 5 + Socket.IO 4
- **Database:** MongoDB (Mongoose 9)
- **Cache:** Upstash Redis
- **Payments:** Paystack
- **SMS:** Arkesel
- **AI:** Anthropic Claude (claude-opus-4-6)
- **Storage:** Cloudinary
- **Push:** Expo Push Notifications
- **Scheduling:** node-cron
