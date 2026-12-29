# P14 Global Privacy & Terms Baseline — Owner Notes

> **Important:** [LegalPage.tsx](../src/platform/pages/LegalPage.tsx) provides a clean, accurate baseline tailored primarily for **India's Digital Personal Data Protection Act, 2023 (DPDP Act)** (including 18+ / verifiable parental consent for optional accounts, explicit unbundled consent & one-click withdrawal/erasure on `/profile`, Data Principal rights including nomination and DPBI escalation) while remaining compatible with EU/UK GDPR and California CCPA/CPRA. It is **not formal legal advice** and does not guarantee compliance until reviewed by qualified counsel before open public launch.

## Fill in before open public launch
- [ ] **Operator contact email / Grievance Officer contact** (required under GDPR Art. 13 and India DPDP Act) — add your real contact email in `src/platform/pages/LegalPage.tsx` before promoting to `main` for open public traffic.
- [ ] **Physical jurisdiction / governing law** (optional for hobby project, recommended if advised by counsel).
- [x] **Data export / full account-deletion procedure** (implemented on `/profile` via `Withdraw consent & delete profile data` calling `yay_delete_own_profile`; confirm full `auth.users` deletion process with counsel before open public launch).
- [x] **Language notice (India DPDP):** English/Hindi toggle is implemented on `/privacy`.
- [ ] **Verify third-party provider DPAs/regions:** Vercel, Supabase (`yayplay-live` region), Cloudflare Turnstile, Google OAuth, and Brevo SMTP.
- [ ] **Cookie notice check:** YayPlay sets **no non-essential tracking/ad cookies** (only strictly necessary `__Host-yayplay_beta` session cookie on closed beta and browser `sessionStorage`/`localStorage`). Confirm no future analytics script is added without consent gating.
- [ ] **Final counsel sign-off:** record reviewer name, date, and resolved findings in `docs/IMPLEMENTATION_PLAN.md`.
