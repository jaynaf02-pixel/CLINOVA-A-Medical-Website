# Clinova frontend/backend integration status

This file summarizes the currently supplied integrated project. See `INTEGRATION_AUDIT_REPORT.md` for the full source audit, repair changes, checks performed, and remaining local configuration steps.

## Current implementation

- The Express app serves the vanilla HTML/CSS/JavaScript frontend and registers the `/api` routers on the same origin. Run the app at `http://localhost:8000`; do not use Live Server on port 5500 for the integrated build.
- MongoDB models and routes exist for users, sessions, family members, diseases, doctor profiles, appointments, and medical-record metadata.
- Authentication uses password hashing and server-side session cookies.
- Family-member data, doctor profiles, appointment requests, and medical-record metadata are connected to MongoDB routes.
- Medical-record files are stored locally outside the public frontend directory and are owner-protected by the API.
- Gemini is called server-side using `GEMINI_API_KEY`. The key is not sent to browser JavaScript.
- `npm run check` verifies JavaScript syntax, local frontend assets, API helper load order, API router mounts, required dependencies, environment-template entries, Git ignore settings, and obvious embedded credentials.
- `npm run check:config`, `npm run check:mongodb`, and `npm run check:gemini` provide local environment, database, and AI-provider checks.

## Known assumptions and live-test requirements

- The visible teammate screenshot showed `User` and `FamilyMember` fields but cut off the `DoctorProfile` fields. Doctor-profile fields and the Appointment/MedicalRecord models are implementation assumptions documented in `Readme.md` and `INTEGRATION_AUDIT_REPORT.md`.
- This ZIP excludes private `.env` secrets. A local `public/temp/.env` must be created from `.env.example`.
- MongoDB connectivity and Gemini key/model validity must be tested on the user's machine using the new diagnostic commands.
- npm installation and audit must be run on the user's machine or another network-connected environment. Do not apply `npm audit fix` blindly; inspect the advisory paths first.
- The build is for synthetic hackathon/demo data only and is not production-ready for real medical records.
