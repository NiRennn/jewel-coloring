import { test, expect, vi } from "vitest";
import {
  generate,
  group,
  move,
  next,
  solve,
  start,
  validate,
  validGame,
  restore,
  remainingSelection,
  plan,
  won,
  type Level,
} from "./engine";
import { daily, levels, today } from "./config";
import { fresh, repository } from "./storage";
import { quantize } from "./generator";
const l: Level = {
  w: 8,
  name: "Test",
  target: [2, 2, 1, 1, 1, 1, 1, 2, 2, 1, 2, ...Array(53).fill(0)],
  initial: [1, 1, 2, 2, 2, 2, 2, 1, 1, 1, 1, ...Array(53).fill(0)],
  capacity: 1,
  max: 4,
  colors: ["#eeeeee", "#000000"],
};
test("eight neighbours include diagonals but exclude locked stones and row wrap", () => {
  expect(group(l, start(l), 0)).toEqual([0, 1, 8, 10]);
  expect(group(l, start(l), 9)).toEqual([]);
});
test("partial transfer, capacity, rejected moves preserve identity", () => {
  const a = start(l),
    b = move(l, a, 0, 64);
  expect(b.cells[64]).toBe(1);
  expect(b.cells[1]).toBe(1);
  expect(a.cells[0]).toBe(1);
  expect(move(l, b, 2, 64)).toBe(b);
  expect(move(l, b, 1, 0)).toBe(b);
  const c = move(l, b, 2, 0);
  expect(c.moves).toBe(2);
  expect(group(l, c, 0)).toEqual([]);
});
test("win requires empty tray", () => {
  const g = { moves: 1, cells: [...l.target, 0] };
  expect(won(l, g)).toBe(true);
  expect(next(l, g)).toBeUndefined();
  g.cells[64] = 1;
  expect(won(l, g)).toBe(false);
});
test("blocked invalid state cannot advance", () => {
  const g = start(l);
  g.cells.pop();
  expect(next(l, g)).toBeUndefined();
  expect(solve(l, g)).toBe(false);
});
test("validate all levels and imported JSON", () => {
  expect(levels).toHaveLength(15);
  for (const [i, v] of levels.entries()) {
    expect(validate(JSON.parse(JSON.stringify(v)))).toEqual(v);
    const c = new Set(v.target.filter(Boolean)).size;
    expect(c).toBeGreaterThanOrEqual([3, 5, 8][Math.floor(i / 5)]);
    expect(c).toBeLessThanOrEqual([5, 8, 12][Math.floor(i / 5)]);
  }
  expect(() => validate({ ...l, initial: [] })).toThrow();
});
test("determinism and solvability on rectangle and 40x40", () => {
  for (const h of [8, 40]) {
    const a = {
      ...l,
      w: 40,
      target: Array.from({ length: 40 * h }, (_, i) => i % 3),
    };
    const g = generate(a, "test", 3, 1);
    expect(generate(a, "test", 3, 1)).toEqual(g);
    expect(solve(g)).toBe(true);
  }
});
test("image alpha and reduction", () => {
  const data = new Uint8ClampedArray([
    255, 0, 0, 255, 255, 0, 0, 0, 0, 255, 0, 255, 0, 254, 0, 255,
  ]);
  const art = quantize(data, 2, 2, "a");
  expect(art.target[1]).toBe(0);
  expect(art.colors.length).toBe(2);
});
test("campaign day repeatability", () => {
  const date = "2026-01-02";
  expect(daily(date, "xyz")).toEqual(daily(date, "xyz"));
  expect(daily(date, "xyz")).not.toEqual(daily("2026-01-03", "xyz"));
  expect(today(new Date("2026-01-01T21:00:00Z"))).toBe(date);
});
test("reject damaged game data", () => {
  const g = start(levels[0]);
  expect(validGame(levels[0], g)).toBe(true);
  g.cells[0] = 99;
  expect(validGame(levels[0], g)).toBe(false);
});
test("save round trip, version and broken data", () => {
  const map = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: map.get.bind(map),
    setItem: map.set.bind(map),
  });
  const repo = repository("a"),
    p = fresh();
  p.games[0] = move(l, start(l), 0, 64);
  p.completed = [1];
  p.sound = false;
  repo.write(p);
  expect(repo.read()).toEqual(p);
  map.set("a", '{"version":0}');
  expect(repo.read()).toEqual(fresh());
  map.set("a", "{");
  expect(repo.read()).toEqual(fresh());
  vi.unstubAllGlobals();
});
test("tray colours remain selectable across rows and old saves gain free slots", () => {
  const level = { ...l, capacity: 24, max: 36 };
  const g = restore(level, move(l, start(l), 0, 64));
  expect(g.cells.length).toBe(88);
  expect(g.cells[64]).toBe(1);
  g.cells[75] = 1;
  g.cells[76] = 1;
  expect(group(level, g, 76)).toEqual([64, 75, 76]);
});
test("tray packs in reading order after partial placement", () => {
  const level = {
    ...l,
    capacity: 4,
    target: [2, 3, 1, 1, ...Array(60).fill(0)],
    initial: [1, 1, 2, 3, ...Array(60).fill(0)],
    colors: [...l.colors, "#ff0000"],
  };
  const g = move(level, start(level), 0, 67);
  expect(g.cells.slice(64)).toEqual([1, 1, 0, 0]);
  const open = move(level, g, 2, 0);
  const placed = move(level, open, 65, 2);
  expect(placed.cells[2]).toBe(1);
  expect(placed.cells.slice(64)).toEqual([1, 0, 0, 0, 0, 0, 0, 0]);
  expect(solve(level, placed)).toBe(true);
});
test("repeated partial drops keep the raised colour after tray compaction", () => {
  const level = { ...l, capacity: 6, max: 6 };
  const g = { moves: 3, cells: [...Array(64).fill(0), 2, 2, 1, 1, 1, 0] };
  g.cells[2] = 1; // an occupied stone separates the two regions
  const paths = plan(level, g, 67, 9);
  expect(paths).toEqual([{ from: 66, to: 9 }]);
  const sel = remainingSelection(
    level,
    g,
    67,
    paths.map((p) => p.from),
  );
  const after = move(level, g, 67, 9);
  expect(sel).toBe(66);
  expect(group(level, after, sel)).toEqual([66, 67]);
  const more = plan(level, after, sel, 3);
  expect(more.length).toBe(2);
  expect(
    remainingSelection(
      level,
      after,
      sel,
      more.map((p) => p.from),
    ),
  ).toBe(-1);
});
test("partial board move keeps only the connected remainder selected", () => {
  const g = start(l),
    after = move(l, g, 0, 64);
  const selected = remainingSelection(l, g, 0, [0]);
  expect(group(l, after, selected)).toEqual([1, 8, 10]);
});
test("green, red, green inserts before red and migrates a split save", () => {
  const level = {
    ...l,
    capacity: 4,
    target: [2, 1, 2, 1, ...Array(60).fill(0)],
    initial: [1, 2, 1, 2, ...Array(60).fill(0)],
  };
  const first = move(level, start(level), 0, 64);
  const second = move(level, first, 1, 65);
  expect(plan(level, second, 2, 66)).toEqual([{ from: 2, to: 65 }]);
  const third = move(level, second, 2, 66);
  expect(third.cells.slice(64)).toEqual([1, 1, 2, 0]);
  expect(validGame(level, third)).toBe(true);
  const legacy = { moves: 3, cells: [...third.cells.slice(0, 64), 1, 2, 1, 0] };
  expect(restore(level, legacy)).toEqual(third);
});
test("each completed colour earns four beyond manual max exactly once", () => {
  const level = {
    ...l,
    capacity: 1,
    max: 2,
    target: [2, 1, 3, ...Array(61).fill(0)],
    initial: [1, 2, 3, ...Array(61).fill(0)],
    colors: [...l.colors, "#cc1133"],
  };
  const manual = start(level);
  manual.cells.push(0);
  const open = move(level, manual, 0, 64);
  expect(open.cells.length).toBe(66);
  const first = move(level, open, 1, 0);
  expect(first.cells.length).toBe(70);
  expect(first.bonusSlots).toBe(4);
  const legacy = { moves: 2, cells: first.cells.slice(0, 66) };
  expect(restore(level, legacy)).toEqual(first);
  expect(restore(level, first)).toEqual(first);
  const done = move(level, first, 64, 1);
  expect(won(level, done)).toBe(true);
  expect(done.cells.length).toBe(74);
  expect(restore(level, done)).toEqual(done);
  expect(start(level).cells.length).toBe(65);
});
test("diagonal sockets fill from tray and board, without wrapping at the edge", () => {
  const level = { ...l, capacity: 4, target: Array(64).fill(0) };
  for (const k of [7, 8, 17, 26]) level.target[k] = 1;
  level.target[40] = level.target[41] = 2;
  const g = { moves: 1, cells: [...Array(64).fill(0), 1, 1, 1, 1] };
  expect(plan(level, g, 64, 8).map((p) => p.to)).toEqual([8, 17, 26]);
  g.cells[40] = g.cells[41] = 1;
  expect(plan(level, g, 40, 26).map((p) => p.to)).toEqual([26, 17]);
});
test("studio starter keeps movable stones in large groups", () => {
  const l = generate(levels[0], "studio0", 1, 12);
  const g = start(l);
  const remaining = new Set(
    l.target.flatMap((v, i) => (v !== g.cells[i] ? [i] : [])),
  );
  expect(remaining.size).toBeGreaterThan(40);
  for (const i of remaining) {
    const stones = group(l, g, i);
    expect(stones.length).toBeGreaterThanOrEqual(5);
    stones.forEach((k) => remaining.delete(k));
  }
});
test("a new layout preserves an ongoing run and its earned slots", () => {
  const previous = levels[0],
    g = start(previous);
  const played = move(previous, g, ...next(previous, g)!);
  const updated = generate(previous, "other", 1, previous.capacity);
  expect(restore(updated, played)).toEqual(played);
  expect(restore(updated, g)).toEqual(start(updated));
});
test("campaign palettes avoid near-duplicate RGB values", () => {
  for (const level of levels) {
    const rgb = level.colors.map((hex) =>
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
    );
    for (const [i, c] of rgb.entries())
      for (const other of rgb.slice(i + 1)) {
        expect(
          Math.hypot(...c.map((v, k) => v - other[k])),
          level.name,
        ).toBeGreaterThan(80);
      }
  }
});
