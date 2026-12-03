import { Link } from "react-router-dom";
import { supabase, must } from "../lib/supabase.ts";
import { groupMatches, MATCH_COLS, PARTY_COLS, type Match, type Party } from "../lib/liveBoard.ts";

export async function loadBook(): Promise<{ parties: Party[]; matches: Match[] }> {
  const [p, m] = await Promise.all([
    supabase.from("board_parties").select(PARTY_COLS).eq("active", true).order("rank"),
    supabase.from("board_matches").select(MATCH_COLS).eq("active", true).order("rank"),
  ]);
  return { parties: must(p) as unknown as Party[], matches: must(m) as unknown as Match[] };
}

const FIT: Record<Match["fit"], string> = { strong: "Strong fit", ok: "Fit", stretch: "Stretch" };

/** One line per match: buyer ⟷ supplier, what is offered, the gap, the next move. Furthest along first. */
export function MatchList({ matches, parties, compact = false, bookLink = false }: { matches: Match[]; parties: Party[]; compact?: boolean; bookLink?: boolean }) {
  const byId = new Map(parties.map((p) => [p.id, p]));
  const name = (id: string | null) => (id ? byId.get(id)?.name ?? "—" : "—");
  const groups = groupMatches(matches);
  if (groups.length === 0) return <p className="muted small">No matches yet.</p>;
  return (
    <div className="mm">
      {groups.map((g) => (
        <div key={g.id} className={`mm-group mm-${g.id}`}>
          <h3 className="muted-head">{g.label} · {g.rows.length}</h3>
          <ul className="mm-list">
            {g.rows.map((m) => (
              <li key={m.id} className={`mm-row fit-${m.fit}`}>
                <div className="mm-pair">
                  <span className="mm-buyer" title="Buyer">{name(m.buyer_id)}</span>
                  <span className="mm-arrow" aria-label="matched with">⟷</span>
                  <span className="mm-seller" title="Supplier">{name(m.supplier_id)}</span>
                  <span className={`mm-fit fit-${m.fit}`}>{FIT[m.fit]}</span>
                </div>
                <p className="mm-need"><b>Need</b> {m.need}{m.offer && <> · <b>Offer</b> {m.offer}</>}</p>
                {!compact && m.gap && <p className="mm-gap"><b>Gap</b> {m.gap}</p>}
                {m.next_step && (
                  <p className="mm-next">
                    <span className={`lb-ball is-${(m.ball ?? "waiting").toLowerCase()}`}>{m.ball === "Kuran" ? "On you" : m.ball === "Them" ? "On them" : "Waiting"}</span>
                    {m.next_step}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {bookLink && <p className="small"><Link to="/book">Open the Book: every offtaker and operator →</Link></p>}
    </div>
  );
}
