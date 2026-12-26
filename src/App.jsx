import { Suspense, useEffect } from "react"
import { Canvas } from "@react-three/fiber"
import Scene from "./components/Scene.jsx"
import { useChessGame } from "./lib/useChessGame.js"

export default function App() {
  const game = useChessGame()

  // Dev-only: lets an automated check read game state directly instead
  // of trying to read it off pixels. Eliminated from production builds.
  useEffect(() => {
    if (import.meta.env.DEV) window.__game = game
  })

  return (
    <div className="app">
      <Canvas
        shadows
        camera={{ position: [0, 9, 11.5], fov: 45 }}
        onCreated={(state) => {
          // Dev-only hook so an automated check can compute exact
          // screen coordinates for a world position via the real
          // camera, instead of a human guessing pixels on a 3D scene.
          // Dead-code-eliminated from production builds.
          if (import.meta.env.DEV) window.__r3f = state
        }}
      >
        <Suspense fallback={null}>
          <Scene
            pieces={game.pieces}
            selected={game.selected}
            legalTargets={game.legalTargets}
            lastFrom={game.lastFrom}
            lastTo={game.lastTo}
            kingSquare={game.kingSquare}
            onSquareClick={game.selectSquare}
          />
        </Suspense>
      </Canvas>

      <div className="hud">
        <div className="hud-card">
          <p className="hud-title">Play chess — Rishabh</p>
          <p className="hud-sub">
            An agent trained on my own chess.com games, not a strong engine — you're White, drag the
            view around with your mouse, click a piece then a glowing square to move.
          </p>
          <p className="hud-status" aria-live="polite">{game.statusLine}</p>
          {game.sanHistory.length > 0 && (
            <ol className="hud-moves">
              {Array.from({ length: Math.ceil(game.sanHistory.length / 2) }, (_, i) => (
                <li key={i}>
                  <span className="hud-move-num">{i + 1}.</span>
                  <span className="hud-move-white">{game.sanHistory[i * 2]}</span>
                  <span className="hud-move-black">{game.sanHistory[i * 2 + 1] ?? ""}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="hud-actions">
            {game.status === "error" && (
              <button type="button" className="hud-btn hud-btn-accent" onClick={game.retry}>retry</button>
            )}
            <button type="button" className="hud-btn" onClick={game.newGame}>new game</button>
          </div>
        </div>
      </div>
    </div>
  )
}
