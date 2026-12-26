import { useEffect, useMemo, useRef, useState } from "react"
import { Chess } from "chess.js"
import { ChessAgentError, WAKING_AFTER_MS, requestAgentMove, warmUp } from "./chessAgent.js"
import { replay } from "./pieces.js"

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

// You are always White; the agent (trained on Rishabh's own games)
// is always Black. Everything here is derived from `history` — the
// UCI move list from the start — the same stateless shape the
// backend itself works in.
export function useChessGame() {
  const [history, setHistory] = useState([])
  const [selected, setSelected] = useState(null)
  const [status, setStatus] = useState("playing") // playing | thinking | waking | over | error
  const [message, setMessage] = useState("")
  const controllerRef = useRef(null)
  const wakeTimerRef = useRef(null)

  useEffect(() => {
    warmUp()
    return () => {
      controllerRef.current?.abort()
      clearTimeout(wakeTimerRef.current)
    }
  }, [])

  const { chess, sanHistory, pieces } = useMemo(() => replay(Chess, history), [history])

  const legalTargets = useMemo(
    () => (selected ? chess.moves({ square: selected, verbose: true }).map((m) => m.to) : []),
    [chess, selected]
  )

  const lastUci = history[history.length - 1]
  const inCheck = chess.inCheck()
  const kingSquare = inCheck
    ? pieces.find((p) => !p.captured && p.type === "k" && p.color === chess.turn())?.square
    : null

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

  // Called by the 3D scene once a click resolves to a chosen move.
  function selectSquare(square) {
    if (status === "thinking" || status === "waking" || status === "over") return
    const piece = chess.get(square)

    if (!selected) {
      if (piece?.color === "w") setSelected(square)
      return
    }
    if (square === selected) {
      setSelected(null)
      return
    }
    if (legalTargets.includes(square)) {
      const needsPromotion = chess.moves({ square: selected, verbose: true }).some((m) => m.to === square && m.promotion)
      const uci = selected + square + (needsPromotion ? "q" : "")
      const nextHistory = [...history, uci]
      setSelected(null)
      setMessage("")

      const { chess: afterMove } = replay(Chess, nextHistory)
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
      return
    }
    setSelected(piece?.color === "w" ? square : null)
  }

  function newGame() {
    controllerRef.current?.abort()
    clearTimeout(wakeTimerRef.current)
    setHistory([])
    setSelected(null)
    setStatus("playing")
    setMessage("")
  }

  function retry() {
    sendToAgent(history)
  }

  const busy = status === "thinking" || status === "waking"
  const statusLine =
    status === "thinking" ? "The agent is thinking…" :
    status === "waking" ? "Waking the agent up — the free server sleeps when idle, this can take a few seconds." :
    status === "error" || status === "over" ? message :
    chess.turn() === "w" ? "Your move." : "…"

  return {
    pieces,
    sanHistory,
    selected,
    legalTargets,
    lastFrom: lastUci?.slice(0, 2),
    lastTo: lastUci?.slice(2, 4),
    kingSquare,
    status,
    statusLine,
    busy,
    selectSquare,
    newGame,
    retry,
  }
}
