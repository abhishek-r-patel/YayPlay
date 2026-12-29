# P13 Real-Device Acceptance & Release Checklist

Run this once against the target beta/live URL before opening YayPlay to the general public.

## 1. Devices & network matrix
- [ ] **Host on phone** (Safari iOS or Chrome Android) creates room, keeps tab active (Screen Wake Lock verified)
- [ ] **TV / Laptop `/display`** connects via code **and** reverse-QR pairing — readable from ~10 ft away
- [ ] **Two guest phones** join (one Wi-Fi, one mobile data) via QR scan **and** manual 6-character code
- [ ] **Spectator** joins, watches turn state cleanly, requests a seat, and sees **zero** player hands

## 2. Core yUno round & privacy
- [ ] Opening action, normal play, draw-and-play choice, Skip, Reverse, Draw Two all resolve cleanly
- [ ] Wild Draw Four **accept**, **correct challenge**, and **incorrect challenge** — challenged hand shown privately only to challenger
- [ ] Last-card **Call** and **Catch missed call** work with timers visible
- [ ] Room standings & rematch update cleanly without duplicating wins

## 3. Recovery, dialogs & polish
- [ ] Refreshing a player phone or reclaiming with the 8-character **Key** restores the exact seat
- [ ] All `<dialog>` modals (Avatar `Change` drawer, `Key`, `Menu`, `How to play yUno`, `End room`) are centered on desktop and phone
- [ ] Both **Walnut Dark** and **Sunlit Light** themes pass visual readability check
- [ ] `SoundToggle` mute/unmute works after first gesture
- [ ] `Lock room` and `Remove player` (host moderation) behave correctly
- [ ] `End room` closes cleanly and clears room state

## 4. Pre-launch gates (live only)
- [ ] Separate live Supabase project with real Cloudflare Turnstile CAPTCHA enabled
- [ ] Reviewed migrations (`v2`–`v8`) applied in order; `yay_audit_log` 90-day retention verified
- [ ] `/privacy` and `/terms` reviewed by qualified counsel (P14)
- [ ] Compatible rollback commit recorded before deploying `main`
