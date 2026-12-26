import { OrbitControls } from "@react-three/drei"
import Board from "./Board.jsx"
import Piece from "./Piece.jsx"

const WOOD_TOP = "#8a7158"
const WOOD_DARK = "#5b4a3c"

function Table() {
  return (
    <group>
      <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[10, 0.6, 10]} />
        <meshStandardMaterial color={WOOD_TOP} roughness={0.5} />
      </mesh>
      {[
        [-4.3, -4.3], [4.3, -4.3], [-4.3, 4.3], [4.3, 4.3],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.3, z]} castShadow>
          <boxGeometry args={[0.55, 0.6, 0.55]} />
          <meshStandardMaterial color={WOOD_DARK} roughness={0.7} />
        </mesh>
      ))}
    </group>
  )
}

function Chair({ z }) {
  // Faces the table: the backrest goes on the far side from it.
  const facing = z > 0 ? 1 : -1
  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[3, 0.3, 3]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.75} />
      </mesh>
      <mesh position={[0, 1.3, facing * 1.4]} castShadow>
        <boxGeometry args={[3, 1.6, 0.4]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.75} />
      </mesh>
      {[-1.2, 1.2].flatMap((ox) =>
        [-1.2, 1.2].map((oz) => (
          <mesh key={`${ox}-${oz}`} position={[ox, 0.2, oz]} castShadow>
            <boxGeometry args={[0.35, 0.4, 0.35]} />
            <meshStandardMaterial color={WOOD_DARK} roughness={0.8} />
          </mesh>
        ))
      )}
    </group>
  )
}

// A low-poly seated figure — Rishabh, across the board from the
// viewer — built from the same "boxes and cylinders" primitives as
// everything else here, not a realistic likeness. Sits in the far
// chair (z=-6.4) facing +z, toward the camera/board.
function Figure({ z }) {
  const SKIN = "#d8b48c"
  const SHIRT = "#2f3b4c"
  const HAIR = "#241d18"

  return (
    <group position={[0, 0.7, z]} scale={1.8}>
      {/* hips */}
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.6, 0.4, 0.48]} />
        <meshStandardMaterial color={SHIRT} roughness={0.75} />
      </mesh>
      {/* chest */}
      <mesh position={[0, 0.66, -0.02]} castShadow>
        <boxGeometry args={[0.52, 0.54, 0.34]} />
        <meshStandardMaterial color={SHIRT} roughness={0.7} />
      </mesh>
      {/* neck */}
      <mesh position={[0, 0.98, 0]} castShadow>
        <cylinderGeometry args={[0.095, 0.11, 0.14, 10]} />
        <meshStandardMaterial color={SKIN} roughness={0.6} />
      </mesh>
      {/* head */}
      <mesh position={[0, 1.18, 0]} castShadow>
        <sphereGeometry args={[0.2, 14, 12]} />
        <meshStandardMaterial color={SKIN} roughness={0.6} />
      </mesh>
      {/* hair, a cap over the back/top of the head */}
      <mesh position={[0, 1.27, -0.05]} castShadow>
        <sphereGeometry args={[0.205, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        <meshStandardMaterial color={HAIR} roughness={0.85} />
      </mesh>
      {/* arms, angled forward from the shoulder toward the lap */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.33, 0.58, 0.14]} rotation={[0.9, 0, 0]} castShadow>
          <boxGeometry args={[0.15, 0.5, 0.15]} />
          <meshStandardMaterial color={SHIRT} roughness={0.7} />
        </mesh>
      ))}
      {/* hands, resting in front */}
      {[-1, 1].map((side) => (
        <mesh key={`hand-${side}`} position={[side * 0.33, 0.37, 0.34]} castShadow>
          <boxGeometry args={[0.14, 0.12, 0.16]} />
          <meshStandardMaterial color={SKIN} roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

function Floor() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
      <planeGeometry args={[60, 60]} />
      <meshStandardMaterial color="#1b1410" roughness={0.95} />
    </mesh>
  )
}

export default function Scene({ pieces, selected, legalTargets, lastFrom, lastTo, kingSquare, onSquareClick }) {
  // Table top sits at y=1.2; the board (its own local y=0) rides on
  // top of it, so lift the whole board+pieces group up to meet it.
  const BOARD_Y = 1.25

  return (
    <>
      <color attach="background" args={["#0b0d12"]} />
      <fog attach="fog" args={["#0b0d12", 14, 34]} />

      <ambientLight intensity={0.5} />
      <directionalLight position={[-6, 10, -4]} intensity={0.35} />
      <pointLight position={[0, 7, 0]} intensity={38} color="#ffcf9e" decay={2} castShadow />

      <Floor />
      <Table />
      <Chair z={6.4} />
      <Chair z={-6.4} />
      <Figure z={-6.4} />

      <group position={[0, BOARD_Y, 0]}>
        <Board
          selected={selected}
          legalTargets={legalTargets}
          lastFrom={lastFrom}
          lastTo={lastTo}
          kingSquare={kingSquare}
          onSquareClick={onSquareClick}
        />
        {pieces.map((piece) => (
          <Piece
            key={piece.id}
            piece={piece}
            selected={selected === piece.square}
            legal={legalTargets.includes(piece.square)}
            lastMove={piece.square === lastFrom || piece.square === lastTo}
            check={piece.square === kingSquare}
            onClick={(e) => {
              e.stopPropagation()
              if (!piece.captured) onSquareClick(piece.square)
            }}
          />
        ))}
      </group>

      <OrbitControls
        target={[0, BOARD_Y + 0.4, 0]}
        minDistance={6}
        maxDistance={16}
        minPolarAngle={0.3}
        maxPolarAngle={Math.PI / 2 - 0.05}
        enablePan={false}
      />
    </>
  )
}
