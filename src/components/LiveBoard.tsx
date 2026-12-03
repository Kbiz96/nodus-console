import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase, must } from "../lib/supabase.ts";
import { useLoad } from "../lib/useLoad.ts";
import { fmtDate, fmtDateTime } from "../lib/format.ts";
import {
  arrivedLabel, BOARD_COLS, capacity, dueLabel, groupBoard, onKuran, requirementsByDay,
  type BoardRow, type BoardSection, type Match, type Party,
} from "../lib/liveBoard.ts";
import { loadBook, MatchList } from "./Matchmaking.tsx";
import { DemandCarousel } from "./DemandCarousel.tsx";
import { ErrorBox, Loading } from "./ui.tsx";

export async function loadBoard(): Promise<BoardRow[]> {
  return must(await supabase.from("live_board").select(BOARD_COLS).eq("active", true).order("rank").limit(400)) as unknown as BoardRow[];
}

/** Take a row off the board (active = false). Returns false if the write failed. */
export async function boardDone(id: string): Promise<boolean> {
  const { error } = await supabase.from("live_board").update({ active: false, updated_at: new Date().toISOString() }).eq("id", id);
  return !error;
}

type Tab = Exclude<BoardSection, "deal" | "requirement"> | "matches";
const TABS: { id: Tab; label: string }[] = [
  { id: "matches", label: "Matches" },
  { id: "supply", label: "Supply to place" },
  { id: "capital", label: "Capital asks" },
];

type Book = { parties: Party[]; matches: Match[] } | null;

