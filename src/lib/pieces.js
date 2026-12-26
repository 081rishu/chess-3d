// =============================================================
//  PIECE TRACKING — chess.js tracks board state, not piece identity
//  across moves. For a 3D scene we need the latter: the same mesh
//  has to slide from its old square to its new one rather than
//  disappearing and reappearing. This module is the pure, framework
//  free translation from a chess.js move list to "where is piece X
//  now, and is it captured".
//
//  Every function here is plain data in, plain data out — exercised
//  directly by scripts/test-pieces.mjs with no renderer involved,
//  since this is the part most likely to have an off-by-one.
// =============================================================

const FILES = "abcdefgh"
const BACK_RANK = { a: "r", b: "n", c: "b", d: "q", e: "k", f: "b", g: "n", h: "r" }

export function initialPieces() {
  const pieces = []
  for (const file of FILES) {
    pieces.push({ id: `w-${BACK_RANK[file]}-${file}`, type: BACK_RANK[file], color: "w", square: `${file}1`, captured: false, captureOrder: -1 })
    pieces.push({ id: `w-p-${file}`, type: "p", color: "w", square: `${file}2`, captured: false, captureOrder: -1 })
    pieces.push({ id: `b-${BACK_RANK[file]}-${file}`, type: BACK_RANK[file], color: "b", square: `${file}8`, captured: false, captureOrder: -1 })
    pieces.push({ id: `b-p-${file}`, type: "p", color: "b", square: `${file}7`, captured: false, captureOrder: -1 })
  }
  return pieces
}

// `move` is a chess.js Move object (has from/to/flags/promotion/color).
// Returns a new array; never mutates its input.
export function applyMoveToPieces(pieces, move, captureCounter) {
  const next = pieces.map((p) => ({ ...p }))
  const mover = next.find((p) => !p.captured && p.square === move.from)
  if (!mover) return next // defensive: should never happen with a legal move

  if (move.flags.includes("e")) {
    // En passant: the captured pawn is not on `to` — it's on `to`'s file,
    // `from`'s rank (the square the capturing pawn skipped past).
    const capturedSquare = move.to[0] + move.from[1]
    const captured = next.find((p) => !p.captured && p.square === capturedSquare)
    if (captured) {
      captured.captured = true
      captured.captureOrder = captureCounter.next()
    }
  } else {
    const occupant = next.find((p) => !p.captured && p.square === move.to && p.id !== mover.id)
    if (occupant) {
      occupant.captured = true
      occupant.captureOrder = captureCounter.next()
    }
  }

  mover.square = move.to
  if (move.promotion) mover.type = move.promotion

  if (move.flags.includes("k") || move.flags.includes("q")) {
    const rank = move.from[1]
    const kingside = move.flags.includes("k")
    const rookFrom = (kingside ? "h" : "a") + rank
    const rookTo = (kingside ? "f" : "d") + rank
    const rook = next.find((p) => !p.captured && p.square === rookFrom)
    if (rook) rook.square = rookTo
  }

  return next
}

// A counter object so applyMoveToPieces can number captures in order
// without the caller having to thread an index through every call.
export function makeCaptureCounter() {
  let n = 0
  return { next: () => n++ }
}

// Replays a full UCI history onto chess.js, returning the live Chess
// instance, its SAN move list, and the piece list — one pass, one
// source of truth (the history array itself).
export function replay(ChessCtor, history) {
  const chess = new ChessCtor()
  const sanHistory = []
  let pieces = initialPieces()
  const counter = makeCaptureCounter()
  for (const uci of history) {
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    sanHistory.push(move.san)
    pieces = applyMoveToPieces(pieces, move, counter)
  }
  return { chess, sanHistory, pieces }
}

// World space: file a..h -> x -3.5..3.5, rank 1..8 -> z +3.5..-3.5 so
// White's back rank sits nearest the white chair (+z) — see Scene.jsx.
export function squareToXZ(square) {
  const file = FILES.indexOf(square[0])
  const rank = Number(square[1])
  return [-3.5 + file, 4.5 - rank]
}

// Captured pieces step off to a holding row beside the board, ordered
// by capture so the row reads left to right as the game goes on.
export function graveyardXZ(color, captureOrder) {
  const x = color === "w" ? 6.2 : -6.2
  const row = Math.floor(captureOrder / 8)
  const col = captureOrder % 8
  return [x + row * 1.1, -4 + col * 1.0]
}
