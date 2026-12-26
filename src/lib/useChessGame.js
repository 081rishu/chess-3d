import { useEffect, useMemo, useRef, useState } from "react"
import { Chess } from "chess.js"
import { ChessAgentError, WAKING_AFTER_MS, requestAgentMove, warmUp } from "./chessAgent.js"

// 40 moves a side is a full, real game; capping it keeps a public,
// unthrottled endpoint from being hit indefinitely by one visitor.
const MAX_PLIES = 80

function localOutcomeText(chess) {
  if (chess.isCheckmate()) return "Checkmate — you win. The agent didn't see that coming."
  if (chess.isStalemate()) return "Stalemate — a draw."
  if (chess.isThreefoldRepetition()) return "Draw by repetition."
  if (chess.isInsufficientMaterial()) return "Draw — not enough material left on either side to mate."
  if (chess.isDraw()) return "Draw."
  return "Game over."
}

function agentOutcomeText(outcome) {
  switch (outcome) {
    case "checkmate": return "Checkmate — the agent gets you. Good game."
    case "stalemate": return "Stalemate — a draw."
    case "insufficient_material": return "Draw — not enough material left on either side to mate."
    case "draw": return "Draw."
    default: return "Game over."
  }
}

// Replays a UCI history onto a fresh chess.js instance — the one
// source of truth, same stateless shape the backend itself works in.
function replay(history) {
  const chess = new Chess()
  const sanHistory = []
  for (const uci of history) {
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    sanHistory.push(move.san)
  }
  return { chess, sanHistory }
}

