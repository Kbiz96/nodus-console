import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLoad } from "../lib/useLoad.ts";
import { ukToday } from "../lib/crm.ts";
import { daysSince, matchesFor, STATE_LABEL, type Match, type Party, type PartySide, type PartyState } from "../lib/liveBoard.ts";
import { loadBook, MatchList } from "../components/Matchmaking.tsx";
import { ErrorBox, Loading, useTitle } from "../components/ui.tsx";

const SIDES: { id: PartySide | "matches"; label: string; hint: string }[] = [
  { id: "matches", label: "Matches", hint: "Who we are pairing with whom, furthest along first." },
  { id: "offtaker", label: "Offtakers", hint: "Buyers of compute and colo: what each one needs." },
  { id: "operator", label: "Operators", hint: "Who has capacity: what each one can deliver, and their NodusX listings." },
  { id: "broker", label: "Brokers", hint: "Intermediaries bringing demand or supply. Use the route closest to the operator." },
];
const STATES: PartyState[] = ["live", "in_contact", "prospect", "cold"];

/** The Book: one page for every offtaker, operator and broker in play, and the matches between them. */
export default function Book() {
  useTitle("Book");
  const today = ukToday(new Date());
  const q = useLoad(loadBook, "book");
  const [side, setSide] = useState<PartySide | "matches">("matches");
  const [state, setState] = useState<PartyState | "all">("all");
  const [text, setText] = useState("");

  const parties = q.data?.parties ?? [];
  const matches = q.data?.matches ?? [];
  const shown = useMemo(() => {
    const t = text.trim().toLowerCase();
    return parties
      .filter((p) => p.side === side)
      .filter((p) => state === "all" || p.state === state)
      .filter((p) => !t || `${p.name} ${p.people ?? ""} ${p.summary ?? ""} ${p.listings ?? ""}`.toLowerCase().includes(t))
      .sort((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state) || a.rank - b.rank);
  }, [parties, side, state, text]);

  if (q.error && !q.data) return <ErrorBox error={q.error} onRetry={q.reload} />;
  if (q.loading && !q.data) return <Loading what="Opening the Book…" />;

  const count = (s: PartySide) => parties.filter((p) => p.side === s).length;
  const hint = SIDES.find((s) => s.id === side)?.hint;

  return (
    <div className="book">
      <header className="book-head">
        <h1>The Book</h1>
        <p className="muted">Every buyer, operator and broker in play, and what we are matching. Live first.</p>
      </header>

      <div className="work-tabs" role="tablist" aria-label="Book">
        {SIDES.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={side === s.id} className={`work-tab${side === s.id ? " is-on" : ""}`} onClick={() => setSide(s.id)}>
            {s.label}<span className="work-n">{s.id === "matches" ? matches.length : count(s.id)}</span>
          </button>
        ))}
      </div>
      <p className="muted small book-hint">{hint}</p>

      {side === "matches" ? (
        <MatchList matches={matches} parties={parties} />
      ) : (
        <>
          <div className="book-filters">
            <button type="button" className={`chip${state === "all" ? " is-on" : ""}`} onClick={() => setState("all")}>All</button>
            {STATES.map((s) => {
              const n = parties.filter((p) => p.side === side && p.state === s).length;
              return n > 0 && (
                <button key={s} type="button" className={`chip st-${s}${state === s ? " is-on" : ""}`} onClick={() => setState(s)}>
                  <span className="st-dot" aria-hidden />{STATE_LABEL[s]} {n}
                </button>
              );
            })}
            <input className="book-search" type="search" placeholder="Search name, need, listing…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search the Book" />
          </div>
          <ul className="book-grid">
            {shown.map((p) => <PartyCard key={p.id} p={p} today={today} ms={matchesFor(p.id, matches)} parties={parties} />)}
          </ul>
          {shown.length === 0 && <p className="muted">Nothing here.</p>}
        </>
      )}
    </div>
  );
}

function PartyCard({ p, today, ms, parties }: { p: Party; today: string; ms: Match[]; parties: Party[] }) {
  const ago = daysSince(p.last_touch, today);
  const stale = ago != null && ago > 7 && p.state !== "cold";
  const label = p.side === "offtaker" ? "Needs" : p.side === "operator" ? "Has" : "Brings";
  return (
    <li className={`book-card st-${p.state}`}>
      <div className="book-top">
        <span className="st-dot" aria-hidden />
        <h2 className="book-name">{p.deal_id ? <Link to={`/deals?id=${p.deal_id}`}>{p.name}</Link> : p.name}</h2>
        <span className="book-state">{STATE_LABEL[p.state]}</span>
      </div>
      {p.people && <p className="book-people">{p.people}{p.channel ? ` · ${p.channel}` : ""}</p>}
      {p.summary && <p className="book-sum"><b>{label}</b> {p.summary}</p>}
      <div className="book-chips">
        {p.listings && p.listings.split(",").map((l) => <span key={l} className="lb-tag">{l.trim()}</span>)}
        {p.gate && <span className={`book-gate${/protected/i.test(p.gate) ? " ok" : ""}`}>{p.gate}</span>}
      </div>
      {p.next_step && (
        <p className="mm-next">
          <span className={`lb-ball is-${(p.ball ?? "waiting").toLowerCase()}`}>{p.ball === "Kuran" ? "On you" : p.ball === "Them" ? "On them" : "Waiting"}</span>
          {p.next_step}
        </p>
      )}
      <div className="book-foot">
        <span className={stale ? "book-stale" : "muted"}>{ago == null ? "No contact logged" : ago === 0 ? "Touched today" : `Last touch ${ago}d ago`}</span>
        {ms.length > 0 && (
          <details className="book-matches">
            <summary>{ms.length} {ms.length === 1 ? "match" : "matches"}</summary>
            <MatchList matches={ms} parties={parties} compact />
          </details>
        )}
      </div>
    </li>
  );
}
