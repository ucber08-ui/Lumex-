# LUMEX Telegram Mini App

Frontend: Vite + React (root of the repo). Deploy: your existing GitHub Actions -> GitHub Pages (unchanged).
Needs Node 20.19+ or 22+ in the workflow (Vite 8).

## Files changed / added
- index.html, main.jsx, style.css (original design kept, additions appended), api.js, games.jsx, universe.jsx
- vite.config.js (must be named exactly this; delete the old vite_config.js if it exists)
- lumex-coin.png (root), public/lumex-brand.png
- package.json + package-lock.json
- supabase/migrations/20261203120000_arcade_universe_missions.sql  (ALREADY applied to the live project)
- supabase/functions/lumex-api/{index.ts,lib.ts}                    (ALREADY deployed, version 5)

lumex-bot and lumex-notify were not changed.
