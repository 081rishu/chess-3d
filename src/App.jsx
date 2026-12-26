import { useEffect, useRef } from "react"
import { Chessboard } from "react-chessboard"
import { useChessGame } from "./lib/useChessGame.js"
import MoveList from "./components/MoveList.jsx"
import PromotionDialog from "./components/PromotionDialog.jsx"

const DARK_SQUARE = "#4a3326"
const LIGHT_SQUARE = "#dcc9a4"

// All the board decoration (selection, legal-move dots, last move,
// check, premove, right-click marks) comes in as one squareStyles
// map — later entries here win where squares overlap.
function squareStylesFor(game) {
  const styles = {}
  const merge = (square, style) => { styles[square] = { ...styles[square], ...style } }

  if (game.lastMove) {
    merge(game.lastMove.from, { backgroundColor: "rgba(251,191,36,0.32)" })
    merge(game.lastMove.to, { backgroundColor: "rgba(251,191,36,0.32)" })
  }
  for (const square of game.highlights) merge(square, { backgroundColor: "rgba(220,38,38,0.55)" })
  for (const target of game.legalTargets) {
    merge(target.square, {
      backgroundImage: target.capture
        ? "radial-gradient(circle, transparent 58%, rgba(15,23,42,0.4) 60%, transparent 68%)"
        : "radial-gradient(circle, rgba(15,23,42,0.35) 19%, transparent 20%)",
    })
  }
  if (game.selected) merge(game.selected, { backgroundColor: "rgba(94,234,212,0.4)" })
  if (game.premove) {
    merge(game.premove.from, { backgroundColor: "rgba(56,189,248,0.4)" })
    merge(game.premove.to, { backgroundColor: "rgba(56,189,248,0.4)" })
  }
  if (game.kingSquare) merge(game.kingSquare, { backgroundColor: "rgba(255,107,107,0.65)" })
  return styles
}

export default function App() {
  const game = useChessGame()

  // Dev-only: lets an automated check read game state directly instead
  // of trying to read it off pixels. Eliminated from production builds.
  useEffect(() => {
    if (import.meta.env.DEV) window.__game = game
  })

  // The browser can fire "contextmenu" (which the board reads as a
  // plain right-click) right on right-mouse-down, before it's known
  // whether the user is about to drag out an arrow from that square.
  // Delay the highlight toggle briefly and skip it if an arrow starts
  // from the same square in the meantime, so drawing an arrow doesn't
  // also leave a highlight behind on its start square.
  const pendingHighlightRef = useRef(new Map())
  const suppressHighlightRef = useRef(new Set())

  function handleSquareRightClick(square) {
    const timer = setTimeout(() => {
      pendingHighlightRef.current.delete(square)
      if (suppressHighlightRef.current.delete(square)) return
      game.toggleHighlight(square)
    }, 300)
    pendingHighlightRef.current.set(square, timer)
  }

  function handleArrowsChange({ arrows }) {
    for (const arrow of arrows) {
      if (pendingHighlightRef.current.has(arrow.startSquare)) suppressHighlightRef.current.add(arrow.startSquare)
    }
  }

  const chessboardOptions = {
    position: game.fen,
    boardOrientation: "white",
    allowDragging: game.status !== "over",
    allowDrawingArrows: true,
    clearArrowsOnPositionChange: true,
    canDragPiece: ({ piece }) => piece.pieceType.startsWith("w"),
    squareStyles: squareStylesFor(game),
    darkSquareStyle: { backgroundColor: DARK_SQUARE },
    lightSquareStyle: { backgroundColor: LIGHT_SQUARE },
    animationDurationInMs: 180,
    onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? game.tryMove(sourceSquare, targetSquare) : false),
    onSquareClick: ({ square }) => game.selectSquare(square),
    onSquareRightClick: ({ square }) => handleSquareRightClick(square),
    onArrowsChange: handleArrowsChange,
  }

  return (
    <div className="app">
      <div className="board-column">
        <div className="board-frame">
          <Chessboard options={chessboardOptions} />
          {game.pendingPromotion && (
            <PromotionDialog onPick={game.resolvePromotion} onCancel={game.cancelPromotion} />
          )}
        </div>
      </div>

      <aside className="sidebar">
        <p className="title">Play chess — Rishabh</p>
        <p className="sub">
          An agent trained on my own chess.com games, not a strong engine — you're White. Drag or click a
          piece to move, queue a premove while the agent thinks, and right-click to mark up the board.
        </p>
        <p className="status" aria-live="polite">{game.statusLine}</p>
        <MoveList sanHistory={game.sanHistory} />
        <div className="actions">
          {game.status === "error" && (
            <button type="button" className="btn btn-accent" onClick={game.retry}>retry</button>
          )}
          <button type="button" className="btn" onClick={game.newGame}>new game</button>
        </div>
      </aside>
    </div>
  )
}
