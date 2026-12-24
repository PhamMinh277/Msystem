# Integration hand-off — MSystem code-only

- **Mode:** Local development plus cloud-ready Firebase code. No Firebase project is selected; do not provision or deploy.
- **Frontend:** Workspace root (`.`). Dev: `npm run dev`; build: `npm run build`; tests: `npm test`.
- **Live schedule seam:** `src/domain/storage.ts` continues to read/write the compatible `nhip:schedules:v1` browser record.
- **Finance:** Manual entries use `src/domain/finance.ts` and a versioned local record.
- **Auth and data:** `src/firebase/` implements Firebase Auth providers and an explicit first-sync merge; Firestore paths are scoped under each authenticated UID.
- **News API:** `functions/src/index.ts` exposes a GET-only RSS aggregator for three fixed sources. Set `VITE_NEWS_API_URL` after deploying it; absent configuration produces an explicit UI message.
- **Database rules:** `firestore.rules` restricts schedule/transaction reads and writes to the authenticated owner. No migrations or seed data are required.
- **Configuration:** Copy `.env.example` to `.env.local`; never store OAuth client secrets in Vite environment variables or commit local environment files.
- **Verification:** `npm test`, `npm run build`, and `npm run functions:build`. Cloud Auth, Firestore, and RSS live requests require later project setup and deployment.
