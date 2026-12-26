# chess-3d

A full-screen, real 3D chess table — play against an agent trained on
Rishabh's own chess.com games. Built as a standalone app, separate
from the portfolio site, so the portfolio's bundle stays light and
this can be as heavy as a real 3D scene needs to be.

Two chairs, a table, an 8×8 board, and a full set of simple, abstracted
pieces (boxes/cones/cylinders, not detailed sculptures) that actually
slide, capture and promote as the game is played. You're White; click
a piece then a glowing legal square to move it. Drag to orbit the
camera around the table, scroll to zoom.

Built with **React + Vite + three.js + @react-three/fiber + @react-three/drei + chess.js**.

---

## Commands

```bash
npm install     # once
npm run dev     # local dev server at http://localhost:5173
npm run build   # production build into dist/
npm run preview # serve the production build locally
```

## Backend

Talks to the same `chess_agent` FastAPI backend as the portfolio's
earlier inline version (see that repo). Stateless: this app owns all
game state and sends the full move list with every request.

`VITE_CHESS_API_URL` — see `.env.example`. Defaults to the deployed
Render instance; override locally to point at a local
`uvicorn chess_agent.api.main:app --reload`.

The Render free tier sleeps when idle. `src/lib/chessAgent.js` pings
`/health` on mount to warm it up, and `useChessGame` (see below)
distinguishes a "waking up" status from ordinary "thinking" once a
request runs past `WAKING_AFTER_MS` (4s).

There's no backend rate limiting yet — a 40-move-per-side cap
(`MAX_PLIES` in `src/lib/useChessGame.js`) is this app's only
mitigation against a public, unauthenticated endpoint.

## How it's put together

```
src/
  App.jsx                 <Canvas> + the HUD overlay (status, move list, buttons)
  index.css               HUD styling
  lib/
    chessAgent.js          fetch wrapper for the chess_agent API
    pieces.js              pure chess.js-move -> piece-position translation
                          (identity tracking across moves: captures,
                          en passant, castling, promotion) — see
                          scripts/test-pieces.mjs
    useChessGame.js        the game: history, selection, legal moves,
                          status, talks to chessAgent.js
  components/
    Scene.jsx              table, chairs, floor, lighting, camera/OrbitControls
    Board.jsx               the 64 clickable squares
    Piece.jsx               one piece: shape per type, lerp-animates
                          toward its current square every frame
scripts/
  test-pieces.mjs          `node scripts/test-pieces.mjs` — verifies
                          pieces.js against chess.js's own board state
                          after every move, across castling (both
                          sides), en passant (both directions), a
                          capture-promotion, and 25 fully random
                          120-ply games. No browser needed.
```

**Why pieces.js exists:** chess.js tracks board state, not piece
*identity* — it can tell you what's on e4, not "which specific pawn
that used to be on e2 this is", which is exactly what a 3D scene needs
so the right mesh slides rather than pieces teleporting. Every chess
rule with an identity wrinkle (en passant's captured pawn isn't on the
destination square, castling moves two pieces, promotion changes a
piece's type mid-game) lives here, in plain data, so it can be tested
without a renderer.

**Dev-only test hooks:** `window.__r3f` (the live R3F state, including
the real camera) and `window.__game` (the live game state) are
attached in `App.jsx`, each guarded by `import.meta.env.DEV` — dead
code in a production build. They exist so an automated check can
compute exact screen coordinates for a world position via the actual
camera and read game state directly, rather than trying to read either
off rendered pixels.

## Deploying

Static site, any host that serves a Vite build works (Vercel, Netlify,
GitHub Pages, etc.). No server-side code. Once a domain is chosen,
`chess_agent`'s `CHESS_AGENT_ALLOWED_ORIGINS` needs it added (plus
`localhost:5173` for local dev against the live backend) — see that
repo's README.
