# P14 Global Privacy & Terms Baseline — Owner Notes

P14 is a public-launch gate, not approval for a hosted change or deployment. The current [LegalPage.tsx](../src/platform/pages/LegalPage.tsx) provides an implementation baseline primarily aligned to India’s Digital Personal Data Protection Act, 2023 (DPDP Act), including 18+ or verifiable parental/guardian consent, explicit consent and withdrawal, and a grievance-escalation route.

The page also aims for compatibility with EU/UK GDPR and California CCPA/CPRA concepts. It is **not legal advice** and it does not guarantee compliance. Qualified counsel must review the finished app and launch jurisdiction before open public traffic.

P13 must pass before P14 becomes a launch decision. P14 does not replace technical testing.

## Items implemented on the app

- [x] Isolated `/profile` route and profile sign-in session.
- [x] Personal match history and profile/seat linking through v14.
- [x] Hall of Fame publication opt-in and host-publish controls.
- [x] Profile withdrawal/erasure flow calls `yay_delete_own_profile` and removes personal/public profile data.
- [x] Sign-out unlink behavior for room memberships.
- [x] English/Hindi toggle on `/privacy`.
- [x] `/terms` route and footer/navigation links.
- [x] Beta-only password/no-CAPTCHA mode kept separate from main/live.

The actual auth and deletion behavior remain subject to hosted verification. A local UI or a migration check is not proof of completed account deletion with the provider.

## Must complete before open public launch

- [ ] **Operator and Grievance Officer contact:** put the real operator email and dedicated Grievance Officer channel in the app and policy. “Abhishek Patel” is the owner name only; do not add an invented email or imply a mailbox exists.
- [ ] **Launch jurisdictions:** record India, EU/UK/US and any other jurisdictions; determine the governing law and mandatory disclosures.
- [ ] **Age and consent:** confirm 18+ and verifiable parental/guardian consent wording against the real provider and audience. Record whether hosting, guests and profiles have different age rules.
- [ ] **Provider DPAs and regions:** verify Vercel, Supabase live project, Google OAuth, Brevo and Cloudflare Turnstile terms, data location and no-charge billing behavior.
- [ ] **Cookie and tracker inventory:** confirm no analytics or advertising script is active. Closed beta uses a necessary beta-access cookie and browser storage. Obtain consent gating before adding analytics or non-essential tracking.
- [ ] **Data inventory:** document the shipped game's room state, profile state, match history, public rows, audit fields, browser storage and deletion/retention behavior.
- [ ] **Auth deletion:** confirm whether `auth.users` and any provider identity must be deleted in addition to YayPlay profile/history rows. Do not claim full account deletion until the exact provider process is verified.
- [ ] **Public display consent:** confirm the host publish default and profile opt-in copy match the actual UI and database behavior. Guests and solo/walkover/disqualified matches must stay out of Hall of Fame.
- [ ] **Counsel review:** record reviewer name/organization, date, findings and resolved changes in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md).
- [ ] **Policy implementation review:** compare final `/privacy`, `/terms`, profile consent/erasure and the actual app data flow; fix implementation or copy if they disagree.
- [ ] **Asset and claims review:** verify image, font, brand and app claims permissions. Do not claim “compliant,” “secure,” “fully deleted” or “publicly verified” beyond evidence.

## Release blockers

Do not promote to `main` or open public traffic while any of these remain unresolved:

- missing real operator/Grievance Officer contact;
- unconfirmed provider regions, terms or billing behavior;
- inaccurate privacy or terms copy;
- live RLS/Realtime/privacy/erasure checks not passed;
- formal counsel review absent or findings unresolved;
- beta password or no-CAPTCHA configuration still active on main/live;
- live migration and matching-client sequence unapproved or not exact.

## Owner decision record

Locked P14 scope:

- Free hobby project, no ads or current paid tier.
- Optional profiles; guests remain available.
- Optional Buy Me a Coffee link may be shown only with accurate, approved copy.
- 18+ or verifiable parental/guardian consent for profile accounts.
- Explicit consent and one-click withdrawal/erasure.
- English/Hindi privacy notice.
- Dedicated Grievance Officer contact before open public launch.
- P11.7 aggregate audit data only: 90-day retention, no names, hands or IP addresses.

These decisions are product/legal planning constraints, not counsel advice or proof of compliance.

## Before future changes

- Update this document and [LegalPage.tsx](../src/platform/pages/LegalPage.tsx) together when data flows or services change.
- Add provider/subprocessor and jurisdiction details only after they are confirmed.
- Add a consent gate before any analytics or advertising service.
- Do not silently add monetization, child audiences or new personal-data categories.
- Record final counsel review in the implementation plan, with no unverified claims.
