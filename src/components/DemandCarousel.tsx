import { useRef, useState } from "react";
import { arrivedLabel, carouselOrder, HEAT_LABEL, type BoardRow, type Heat, type Match, type Party } from "../lib/liveBoard.ts";

type Book = { parties: Party[]; matches: Match[] } | null;
const FILTERS: (Heat | "all")[] = ["all", "hot", "warm", "cool", "cold"];
const ORDER = ["won", "contract", "intro", "offered", "idea", "blocked"];
const WORD: Record<string, string> = { won: "Won", contract: "In contract", intro: "Introduced", offered: "Offered", idea: "Idea", blocked: "Blocked" };

/** Demand as big, colour-coded cards in a swipeable row. One glance: who, how much, when, matched or not, whose move. */
export function DemandCarousel({ rows, book, today, onDone }: { rows: BoardRow[]; book: Book; today: string; onDone: (r: BoardRow) => void }) {
  const [f, setF] = useState<Heat | "all">("all");
  const track = useRef<HTMLDivElement>(null);
  const all = carouselOrder(rows);
  const shown = f === "all" ? all : all.filter((r) => (r.heat ?? "cold") === f);
  const n = (h: Heat) => all.filter((r) => (r.heat ?? "cold") === h).length;
  const scroll = (dir: number) => track.current?.scrollBy({ left: dir * (track.current.clientWidth * 0.85), behavior: "smooth" });

  return (
    <div className="dc">
      <div className="dc-bar">
        <div className="dc-filters" role="group" aria-label="Filter by heat">
          {FILTERS.map((h) => (
            <button key={h} type="button" className={`dc-chip h-${h}${f === h ? " is-on" : ""}`} onClick={() => setF(h)}>
              {h !== "all" && <span className="dc-dot" aria-hidden />}
              {h === "all" ? `All ${all.length}` : `${HEAT_LABEL[h]} ${n(h)}`}
            </button>
          ))}
        </div>
        <div className="dc-arrows">
          <button type="button" className="dc-arrow" onClick={() => scroll(-1)} aria-label="Previous">‹</button>
          <button type="button" className="dc-arrow" onClick={() => scroll(1)} aria-label="Next">›</button>
        </div>
      </div>
      <div className="dc-track" ref={track}>
        {shown.map((r) => <DemandCard key={r.id} r={r} book={book} today={today} onDone={() => onDone(r)} />)}
      </div>
    </div>
  );
}

function matchesOf(r: BoardRow, book: Book) {
  if (!book || !r.party_id) return [];
  const names = new Map(book.parties.map((p) => [p.id, p.name]));
  return book.matches.filter((m) => m.buyer_id === r.party_id)
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))
    .map((m) => ({ name: names.get(m.supplier_id ?? "") ?? "—", status: m.status }));
}

function DemandCard({ r, book, today, onDone }: { r: BoardRow; book: Book; today: string; onDone: () => void }) {
  const heat = r.heat ?? "cold";
  const ms = matchesOf(r, book);
  const best = ms[0];
  const arrived = arrivedLabel(r.received, today);
  return (
    <article className={`dcard h-${heat}`}>
      <header className="dcard-top">
        <span className="dcard-heat">{HEAT_LABEL[heat]}</span>
        {r.call ? <span className="dcard-call">{r.call}</span> : <span className="dcard-new">{arrived === "Today" || arrived === "Yesterday" ? `New · ${arrived}` : arrived}</span>}
      </header>
      <h3 className="dcard-who">{r.who}</h3>
      <p className="dcard-size">{r.size ?? (r.nodes ? `${r.nodes} nodes` : "Size TBC")}</p>
      <p className="dcard-spec">{r.gpu}</p>
      <p className="dcard-when"><span>Needed</span> {r.rfs ?? "TBC"}</p>
      <div className={`dcard-match${best ? ` ms-${best.status}` : " none"}`}>
        {best ? <><b>{WORD[best.status]}</b> {best.name}{ms.length > 1 && <span className="muted"> +{ms.length - 1} more</span>}</> : <b>No match yet</b>}
      </div>
      <footer className="dcard-foot">
        <span className={`dcard-ball is-${(r.ball ?? "waiting").toLowerCase()}`}>{r.ball === "Kuran" ? "On you" : r.ball === "Them" ? "On them" : "Waiting"}</span>
        <span className="dcard-next">{r.next_step}</span>
      </footer>
      <button type="button" className="dcard-x" onClick={onDone} title="Filled or dead: take it off" aria-label={`Done: ${r.who ?? r.title}`}>×</button>
    </article>
  );
}
