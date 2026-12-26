// Chess.com-style numbered move pairs, newest at the bottom.
export default function MoveList({ sanHistory }) {
  const rows = Array.from({ length: Math.ceil(sanHistory.length / 2) }, (_, i) => ({
    num: i + 1,
    white: sanHistory[i * 2],
    black: sanHistory[i * 2 + 1],
  }))

  return (
    <ol className="move-list">
      {rows.length === 0 && <li className="move-empty">No moves yet.</li>}
      {rows.map((r) => (
        <li key={r.num}>
          <span className="move-num">{r.num}.</span>
          <span className="move-white">{r.white}</span>
          <span className="move-black">{r.black ?? ""}</span>
        </li>
      ))}
    </ol>
  )
}
