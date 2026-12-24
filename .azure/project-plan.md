# Project Plan: MSystem

**Status:** Approved ecosystem scope and cloud-ready code  
**Deployment:** Code only. Do not provision Firebase resources, publish the app, or incur cloud charges without a separate approval.

## Product

Create a Vietnamese personal ecosystem with an overview dashboard, an existing date-based schedule manager, real RSS news from VnExpress/Tuổi Trẻ/VTV, and a manual income/expense ledger. Keep the calendar and other controls conventional, readable, keyboard-operable, and responsive; use decorative CSS 3D and section-specific ambient scenes.

## Approved requirements

- Preserve the existing day/month/year schedule views, recurring schedules, reminders, local data format, and recovery behavior.
- Add MSystem branding, custom logo/favicon, and accessible navigation for overview, news, schedule, and finance.
- Show real RSS items only; never invent headline or article content. Use a fixed-source Firebase HTTP Function to avoid browser CORS restrictions.
- Let users enter income and expenses manually. Do not connect bank accounts or imply that transactions are imported.
- Provide Firebase Authentication with Google, Apple, and Microsoft providers and Firestore user-scoped collections.
- Keep current local schedule/finance data on-device until the user signs in and explicitly confirms the first merge. Merge by ID and latest `updatedAt`; persist deletions as tombstones.
- Support reduced motion, a visible animation pause control, localized dates, and small screens.
- Keep in-app reminders and browser notifications user-initiated. Do not promise push delivery while the page is closed.

## Technical direction

- React + TypeScript + Vite client; Firebase Web SDK for Auth/Firestore.
- Existing schedules remain compatible with `nhip:schedules:v1`; manual finance uses a separately versioned local record.
- Firestore paths are user-scoped (`users/{uid}/schedules` and `users/{uid}/transactions`) and governed by `firestore.rules`.
- Cloud Functions use a fixed RSS allowlist and return plain-text article summaries and HTTPS source links.
- Firebase environment values are placeholders in `.env.example`; do not commit real credentials or OAuth secrets.
- No Firebase project, provider, domain, paid plan, or deployment is configured by this implementation.

## Acceptance criteria

1. Existing schedule behavior, local storage, and reminders remain intact.
2. The app provides working overview, news error/loading states, and manual finance entry/summary/deletion.
3. News never displays fabricated live headlines and clearly reports missing endpoint/configuration.
4. Authentication providers fail explicitly when Firebase is not configured; no fake sign-in or sync success.
5. First cloud sync requires an explicit user confirmation and merges instead of replacing local data.
6. User-scoped Firestore rules reject unauthenticated and cross-user access.
7. Tests and both frontend and Functions builds pass; no cloud resources are deployed.