// You are always White; the agent (trained on Rishabh's own games) is
// always Black. Everything here is derived from `history` — the UCI
// move list from the start.
export function useChessGame() {
  const [history, setHistory] = useState([])
  const [selected, setSelected] = useState(null)
  const [premove, setPremove] = useState(null) // { from, to, promotion? }
  const [pendingPromotion, setPendingPromotion] = useState(null) // { from, to, premove }
  const [highlights, setHighlights] = useState(() => new Set()) // right-click annotated squares
  const [status, setStatus] = useState("playing") // playing | thinking | waking | over | error
  const [message, setMessage] = useState("")
  const controllerRef = useRef(null)
  const wakeTimerRef = useRef(null)
  const premoveHandledForRef = useRef(null)

  useEffect(() => {
    warmUp()
    return () => {
      controllerRef.current?.abort()
      clearTimeout(wakeTimerRef.current)
    }
  }, [])

  const { chess, sanHistory } = useMemo(() => replay(history), [history])
  const fen = chess.fen()
  const turn = chess.turn()
  const inCheck = chess.inCheck()
  const kingSquare = inCheck ? findKingSquare(chess, turn) : null
  const lastUci = history[history.length - 1]
  const lastMove = lastUci ? { from: lastUci.slice(0, 2), to: lastUci.slice(2, 4) } : null

  // Once it's White's move again, try the queued premove against the
  // real, current position — it may no longer be legal.
  useEffect(() => {
    if (!premove) return
    if (status !== "playing" || turn !== "w") return
    if (premoveHandledForRef.current === history) return
    premoveHandledForRef.current = history

    const match = chess.moves({ square: premove.from, verbose: true }).find((m) => m.to === premove.to)
    setPremove(null)
    if (match) {
      commitMove(premove.from, premove.to, match.promotion ? premove.promotion || "q" : undefined)
    } else {
      setMessage("Premove cancelled — that move is no longer legal.")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history, status, turn])

  async function sendToAgent(nextHistory) {
    setStatus("thinking")
    setMessage("")
    const controller = new AbortController()
    controllerRef.current = controller
    wakeTimerRef.current = setTimeout(() => {
      setStatus((s) => (s === "thinking" ? "waking" : s))
    }, WAKING_AFTER_MS)

    try {
      const result = await requestAgentMove(nextHistory, { signal: controller.signal })
      const withAgentMove = [...nextHistory, result.move]
      setHistory(withAgentMove)
      if (result.gameOver) {
        setStatus("over")
        setMessage(agentOutcomeText(result.outcome))
      } else if (withAgentMove.length >= MAX_PLIES) {
        setStatus("over")
        setMessage("That's a long game — let's call it a draw there.")
      } else {
        setStatus("playing")
      }
    } catch (err) {
      if (err.name === "AbortError") return
      setStatus("error")
      setMessage(err instanceof ChessAgentError ? err.message : "Something went wrong talking to the agent.")
    } finally {
      clearTimeout(wakeTimerRef.current)
    }
  }

  function commitMove(from, to, promotion) {
    const uci = from + to + (promotion || "")
    const nextHistory = [...history, uci]
    setSelected(null)
    setMessage("")
    const { chess: afterMove } = replay(nextHistory)
    setHistory(nextHistory)
    if (afterMove.isGameOver()) {
      setStatus("over")
      setMessage(localOutcomeText(afterMove))
    } else if (nextHistory.length >= MAX_PLIES) {
      setStatus("over")
      setMessage("That's a long game — let's call it a draw there.")
    } else {
      sendToAgent(nextHistory)
    }
  }

  // Shared by both drag-and-drop and click-to-move. Returns true if
  // the attempt was accepted (committed now, or queued as a premove).
  function tryMove(from, to) {
    if (from === to) return false
    if (status === "over") return false
    setHighlights(new Set())

    if (turn === "w" && status === "playing") {
      const match = chess.moves({ square: from, verbose: true }).find((m) => m.to === to)
      if (!match) return false
      if (match.promotion) {
        setPendingPromotion({ from, to, premove: false })
        return true
      }
      commitMove(from, to)
      return true
    }

    if (status === "thinking" || status === "waking") {
      const piece = chess.get(from)
      if (!piece || piece.color !== "w") return false
      if (piece.type === "p" && (to[1] === "8" || to[1] === "1")) {
        setPendingPromotion({ from, to, premove: true })
        return true
      }
      setPremove({ from, to })
      return true
    }

    return false
  }

  function resolvePromotion(pieceChar) {
    if (!pendingPromotion) return
    const { from, to, premove: isPremove } = pendingPromotion
    setPendingPromotion(null)
    if (isPremove) setPremove({ from, to, promotion: pieceChar })
    else commitMove(from, to, pieceChar)
  }

  function cancelPromotion() {
    setPendingPromotion(null)
  }

  // Click-to-move: select a square, then a target. Mirrors tryMove's
  // rules but also handles selecting/deselecting/switching pieces.
  function selectSquare(square) {
    if (status === "over") return
    if (premove && square === premove.from) {
      setPremove(null)
      return
    }
    if (!selected) {
      const piece = chess.get(square)
      if (piece?.color === "w") setSelected(square)
      return
    }
    if (square === selected) {
      setSelected(null)
      return
    }
    const moved = tryMove(selected, square)
    if (!moved) {
      const piece = chess.get(square)
      setSelected(piece?.color === "w" ? square : null)
    }
  }

  function toggleHighlight(square) {
    if (premove) {
      setPremove(null)
      return
    }
    setHighlights((prev) => {
      const next = new Set(prev)
      if (next.has(square)) next.delete(square)
      else next.add(square)
      return next
    })
  }

  function newGame() {
    controllerRef.current?.abort()
    clearTimeout(wakeTimerRef.current)
    setHistory([])
    setSelected(null)
    setPremove(null)
    setPendingPromotion(null)
    setHighlights(new Set())
    setStatus("playing")
    setMessage("")
  }

  function retry() {
    sendToAgent(history)
  }

  const legalTargets = selected
    ? chess.moves({ square: selected, verbose: true }).map((m) => ({ square: m.to, capture: !!m.captured }))
    : []
  const statusLine =
    status === "thinking" ? "The agent is thinking…" :
    status === "waking" ? "Waking the agent up — the free server sleeps when idle, this can take a few seconds." :
    status === "error" || status === "over" ? message :
    premove ? `Premove queued: ${premove.from} → ${premove.to}` :
    message || "Your move."

  return {
    fen,
    sanHistory,
    selected,
    legalTargets,
    lastMove,
    kingSquare,
    premove,
    pendingPromotion,
    highlights,
    status,
    statusLine,
    busy: status === "thinking" || status === "waking",
    tryMove,
    selectSquare,
    toggleHighlight,
    resolvePromotion,
    cancelPromotion,
    newGame,
    retry,
  }
}

function findKingSquare(chess, color) {
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.type === "k" && cell.color === color) return cell.square
    }
  }
  return null
}
