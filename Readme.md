# Clinova — healthcare assistant and medical-record management

Clinova is a vanilla HTML/CSS/JavaScript frontend with a Node.js, Express and MongoDB backend.

## What is implemented in this integration build

- Phone + password registration and login with server-hashed passwords, opaque random server-side sessions and an HttpOnly cookie.
- Patient-owned FamilyMember records in MongoDB. The `conditions` array stores references to a `Disease` collection, matching the visible relationship in the teammate's schema screenshot.
- A public directory of verified DoctorProfile documents. Doctor accounts can submit profiles; an administrator approves them.
- Appointment requests, patient/doctor-scoped views, patient cancellation, doctor confirmation/rejection/completion, and administrator cancellation of active requests.
- Private medical-record file upload, listing, authenticated download and deletion. Files are stored outside the public frontend folder; metadata is in MongoDB.
- Server-side Gemini assistant integration. The browser never receives the Gemini API key.
- Health endpoint at `/health` and API endpoints under `/api`.

## Schema notes and assumptions

The teammate's screenshot clearly showed these fields:

- `User`: `fullName`, `phone`, `role`, `approvalStatus`.
- `FamilyMember`: `owner` reference to User, `name`, `relation`, `dateOfBirth`, `bloodGroup`, and `conditions` as a list/reference to Disease.
- `DoctorProfile`: only its collection heading and `id` were visible in the supplied screenshot; the remaining fields were cut off.

To make authentication work, this build adds `passwordHash` to User. Passwords are hashed with Node's built-in scrypt function and never returned from APIs. It also adds a Session collection for revocable sessions.

To make the directory and booking workflow usable, this build proposes additional DoctorProfile fields: `specialization`, `qualification`, `experienceYears`, `bio`, `consultationFee`, `clinicName`, `languages`, and `isVerified`. These are design assumptions, not a transcription of the unseen portion of the teammate's schema. The Appointment model is also a proposed implementation so booking can be persisted and status-managed.

## Requirements

- Node.js 20.19.0 or newer (Mongoose 9 requirement).
- npm 10 or newer recommended.
- A MongoDB local server or MongoDB Atlas connection string.
- Optional Google Gemini API key for AI chat.

## Setup (Windows / VS Code terminal)

1. Extract the ZIP and open the `Clinova-updated` folder in VS Code.
2. Open a terminal in the folder containing `package.json`.
3. Install packages:

   ```bash
   npm install
   ```

4. Copy `public/temp/.env.example` to `public/temp/.env`.
5. Set `MONGODB_URL`:
   - Local MongoDB: `mongodb://127.0.0.1:27017`
   - Atlas: paste the full `mongodb+srv://...` connection URI. Use an Atlas database user and allow your current IP in Network Access.
6. Keep `PORT=8000` and the default `CORS_ORIGIN` when the frontend is served by Express.
7. Optional AI setup: create a Gemini API key in Google AI Studio and put it in `GEMINI_API_KEY`. Keep it only in `public/temp/.env`. The default model is `gemini-3.8-flash`; set `GEMINI_MODEL` to another model enabled for your API project if needed.
8. Run the safe configuration check. It prints whether values are present but never prints credentials:

   ```bash
   npm run check:config
   ```

9. Verify MongoDB can actually be reached:

   ```bash
   npm run check:mongodb
   ```

10. If you configured Gemini, verify that the key and selected model can complete a tiny `generateContent` request:

   ```bash
   npm run check:gemini
   ```

   This sends the test prompt `Reply with OK only.` to Google and may count as a very small API usage event. The key is sent only in the request header and is never printed.

11. Start Clinova:

   ```bash
   npm run dev
   ```

12. Open **http://localhost:8000**. Do not use VS Code Live Server / port 5500 for this integrated build because the frontend and API should share the Express origin.

The server starts only after it connects to MongoDB. The `/health` endpoint reports whether the database URL and Gemini key are configured; it does not expose credentials.

## First administrator setup

Public registration allows only Patient and Doctor roles. Administrator accounts cannot self-register.

1. Set `ADMIN_NAME`, `ADMIN_PHONE`, and a strong `ADMIN_PASSWORD` (at least 12 characters) in `public/temp/.env`.
2. Run once:

   ```bash
   npm run create-admin
   ```

3. Log in using that administrator phone/password. Open `admin.html` to approve submitted doctor profiles.
4. After creating the administrator, remove `ADMIN_PASSWORD` from `.env` or blank it.

A doctor can register, submit their proposed profile from Doctors, and remain pending until the administrator approves the profile. Only approved/verified profiles appear in the public directory.

## API overview

All API responses use JSON. Authentication is through the HttpOnly `clinova_session` cookie.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register patient or doctor |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Revoke current session |
| GET | `/api/auth/me` | Current signed-in user |
| GET / POST | `/api/family` | List/create owned family members |
| PATCH / DELETE | `/api/family/:id` | Update/delete an owned family member |
| GET | `/api/doctors` | List approved and verified doctors |
| GET | `/api/doctors/my-profile` | Get own doctor profile |
| POST | `/api/doctors/profile` | Submit/update own doctor profile |
| GET | `/api/doctors/admin/pending` | Admin approval queue |
| PATCH | `/api/doctors/admin/:id/verify` | Admin approves/rejects profile |
| GET / POST | `/api/appointments` | List/create appointment requests |
| PATCH | `/api/appointments/:id/status` | Cancel/confirm/reject/complete appointment |
| GET | `/api/records` | List own medical records |
| POST | `/api/records/upload` | Upload a PDF/JPG/PNG (max 5 MB) |
| GET | `/api/records/:id/download` | Download an owned file |
| DELETE | `/api/records/:id` | Delete an owned file and metadata |
| POST | `/api/assistant/chat` | Send a consented, non-identifying chat to Gemini |

## Gemini assistant details

The server calls Google's Gemini REST `generateContent` endpoint using the `x-goog-api-key` header. The default model is `gemini-3.8-flash`; keep the model configurable because availability can differ by project/account. The key is read only from the backend environment. The request includes recent chat turns and a system instruction limiting the assistant to general health education: it must not diagnose or prescribe and should direct emergency cases to local emergency services.

The page requires an explicit consent checkbox. Do not paste names, phone numbers, addresses, IDs, or medical records into chat. Check Google's current Gemini API data-use terms for your selected account/tier before using it with any sensitive material. This hackathon integration is intended for synthetic, non-identifying questions only.

## Storage and privacy limitations

- Family and appointment records are stored in MongoDB and are scoped to the authenticated account.
- Medical file bytes are stored locally in `storage/medical-records/`, outside the public static directory, with random file names. MongoDB stores file metadata and ownership.
- The local file-storage implementation is suitable for a local hackathon demo only. Production requires encrypted managed object storage, backups, retention/deletion policy, audit/access logging, monitoring, secure deployment, legal/privacy review and penetration testing.
- Do not upload real patient reports or use real patient health data in a public demo.
- This project does not implement doctor slot calendars, SMS/email notifications, medical-record AI extraction, password reset, multi-factor authentication, or production-grade audit trails.

## Validation

Run project integrity checks:

```bash
npm run check
```

The check verifies JavaScript syntax, local HTML assets, frontend script load order, backend API route registration, required dependencies, environment-template keys, Git ignore rules, and obvious hard-coded API/database credentials.

External integration still requires your MongoDB URI and, for AI chat, your own Gemini API key. `npm run check:mongodb` checks the live database connection; `npm run check:gemini` sends a minimal test generation request to verify the key and model. Never paste those secrets into chat or commit `.env` to GitHub.
