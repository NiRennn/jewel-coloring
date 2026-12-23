import { createShine } from "./shine";
import { Application, Sprite, Texture } from "pixi.js";
import { gsap } from "gsap";
import { tile } from "./tiles";
import { group, type Level, type Game } from "./engine";
export function mount(host: HTMLElement, l: Level, tap: (i: number) => void) {
  const app = new Application(),
    textures = new Map<string, Texture>(),
    sprites: Sprite[] = [],
    sockets: Sprite[] = [];
  let recenter: gsap.core.Tween | undefined;
  const rows = l.target.length / l.w;
  let ready = false,
    disposed = false,
    scale = 1,
    x = 0,
    y = 0,
    size = 1,
    bleed = 0,
    game: Game,
    selected = -1,
    hidden: number[] = [];
  const events = new AbortController(),
    options = { signal: events.signal };
  function render() {
    if (ready && !disposed && !document.hidden) app.render();
  }
  const shine = createShine(app.stage, l, render);
  function layout() {
    const w = host.clientWidth,
      h = host.clientHeight;
    const inset = Math.max(16, Math.round(w * 0.095));
    size = Math.min((w - inset) / l.w, (h - 16) / rows) * scale;
    // At fit scale the image is centred. Once magnified allow a margin
    // on either axis so the outermost sockets can be moved under a fingertip.
    const pan = (offset: number, extent: number, viewport: number) => {
      const slack =
        Math.min(1, (scale - 1) * 2) * Math.min(viewport * 0.22, extent * 0.45);
      const limit = Math.max(0, (extent - viewport) / 2) + slack;
      return Math.min(limit, Math.max(-limit, offset));
    };
    x = pan(x, size * l.w, w);
    y = pan(y, size * rows, h);
    app.stage.position.set(
      (w - size * l.w) / 2 + x,
      (h - size * rows) / 2 + y + bleed,
    );
    app.stage.scale.set(size / 96);
    render();
  }
  function resize() {
    if (!ready) return;
    // Keep fit and pinch coordinates relative to the unobstructed play area.
    bleed = Math.max(0, Math.ceil(host.getBoundingClientRect().top));
    app.canvas.style.top = -bleed + "px";
    app.renderer.resize(host.clientWidth, host.clientHeight + bleed + 16);
    layout();
  }
  const observer = new ResizeObserver(resize);
  function texture(color: number, mode: Parameters<typeof tile>[1]) {
    const key = mode + String(color);
    if (!textures.has(key))
      textures.set(key, Texture.from(tile(l.colors[color - 1], mode)));
    return textures.get(key)!;
  }
  function paint(g: Game, sel: number, hide: number[] = []) {
    game = g;
    selected = sel;
    hidden = hide;
    if (!ready) return;
    const active = new Set(group(l, g, sel));
    const moving = new Set(hide);
    const raised: Sprite[] = [];
    l.target.forEach((v, i) => {
      if (!v) return;
      const s = sprites[i],
        value = g.cells[i],
        picked = active.has(i);
      sockets[i].texture = texture(
        v,
        !hide.length && !value && g.cells[sel] === v ? "target" : "socket",
      );
      s.visible = !!value && !moving.has(i);
      if (value)
        s.texture = texture(
          value,
          picked ? "selected" : value === v ? "fixed" : "normal",
        );
      const alreadyRaised = s.zIndex === 2;
      gsap.killTweensOf(s);
      s.y = Math.floor(i / l.w) * 96 + 48;
      s.zIndex = picked ? 2 : 1;
      s.scale.set(picked ? 1.06 : 1);
      if (picked) {
        if (alreadyRaised || hide.length) s.y -= 30;
        else raised.push(s);
      }
    });
    if (raised.length)
      gsap.to(raised, {
        y: "-=30",
        duration: 0.15,
        ease: "back.out(1.4)",
        onUpdate: render,
      });
    render();
  }
  app
    .init({
      width: 1,
      height: 1,
      resolution: Math.min(3, Math.max(2, devicePixelRatio)),
      autoDensity: true,
      backgroundAlpha: 0,
      autoStart: false,
      preference: ["webgl", "canvas"],
    })
    .then(() => {
      if (disposed) {
        app.destroy(true);
        return;
      }
      host.append(app.canvas);
      app.stage.sortableChildren = true;
      l.target.forEach((v, i) => {
        if (v) {
          const socket = new Sprite(texture(v, "socket"));
          socket.position.set((i % l.w) * 96, Math.floor(i / l.w) * 96);
          sockets[i] = socket;
          app.stage.addChild(socket);
          const s = new Sprite();
          s.anchor.set(0.5);
          s.x = (i % l.w) * 96 + 48;
          sprites[i] = s;
          app.stage.addChild(s);
        }
      });
      ready = true;
      observer.observe(host);
      resize();
      paint(game, selected, hidden);
    });
  const pointers = new Map<number, PointerEvent>();
  let first: PointerEvent | null = null;
  function gesture() {
    const [a, b] = pointers.values(),
      r = host.getBoundingClientRect();
    return {
      cx: (a.clientX + (b || a).clientX) / 2 - r.left - r.width / 2,
      cy: (a.clientY + (b || a).clientY) / 2 - r.top - r.height / 2,
      d: b
        ? Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
        : 1,
    };
  }
  function zoom(f: number, cx: number, cy: number) {
    const old = scale;
    scale = Math.min(5, Math.max(1, old * f));
    x = cx + ((x - cx) * scale) / old;
    y = cy + ((y - cy) * scale) / old;
    layout();
  }
  host.addEventListener(
    "pointerdown",
    (e) => {
      if (!ready || hidden.length) return;
      host.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, e);
      first = pointers.size === 1 ? e : null;
    },
    options,
  );
  host.addEventListener(
    "pointermove",
    (e) => {
      if (hidden.length || !pointers.has(e.pointerId)) return;
      if (
        first &&
        Math.hypot(first.clientX - e.clientX, first.clientY - e.clientY) < 6
      )
        return;
      first = null;
      const a = gesture();
      pointers.set(e.pointerId, e);
      const b = gesture();
      x += b.cx - a.cx;
      y += b.cy - a.cy;
      zoom(b.d / a.d, b.cx, b.cy);
    },
    options,
  );
  host.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (hidden.length) return;
      const r = host.getBoundingClientRect();
      zoom(
        Math.exp(-e.deltaY * 0.002),
        e.clientX - r.left - r.width / 2,
        e.clientY - r.top - r.height / 2,
      );
    },
    { ...options, passive: false },
  );
  host.addEventListener(
    "pointercancel",
    (e) => {
      first = null;
      pointers.delete(e.pointerId);
    },
    options,
  );
  host.addEventListener(
    "pointerup",
    (e) => {
      pointers.delete(e.pointerId);
      if (!first || hidden.length) return;
      first = null;
      const r = host.getBoundingClientRect(),
        col = Math.floor((e.clientX - r.left - app.stage.x) / size),
        row = Math.floor((e.clientY - r.top + bleed - app.stage.y) / size);
      const hit =
        col >= 0 && col < l.w && row >= 0 && row < rows ? row * l.w + col : -1;
      // A fingertip can cover several small cells. Snap only an imprecise
      // drop near a compatible socket, never a tap on a different loose gem.
      if (
        selected >= 0 &&
        (!game.cells[hit] || game.cells[hit] === l.target[hit])
      ) {
        const px = (e.clientX - r.left - app.stage.x) / size,
          py = (e.clientY - r.top + bleed - app.stage.y) / size;
        let distance = Math.min(1.65, Math.max(0.75, 18 / size)),
          best = -1;
        for (let y = row - 2; y <= row + 2; y++)
          for (let x = col - 2; x <= col + 2; x++) {
            const k = y * l.w + x;
            if (
              x < 0 ||
              x >= l.w ||
              y < 0 ||
              y >= rows ||
              game.cells[k] ||
              l.target[k] !== game.cells[selected]
            )
              continue;
            const d = Math.hypot(px - x - 0.5, py - y - 0.5);
            if (d < distance) {
              distance = d;
              best = k;
            }
          }
        if (best >= 0) {
          tap(best);
          return;
        }
      }
      if (hit >= 0) tap(hit);
    },
    options,
  );
  document.addEventListener("visibilitychange", render, options);
  return {
    paint,
    shine: shine.play,
    finish(onComplete: () => void) {
      shine.reset();
      const play = () => shine.play("all", onComplete);
      if (
        scale === 1 ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        x = y = 0;
        scale = 1;
        layout();
        play();
        return;
      }
      const camera = { x, y, scale };
      recenter = gsap.to(camera, {
        x: 0,
        y: 0,
        scale: 1,
        duration: 0.32,
        ease: "power2.out",
        onUpdate() {
          ({ x, y, scale } = camera);
          layout();
        },
        onComplete: play,
      });
    },
    reset() {
      shine.reset();
      x = y = 0;
      scale = 1;
      if (ready) layout();
    },
    rect(i: number) {
      const r = host.getBoundingClientRect();
      return new DOMRect(
        r.left + app.stage.x + (i % l.w) * size,
        r.top - bleed + app.stage.y + Math.floor(i / l.w) * size,
        size,
        size,
      );
    },
    destroy() {
      disposed = true;
      recenter?.kill();
      shine.destroy();
      events.abort();
      observer.disconnect();
      sprites.forEach((s) => gsap.killTweensOf(s));
      if (ready) app.destroy(true, { children: true });
      textures.forEach((t) => t.destroy(true));
    },
  };
}
