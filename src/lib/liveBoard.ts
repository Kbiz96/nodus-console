/** The live board: one consolidated list of live deals, open requirements, capital asks and placeable supply.
 * Rows live in `live_board`; the sweep (Claude) rewrites them from CRM, Gmail, Slack and Granola. Pure helpers here are unit-tested. */

export type BoardSection = "deal" | "requirement" | "capital" | "supply";
export type Ball = "Kuran" | "Them" | "Waiting";
export type Heat = "hot" | "warm" | "cool" | "cold";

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
  nodes: number | null;
  received: string | null;
  channel: string | null;
  party_id: string | null;
  heat: Heat | null;
  size: string | null;
  gpu: string | null;
  rfs: string | null;
  call: string | null;
  as_of: string;
}

export const BOARD_COLS = "id,section,bucket,rank,title,who,what,status,next_step,ball,due,protected,source,deal_id,nodes,received,channel,party_id,heat,size,gpu,rfs,call,as_of";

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

/* ---------- Matchmaking and the Book (offtakers, operators, brokers) ---------- */

export type MatchStatus = "idea" | "offered" | "intro" | "contract" | "won" | "blocked";
export type Fit = "strong" | "ok" | "stretch";
export type PartySide = "offtaker" | "operator" | "broker";
export type PartyState = "live" | "in_contact" | "prospect" | "cold";

export interface Party {
  id: string;
  side: PartySide;
  state: PartyState;
  rank: number;
  name: string;
  people: string | null;
  summary: string | null;
  listings: string | null;
  gate: string | null;
  channel: string | null;
  last_touch: string | null;
  next_step: string | null;
  ball: Ball | null;
  deal_id: string | null;
}

export interface Match {
  id: string;
  rank: number;
  need: string;
  buyer_id: string | null;
  supplier_id: string | null;
  offer: string | null;
  fit: Fit;
  status: MatchStatus;
  gap: string | null;
  next_step: string | null;
  ball: Ball | null;
}

export const PARTY_COLS = "id,side,state,rank,name,people,summary,listings,gate,channel,last_touch,next_step,ball,deal_id";
export const MATCH_COLS = "id,rank,need,buyer_id,supplier_id,offer,fit,status,gap,next_step,ball";

/** Furthest along first: money closest to landing is what to look at. */
export const MATCH_ORDER: { id: MatchStatus; label: string }[] = [
  { id: "won", label: "Won" },
  { id: "contract", label: "In contract" },
  { id: "intro", label: "Introduced" },
  { id: "offered", label: "Offered to buyer" },
  { id: "idea", label: "Ideas to test" },
  { id: "blocked", label: "Blocked" },
];

export const STATE_LABEL: Record<PartyState, string> = { live: "Live", in_contact: "In contact", prospect: "Prospects", cold: "Cold" };

export function groupMatches(ms: Match[]): { id: MatchStatus; label: string; rows: Match[] }[] {
  return MATCH_ORDER.map((s) => ({ ...s, rows: ms.filter((m) => m.status === s.id).sort((a, b) => a.rank - b.rank) })).filter((g) => g.rows.length > 0);
}

/** Matches touching one party, either side. */
export function matchesFor(partyId: string, ms: Match[]): Match[] {
  return ms.filter((m) => m.buyer_id === partyId || m.supplier_id === partyId);
}

/** Days since a date (UK day strings), null when unknown. */
export function daysSince(day: string | null, today: string): number | null {
  if (!day) return null;
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 86400000)) : null;
}

/** Node totals for the capacity strip: demand vs supply, near (Dec/Jan) and Q1. */
export function capacity(rows: BoardRow[]): { demandNow: number; demandQ1: number; supplyNow: number; supplyQ1: number } {
  const sum = (f: (r: BoardRow) => boolean) => rows.filter(f).reduce((n, r) => n + (r.nodes ?? 0), 0);
  return {
    demandNow: sum((r) => r.section === "requirement" && r.bucket === "now"),
    demandQ1: sum((r) => r.section === "requirement" && r.bucket === "q1"),
    supplyNow: sum((r) => r.section === "supply" && (r.bucket === "now" || r.bucket === "jan")),
    supplyQ1: sum((r) => r.section === "supply" && r.bucket === "q1"),
  };
}

/** The demand desk: every requirement, newest in first, grouped by when it landed. Passed ones sit last. */
export function requirementsByDay(rows: BoardRow[], today: string): { id: string; label: string; rows: BoardRow[] }[] {
  const reqs = rows.filter((r) => r.section === "requirement");
  const open = reqs.filter((r) => r.bucket !== "closed")
    .sort((a, b) => (b.received ?? "").localeCompare(a.received ?? "") || a.rank - b.rank);
  const age = (r: BoardRow) => daysSince(r.received, today);
  const groups = [
    { id: "today", label: "Today", rows: open.filter((r) => age(r) === 0) },
    { id: "yesterday", label: "Yesterday", rows: open.filter((r) => age(r) === 1) },
    { id: "week", label: "This week", rows: open.filter((r) => { const a = age(r); return a != null && a >= 2 && a <= 7; }) },
    { id: "older", label: "Older, still open", rows: open.filter((r) => { const a = age(r); return a == null || a > 7; }) },
    { id: "closed", label: "Passed or closed", rows: reqs.filter((r) => r.bucket === "closed") },
  ];
  return groups.filter((g) => g.rows.length > 0);
}

/** "Today", "Yesterday", "3d ago", or the date. */
export function arrivedLabel(day: string | null, today: string): string {
  const a = daysSince(day, today);
  if (a == null) return "Date unknown";
  if (a === 0) return "Today";
  if (a === 1) return "Yesterday";
  return `${a}d ago`;
}

export const HEAT_LABEL: Record<Heat, string> = { hot: "Hot · Dec/Jan", warm: "Warm · Q1", cool: "Later / sites", cold: "Quiet" };
const HEAT_ORDER: Heat[] = ["hot", "warm", "cool", "cold"];

/** Carousel order: a call today first, then hot → cold, newest in first within each. Passed ones are left out. */
export function carouselOrder(rows: BoardRow[]): BoardRow[] {
  const today = (r: BoardRow) => (r.call && /today/i.test(r.call) ? 0 : 1);
  const heat = (r: BoardRow) => HEAT_ORDER.indexOf(r.heat ?? "cold");
  return rows
    .filter((r) => r.section === "requirement" && r.bucket !== "closed")
    .sort((a, b) => today(a) - today(b) || heat(a) - heat(b) || (b.received ?? "").localeCompare(a.received ?? "") || a.rank - b.rank);
}
