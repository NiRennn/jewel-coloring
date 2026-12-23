// 0 = empty or transparent. Indices after the board belong to the tray.
export interface Art {
  name: string;
  w: number;
  colors: string[];
  target: number[];
}
export interface Level extends Art {
  initial: number[];
  capacity: number;
  max: number;
}
export interface Game {
  cells: number[];
  moves: number;
  bonusSlots?: number;
}
export const start = (l: Level): Game => ({
  cells: l.initial.concat(Array(l.capacity).fill(0)),
  moves: 0,
  bonusSlots: 0,
});
export const movable = (l: Level, g: Game, i: number) =>
  !!g.cells[i] && l.target[i] !== g.cells[i];
export const won = (l: Level, g: Game) =>
  g.cells.every((c, i) => c === (l.target[i] ?? 0));
export const trayColumns = 12;
export const colorReward = 4;
// Correct stones cannot move, so the board itself records which colours paid out.
function earnedSlots(l: Level, cells: number[]) {
  const pending = new Set<number>();
  for (let k = 0; k < l.target.length; k++) {
    const color = l.target[k];
    if (color && l.initial[k] !== color) pending.add(color);
  }
  for (let k = 0; k < l.target.length; k++)
    if (cells[k] !== l.target[k]) pending.delete(l.target[k]);
  return pending.size * colorReward;
}
function packTray(cells: number[], n: number) {
  const counts = new Map<number, number>();
  for (let k = n; k < cells.length; k++) {
    const color = cells[k];
    if (color) counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  let slot = n;
  for (const [color, count] of counts) {
    cells.fill(color, slot, slot + count);
    slot += count;
  }
  cells.fill(0, slot);
}
export function restore(l: Level, saved?: Game) {
  if (!saved || saved.moves === 0 || !Array.isArray(saved.cells))
    return start(l);
  const n = l.target.length;
  // A new shuffle can start with different colours already complete.
  // Keep the bonuses the player actually earned in the previous layout.
  const bonusSlots = saved.bonusSlots ?? earnedSlots(l, saved.cells);
  const manual = Math.max(
    l.capacity,
    saved.cells.length - n - (saved.bonusSlots ?? 0),
  );
  if (!Number.isInteger(manual) || manual > l.max) return start(l);
  const cells = saved.cells.slice();
  const missing = n + manual + bonusSlots - cells.length;
  if (missing < 0) return start(l);
  cells.push(...Array(missing).fill(0));
  const g = { ...saved, cells, bonusSlots };
  if (!validGame(l, g)) return start(l);
  packTray(cells, n);
  return g;
}
function flood(
  l: Level,
  i: number,
  accept: (k: number) => boolean,
  length: number,
  diagonal = false,
) {
  const n = l.target.length,
    queue = [i],
    seen = new Set(queue);
  for (const j of queue) {
    const adj = [j - 1, j + 1];
    const width = l.w;
    adj.push(j - width, j + width);
    if (diagonal)
      adj.push(j - width - 1, j - width + 1, j + width - 1, j + width + 1);
    for (const k of adj) {
      if (
        k < 0 ||
        k >= length ||
        k >= n ||
        seen.has(k) ||
        Math.abs((k % width) - (j % width)) > 1
      )
        continue;
      if (accept(k)) {
        seen.add(k);
        queue.push(k);
      }
    }
  }
  return queue;
}
export function group(l: Level, g: Game, i: number) {
  if (!movable(l, g, i)) return [];
  const n = l.target.length;
  if (i >= n) {
    const same: number[] = [];
    for (let k = n; k < g.cells.length; k++)
      if (g.cells[k] === g.cells[i]) same.push(k);
    return same;
  }
  return flood(
    l,
    i,
    (k) => movable(l, g, k) && g.cells[k] === g.cells[i],
    n,
    true,
  );
}
export function plan(l: Level, g: Game, i: number, j: number) {
  const n = l.target.length,
    c = g.cells[i];
  if (!movable(l, g, i) || g.cells[j] !== 0) return [];
  const tray = j >= n;
  if (tray ? i >= n : l.target[j] !== c) return [];
  const sources = group(l, g, i);
  let dst: number[];
  if (tray) {
    const slots = g.cells.slice(n);
    const last = slots.lastIndexOf(c);
    const occupied = slots.filter(Boolean).length;
    const insert = last < 0 ? occupied : last + 1;
    dst = Array.from(
      { length: slots.length - occupied },
      (_, offset) => n + insert + offset,
    );
  } else dst = flood(l, j, (k) => !g.cells[k] && l.target[k] === c, n, true);
  return sources.slice(0, dst.length).map((from, k) => ({ from, to: dst[k] }));
}
// A partial placement keeps the unused part of the selected group raised.
// Tray indices change when earlier holes are closed, so track a surviving gem by rank.
export function remainingSelection(
  l: Level,
  g: Game,
  selected: number,
  departures: readonly number[],
) {
  const n = l.target.length;
  const removed = new Set(departures);
  const active = group(l, g, selected);
  if (selected >= n) active.sort((a, b) => a - b);
  const survivor = active.find((i) => !removed.has(i));
  if (survivor === undefined) return -1;
  if (survivor < n) return survivor;
  let slot = n;
  for (let k = n; k < survivor; k++) if (g.cells[k] && !removed.has(k)) slot++;
  return slot;
}
export function move(l: Level, g: Game, i: number, j: number) {
  const pairs = plan(l, g, i, j);
  if (!pairs.length) return g;
  const cells = g.cells.slice();
  const n = l.target.length;
  const color = cells[i];
  let bonusSlots = g.bonusSlots ?? 0;
  if (j >= n) {
    // Slide later colour runs right before inserting the new batch.
    const insert = pairs[0].to;
    cells.copyWithin(
      insert + pairs.length,
      insert,
      cells.length - pairs.length,
    );
  }
  for (const { from, to } of pairs) {
    cells[to] = color;
    cells[from] = 0;
  }
  if (i >= n) packTray(cells, n);
  if (j < n && !l.target.some((v, k) => v === color && cells[k] !== color)) {
    bonusSlots += colorReward;
    cells.push(...Array(colorReward).fill(0));
  }
  return { cells, moves: g.moves + 1, bonusSlots };
}
// Every open target has a displaced matching tile by conservation.
// Filling it locks at least one tile. With no holes, start another cycle.
export function next(l: Level, g: Game) {
  const n = l.target.length;
  const hole = l.target.findIndex((v, i) => v && !g.cells[i]);
  if (hole >= 0) {
    const src = g.cells.findIndex(
      (v, i) => v === l.target[hole] && movable(l, g, i),
    );
    if (src >= 0) return [src, hole] as const;
  }
  const free = g.cells.indexOf(0, n),
    src = l.target.findIndex((_, i) => movable(l, g, i));
  if (src >= 0 && free >= 0) return [src, free] as const;
}
export function validGame(l: Level, g: Game) {
  const n = l.target.length;
  if (
    !g ||
    !Number.isSafeInteger(g.moves) ||
    g.moves < 0 ||
    !Array.isArray(g.cells) ||
    !Number.isInteger(g.bonusSlots ?? 0) ||
    (g.bonusSlots ?? 0) < 0 ||
    (g.bonusSlots ?? 0) % colorReward !== 0 ||
    (g.bonusSlots ?? 0) > l.colors.length * colorReward ||
    g.cells.length < n + l.capacity + (g.bonusSlots ?? 0) ||
    g.cells.length > n + l.max + (g.bonusSlots ?? 0)
  )
    return false;
  if (
    !g.cells.every(
      (v, i) =>
        Number.isInteger(v) &&
        v >= 0 &&
        v <= l.colors.length &&
        (!v || i >= n || l.target[i]),
    )
  )
    return false;
  const completed = new Set(l.target.filter(Boolean));
  for (let i = 0; i < n; i++)
    if (g.cells[i] !== l.target[i]) completed.delete(l.target[i]);
  if ((g.bonusSlots ?? 0) > completed.size * colorReward) return false;
  return (
    g.cells.filter(Boolean).sort().join() ===
    l.target.filter(Boolean).sort().join()
  );
}
export function solve(l: Level, g = start(l)) {
  for (let i = 0; i <= 2 * l.target.length; i++) {
    const action = next(l, g);
    if (!action) return won(l, g);
    g = move(l, g, ...action);
  }
  return false;
}
export function validate(l: Level) {
  const { w, target: t, initial: a, colors: p, capacity: b, max: m } = l;
  const range = (x: number, min: number, max: number) =>
    Number.isInteger(x) && x >= min && x <= max;
  if (
    typeof l.name !== "string" ||
    !l.name.trim() ||
    !Array.isArray(t) ||
    !Array.isArray(a) ||
    !Array.isArray(p) ||
    !range(w, 8, 40) ||
    !range(t.length / w, 8, 40) ||
    !range(b, 1, 60) ||
    !range(m, b, 60) ||
    !range(p.length, 2, 32) ||
    !p.every((x) => typeof x === "string" && /^#[a-f0-9]{6}$/i.test(x)) ||
    new Set(p.map((x) => x.toLowerCase())).size !== p.length ||
    a.length !== t.length ||
    !t.every(
      (v, i) =>
        range(v, 0, p.length) && range(a[i], 0, p.length) && !!v === !!a[i],
    ) ||
    [...a].sort().join() !== [...t].sort().join() ||
    won(l, start(l)) ||
    !solve(l)
  )
    throw Error("Нужны хотя бы два разных видимых цвета и корректная сетка");
  return l;
}
export function random(seed: string) {
  let x = 2166136261;
  for (const c of seed) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
// Walk each original colour region from an edge. Contiguous slices of the
// resulting order follow the drawing, even when it contains holes.
function regions(art: Art, rand: () => number, minSize: number) {
  const shape = { ...art, initial: art.target, capacity: 1, max: 1 };
  const remaining = new Set(art.target.flatMap((v, i) => (v ? [i] : [])));
  const runs: number[][][] = art.colors.map(() => []);
  const direction = rand() * Math.PI * 2;
  const slope = Math.cos(direction),
    rise = Math.sin(direction);
  const projection = (i: number) =>
    (i % art.w) * slope + Math.floor(i / art.w) * rise;
  for (const i of [...remaining].sort(
    (a, b) => projection(a) - projection(b),
  )) {
    if (!remaining.has(i)) continue;
    const indices = flood(
      shape,
      i,
      (k) => remaining.has(k) && art.target[k] === art.target[i],
      art.target.length,
      true,
    );
    for (const k of indices) remaining.delete(k);
    if (indices.length >= minSize) runs[art.target[i] - 1].push(indices);
  }
  return runs.filter((r) => r.length).map((r) => r.flat());
}

// Prefer few borders between stones and avoid isolated movable pieces.
function layoutCost(art: Art, layout: number[], desired: number) {
  const { w, target } = art;
  let cost = 0,
    displaced = 0;
  for (let i = 0; i < layout.length; i++) {
    const color = layout[i];
    if (!color) continue;
    const movable = color !== target[i];
    if (movable) displaced++;
    let linked = false;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || (i % w) + dx < 0 || (i % w) + dx >= w) continue;
        const k = i + dy * w + dx;
        if (!layout[k]) continue;
        if (layout[k] === color) {
          if (target[k] !== color) linked = true;
        } else if (!dx || !dy) cost += 0.5;
      }
    if (movable && !linked) cost += 9;
  }
  return displaced ? cost + Math.abs(displaced - desired) * 2 : Infinity;
}
export function generate(art: Art, seed: string, difficulty = 2, capacity = 4) {
  const rand = random(seed);
  const fraction = [0, 0.61, 0.74, 0.87][difficulty];
  if (!fraction) throw Error("Сложность");
  const count = art.target.filter(Boolean).length;
  let initial = art.target.slice(),
    best = Infinity;
  for (let attempt = 0; attempt < 20; attempt++) {
    const runs = regions(art, rand, attempt < 12 ? 1 : 3);
    if (attempt && runs.length < 2) continue;
    if (runs.length < 2) throw Error("Нужны хотя бы два видимых цвета");
    for (let i = runs.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [runs[i], runs[j]] = [runs[j], runs[i]];
    }
    const order = runs.flat();
    const offset =
      attempt % 2
        ? runs[0].length
        : 1 + Math.floor(rand() * (order.length - 1));
    const candidate = art.target.slice();
    order.forEach((k, i) => {
      candidate[k] = art.target[order[(i + offset) % order.length]];
    });
    const cost = layoutCost(art, candidate, count * fraction);
    if (cost < best) {
      initial = candidate;
      best = cost;
    }
  }
  return validate({
    ...art,
    initial,
    capacity,
    max: Math.min(60, capacity + trayColumns),
  });
}
