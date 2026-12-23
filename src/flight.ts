import { gsap } from "gsap";
import { tile } from "./tiles";
import { feedback } from "./telegram";

type Path = { from: number; to: number };
export function fly(
  layer: HTMLElement,
  paths: Path[],
  rect: (k: number) => DOMRect,
  n: number,
  color: string,
  finish: () => void,
) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // About 12 departures per second, including long runs in the tray.
  const interval = reduced ? 0 : Math.min(0.083, 5 / paths.length);
  const stone = tile(color),
    fixed = tile(color, "fixed");
  const canvas = document.createElement("canvas");
  const dpr = Math.min(2, window.devicePixelRatio);
  const bounds = layer.getBoundingClientRect();
  canvas.width = Math.ceil(bounds.width * dpr);
  canvas.height = Math.ceil(bounds.height * dpr);
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  layer.append(canvas);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  function center(index: number) {
    const r = rect(index);
    return {
      x: r.x + r.width / 2 - bounds.x,
      y: r.y + r.height / 2 - bounds.y,
      size: r.width * (index >= n ? 1.18 : 1),
    };
  }
  const flights = paths.map(({ from, to }, i) => {
    const a = center(from),
      b = center(to);
    a.y -= from >= n ? 5 : a.size * 0.31;
    const duration = reduced
      ? 0.06
      : Math.min(0.185, 0.103 + Math.hypot(b.x - a.x, b.y - a.y) * 0.00022);
    const start = i * interval;
    return { a, b, start, duration, land: start + duration, lock: to < n };
  });
  const clock = { time: 0 };
  let lastSound = -1;
  function frame() {
    ctx.clearRect(0, 0, bounds.width, bounds.height);
    for (const { a, b, start, duration, land, lock } of flights) {
      const progress = Math.min(
        1,
        Math.max(0, (clock.time - start) / duration),
      );
      const t = 0.5 - 0.5 * Math.cos(Math.PI * progress);
      const x = a.x + (b.x - a.x) * t,
        y = a.y + (b.y - a.y) * t;
      const elapsed = clock.time - land;
      const bounce =
        !reduced && elapsed > 0 && elapsed < 0.12
          ? Math.sin(elapsed * 52) * 0.1 * (1 - elapsed / 0.12)
          : 0;
      const size = (a.size * 1.06 * (1 - t) + b.size * t) * (1 - bounce);
      ctx.drawImage(
        lock && elapsed >= 0 ? fixed : stone,
        x - size / 2,
        y - size / 2,
        size,
        size,
      );
      if (!lock || reduced || elapsed < 0 || elapsed > 0.32) continue;
      const phase = elapsed / 0.32;
      ctx.save();
      ctx.translate(x - size * 0.17, y - size * 0.18);
      ctx.rotate(phase * 0.75);
      ctx.globalAlpha = Math.sin(Math.PI * Math.sqrt(phase)) * 0.92;
      ctx.fillStyle = "white";
      const radius = size * (0.55 - 0.35 * phase);
      ctx.beginPath();
      for (let j = 0; j < 8; j++) {
        const angle = (j * Math.PI) / 4,
          r = j % 2 ? radius * 0.28 : radius;
        ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      ctx.fill();
      ctx.restore();
    }
  }
  const total = Math.max(...flights.map((f) => f.land)) + (reduced ? 0 : 0.14);
  const timeline = gsap.timeline({ onComplete: finish });
  timeline.to(clock, {
    time: total,
    duration: total,
    ease: "none",
    onUpdate: frame,
  });
  for (const { land } of flights) {
    if (land - lastSound < 0.061) continue;
    const first = lastSound < 0;
    lastSound = land;
    timeline.call(() => feedback(1.1, first), [], land);
  }
  frame();
  return timeline;
}
