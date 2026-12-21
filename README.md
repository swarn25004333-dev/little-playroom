# Little Playroom

A static, phone-friendly game site hosted on GitHub Pages. The current seven games use PeerJS and a temporary two-player peer-to-peer room. PeerJS Cloud provides signaling; the application does not currently have a dedicated TURN relay, a server-authoritative rules service, persistent profiles, or state recovery. Some networks can prevent peers from connecting. No secrets belong in this public repository.

## Local use

Serve this folder from a local static HTTP server, for example `python -m http.server 8000`, then open `http://localhost:8000/`. The existing games also require the PeerJS CDN and signaling service for online room play. Solo mode runs in the browser. Run the available checks with `node --test tests/*.test.cjs`. The previous inline game and sound scripts are now separated into `game.js` and `sound.js`; `invite.js` handles share links and `catalog.js` handles game search and category filters.

## Implementation plan and status

1. **Baseline and room usability — in progress.** Existing game and sound scripts were split into separate files without changing their contents; basic structure and invite checks are included. Retain the seven existing games; add shareable room links and checks. Invited players with a previously saved local name automatically attempt to join. Otherwise they enter a name and press Join. Links carry only a temporary room code. This does not add a TURN relay or guarantee connectivity.
2. **Backend foundation — not configured.** Connect an authorized Supabase project, design security boundaries and database migrations, and implement room expiration, profiles, statistics, match history, reconnection and server-side move validation. A project and explicit access are required; do not place service-role keys in the frontend. Supabase Realtime alone should not be described as server-authoritative game validation.
3. **Social and media — not started.** Add room chat, typing and reactions with proper authorization; design voice signaling, permission controls and a TURN service for restrictive networks.
4. **Games — not started.** Implement requested games in small independently tested batches, with actual rules and bot support where appropriate. The requested list includes Color Clash, Truth or Dare, Draw & Guess, Chess, Checkers, Ludo, Snakes & Ladders, Air Hockey, Ping Pong, Hangman, 20 Questions, Never Have I Ever, Would You Rather, Couple Quiz, General Knowledge Quiz, Typing Race, Reaction Battle, Math Battle, Carrom and Mini Golf.
5. **Dashboard, accessibility and launch — in progress.** Search and category filters are available for the existing games; the remaining dashboard work is not started. Add categories, search, settings and themes incrementally, then verify two-device play, reconnection, browser/device compatibility and performance before publishing.

## Deployment and configuration

The frontend is deployed from the `main` branch via GitHub Pages. The current version has no backend environment variables. Future Supabase project URL and publishable key may be public configuration, but all privileged keys must remain server-side. Database policies, server validation and deployment instructions must be completed and tested before production use.
