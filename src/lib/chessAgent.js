// =============================================================
//  CHESS AGENT CLIENT — talks to the FastAPI backend in the
//  chess_agent repo (a small model trained on Rishabh's own
//  chess.com games, playing "in style" with a shallow search on
//  top). Stateless on the server's side: every request carries the
//  full move list from the starting position, so this module never
//  sends a bare FEN.
//
//  The deployed instance is Render's free tier, which sleeps when
//  idle and can take several seconds to answer a cold request — see
//  `warmUp` and the `waking` distinction callers are expected to
//  surface rather than a single generic spinner.
// =============================================================

const BASE_URL = (import.meta.env.VITE_CHESS_API_URL || "https://chess-agent-space.onrender.com").replace(/\/+$/, "")

// Above this, a pending /move is almost certainly a Render cold start
// rather than ordinary search time (warm requests land in ~1-5s).
export const WAKING_AFTER_MS = 4000

export class ChessAgentError extends Error {
  constructor(message, { status, detail } = {}) {
    super(message)
    this.name = "ChessAgentError"
    this.status = status
    this.detail = detail
  }
}

export function warmUp() {
  fetch(`${BASE_URL}/health`).catch(() => {
    /* best-effort only */
  })
}

// moves: UCI strings played so far, from the starting position.
// Returns { move, san, fenAfter, gameOver, outcome }.
export async function requestAgentMove(moves, { depth = 2, topK = 10, signal } = {}) {
  let res
  try {
    res = await fetch(`${BASE_URL}/move`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ moves, depth, top_k: topK }),
      signal,
    })
  } catch (err) {
    if (err.name === "AbortError") throw err
    throw new ChessAgentError("couldn't reach the agent — it may be waking up or offline", { status: 0 })
  }

  if (!res.ok) {
    let detail = ""
    try {
      detail = (await res.json()).detail ?? ""
    } catch {
      /* non-JSON error body */
    }
    throw new ChessAgentError(detail || `the agent returned an error (${res.status})`, { status: res.status, detail })
  }

  const body = await res.json()
  return {
    move: body.move,
    san: body.san,
    fenAfter: body.fen_after,
    gameOver: body.game_over,
    outcome: body.outcome,
  }
}
