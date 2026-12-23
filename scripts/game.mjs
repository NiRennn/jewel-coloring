import { chromium } from "playwright";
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
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await p.route("https://telegram.org/**", (r) =>
    r.fulfill({ status: 200, body: "", contentType: "text/javascript" }),
  );
  await p.goto(process.env.GAME_URL || "http://127.0.0.1:5173/");
  p.setDefaultTimeout(8500);
  async function shot(name) {
    await p.waitForTimeout(900);
    console.log(await p.locator("body").innerText());
    await p.screenshot({ path: name + ".local.png" });
  }
  await shot("home");
  await p.locator('[href="#/play/0"]').tap();
  await shot("game");
  const canvas = p.locator("canvas").locator("..");
  for (let i = 0; i < 120; i++) {
    const step = await p.evaluate(async () => {
      const { levels } = await import("/src/config.ts"),
        { next } = await import("/src/engine.ts");

      const l = levels[0],
        g = JSON.parse(localStorage["pixel:studio"]).games[0];
      const action = next(l, g);
      if (!action) return null;
      const selected = Number(
        document.querySelector("[data-selection]").dataset.selection,
      );
      const { group } = await import("/src/engine.ts");
      if (action && group(l, g, selected).includes(action[0]))
        return [action[1]];
      return action;
    });
    if (!step) break;
    const r = await canvas.boundingBox(),
      s =
        Math.min(
          r.width - Math.max(16, Math.round(r.width * 0.095)),
          r.height - 16,
        ) / 12;
    for (let k of step) {
      if (k >= 144)
        await p.getByLabel("Буфер " + (k - 143), { exact: true }).tap();
      else
        await p.touchscreen.tap(
          r.x + r.width / 2 + ((k % 12) - 5.5) * s,
          r.y + r.height / 2 + (Math.floor(k / 12) - 5.5) * s,
        );
    }
    await p.waitForFunction(
      (i) => JSON.parse(localStorage["pixel:studio"]).games[0].moves > i,
      i,
    );
  }
  await shot("won");
  await p.reload();
  await shot("restored");
  await p.getByText("Картина готова!").waitFor();
} finally {
  await browser.close();
}
