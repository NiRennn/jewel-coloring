import type { Art } from "./engine";
// Median cut along the channel with the largest range.
export function quantize(
  data: Uint8ClampedArray,
  w: number,
  count: number,
  name: string,
): Art {
  const target = Array<number>(data.length / 4).fill(0);
  const visible = target.flatMap((_, i) => (data[i * 4 + 3] >= 100 ? [i] : []));
  if (!visible.length) throw Error("Изображение прозрачное");
  function bucket(ids: number[]) {
    const ranges = [0, 1, 2].map((c) => {
      const values = ids.map((i) => data[i * 4 + c]);
      return Math.max(...values) - Math.min(...values);
    });
    const span = Math.max(...ranges);
    return { ids, span, axis: ranges.indexOf(span) };
  }
  const buckets = [bucket(visible)];
  while (buckets.length < count) {
    buckets.sort((a, b) => b.span - a.span);
    const { ids, span, axis } = buckets[0];
    if (!span) break;
    ids.sort((a, b) => data[a * 4 + axis] - data[b * 4 + axis]);
    const mid = Math.floor(ids.length / 2);
    buckets.splice(0, 1, bucket(ids.slice(0, mid)), bucket(ids.slice(mid)));
  }
  const colors: string[] = [];
  for (const { ids } of buckets) {
    const hex =
      "#" +
      [0, 1, 2]
        .map((c) =>
          Math.round(ids.reduce((s, i) => s + data[i * 4 + c], 0) / ids.length)
            .toString(16)
            .padStart(2, "0"),
        )
        .join("");
    if (!colors.includes(hex)) colors.push(hex);
    ids.forEach((i) => (target[i] = colors.indexOf(hex) + 1));
  }
  return { w, name, colors, target };
}
export function pixelate(
  img: HTMLImageElement,
  w: number,
  h: number,
  count: number,
  name: string,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  return quantize(ctx.getImageData(0, 0, w, h).data, w, count, name);
}
