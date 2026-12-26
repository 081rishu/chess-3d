# chess-3d

(Name's a holdover — this is now a 2D board.) Play chess against an
agent trained on Rishabh's own chess.com games. Built as a standalone
app, separate from the portfolio site, so the portfolio's bundle stays
light and this can own whatever it needs.

A chess.com-style board: drag or click to move, premoves (queue your
next move while the agent is thinking — it runs automatically, or gets
cancelled, once your turn comes back around), right-click to highlight
squares or drag out arrows, a promotion piece picker, and a move list
sidebar.

Built with **React + Vite + react-chessboard + chess.js**.

An earlier full 3D version (a table, chairs, low-poly pieces, a seated
figure) lives on the `3d-version` branch.

---

## Commands

```bash
npm install     # once
npm run dev     # local dev server at http://localhost:5173
npm run build   # production build into dist/
npm run preview # serve the production build locally
```

## Backend

Talks to the same `chess_agent` FastAPI backend as before (see that
repo). Stateless: this app owns all game state and sends the full move
list with every request.

`VITE_CHESS_API_URL` — see `.env.example`. Defaults to the deployed
Render instance; override locally to point at a local
`uvicorn chess_agent.api.main:app --reload`.

The Render free tier sleeps when idle. `src/lib/chessAgent.js` pings
`/health` on mount to warm it up, and `useChessGame` distinguishes a
"waking up" status from ordinary "thinking" once a request runs past
`WAKING_AFTER_MS` (4s).

There's no backend rate limiting yet — a 40-move-per-side cap
(`MAX_PLIES` in `src/lib/useChessGame.js`) is this app's only
mitigation against a public, unauthenticated endpoint.

## How it's put together

```
src/
  App.jsx                   <Chessboard>, square styling (selection,
                            legal-move dots, last move, check, premove,
                            right-click marks), the right-hand sidebar
  index.css                 layout + board/sidebar styling
  lib/
    chessAgent.js            fetch wrapper for the chess_agent API
    useChessGame.js          the game: history (UCI from the start),
                            premove queue, promotion flow, status,
                            talks to chessAgent.js
  components/
    MoveList.jsx             numbered move pairs, sidebar
    PromotionDialog.jsx       the Q/R/B/N picker
```

**You are always White.** `history` is the one source of truth — a UCI
move list replayed through chess.js on every render to get the current
FEN, turn, check state, etc. A **premove** is just `{from, to}` held
outside that history; once it's White's turn again, it's re-validated
against the real position and either committed (as an ordinary move,
which then asks the agent to reply) or dropped.

**Dev-only test hook:** `window.__game` (the live game state and its
action functions — `tryMove`, `selectSquare`, etc.) is attached in
`App.jsx`, guarded by `import.meta.env.DEV` — dead code in a production
build. It exists so an automated check can drive and inspect the game
directly instead of simulating pixel-perfect clicks/drags.

## Deploying

Static site, any host that serves a Vite build works (Vercel, Netlify,
GitHub Pages, etc.). No server-side code. Once a domain is chosen,
`chess_agent`'s `CHESS_AGENT_ALLOWED_ORIGINS` needs it added (plus
`localhost:5173` for local dev against the live backend) — see that
repo's README.
