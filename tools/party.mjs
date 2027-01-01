import { chromium } from "playwright";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

const started = performance.now();
const elapsed = (since = started) => Math.round(performance.now() - since);
const metrics = { errors: [] };
const button = (page, name) => page.getByRole("button", { name, exact: true });
const visible = (page, text) =>
  page.getByText(text, { exact: true }).first().waitFor();
async function api(page, path, data) {
  const response = await page.request.post("/api/" + path, { data });
  if (!response.ok())
    throw Error(
      path +
        " " +
        response.status() +
        " " +
        (await response.text()).slice(0, 250),
    );
  return response.json();
}

let browser;
try {
  const url = new URL(process.argv[2]);
  const join = process.env.EMBER_JOIN_URL
    ? new URL(process.env.EMBER_JOIN_URL)
    : undefined;
  assert(
    url.protocol === "http:" &&
      (join
        ? join.origin === url.origin
        : ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)),
    "Pass a local HTTP test server with an isolated database",
  );
  browser = await chromium.launch();
  const names = [
    "Иван",
    "Андрей",
    "Роман",
    "Денис",
    "Вадим",
    "Олег",
    "Марк",
    "Яков",
    "Антон",
    "Пётр",
    "Лев",
  ];
  const pages = await Promise.all(
    names.map(async (firstName, i) => {
      const context = await browser.newContext({
        baseURL: url.origin,
        viewport: i
          ? { width: 390, height: 844 }
          : { width: 1366, height: 900 },
        isMobile: !!i,
        hasTouch: !!i,
      });
      context.setDefaultTimeout(20000);
      if (join) {
        const admission = await context.request
          .get(join.href)
          .catch(() => null);
        assert(admission?.ok(), "Cannot join test network");
      }
      const page = await context.newPage();
      page.on("pageerror", (e) =>
        metrics.errors.push(firstName + " " + e.message),
      );
      const password = randomUUID();
      await api(page, "register", {
        login: "party" + randomUUID().slice(-9),
        password,
        confirm: password,
        firstName,
        lastName: "Северный",
        gender: "male",
      });
      return page;
    }),
  );
  const [gm, ...players] = pages;
  const { id: roomId } = await api(gm, "rooms", {
    action: "create",
    name: "Огни у перевала",
    private: false,
  });
  await Promise.all(
    players.map(async (page, i) => {
      const { draft } = await api(page, "draft", {});
      const { characters } = await api(page, "characters", {
        ...draft.choices,
        revision: draft.revision,
        firstName: names[i + 1],
        lastName: "Северный",
      });
      await api(page, "rooms", {
        action: "join",
        roomId,
        characterId: characters[0].id,
      });
    }),
  );
  const { members } = await api(gm, "rooms", { action: "read", roomId });
  assert.equal(
    new Set(members.filter((m) => m.active).map((m) => m.userId)).size,
    10,
  );
  await Promise.all(
    pages.map(async (page) => {
      await page.goto("/#room=" + roomId);
      await visible(page, "В сети");
      await button(page, page === gm ? "Инструменты" : "Связь").click();
      await page.locator("#desk-poll").waitFor();
      page.on("load", () => metrics.errors.push("Unexpected reload"));
    }),
  );
  metrics.contexts = browser.contexts().length;
  metrics.mobilePlayers = players.length;
  metrics.readyMs = elapsed();
  const question = "Каким путём пойдём?";
  await gm.getByLabel("Вопрос партии").fill(question);
  await gm.getByLabel("Вариант 1").fill("К реке");
  await gm.getByLabel("Вариант 2").fill("В горы");
  const open = performance.now();
  await button(gm, "Начать голосование").click();
  metrics.pollVisibleMs = await Promise.all(
    pages.map(async (page) => {
      await visible(page, question);
      return elapsed(open);
    }),
  );
  const vote = performance.now();
  await Promise.all(
    players.map((page, i) =>
      page
        .locator(".deskChoices button")
        .nth(i % 2)
        .click(),
    ),
  );
  await Promise.all(
    pages.map((page) => visible(page, "Идёт голосование · Голосов 10")),
  );
  metrics.votesVisibleToAllMs = elapsed(vote);

  const last = players.at(-1);
  await last.context().setOffline(true);
  await visible(last, "Нет связи");
  await button(gm, "Завершить голосование").click();
  const result = "Завершено · Голосов 10";
  await Promise.all(pages.slice(0, -1).map((page) => visible(page, result)));
  await visible(last, "Идёт голосование · Голосов 10");
  const reconnect = performance.now();
  await last.context().setOffline(false);
  await visible(last, "В сети");
  await visible(last, result);
  metrics.reconnectMs = elapsed(reconnect);
  metrics.savedVotes = await Promise.all(
    players.map(async (page, i) => {
      const {
        desk: { poll },
      } = await api(page, "rooms", { action: "read", roomId });
      assert.equal(poll.closed, true);
      assert.deepEqual(poll.counts, [5, 5]);
      assert.equal(poll.mine, i % 2, names[i + 1]);
      return poll.mine;
    }),
  );
  assert.deepEqual(metrics.errors, []);
  metrics.ok = true;
} catch (error) {
  metrics.ok = false;
  metrics.errors.push(error.stack);
  process.exitCode = 1;
} finally {
  await browser?.close();
  console.log(JSON.stringify({ ...metrics, totalMs: elapsed() }));
}
