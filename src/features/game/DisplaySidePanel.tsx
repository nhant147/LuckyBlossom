export type DisplayWinnerGroup = {
  roundId: string
  roundNumber: number
  prizeName: string
  winners: { participantId: string; name: string; department: string | null; company: string | null }[]
}

export function DisplaySidePanel({ winnerGroups, visible }: { winnerGroups: DisplayWinnerGroup[]; visible: boolean }) {
  if (!visible) return null

  return <aside className="display-side-panel" aria-label="Danh sách trúng giải">
      <h2 className="display-side-title">DANH SÁCH TRÚNG GIẢI</h2>
      {winnerGroups.length === 0 && <p className="display-side-empty">Chưa có người trúng giải</p>}
      {winnerGroups.map((group) => <section className="display-side-prize" key={group.roundId}>
        <span>QUAY LẦN {group.roundNumber}</span>
        <h2>{group.prizeName}</h2>
        <ol>{group.winners.map((winner) => <li key={winner.participantId}><strong>{winner.name}</strong>{winner.department && <small>{winner.department}</small>}{winner.company && <small>{winner.company}</small>}</li>)}</ol>
      </section>)}
    </aside>
}
