import { useState } from "react";
import { Link } from "react-router-dom";
import { useLoad } from "../lib/useLoad.ts";
import { ukToday } from "../lib/crm.ts";
import { groupBoard, type BoardRow } from "../lib/liveBoard.ts";
import { BoardCard, boardDone, loadBoard } from "../components/LiveBoard.tsx";
import { ErrorBox, Loading, useTitle } from "../components/ui.tsx";
import { AskClaude } from "../components/PriorityCard.tsx";
import { Icon } from "../components/Brand.tsx";
import { OPERATOR_PROMPT } from "./Home.tsx";

/** Live deals on their own page: closing, in motion, cooling. Demand lives on Today. */
export default function LiveDeals() {
  useTitle("Live deals");
  const today = ukToday(new Date());
  const q = useLoad(loadBoard, "live-board");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  if (q.error && !q.data) return <ErrorBox error={q.error} onRetry={q.reload} />;
  if (q.loading && !q.data) return <Loading what="Getting live deals…" />;
  const rows: BoardRow[] = (q.data ?? []).filter((r) => !hidden.has(r.id));
  const groups = groupBoard(rows, "deal");
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  const done = async (r: BoardRow) => {
    setHidden((h) => new Set(h).add(r.id));
    if (!(await boardDone(r.id))) setHidden((h) => { const n = new Set(h); n.delete(r.id); return n; });
  };
  return (
    <div className="book">
      <header className="book-head">
        <h1>Live deals</h1>
        <p className="book-acts"><AskClaude className="btn primary" prompt={OPERATOR_PROMPT}><Icon.claude />Operator sweep</AskClaude> <Link to="/deals" className="small muted">All deals in the CRM</Link></p>
        <p className="muted">{total} deals in play. Closest to money first. Demand is on <Link to="/">Today</Link>; everyone we deal with is in the <Link to="/book">Book</Link>.</p>
      </header>
      <div className="lb-panel">
        {groups.map((g) => (
          <div key={g.id} className={`lb-group lb-${g.id}`}>
            <h3 className="muted-head">{g.label} · {g.rows.length}</h3>
            <ul className="lb-list">
              {g.rows.map((r) => <BoardCard key={r.id} r={r} today={today} onDone={() => void done(r)} />)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
