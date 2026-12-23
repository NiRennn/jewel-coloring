import { useLayoutEffect, useRef } from "react";
import type { Art } from "./engine";
import { brand } from "./config";
type Finish = "fixed" | "normal" | "selected" | "socket" | "target";
export function tile(color: string, mode: Finish = "normal") {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  const cut = Math.min(0.38, 0.21 + brand.radius * 0.34);
  function octagon(radius: number, y: number) {
    const a = radius * (1 - 2 * cut);
    return [
      [-a, -radius],
      [a, -radius],
      [radius, -a],
      [radius, a],
      [a, radius],
      [-a, radius],
      [-radius, a],
      [-radius, -a],
    ].map(([x, h]) => [48 + x, y + h]);
  }
  function polygon(points: number[][], fill: string | CanvasGradient) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function shade(y: number, end: number, top: string, bottom: string) {
    const g = ctx.createLinearGradient(0, y, 0, end);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    return g;
  }
  if (mode === "socket" || mode === "target") {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 96, 96);
    ctx.fillStyle = "#ffffff35";
    ctx.fillRect(0, 0, 96, 96);
    ctx.strokeStyle = "#33122f1c";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 96, 96);
    polygon(octagon(39, 51), "#ffffff77");
    polygon(octagon(39, 47), color);
    polygon(octagon(39, 47), shade(8, 78, "#260b3a78", "#290b3214"));
    polygon(octagon(36, 51), color);
    polygon(octagon(36, 51), shade(14, 86, "#26063938", "#3207360a"));
    if (mode === "target") {
      polygon(octagon(39, 48), "#ffffff14");
      ctx.strokeStyle = "#ffffff88";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    return canvas;
  }
  const rim = octagon(38, 44),
    face = octagon(24, 38);
  polygon(octagon(40, 52), "#28103855");
  polygon(octagon(38, 49), color);
  polygon(octagon(38, 49), "#22062e9a");
  polygon(rim, color);
  const facets = [
    "#ffffff91",
    "#ffffff4d",
    "#ffffff13",
    "#34042a40",
    "#23043875",
    "#2e053b57",
    "#30133722",
    "#ffffff57",
  ];
  rim.forEach((point, i) => {
    const j = (i + 1) % 8;
    polygon([point, rim[j], face[j], face[i]], facets[i]);
  });
  polygon(face, color);
  polygon(face, shade(14, 62, "#ffffff55", "#ffffff04"));
  polygon(
    [
      [25, 22],
      [34, 13],
      [53, 13],
      [46, 18],
      [36, 19],
      [27, 27],
    ],
    "#ffffff66",
  );
  if (mode === "fixed") {
    // Set stones sit flush with the pixel and catch light along the upper edge.
    polygon(octagon(39, 48), color);
    polygon(octagon(39, 48), shade(8, 88, "#ffffff55", "#19072735"));
    polygon(octagon(28, 43), color);
    polygon(octagon(28, 43), shade(15, 72, "#ffffff61", "#ffffff10"));
    polygon(
      [
        [18, 30],
        [33, 12],
        [63, 12],
        [56, 20],
        [35, 21],
      ],
      "#ffffff65",
    );
  }
  if (mode === "selected") polygon(rim, "#ffffff15");
  return canvas;
}
export function renderArt(a: Art, size = 36, flat = false) {
  const canvas = document.createElement("canvas");
  canvas.width = a.w * size;
  canvas.height = (a.target.length / a.w) * size;
  const ctx = canvas.getContext("2d")!,
    tiles = a.colors.map((c) => {
      const base = tile(c, "socket");
      base.getContext("2d")!.drawImage(tile(c, "fixed"), 0, 0);
      return base;
    });
  a.target.forEach((v, i) => {
    if (!v) return;
    const x = (i % a.w) * size,
      y = Math.floor(i / a.w) * size;
    if (flat) {
      ctx.fillStyle = a.colors[v - 1];
      ctx.fillRect(x, y, size, size);
    } else ctx.drawImage(tiles[v - 1], x, y, size, size);
  });
  return canvas;
}
export function Preview({ art, flat = false }: { art: Art; flat?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    ref.current!.replaceChildren(renderArt(art, Math.ceil(540 / art.w), flat));
  }, [art, flat]);
  return <span ref={ref} role="img" aria-label={art.name} />;
}
export function download(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
