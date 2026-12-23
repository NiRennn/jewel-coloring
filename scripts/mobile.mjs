import { chromium } from "playwright";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 360, height: 720 },
    isMobile: true,
    hasTouch: true,
  });
  p.on("pageerror", (e) => console.log(e.message));
  await p.route("https://telegram.org/**", (r) =>
    r.fulfill({ status: 200, body: "", contentType: "text/javascript" }),
  );
  const url = process.env.GAME_URL || "http://127.0.0.1:5173/";
  p.setDefaultTimeout(7500);
  await p.goto(url + "#/levels");
  await p.waitForTimeout(800);
  await p.screenshot({ path: "levels.local.png", fullPage: true });
  await p.goto(url + "#/editor");
  await p.locator("input[type=file]").setInputFiles("home.local.png");
  await p.getByText("Создать уровень").click();
  await p.getByText("Играть").click();
  await p.locator("canvas").waitFor();
  await p.getByLabel("Назад").click();
  await p.getByText("Экспорт JSON").waitFor();
  console.log("editor return ok");
  await p.goto(url + "#/daily");
  await p.locator("canvas").waitFor();
  if (await p.getByLabel("Расширить буфер").count())
    throw Error("Manual expansion still present");
  console.log(await p.locator("button").count());
  await p.goto(url + "?brand=wear#/play/14");
  await p.locator("canvas").waitFor();
  const c = await p.context().newCDPSession(p);
  await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await p.mouse.move(180, 300);
  await p.mouse.wheel(0, -300);
  await p.waitForTimeout(800);
  await p.screenshot({ path: "rocket.local.png" });
  await p.goto(url + "?brand=coffee");
  await p.waitForTimeout(800);
  console.log(await p.locator("body").innerText());
} finally {
  await browser.close();
}
