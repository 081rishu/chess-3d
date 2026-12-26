import { useMemo } from "react"

const FILES = "abcdefgh"

// 64 clickable squares. A piece sitting on a square carries the same
// onClick (see Piece.jsx), so clicking the piece or the bare square
// underneath it both resolve to the same move.
export default function Board({ selected, legalTargets, lastFrom, lastTo, kingSquare, onSquareClick }) {
  const squares = useMemo(() => {
    const out = []
    for (let rank = 1; rank <= 8; rank++) {
      for (let fileIdx = 0; fileIdx < 8; fileIdx++) {
        const square = FILES[fileIdx] + rank
        const dark = (fileIdx + rank) % 2 === 1
        out.push({ square, x: -3.5 + fileIdx, z: 4.5 - rank, dark })
      }
    }
    return out
  }, [])

  return (
    <group>
      {/* The board slab itself, a little proud of the table top. Its top
          face sits flush with the squares' underside so it reads as a
          frame around the checkerboard rather than covering it. */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[8.3, 0.06, 8.3]} />
        <meshStandardMaterial color="#2a1d14" roughness={0.6} />
      </mesh>
      {squares.map(({ square, x, z, dark }) => {
        const isSelected = selected === square
        const isLegal = legalTargets.includes(square)
        const isLast = square === lastFrom || square === lastTo
        const isCheck = square === kingSquare
        const emissive = isCheck ? "#ff6b6b" : isSelected ? "#5eead4" : isLegal ? "#5eead4" : isLast ? "#fbbf24" : "#000000"
        const emissiveIntensity = isCheck || isSelected ? 0.7 : isLegal ? 0.4 : isLast ? 0.3 : 0
        return (
          <mesh
            key={square}
            position={[x, 0, z]}
            receiveShadow
            onClick={(e) => {
              e.stopPropagation()
              onSquareClick(square)
            }}
          >
            <boxGeometry args={[0.98, 0.04, 0.98]} />
            <meshStandardMaterial
              color={dark ? "#4a3326" : "#dcc9a4"}
              roughness={0.5}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity}
            />
          </mesh>
        )
      })}
    </group>
  )
}
