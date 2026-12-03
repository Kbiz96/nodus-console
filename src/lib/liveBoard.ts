/** The live board: one consolidated list of live deals, open requirements, capital asks and placeable supply.
 * Rows live in `live_board`; the sweep (Claude) rewrites them from CRM, Gmail, Slack and Granola. Pure helpers here are unit-tested. */

export type BoardSection = "deal" | "requirement" | "capital" | "supply";
export type Ball = "Kuran" | "Them" | "Waiting";

export interface BoardRow {
  id: string;
  section: BoardSection;
  bucket: string;
  rank: number;
  title: string;
  who: string | null;
  what: string | null;
  status: string | null;
  next_step: string | null;
  ball: Ball | null;
  due: string | null;
  protected: boolean;
  source: string | null;
  deal_id: string | null;
  as_of: string;
}

export const BOARD_COLS = "id,section,bucket,rank,title,who,what,status,next_step,ball,due,protected,source,deal_id,as_of";

/** Bucket order and labels per section; unknown buckets go last under their own name. */
export const BUCKETS: Record<BoardSection, { id: string; label: string }[]> = {
  deal: [
    { id: "closing", label: "Closing: paperwork or KYB this week" },
    { id: "moving", label: "In motion" },
    { id: "cooling", label: "Cooling: quiet or doubtful" },
  ],
  requirement: [
    { id: "now", label: "Need capacity Dec / Jan" },
    { id: "q1", label: "Q1–Q2 2027 compute" },
    { id: "sites", label: "Colo and sites" },
  ],
  capital: [{ id: "open", label: "Capital asks (introductions only)" }],
  supply: [
    { id: "now", label: "Live or December" },
    { id: "jan", label: "January / February" },
    { id: "q1", label: "Q1 2027" },
    { id: "later", label: "Later, colo and sites" },
  ],
};

export function groupBoard(rows: BoardRow[], section: BoardSection): { id: string; label: string; rows: BoardRow[] }[] {
  const mine = rows.filter((r) => r.section === section).sort((a, b) => a.rank - b.rank || a.title.localeCompare(b.title));
  const known = BUCKETS[section];
  const out = known.map((b) => ({ ...b, rows: mine.filter((r) => r.bucket === b.id) }));
  const extra = [...new Set(mine.map((r) => r.bucket))].filter((b) => !known.some((k) => k.id === b));
  for (const b of extra) out.push({ id: b, label: b, rows: mine.filter((r) => r.bucket === b) });
  return out.filter((g) => g.rows.length > 0);
}

/** Items where the ball is with Kuran, soonest due first (no date last). */
export function onKuran(rows: BoardRow[]): BoardRow[] {
  return rows
    .filter((r) => r.ball === "Kuran" && (r.section === "deal" || r.section === "requirement" || r.section === "capital"))
    .sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999") || a.rank - b.rank);
}

export function dueLabel(due: string | null, today: string): { text: string; tone: "late" | "today" | "" } {
  if (!due) return { text: "", tone: "" };
  if (due < today) return { text: "Overdue", tone: "late" };
  if (due === today) return { text: "Today", tone: "today" };
  return { text: due, tone: "" };
}
