import { defaultPieces } from "react-chessboard"

const CHOICES = ["q", "r", "b", "n"]
const LABELS = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" }

// Shown for both an immediate promotion and a queued premove that
// would promote — the user is always White, so the icons are fixed.
export default function PromotionDialog({ onPick, onCancel }) {
  return (
    <div className="promo-overlay" onClick={onCancel}>
      <div className="promo-card" onClick={(e) => e.stopPropagation()}>
        <p className="promo-title">Promote to</p>
        <div className="promo-choices">
          {CHOICES.map((c) => {
            const Icon = defaultPieces["w" + c.toUpperCase()]
            return (
              <button key={c} type="button" className="promo-btn" onClick={() => onPick(c)} aria-label={LABELS[c]}>
                <Icon />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