/** Front page: demand first. What buyers have asked for, newest in first; then what's on Kuran; then matches and supply. */
export default function LiveBoard({ today }: { today: string }) {
  const q = useLoad(loadBoard, "live-board");
  const bookQ = useLoad(loadBook, "book");
  const [tab, setTab] = useState<Tab>("matches");
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  if (q.error && !q.data) return <ErrorBox error={q.error} onRetry={q.reload} />;
  if (q.loading && !q.data) return <Loading what="Getting the desk…" />;
  const rows = (q.data ?? []).filter((r) => !hidden.has(r.id));
  if (rows.length === 0) return null;

  const done = async (r: BoardRow) => {
    setHidden((h) => new Set(h).add(r.id));
    if (!(await boardDone(r.id))) setHidden((h) => { const n = new Set(h); n.delete(r.id); return n; });
  };
  const asOf = rows.reduce((m, r) => (r.as_of > m ? r.as_of : m), "");
  const mine = onKuran(rows);
  const cap = capacity(rows);
  const days = requirementsByDay(rows, today);
  const open = rows.filter((r) => r.section === "requirement" && r.bucket !== "closed");
  const fresh = open.filter((r) => r.received != null && r.received >= weekAgo(today)).length;
  const book: Book = bookQ.data ?? null;
  const count = (t: Tab) => (t === "matches" ? book?.matches.length ?? 0 : rows.filter((r) => r.section === t).length);

  return (
    <section className="lb" aria-labelledby="h-demand">
      <div className="today-sec">
        <h2 id="h-demand">Demand on the desk</h2>
        <span className="desk-acts">
          <span className="muted small">{open.length} open · {fresh} new this week · {fmtDateTime(asOf)}</span>
          <Link to="/live" className="btn">Live deals →</Link>
          <Link to="/book" className="btn">Book →</Link>
        </span>
      </div>

      <DemandCarousel rows={rows} book={book} today={today} onDone={(r) => void done(r)} />

      {mine.length > 0 && (
        <div className="lb-mine-wrap">
          <h3 className="muted-head">On you · next 3</h3>
          <ul className="lb-mine-3">
            {mine.slice(0, 3).map((r) => (
              <li key={r.id}><strong>{r.section === "requirement" ? r.who ?? r.title : r.title}</strong><span>{r.next_step}</span></li>
            ))}
          </ul>
        </div>
      )}

      <details className="home-more">
        <summary><span>Matches, supply and capacity</span><span className="muted small">{count("matches")} matches · {count("supply")} supply lots</span></summary>
        <div className="home-more-body lb">
          <div className="lb-cap" aria-label="Capacity in nodes">
            <div><span className="k">Buyers need · Dec/Jan</span><b>{cap.demandNow}</b><span className="muted">nodes</span></div>
            <div><span className="k">We can place · Dec–Feb</span><b>{cap.supplyNow}</b><span className="muted">nodes</span></div>
            <div><span className="k">Buyers need · Q1–Q2</span><b>{cap.demandQ1}</b><span className="muted">nodes</span></div>
            <div><span className="k">We can place · Q1</span><b>{cap.supplyQ1}</b><span className="muted">nodes</span></div>
          </div>
          <div className="work-tabs" role="tablist" aria-label="Matching and supply">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`work-tab${tab === t.id ? " is-on" : ""}`} onClick={() => setTab(t.id)}>
                {t.label}<span className="work-n">{count(t.id)}</span>
              </button>
            ))}
          </div>
          <div className="lb-panel" role="tabpanel">
            {tab === "matches" ? (
              book ? <MatchList matches={book.matches} parties={book.parties} bookLink /> : bookQ.error ? <ErrorBox error={bookQ.error} onRetry={bookQ.reload} /> : <Loading what="Getting matches…" />
            ) : groupBoard(rows, tab).map((g) => (
              <div key={g.id} className={`lb-group lb-${g.id}`}>
                <h3 className="muted-head">{g.label} · {g.rows.length}</h3>
                <ul className="lb-list">
                  {g.rows.map((r) => <BoardCard key={r.id} r={r} today={today} onDone={() => void done(r)} supply={tab === "supply"} />)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </details>

      <details className="home-more">
        <summary><span>All demand as a list, by date</span><span className="muted small">{open.length} open</span></summary>
        <div className="home-more-body rq">
          {days.map((g) => (
            <div key={g.id} className={`rq-day rq-${g.id}`}>
              <h3 className="rq-dayhead"><span>{g.label}</span><span className="muted">{g.rows.length}</span></h3>
              <ul className="rq-list">
                {g.rows.map((r) => <ReqRow key={r.id} r={r} today={today} book={book} onDone={() => void done(r)} />)}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}

function weekAgo(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7);
  return d.toISOString().slice(0, 10);
}

const ORDER = ["won", "contract", "intro", "offered", "idea", "blocked"];
const STATUS_WORD: Record<string, string> = { won: "won", contract: "in contract", intro: "introduced", offered: "offered", idea: "idea", blocked: "blocked" };

/** Who we've matched this buyer with, furthest along first. */
function matchesOf(r: BoardRow, book: Book): { name: string; status: string }[] {
  if (!book || !r.party_id) return [];
  const names = new Map(book.parties.map((p) => [p.id, p.name]));
  return book.matches
    .filter((m) => m.buyer_id === r.party_id)
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status))
    .map((m) => ({ name: names.get(m.supplier_id ?? "") ?? "—", status: m.status }));
}

function ReqRow({ r, today, book, onDone }: { r: BoardRow; today: string; book: Book; onDone: () => void }) {
  const ms = matchesOf(r, book);
  const arrived = arrivedLabel(r.received, today);
  const closed = r.bucket === "closed";
  return (
    <li className={`rq-row${closed ? " is-closed" : ""}`}>
      <div className="rq-when">
        <span className={`rq-arrived${arrived === "Today" ? " is-today" : ""}`}>{arrived}</span>
        {r.channel && <span className="rq-chan">{r.channel}</span>}
      </div>
      <div className="rq-main">
        <p className="rq-who">{r.who}</p>
        <p className="rq-title">{r.title}{r.nodes ? <span className="rq-nodes">{r.nodes} nodes</span> : null}</p>
        {r.what && <p className="rq-what">{r.what}</p>}
        {r.status && <p className="rq-status">{r.status}</p>}
        {!closed && (
          <div className="rq-matches">
            {ms.length === 0
              ? <span className="rq-nomatch">No match yet</span>
              : ms.map((m, i) => <span key={i} className={`rq-match ms-${m.status}`}>{m.name} · {STATUS_WORD[m.status] ?? m.status}</span>)}
          </div>
        )}
        {r.next_step && !closed && (
          <p className="mm-next">
            <span className={`lb-ball is-${(r.ball ?? "waiting").toLowerCase()}`}>{r.ball === "Kuran" ? "On you" : r.ball === "Them" ? "On them" : "Waiting"}</span>
            {r.next_step}
          </p>
        )}
      </div>
      <button type="button" className="lb-done rq-done" onClick={onDone} title="Filled, dead or no longer live: take it off">Done</button>
    </li>
  );
}

/** A card for deals, supply and capital rows. */
export function BoardCard({ r, today, onDone, supply = false }: { r: BoardRow; today: string; onDone: () => void; supply?: boolean }) {
  const d = dueLabel(r.due, today);
  return (
    <li className={`lb-row${d.tone === "late" ? " is-late" : ""}`}>
      <div className="lb-main">
        <p className="lb-title">
          {r.deal_id ? <Link to={`/deals?id=${r.deal_id}`}>{r.title}</Link> : r.title}
          {r.protected && <span className="lb-tag ok" title="NCNDA and fee protection in place">Protected</span>}
        </p>
        {r.who && <p className="lb-who">{r.who}</p>}
        {r.what && <p className="lb-what">{r.what}</p>}
        {r.status && <p className="lb-status">{r.status}</p>}
        {!supply && r.next_step && <p className="lb-next"><span>Next</span> {r.next_step}</p>}
      </div>
      <div className="lb-side">
        {r.ball && <span className={`lb-ball is-${r.ball.toLowerCase()}`}>{r.ball === "Kuran" ? "On you" : r.ball === "Them" ? "On them" : "Waiting"}</span>}
        {d.text && <span className={`lb-due ${d.tone}`}>{d.tone ? d.text : fmtDate(d.text)}</span>}
        <button type="button" className="lb-done" onClick={onDone} title="Done or no longer live: take it off the board">Done</button>
      </div>
    </li>
  );
}
