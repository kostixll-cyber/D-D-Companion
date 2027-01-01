import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { chromium, webkit } from "playwright";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
import jsQR from "jsqr";

const desk = "http://127.0.0.1:3818";
const id = randomBytes(8).toString("hex");
const portable = process.argv[2];
let child, html, join, origin, exited;
async function start() {
  const cwd = portable ? resolve(portable) : process.cwd();
  html = "";
  child = spawn(
    portable ? resolve(cwd, "runtime/node.exe") : process.execPath,
    portable ? ["server/host.mjs"] : ["--import", "tsx", "server/wifi.mjs"],
    {
      cwd,
      env: { ...process.env, EMBER_TEST_ID: id },
      stdio: ["ignore", "pipe", "inherit"],
      windowsHide: true,
    },
  );
  exited = once(child, "exit");
  let ready = false;
  child.stdout.on("data", (b) => {
    process.stdout.write(b);
    if (b.toString().includes(desk)) ready = true;
  });
  for (let i = 0; i < 200 && !ready && child.exitCode === null; i++)
    await sleep(100);
  assert(ready && child.exitCode === null, "Test server not available");
  html = await (await fetch(desk)).text();
  join = html.match(/href="(http:[^"]+\/join\/[a-f0-9]+)#rooms"/)[1];
  origin = new URL(join).origin;
  assert.notEqual(new URL(join).hostname, "127.0.0.1", "Wi-Fi required");
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const path = html.match(/action="(\/stop\/[a-f0-9]+)"/)?.[1];
  if (path)
    assert.equal(
      (await fetch(desk + path, { method: "POST", headers: { origin: desk } }))
        .status,
      200,
    );
  else child.kill();
  assert.equal((await exited)[0], 0);
}
async function scan(page, locator) {
  const png = await locator.screenshot();
  const data = await page.evaluate(async (base64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + base64;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const c = canvas.getContext("2d");
    c.drawImage(img, 0, 0);
    return {
      w: img.width,
      h: img.height,
      p: [...c.getImageData(0, 0, img.width, img.height).data],
    };
  }, png.toString("base64"));
  const decoded = jsQR(new Uint8ClampedArray(data.p), data.w, data.h);
  assert(decoded, "Could not read QR");
  return decoded.data;
}
let browser, phone;
try {
  await start();
  assert.equal((await fetch(origin + "/api/health")).status, 403);
  browser = await chromium.launch();
  const pc = await browser.newPage({ viewport: { width: 1250, height: 800 } });
  pc.setDefaultTimeout(10000);
  await pc.goto(desk);
  await pc.screenshot({ path: ".test-data/wifi-dashboard.png" });
  const scanned = await scan(pc, pc.locator("aside svg"));
  assert.equal(scanned, join);
  await pc.goto(scanned + "#rooms");
  assert.equal(new URL(pc.url()).hash, "#rooms");
  const password = randomBytes(16).toString("hex");
  const register = await pc.request.post(origin + "/api/register", {
    data: {
      login: "host" + id,
      password,
      confirm: password,
      firstName: "Тест",
      lastName: "Мастер",
      gender: "other",
      invite: html.match(/#owner=([a-f0-9]+)/)[1],
    },
  });
  assert.equal((await register.json()).user.admin, true);
  const room = await (
    await pc.request.post(origin + "/api/rooms", {
      data: { action: "create", name: "Тест сети", private: true },
    })
  ).json();
  assert(room.id);
  await pc.goto(origin + "/?open=1#room=" + room.id);
  await pc.getByRole("button", { name: "QR", exact: true }).click();
  const roomLink = await scan(pc, pc.locator(".qr svg"));
  assert.equal(roomLink, join + "#room=" + room.id);
  phone = await webkit.launch();
  const player = await phone.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  player.setDefaultTimeout(10000);
  await player.goto(roomLink);
  await player.getByText("ПРИГЛАШЕНИЕ В КОМНАТУ").waitFor();
  assert.equal(await player.evaluate(() => crypto.randomUUID().length), 36);
  assert(
    await player.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await phone.close();
  console.log("Both QR codes decoded. WebKit mobile invitation OK.");
  const party = spawn(process.execPath, ["tools/party.mjs", origin], {
    env: { ...process.env, EMBER_JOIN_URL: join },
    stdio: "inherit",
    windowsHide: true,
  });
  assert.equal((await once(party, "exit"))[0], 0);
  const old = join;
  await stop();
  await start();
  assert.notEqual(old, join);
  assert(!html.includes("#owner="));
  assert.equal((await pc.request.get(origin + "/api/me")).status(), 403);
  await pc.goto(old);
  await pc.getByLabel("Код").fill(join.split("/").pop());
  await pc.getByRole("button", { name: "Подключиться" }).click();
  await pc.getByText("Мои персонажи", { exact: true }).first().waitFor();
  const saved = await pc.request.post(origin + "/api/rooms", {
    data: { action: "read", roomId: room.id },
  });
  assert.equal((await saved.json()).name, "Тест сети");
  console.log(
    "Restart, old ticket rejection, manual entry and persisted room OK.",
  );
} finally {
  await phone?.close();
  await browser?.close();
  await stop();
}
