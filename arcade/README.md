# Playroom arcade — local development

A separate, work-in-progress arcade alongside the existing static Playroom. See `../GAME_PROGRESS.md` for the actual state and known gaps.

Requires Node.js 20 or newer.

```sh
cd arcade
npm ci
npm test
npm start
```

Open `http://localhost:3000/arcade/` on the same machine. The original website is served at `http://localhost:3000/`. Socket.IO rooms and match history are in memory; restarting the server removes them. Tests use temporary local ports.

For internet play this Node server must be deployed to a host that supports long-running WebSocket connections. GitHub Pages only serves static files and cannot run it. This development server has not yet been hardened or load-tested for public deployment.
