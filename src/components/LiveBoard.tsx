import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase, must } from "../lib/supabase.ts";
import { useLoad } from "../lib/useLoad.ts";
import { fmtDate, fmtDateTime } from "../lib/format.ts";
import { BOARD_COLS, capacity, dueLabel, groupBoard, onKuran, type BoardRow, type BoardSection } from "../lib/liveBoard.ts";
import { loadBook, MatchList } from "./Matchmaking.tsx";
import { ErrorBox, Loading } from "./ui.tsx";

async function loadBoard(): Promise<BoardRow[]> {
  return must(await supabase.from("live_board").select(BOARD_COLS).eq("active", true).order("rank").limit(300)) as unknown as BoardRow[];
}

type Tab = BoardSection | "matches";
const TABS: { id: Tab; label: string }[] = [
  { id: "matches", label: "Matches" },
  { id: "deal", label: "Live deals" },
  { id: "requirement", label: "Requirements" },
  { id: "capital", label: "Capital asks" },
  { id: "supply", label: "Supply to place" },
];

/** Front-page board: what is live, what buyers need, and what's on Kuran. One list from every source. */
export default function LiveBoard({ today }: { today: string }) {
  const q = useLoad(loadBoard, "live-board");
  const bookQ = useLoad(loadBook, "book");
  const [tab, setTab] = useState<Tab>("matches");
  const [allMine, setAllMine] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  if (q.error && !q.data) return <ErrorBox error={q.error} onRetry={q.reload} />;
  if (q.loading && !q.data) return <Loading what="Getting the live board…" />;
  const rows = (q.data ?? []).filter((r) => !hidden.has(r.id));
  if (rows.length === 0) return null;

  const asOf = rows.reduce((m, r) => (r.as_of > m ? r.as_of : m), "");
  const mine = onKuran(rows);
  const count = (s: Tab) => (s === "matches" ? bookQ.data?.matches.length ?? 0 : rows.filter((r) => r.section === s).length);
  const cap = capacity(rows);

  const done = async (r: BoardRow) => {
    setHidden((h) => new Set(h).add(r.id));
    const { error } = await supabase.from("live_board").update({ active: false, updated_at: new Date().toISOString() }).eq("id", r.id);
    if (error) setHidden((h) => { const n = new Set(h); n.delete(r.id); return n; });
  };

  return (
    <section className="lb" aria-labelledby="h-lb">
      <div className="today-sec">
        <h2 id="h-lb">Live board</h2>
        <span className="muted small">From CRM, Gmail, Slack and calls · updated {fmtDateTime(asOf)}</span>
      </div>

      <div className="lb-cap" aria-label="Capacity in nodes">
        <div><span className="k">Buyers need · Dec/Jan</span><b>{cap.demandNow}</b><span className="muted">nodes</span></div>
        <div><span className="k">We can place · Dec–Feb</span><b>{cap.supplyNow}</b><span className="muted">nodes</span></div>
        <div><span className="k">Buyers need · Q1–Q2</span><b>{cap.demandQ1}</b><span className="muted">nodes</span></div>
        <div><span className="k">We can place · Q1</span><b>{cap.supplyQ1}</b><span className="muted">nodes</span></div>
        <Link to="/book" className="lb-book">Open the Book →</Link>
      </div>

      {mine.length > 0 && (
        <div className="lb-mine">
          <h3>On you · do these first ({mine.length})</h3>
          <ol>
            {(allMine ? mine : mine.slice(0, 5)).map((r) => {
              const d = dueLabel(r.due, today);
              return (
                <li key={r.id}>
                  {d.text && <span className={`lb-due ${d.tone}`}>{d.tone ? d.text : fmtDate(d.text)}</span>}
                  <strong>{r.title}</strong>
                  <span className="lb-mine-next">{r.next_step}</span>
                </li>
              );
            })}
          </ol>
          {mine.length > 5 && <button type="button" className="link-btn" onClick={() => setAllMine(!allMine)}>{allMine ? "Show top 5" : `Show all ${mine.length}`}</button>}
        </div>
      )}

      <div className="work-tabs" role="tablist" aria-label="Live board">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`work-tab${tab === t.id ? " is-on" : ""}`} onClick={() => setTab(t.id)}>
            {t.label}<span className="work-n">{count(t.id)}</span>
          </button>
        ))}
      </div>

      <div className="lb-panel" role="tabpanel">
        {tab === "matches" ? (
          bookQ.data ? <MatchList matches={bookQ.data.matches} parties={bookQ.data.parties} bookLink /> : bookQ.error ? <ErrorBox error={bookQ.error} onRetry={bookQ.reload} /> : <Loading what="Getting matches…" />
        ) : groupBoard(rows, tab).map((g) => (
          <div key={g.id} className={`lb-group lb-${g.id}`}>
            <h3 className="muted-head">{g.label} · {g.rows.length}</h3>
            <ul className="lb-list">
              {g.rows.map((r) => <Row key={r.id} r={r} today={today} onDone={() => void done(r)} supply={tab === "supply"} />)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Row({ r, today, onDone, supply }: { r: BoardRow; today: string; onDone: () => void; supply: boolean }) {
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
