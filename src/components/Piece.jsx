import { useEffect, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { graveyardXZ, squareToXZ } from "../lib/pieces.js"

// Abstracted, low-poly pieces — simple primitives per type rather
// than detailed sculptures, matching the "hand-built from boxes and
// cylinders" look of the rest of the scene. White is bone/ivory,
// black is dark walnut, so they read clearly from any angle. Each
// type is a small stack of parts (body + accents) chosen for a
// silhouette that's recognizable at a glance rather than one bare
// primitive per piece.
const WHITE = "#f1ebe0"
const BLACK = "#3a2a1f"

function materialProps(color, { selected, legal, lastMove, check }) {
  const emissive = check ? "#ff6b6b" : selected ? "#5eead4" : legal ? "#5eead4" : lastMove ? "#fbbf24" : "#000000"
  const emissiveIntensity = check || selected ? 0.9 : legal ? 0.5 : lastMove ? 0.4 : 0
  return { color, roughness: 0.55, metalness: 0.05, emissive, emissiveIntensity }
}

// Each part: a primitive geometry (shape + args, same order as the
// matching ...Geometry constructor) plus where to put it. Position is
// absolute height from the piece's base at y=0.
function partsFor(type) {
  switch (type) {
    case "p": // pawn: tapered body, round head
      return [
        { shape: "cone", args: [0.24, 0.42, 10], position: [0, 0.21, 0] },
        { shape: "sphere", args: [0.14, 10, 8], position: [0, 0.46, 0] },
      ]
    case "r": // rook: squat tower with a crenellated top
      return [
        { shape: "box", args: [0.46, 0.58, 0.46], position: [0, 0.29, 0] },
        { shape: "box", args: [0.14, 0.16, 0.14], position: [0.16, 0.66, 0.16] },
        { shape: "box", args: [0.14, 0.16, 0.14], position: [-0.16, 0.66, 0.16] },
        { shape: "box", args: [0.14, 0.16, 0.14], position: [0.16, 0.66, -0.16] },
        { shape: "box", args: [0.14, 0.16, 0.14], position: [-0.16, 0.66, -0.16] },
      ]
    case "b": // bishop: tall taper, collar, pointed tip
      return [
        { shape: "cone", args: [0.22, 0.58, 10], position: [0, 0.29, 0] },
        { shape: "sphere", args: [0.13, 10, 8], position: [0, 0.645, 0] },
        { shape: "cone", args: [0.07, 0.16, 8], position: [0, 0.775, 0] },
      ]
    case "q": {
      // queen: waisted body, crown ball, a ring of spikes on top
      const parts = [
        { shape: "cylinder", args: [0.22, 0.3, 0.6, 12], position: [0, 0.3, 0] },
        { shape: "sphere", args: [0.15, 12, 10], position: [0, 0.66, 0] },
      ]
      for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2
        parts.push({
          shape: "cone",
          args: [0.055, 0.22, 6],
          position: [0.13 * Math.cos(angle), 0.86, 0.13 * Math.sin(angle)],
        })
      }
      return parts
    }
    case "n": // knight: a neck block, a head block set forward of it, a
      // dropped muzzle, and a small ear — reads as a horse's head in profile
      return [
        { shape: "box", args: [0.26, 0.46, 0.24], position: [0, 0.23, 0] },
        { shape: "box", args: [0.22, 0.2, 0.4], position: [0, 0.52, 0.14] },
        { shape: "box", args: [0.14, 0.12, 0.14], position: [0, 0.46, 0.32] },
        { shape: "cone", args: [0.045, 0.16, 4], position: [-0.04, 0.65, -0.03], rotation: [0.2, 0, 0.25] },
      ]
    default: // king: tall body, crown band, cross
      return [
        { shape: "cylinder", args: [0.26, 0.34, 0.7, 12], position: [0, 0.35, 0] },
        { shape: "torus", args: [0.2, 0.035, 8, 16], position: [0, 0.7, 0], rotation: [Math.PI / 2, 0, 0] },
        { shape: "box", args: [0.22, 0.09, 0.09], position: [0, 0.79, 0] },
        { shape: "box", args: [0.09, 0.26, 0.09], position: [0, 0.85, 0] },
      ]
  }
}

function Part({ shape, args, position, rotation, mat }) {
  return (
    <mesh position={position} rotation={rotation} castShadow>
      {shape === "cone" && <coneGeometry args={args} />}
      {shape === "box" && <boxGeometry args={args} />}
      {shape === "cylinder" && <cylinderGeometry args={args} />}
      {shape === "sphere" && <sphereGeometry args={args} />}
      {shape === "torus" && <torusGeometry args={args} />}
      <meshStandardMaterial {...mat} />
    </mesh>
  )
}

export default function Piece({ piece, selected, legal, lastMove, check, onClick }) {
  const groupRef = useRef()
  const mountedRef = useRef(false)
  const color = piece.color === "w" ? WHITE : BLACK
  const mat = materialProps(color, { selected, legal, lastMove, check })

  useEffect(() => {
    if (!groupRef.current || mountedRef.current) return
    const [x, z] = piece.captured ? graveyardXZ(piece.color, piece.captureOrder) : squareToXZ(piece.square)
    groupRef.current.position.set(x, 0, z)
    mountedRef.current = true
  }, [])

  useFrame((_, delta) => {
    if (!groupRef.current) return
    const [tx, tz] = piece.captured ? graveyardXZ(piece.color, piece.captureOrder) : squareToXZ(piece.square)
    const k = Math.min(1, delta * 7)
    groupRef.current.position.x += (tx - groupRef.current.position.x) * k
    groupRef.current.position.z += (tz - groupRef.current.position.z) * k
  })

  return (
    <group ref={groupRef} onClick={onClick}>
      {partsFor(piece.type).map((part, i) => (
        <Part key={i} {...part} mat={mat} />
      ))}
    </group>
  )
}
