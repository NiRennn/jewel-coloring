import { Container, Sprite, Texture } from "pixi.js";
import { gsap } from "gsap";
import type { Level } from "./engine";

function sparkle() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const halo = ctx.createRadialGradient(64, 64, 3, 64, 64, 63);
  halo.addColorStop(0, "#fff");
  halo.addColorStop(0.52, "#fffbd895");
  halo.addColorStop(1, "#fff0");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 128, 128);
  ctx.translate(64, 64);
  ctx.fillStyle = "white";
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(0, -62);
    ctx.quadraticCurveTo(6, -6, 62, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.fill();
  return Texture.from(c);
}

// A shared texture and one playhead per colour keep the wave anchored during zoom.
export function createShine(stage: Container, l: Level, render: () => void) {
  const texture = sparkle();
  const running = new Set<() => void>();
  function play(color: number | "all", finish?: () => void) {
    const gems = l.target.flatMap((v, i) => {
      if (!v || (color !== "all" && v !== color)) return [];
      const x = i % l.w,
        y = Math.floor(i / l.w);
      const star = new Sprite(texture);
      star.anchor.set(0.5);
      star.position.set(x * 96 + 43, y * 96 + 40);
      star.zIndex = 3;
      star.visible = false;
      stage.addChild(star);
      return [{ star, position: x + y * 0.65 }];
    });
    const min = Math.min(...gems.map((g) => g.position)),
      max = Math.max(...gems.map((g) => g.position));
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sweep = reduced
      ? 0
      : color === "all"
        ? 1.05
        : Math.min(0.62, (max - min) * 0.075);
    const pulse = reduced ? 0.22 : 0.38;
    const clock = { time: 0 };
    function clear() {
      tween.kill();
      running.delete(clear);
      for (const { star } of gems) star.destroy();
      render();
    }
    const tween = gsap.to(clock, {
      time: sweep + pulse,
      duration: sweep + pulse,
      ease: "none",
      onUpdate() {
        for (const { star, position } of gems) {
          const t =
            (clock.time - (sweep * (position - min)) / (max - min || 1)) /
            pulse;
          star.visible = t > 0 && t < 1;
          if (!star.visible) continue;
          const intensity = Math.sin(t * Math.PI);
          star.alpha = intensity * (reduced ? 0.5 : 1);
          star.scale.set(reduced ? 0.6 : 0.24 + 0.74 * intensity);
          star.rotation = reduced ? 0 : (t - 0.5) * 0.8;
        }
        render();
      },
      onComplete() {
        clear();
        finish?.();
      },
    });
    running.add(clear);
  }
  function reset() {
    running.forEach((clear) => clear());
  }
  return {
    play,
    reset,
    destroy() {
      reset();
      texture.destroy(true);
    },
  };
}
