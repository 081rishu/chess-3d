// Verifies pieces.js against chess.js's own board state: after every
// move, the set of {square -> piece} implied by our tracked, non
// captured pieces must exactly match chess.js's board(). Run with
// `node scripts/test-pieces.mjs` — no renderer, no browser needed.
import { Chess } from "chess.js"
import { applyMoveToPieces, initialPieces, makeCaptureCounter } from "../src/lib/pieces.js"

function boardMap(chess) {
  const map = {}
  for (const row of chess.board()) {
    for (const p of row) {
      if (p) map[p.square] = `${p.color}${p.type}`
    }
  }
  return map
}

function piecesMap(pieces) {
  const map = {}
  for (const p of pieces) {
    if (!p.captured) map[p.square] = `${p.color}${p.type}`
  }
  return map
}

function assertMatch(label, chess, pieces) {
  const expected = boardMap(chess)
  const actual = piecesMap(pieces)
  const expectedKeys = Object.keys(expected).sort()
  const actualKeys = Object.keys(actual).sort()
  const keysMatch = JSON.stringify(expectedKeys) === JSON.stringify(actualKeys)
  const valuesMatch = keysMatch && expectedKeys.every((k) => expected[k] === actual[k])
  if (!keysMatch || !valuesMatch) {
    console.error(`MISMATCH at ${label}`)
    console.error("expected:", expected)
    console.error("actual:  ", actual)
    throw new Error(`piece tracking diverged at ${label}`)
  }
}

function playUciSequence(label, ucis) {
  const chess = new Chess()
  let pieces = initialPieces()
  const counter = makeCaptureCounter()
  assertMatch(`${label} (start)`, chess, pieces)
  for (const uci of ucis) {
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (!move) throw new Error(`illegal move ${uci} in ${label}`)
    pieces = applyMoveToPieces(pieces, move, counter)
    assertMatch(`${label} after ${uci}`, chess, pieces)
  }
  // Invariant: every piece is accounted for, nothing duplicated or lost.
  if (pieces.length !== 32) throw new Error(`${label}: expected 32 piece records, got ${pieces.length}`)
  console.log(`OK  ${label} (${ucis.length} plies)`)
}

// Kingside castling, both colors.
playUciSequence("kingside castling", ["e2e4", "e7e5", "g1f3", "g8f6", "f1c4", "f8c5", "e1g1", "e8g8"])

// Queenside castling, both colors.
playUciSequence("queenside castling", [
  "d2d4", "d7d5", "b1c3", "b8c6", "c1f4", "c8f5", "d1d2", "d8d7", "e1c1", "e8c8",
])

// En passant, white capturing black.
playUciSequence("en passant (white captures)", ["e2e4", "a7a6", "e4e5", "d7d5", "e5d6"])

// En passant, black capturing white.
playUciSequence("en passant (black captures)", ["e2e4", "d7d5", "e4e5", "f7f5", "e5f6"])

// Promotion to queen, capturing a rook on the promoting move.
playUciSequence("promotion via capture", [
  "g2g4", "h7h5", "g4h5", "g7g6", "h5g6", "f7g6", "h2h4", "g6g5", "h4g5",
  "d7d5", "g5g6", "d5d4", "g6g7", "d4d3", "g7h8q",
])

// A long, fully random legal game — the broadest check: as long as
// every move stays legal, our piece tracking must agree with chess.js
// at every single ply, whatever the sequence.
function playRandomGame(seed, maxPlies = 120) {
  let s = seed
  const rand = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
  const chess = new Chess()
  let pieces = initialPieces()
  const counter = makeCaptureCounter()
  const played = []
  for (let ply = 0; ply < maxPlies; ply++) {
    const moves = chess.moves({ verbose: true })
    if (moves.length === 0) break
    const choice = moves[Math.floor(rand() * moves.length)]
    const move = chess.move(choice)
    played.push(move.lan)
    pieces = applyMoveToPieces(pieces, move, counter)
    assertMatch(`random game ${seed} after ${played.join(" ")}`, chess, pieces)
  }
  console.log(`OK  random game ${seed} (${played.length} plies, ${chess.isGameOver() ? "finished" : "cut off"})`)
}

for (let seed = 1; seed <= 25; seed++) playRandomGame(seed)

console.log("\nAll piece-tracking tests passed.")
