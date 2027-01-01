import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { initial } from "../src/rules";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function api(p: Page, path: string, data: object) {
  const r = await p.request.post("/api/" + path, { data });
  await expect(r).toBeOK();
  return r.json();
}
async function account(p: Page) {
  await api(p, "register", {
    login: "desk" + randomUUID().slice(-9),
    password: "Journey-2026",
    confirm: "Journey-2026",
    firstName: "Павел",
    lastName: "Иванов",
    gender: "male",
  });
}
async function view(p: Page, name: string) {
  await p.evaluate(() => document.fonts.ready.then(() => true));
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
  await p.screenshot({
    path: test.info().outputPath(name + ".png"),
    fullPage: true,
    animations: "disabled",
  });
}
test("Партия за столом, инструменты мастера и журнал связаны в реальной комнате", async ({
  page: player,
  browser,
}) => {
  const master = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
  });
  const errors: string[] = [];
  for (const p of [master, player])
    p.on("pageerror", (e) => errors.push(e.message));
  try {
    await account(master);
    await account(player);
    const { id: roomId } = await api(master, "rooms", {
      action: "create",
      name: "Застава у перевала",
      private: false,
    });
    const { draft } = await api(player, "draft", {});
    const {
      characters: [hero],
    } = await api(player, "characters", {
      ...initial,
      firstName: "Вера",
      lastName: "Лунная",
      race: "elf",
      physique: { sex: "female", build: "regular", fantasy: false },
      revision: draft.revision,
    });
    await api(player, "rooms", {
      action: "join",
      roomId,
      characterId: hero.id,
    });
    for (const path of ["Перевал", "Лагерь"]) {
      await api(master, "rooms", { roomId, action: "place", op: "save", path });
      await api(master, "rooms", {
        roomId,
        action: "place",
        op: "move",
        path,
        userId: "*",
      });
    }
    await Promise.all([player, master].map((p) => p.goto("/#room=" + roomId)));
    await button(player, "За столом").click();
    await player.locator(".tableStats button").first().click();
    await expect(player.locator(".tableDice output")).toContainText("=");
    await player
      .locator(".tableStats .tableOption")
      .first()
      .locator("button")
      .last()
      .click();
    await expect(player.getByText("Избранное", { exact: true })).toBeVisible();
    await view(player, "table");
    await button(master, "Инструменты").click();
    await button(master, "Бросить тайно").click();
    await expect(master.locator(".deskFeed article")).toHaveCount(1);
    await master.getByLabel("Тайная записка").fill("Ты находишь печать.");
    await button(master, "Отправить игроку").click();
    await button(player, "Новое сообщение от мастера").click();
    await expect(player.getByText("Ты находишь печать.")).toBeVisible();
    await expect(player.getByText("Тайный бросок")).toHaveCount(0);
    await button(master, "Отравлен").click();
    await expect(button(master, "Отравлен")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await master.getByLabel("Вопрос партии").fill("Куда дальше?");
    await master.getByLabel("Вариант 1").fill("К маяку");
    await master.getByLabel("Вариант 2").fill("К замку");
    await button(master, "Начать голосование").click();
    await player.locator(".deskChoices button").first().click();
    await expect(master.locator(".deskChoices b").first()).toHaveText("1");
    await button(master, "Завершить голосование").click();
    await expect(player.getByText(/Завершено · Голосов/)).toBeVisible();
    await button(master, "Подобрать добычу").click();
    await view(master, "tools");
    await button(master, "Выдать находку").click();
    await expect(master.locator(".deskGrid [role=status]")).toContainText(
      "Выдано",
    );
    await player.locator(".lootToast button").click();
    await button(master, "Создать NPC в журнале").click();
    await button(master, "Сгенерировать NPC").click();
    await master.getByLabel("Имя", { exact: true }).fill("Барт");
    await button(master, "Опубликовать NPC").click();
    await expect(master.locator(".advNpc")).toContainText("Барт");
    await button(player, "За столом").click();
    await expect(player.locator(".tableHero")).toContainText("Отравлен");
    await button(player, "Журнал").click();
    await expect(player.locator(".adventure")).toContainText("Перевал");
    await view(player, "journal");
    await button(player, "NPC").click();
    await expect(player.locator(".advNpc")).toContainText("Барт");
    await button(player, "Дневник").click();
    await player.getByLabel("Мои заметки").fill("Моя заметка.");
    await button(player, "Сохранить дневник").click();
    await expect(button(player, "Сохранить дневник")).toBeDisabled();
    await player.reload();
    await button(player, "Журнал").click();
    await button(player, "Дневник").click();
    await expect(player.getByLabel("Мои заметки")).toHaveValue("Моя заметка.");
    await button(master, "Дневник").click();
    await expect(master.getByLabel("Мои заметки")).toHaveValue("");
    await button(player, "За столом").click();
    await expect(player.getByText("Избранное", { exact: true })).toBeVisible();
    await button(master, "Инструменты").click();
    await button(master, "Концентрация").click();
    await expect(player.locator(".tableHero")).toContainText("Концентрация");
    const { members } = await api(master, "rooms", { action: "read", roomId });
    await api(master, "rooms", {
      action: "hp",
      roomId,
      userId: members[0].userId,
      characterId: hero.id,
      id: randomUUID(),
      delta: -2,
    });
    await button(player, "Бросить спасбросок").click();
    await expect(player.locator(".tableDice output")).toContainText(
      "Концентрация · Сл 10",
    );
    const fight = randomUUID();
    await api(master, "rooms", {
      action: "battle",
      op: "save",
      roomId,
      id: fight,
      location: "Лагерь",
      monsters: ["ogre"],
      title: "Босс · Страж",
    });
    await api(master, "rooms", {
      action: "battle",
      op: "start",
      roomId,
      id: fight,
      revision: 0,
      exclude: [],
    });
    const turn = player.locator(".playerTurn");
    await expect(turn).toContainText("Босс · Страж");
    await expect(turn.locator(".unit")).toHaveCount(0);
    await turn.getByText(/Очередь ходов/).click();
    await expect(turn.locator(".unit")).toHaveCount(2);
    await view(player, "combat");
    expect(errors).toEqual([]);
  } finally {
    await master.close();
  }
});
