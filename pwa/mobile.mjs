import { chromium, webkit, devices, request, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import files from "@fastify/static";
import { createApp } from "../server/app.ts";
import { initial } from "../src/rules.ts";

const app = await createApp();
let version = 1;
let needsLogin = false;
let gatewayDown = false;
app.addHook("onRequest", async (req, reply) => {
  if (gatewayDown && req.url === "/api/me")
    return reply.type("text/html").code(502).send("ERR_NGROK_8012");
  if (req.url.startsWith("/connect.html?renew=")) gatewayDown = false;
  if (!needsLogin) return;
  if (req.url === "/api/me") return reply.redirect("/external-login");
  if (req.url.startsWith("/connect.html?renew=")) needsLogin = false;
});
const worker = readFileSync("dist/sw.js", "utf8");
const index = readFileSync("dist/index.html", "utf8");
app.get("/sw.js", (_, reply) =>
  reply
    .header("cache-control", "no-store")
    .type("application/javascript")
    .send(
      worker
        .replace(/mydungeon-([a-f0-9-]+)/, "mydungeon-$1-" + version)
        .replace(
          "const paths=[",
          version === 3 ? 'const paths=["/missing-asset",' : "const paths=[",
        ),
    ),
);
app.get("/index.html", (_, reply) =>
  reply
    .type("text/html")
    .send(
      index.replace(
        "<head>",
        '<head><meta name="test-release" content="' + version + '">',
      ),
    ),
);
await app.register(files, { root: resolve("dist") });
const baseURL = await app.listen({ host: "127.0.0.1", port: 0 });
async function post(ctx, path, data) {
  const r = await ctx.post(baseURL + "/api/" + path, { data });
  if (!r.ok()) throw Error(await r.text());
  return r.json();
}
const register = (ctx) =>
  post(ctx, "register", {
    login: "pwa" + randomUUID().slice(0, 8),
    password: "Test-pass-2026",
    confirm: "Test-pass-2026",
    firstName: "Лира",
    lastName: "Лунная",
    gender: "female",
  });
async function run(engine, device) {
  const channel =
    engine === chromium
      ? existsSync("C:/Program Files/Google/Chrome/Application/chrome.exe")
        ? "chrome"
        : existsSync(
              "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
            )
          ? "msedge"
          : undefined
      : undefined;
  const browser = await engine.launch({ channel });
  const master = await request.newContext();
  try {
    version = 1;
    const ctx = await browser.newContext({
      ...devices[device],
      locale: "ru-RU",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // WebKit has no Chromium lifecycle controls. Drop live updates while hidden.
    let suspended = false,
      missed = 0;
    if (engine === webkit)
      await page.routeWebSocket(/socket\.io/, (socket) => {
        const server = socket.connectToServer();
        server.onMessage((data) => {
          if (suspended && String(data).includes("refresh")) {
            missed++;
            return;
          }
          socket.send(data);
        });
      });
    await register(master);
    const { id: roomId } = await post(master, "rooms", {
      action: "create",
      name: "Застава",
      private: false,
    });
    const { user } = await register(ctx.request);
    const { draft } = await post(ctx.request, "draft", {});
    const { characters } = await post(ctx.request, "characters", {
      ...initial,
      firstName: "Лира",
      lastName: "Лунная",
      revision: draft.revision,
    });
    await post(ctx.request, "rooms", {
      action: "join",
      roomId,
      characterId: characters[0].id,
    });
    const hurt = () =>
      post(master, "rooms", {
        action: "hp",
        roomId,
        userId: user.id,
        delta: -1,
        id: randomUUID(),
      });
    const url = baseURL + "/#room=" + roomId;
    await page.goto(url);
    const hp = page.getByTestId("room-hp");
    await expect(hp).toBeVisible();
    const [start, max] = (await hp.innerText()).split("/").map(Number);
    const check = (n) =>
      expect(hp).toHaveText(
        new RegExp("^" + (start - n) + "\\s*/\\s*" + max + "$"),
        { timeout: 8000 },
      );
    await page.waitForFunction(() => navigator.serviceWorker?.controller);
    console.log(device, "worker ready");
    await ctx.setOffline(true);
    await expect(page.getByText("Нет связи", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Покинуть комнату" }).click();
    await expect(page.getByRole("alert")).toHaveText("Нет связи с сервером");
    await hurt();
    await check(0);
    await ctx.setOffline(false);
    await check(1);
    await expect(page.getByText("В сети", { exact: true })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Покинуть комнату" }),
    ).toBeVisible();
    console.log(device, "reconnected");
    suspended = true;
    const cdp = engine === chromium ? await ctx.newCDPSession(page) : null;
    if (cdp) await cdp.send("Page.setWebLifecycleState", { state: "frozen" });
    else
      await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
    await hurt();
    if (!cdp) {
      await expect.poll(() => missed).toBeGreaterThan(0);
      await check(1);
    }
    suspended = false;
    if (cdp) await cdp.send("Page.setWebLifecycleState", { state: "active" });
    else
      await page.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
        window.dispatchEvent(new Event("pageshow"));
      });
    await check(2);
    console.log(device, "resumed");
    await ctx.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByText(/Нет связи|Нет сети/).first()).toBeVisible();
    await expect(page.locator("input[name=login]")).toHaveCount(0);
    await hurt();
    await ctx.setOffline(false);
    await check(3).catch(async (e) => {
      console.log(
        await page.evaluate(() => [
          location.hash,
          navigator.onLine,
          document.visibilityState,
          document.body.innerText.slice(0, 200),
        ]),
      );
      throw e;
    });
    console.log(device, "offline start recovered");
    needsLogin = true;
    await page.reload({ waitUntil: "domcontentloaded" });
    const reconnect = page.getByRole("button", { name: "Подтвердить вход" });
    await expect(reconnect).toBeVisible();
    await expect(page.getByText(/Нет связи с сервером/)).toHaveCount(0);
    await reconnect.click();
    await check(3);
    await expect(page).toHaveURL(url);
    expect(needsLogin).toBe(false);
    console.log(device, "gateway login recovered");
    gatewayDown = true;
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByRole("alert")).toContainText("ERR_NGROK_8012");
    await page.getByRole("button", { name: "Повторить", exact: true }).click();
    await check(3);
    await expect(page).toHaveURL(url);
    expect(gatewayDown).toBe(false);
    console.log(device, "fresh navigation after gateway error");
    version = 2;
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await expect(page.getByText("Доступна новая версия")).toBeVisible({
      timeout: 15000,
    });
    await check(3);
    await page.getByRole("button", { name: "Обновить", exact: true }).click();
    await expect(page.locator("meta[name=test-release]")).toHaveAttribute(
      "content",
      "2",
    );
    await check(3);
    await expect(page).toHaveURL(url);
    await expect(page.getByText("Доступна новая версия")).toHaveCount(0);
    console.log(device, "updated");
    version = 3;
    const failed = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const previous = navigator.serviceWorker.controller;
      const status = new Promise((resolve) => {
        const timer = setTimeout(() => resolve("timeout"), 12000);
        reg.addEventListener(
          "updatefound",
          () => {
            const next = reg.installing;
            next.addEventListener("statechange", () => {
              if (["activated", "redundant"].includes(next.state)) {
                clearTimeout(timer);
                resolve(next.state);
              }
            });
          },
          { once: true },
        );
      });
      await reg.update();
      const state = await status;
      const keys = await caches.keys();
      const contents = await Promise.all(
        keys.map(async (key) =>
          (await (await caches.open(key)).keys()).map(
            (r) => new URL(r.url).pathname,
          ),
        ),
      );
      return {
        state,
        same: previous === navigator.serviceWorker.controller,
        privateData: contents.flat().some((p) => p.startsWith("/api/")),
      };
    });
    expect(failed).toEqual({
      state: "redundant",
      same: true,
      privateData: false,
    });
    await ctx.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("meta[name=test-release]")).toHaveAttribute(
      "content",
      "2",
    );
    await ctx.setOffline(false);
    await check(3);
    expect(errors).toEqual([]);
    console.log(device, "incomplete release rejected, cached shell intact");
  } finally {
    await master.dispose();
    await browser.close();
  }
}
try {
  for (const [engine, device] of [
    [chromium, "Pixel 5"],
    [webkit, "iPhone 13"],
  ]) {
    try {
      await run(engine, device);
    } catch (e) {
      console.error(device, e.message.slice(0, 550));
      process.exitCode = 1;
    }
  }
} finally {
  await app.close();
}
