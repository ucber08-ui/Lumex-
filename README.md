# LUMEX Mini App — First Light

Mobile-first LUMEX Telegram Mini App frontend in a black / neon-violet cosmic style.

## Included
- Custom LUMEX coin artwork (`public/lumex-coin.png`) with transparent background.
- Tap Core: awards a random **1–3 Lumex Points** per tap and consumes 1 energy.
- Energy starts at 100 and regenerates 1 point per minute, up to 100.
- Daily Pulse: **+2 Points once every 24 hours**, with a countdown.
- Small mission rewards (1–3 Points); non-daily missions can be claimed once per browser.
- Mobile bottom navigation and responsive layouts.
- Browser localStorage persistence for demo progress.
- GitHub Actions workflow for GitHub Pages.

## Important
Points are **demo points**, not an on-chain LMX token. Progress is stored in that browser/device with localStorage; it is not yet synced between devices or protected by a server. A real production reward system needs backend validation (for example Supabase Edge Functions) and later TON/token integration. Do not advertise these points as redeemable or guaranteed token allocation.

## Deploy
Upload the contents of this folder to the root of your GitHub repository, including `.github/workflows/deploy.yml`. Keep GitHub Pages source set to **GitHub Actions**.
