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
  });
  p.setDefaultTimeout(5000);
  await p.route("https://telegram.org/**", (r) =>
    r.fulfill({ status: 200, body: "", contentType: "text/javascript" }),
  );
  await p.goto((process.env.GAME_URL || "http://127.0.0.1:5173/") + "#/editor");
  const initial = Array(64).fill(0);
  for (const i of [0, 9, 4]) initial[i] = 1;
  for (const i of [1, 3, 5]) initial[i] = 2;
  const level = {
    w: 8,
    name: "Проверка",
    colors: ["#14bd82", "#ec5361"],
    initial,
    target: initial.map((v) => (v ? 3 - v : 0)),
    capacity: 12,
    max: 24,
  };
  await p.locator("input[type=file]").setInputFiles({
    name: "tray.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(level)),
  });
  await p.getByText("Играть").click();
  await p.locator("canvas").waitFor();
  await p.waitForTimeout(600);
  const move = async (a, b) => {
    const box = await p.locator("canvas").locator("..").boundingBox();
    const size =
      Math.min(box.width - Math.round(box.width * 0.095), box.height - 16) / 8;
    for (const k of [a, b]) {
      if (k >= 64)
        await p.getByLabel("Буфер " + (k - 63), { exact: true }).tap();
      else
        await p.touchscreen.tap(
          box.x + box.width / 2 + ((k % 8) - 3.5) * size,
          box.y + box.height / 2 + (Math.floor(k / 8) - 3.5) * size,
        );
    }
    await p.locator('[aria-busy="false"]').waitFor();
  };
  await move(0, 64);
  assert.equal(await p.locator("button img").count(), 2);
  await move(1, 66);
  await move(4, 67);
  const colors = await p
    .locator("button img")
    .evaluateAll((imgs) => imgs.map((im) => im.src));
  assert.equal(colors.length, 4);
  assert.equal(colors[0], colors[2]);
  assert.notEqual(colors[2], colors[3]);
  await move(3, 4);
  await move(5, 9);
  const board = p.locator("canvas").locator("..");
  const before = await board.boundingBox();
  const trayTop = async () =>
    (await p.locator('[aria-label="Буфер"]').boundingBox()).y;
  const oldTop = await trayTop();
  if (process.env.TEST_ZOOM) {
    const size =
      Math.min(
        before.width - Math.round(before.width * 0.095),
        before.height - 16,
      ) / 8;
    await p.mouse.move(
      before.x + before.width / 2 - 3.5 * size,
      before.y + before.height / 2 - 3.5 * size,
    );
    await p.mouse.wheel(0, -110);
    await p.waitForTimeout(200);
  }
  await move(67, 0);
  await p.waitForTimeout(250);
  assert.ok((await trayTop()) < oldTop, "the second row must appear");
  assert.deepEqual(
    await board.boundingBox(),
    before,
    "tray growth must not resize the board",
  );
  assert.equal(await p.getByLabel(/^Буфер \d+$/).count(), 16);
  await p.getByText("+4", { exact: true }).waitFor();
  assert.equal(await p.getByLabel("Расширить буфер").count(), 0);
  // Fill an entire row and four more slots with realistic saved pieces.
  const url = process.env.GAME_URL || "http://127.0.0.1:5173/";
  await p.evaluate(async () => {
    const { levels } = await import("/src/config.ts");
    const { fresh } = await import("/src/storage.ts");
    const l = levels[2],
      cells = l.target.slice();
    const colors = l.colors
      .map((_, i) => i + 1)
      .sort(
        (a, b) =>
          cells.filter((v) => v === b).length -
          cells.filter((v) => v === a).length,
      );
    for (const c of colors.slice(0, 2))
      for (let i = 0; i < 8; i++) {
        const k = cells.indexOf(c);
        cells[k] = 0;
        cells.push(c);
      }
    cells.push(...Array(4).fill(0));
    localStorage.setItem(
      "pixel:studio",
      JSON.stringify({ ...fresh(), games: { 2: { cells, moves: 12 } } }),
    );
  });
  await p.goto(url + "#/play/2");
  await p.reload();
  await p.locator("canvas").waitFor();
  await p.waitForTimeout(500);
  assert.equal(await p.locator("button img").count(), 16);
  await p.getByLabel("Буфер 12", { exact: true }).tap();
  for (const width of [320, 375, 430, 518]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForTimeout(200);
    const fits = await p.locator('[aria-label="Буфер"]').evaluate((tray) => {
      const r = tray.getBoundingClientRect();
      const buttons = [...tray.querySelectorAll("button")];
      return (
        buttons.every(
          (b) => Math.abs(b.offsetWidth - buttons[0].offsetWidth) <= 1,
        ) &&
        [...tray.querySelectorAll("img")].every((img) => {
          const box = img.getBoundingClientRect();
          return (
            box.left >= r.left &&
            box.right <= r.right &&
            box.bottom <= r.bottom &&
            box.top >= r.top
          );
        })
      );
    });
    assert.ok(fits, "tray overflow at " + width);
  }
  await p.screenshot({ path: "tray.local.png", scale: "css" });
  console.log("Diagonal pickup, green-green-green-red, automatic +4 verified");
} finally {
  await browser.close();
}
