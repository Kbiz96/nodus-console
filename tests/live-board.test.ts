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

import { capacity, daysSince, groupMatches, matchesFor, type Match } from "../src/lib/liveBoard.ts";

const m = (o: Partial<Match>): Match => ({ id: o.need ?? "m", rank: 1, need: "n", buyer_id: null, supplier_id: null, offer: null, fit: "ok", status: "idea", gap: null, next_step: null, ball: null, ...o });

test("groupMatches puts contracts before intros before ideas, blocked last", () => {
  const g = groupMatches([m({ need: "a", status: "idea" }), m({ need: "b", status: "blocked" }), m({ need: "c", status: "contract" }), m({ need: "d", status: "intro" })]);
  assert.deepEqual(g.map((x) => x.id), ["contract", "intro", "idea", "blocked"]);
});

test("matchesFor finds a party on either side", () => {
  const ms = [m({ need: "1", buyer_id: "x" }), m({ need: "2", supplier_id: "x" }), m({ need: "3", buyer_id: "y" })];
  assert.deepEqual(matchesFor("x", ms).map((x) => x.need), ["1", "2"]);
});

test("daysSince and capacity", () => {
  assert.equal(daysSince("2026-11-30", "2026-12-03"), 3);
  assert.equal(daysSince(null, "2026-12-03"), null);
  const c = capacity([
    row({ section: "requirement", bucket: "now", nodes: 128 }),
    row({ section: "requirement", bucket: "q1", nodes: 64 }),
    row({ section: "supply", bucket: "now", nodes: 8 }),
    row({ section: "supply", bucket: "jan", nodes: 40 }),
    row({ section: "supply", bucket: "q1", nodes: null }),
  ]);
  assert.deepEqual(c, { demandNow: 128, demandQ1: 64, supplyNow: 48, supplyQ1: 0 });
});

import { arrivedLabel, requirementsByDay } from "../src/lib/liveBoard.ts";

test("requirementsByDay: newest first, grouped by arrival, passed last", () => {
  const g = requirementsByDay([
    row({ title: "old", section: "requirement", bucket: "q1", received: "2026-10-28" }),
    row({ title: "mohd", section: "requirement", bucket: "now", received: "2026-12-03" }),
    row({ title: "eric", section: "requirement", bucket: "now", received: "2026-12-02" }),
    row({ title: "bb", section: "requirement", bucket: "now", received: "2026-11-28" }),
    row({ title: "cosine", section: "requirement", bucket: "closed", received: "2026-12-01" }),
    row({ title: "deal", section: "deal", received: "2026-12-03" }),
  ], "2026-12-03");
  assert.deepEqual(g.map((x) => [x.id, x.rows.map((r) => r.title)]), [
    ["today", ["mohd"]], ["yesterday", ["eric"]], ["week", ["bb"]], ["older", ["old"]], ["closed", ["cosine"]],
  ]);
  assert.equal(arrivedLabel("2026-12-01", "2026-12-03"), "2d ago");
});

import { carouselOrder } from "../src/lib/liveBoard.ts";

test("carouselOrder: call today first, then hot to cold, newest within, passed left out", () => {
  const o = carouselOrder([
    row({ title: "warm-new", section: "requirement", heat: "warm", received: "2026-12-03" }),
    row({ title: "hot-old", section: "requirement", heat: "hot", received: "2026-11-18" }),
    row({ title: "hot-new", section: "requirement", heat: "hot", received: "2026-12-03" }),
    row({ title: "call", section: "requirement", heat: "warm", call: "Call today 16:20", received: "2026-12-01" }),
    row({ title: "passed", section: "requirement", heat: "cold", bucket: "closed" }),
  ]);
  assert.deepEqual(o.map((r) => r.title), ["call", "hot-new", "hot-old", "warm-new"]);
});
