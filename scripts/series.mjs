import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  await p.route("https://telegram.org/**", (r) =>
    r.fulfill({ status: 200, body: "", contentType: "text/javascript" }),
  );
  const url = process.env.GAME_URL || "http://127.0.0.1:5173/";
  await p.goto(url);
  await p.waitForSelector('a[href="#/play/0"]');
  const { w, targets } = await p.evaluate(async () => {
    const { levels } = await import("/src/config.ts");
    const l = levels[12],
      n = l.target.length;
    const cells = l.target.concat(Array(l.capacity).fill(0));
    // Isolate three separate sockets with the same target colour.
    const targets = [];
    for (let k = 0; k < n && targets.length < 3; k++) {
      if (
        l.target[k] !== 2 ||
        targets.some(
          (t) =>
            Math.abs((k % l.w) - (t % l.w)) <= 1 &&
            Math.abs(Math.floor(k / l.w) - Math.floor(t / l.w)) <= 1,
        )
      )
        continue;
      targets.push(k);
      cells[k] = 0;
    }
    cells.fill(2, n, n + targets.length);
    const { fresh } = await import("/src/storage.ts");
    localStorage.setItem(
      "pixel:studio",
      JSON.stringify({ ...fresh(), games: { 12: { cells, moves: 10 } } }),
    );
    return { w: l.w, targets };
  });
  assert.equal(targets.length, 3);
  await p.goto(url + "#/play/12");
  await p.reload();
  await p.locator("canvas").waitFor();
  await p.waitForTimeout(600);
  const box = await p.locator("canvas").locator("..").boundingBox();
  const size =
    Math.min(box.width - Math.round(box.width * 0.095), box.height - 16) / w;
  await p.getByLabel("Буфер 2", { exact: true }).tap();
  for (const [i, k] of targets.entries()) {
    await p.touchscreen.tap(
      box.x + box.width / 2 + ((k % w) + 0.5 - w / 2) * size,
      box.y + box.height / 2 + (Math.floor(k / w) + 0.5 - w / 2) * size,
    );
    await p.waitForFunction(
      (i) =>
        JSON.parse(localStorage["pixel:studio"]).games[12].moves === 11 + i,
      i,
      { timeout: 3000 },
    );
    if (i < 2)
      assert.equal(await p.locator("[data-selected=true]").count(), 2 - i);
  }
  await p.waitForTimeout(570);
  assert.equal(await p.locator('[aria-busy="true"]').count(), 1);
  await p.screenshot({ path: "shine.local.png", scale: "css" });
  await p.getByText("Картина готова!").waitFor({ timeout: 3000 });
  console.log("One tray selection, three consecutive placements, victory");
} finally {
  await browser.close();
}
