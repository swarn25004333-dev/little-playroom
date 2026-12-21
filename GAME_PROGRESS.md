# Arcade development progress

Last updated: 2026-12-21

## Status

The existing static Playroom remains unchanged. A separate Node.js arcade is in `arcade/`; it is not linked from or deployed to the existing GitHub Pages site. GitHub Pages cannot run its Socket.IO server. No public multiplayer hosting account is connected. Nothing in this file is a claim that the 15-game request is complete.

## Requested games

| Game | Status | What exists / what remains |
| --- | --- | --- |
| Sumo | In progress | Matter.js ring, movement, collisions, dash, ring-out, bot, room play and a server-decided result. Needs real-device playtesting, game feel/animation and production networking validation. |
| Sticky Tongues | In progress | Matter.js moving flies and tongue sensors, scoring, countdown, bot and room play. Needs real-device playtesting, richer animation and production networking validation. |
| Hot Potato | In progress | Matter.js player collisions, timed passing, bot and server-decided result. Needs real-device playtesting, game feel/animation and production networking validation. |
| Crabby Volley | Not started | — |
| Happy Hippos | Not started | — |
| Hand Slap | Not started | — |
| Pull The Rope | Not started | — |
| Piranha Rush | Not started | — |
| Fruit Duel | Not started | — |
| Animal Stack | Not started | — |
| Chicken Jump | Not started | — |
| Guard And Thief | Not started | — |
| Wrestle | Not started | — |
| Pizza Memory | Not started | — |
| Frozen Beaks | Not started | — |

## Implemented foundation

- Node.js, Socket.IO and a server-owned Matter.js simulation at a fixed 60 Hz; snapshots are sent at 20 Hz and rendered with interpolation.
- Room codes, invite links, ready countdown, solo bot levels, rematch, short disconnect/rejoin window, per-room in-memory recent results, lobby/in-game chat and reactions.
- Touch joystick/action controls, keyboard controls, optional fullscreen and simple opt-in action sound. An original generated artwork sheet appears on lobby cards; characters on the arena are rendered with original vector shapes.
- Existing site is available at `/` when the local server runs; arcade is separate at `/arcade/`.

## Verification and outstanding work

- Automated physics/outcome, bot, input, room, ready, reconnect, chat, result, static-route and DOM lobby checks pass with `cd arcade && npm test`.
- `npm audit --omit=dev` reported zero vulnerabilities at the time of the check.
- UI automation could not open the local preview in the current environment. Real touch devices, two devices on different networks, reconnection under packet loss, full matches, animations and performance have **not** been verified.
- The present client interpolates snapshots; client-side prediction is **not** implemented. A 60 FPS target is not a measured guarantee.
- The 12 other games, local two-player controls, persistent history/achievements/statistics, customizable avatars, online friends status, memory gallery, game-specific music, rich skeletal animation, ragdolls, production abuse controls, data storage and deployment/monitoring are not implemented.
- Room and match history are kept in memory and disappear when the server restarts; a room waits 60 seconds for a disconnected player. The games and services are prototypes, not production-ready.
- A publicly reachable host is required before private-room invitations work between devices over the internet. The earlier GitHub Pages website cannot host this server.
