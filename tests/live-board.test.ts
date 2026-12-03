import { test } from "node:test";
import assert from "node:assert/strict";
import { dueLabel, groupBoard, onKuran, type BoardRow } from "../src/lib/liveBoard.ts";

const row = (o: Partial<BoardRow>): BoardRow => ({
  id: o.title ?? "x", section: "deal", bucket: "moving", rank: 100, title: "x", who: null, what: null, status: null,
  next_step: null, ball: null, due: null, protected: false, source: null, deal_id: null, as_of: "2026-12-03T11:00:00Z", ...o,
});

test("groupBoard orders known buckets first, then unknown, and drops empty ones", () => {
  const g = groupBoard([
    row({ title: "b", bucket: "moving", rank: 2 }),
    row({ title: "a", bucket: "closing", rank: 5 }),
    row({ title: "z", bucket: "odd" }),
    row({ title: "r", section: "requirement", bucket: "now" }),
  ], "deal");
  assert.deepEqual(g.map((x) => x.id), ["closing", "moving", "odd"]);
});

test("onKuran keeps Kuran's deal/requirement/capital items, soonest due first, undated last", () => {
  const r = onKuran([
    row({ title: "late", ball: "Kuran", due: "2026-12-05" }),
    row({ title: "soon", ball: "Kuran", due: "2026-12-03" }),
    row({ title: "none", ball: "Kuran" }),
    row({ title: "them", ball: "Them", due: "2026-12-01" }),
    row({ title: "sup", section: "supply", ball: "Kuran" }),
  ]);
  assert.deepEqual(r.map((x) => x.title), ["soon", "late", "none"]);
});

test("dueLabel flags overdue and today", () => {
  assert.equal(dueLabel("2026-12-01", "2026-12-03").tone, "late");
  assert.equal(dueLabel("2026-12-03", "2026-12-03").text, "Today");
  assert.equal(dueLabel(null, "2026-12-03").text, "");
});
