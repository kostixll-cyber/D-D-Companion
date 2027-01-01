import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { initial, type Profile } from "../src/rules";
import type { Room } from "../src/rooms";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const field = (page: Page, name: string) => page.locator(`[name="${name}"]`);
const healing = (page: Page) => page.locator('[data-item="healing"]');
const gold = (page: Page) => page.locator('[data-coin="gp"]');

async function post<T>(page: Page, path: string, data: object): Promise<T> {
  const response = await page.request.post("/api/" + path, { data });
  await expect(response).toBeOK();
  return response.json();
}

async function register(page: Page) {
  const profile = await post<Profile>(page, "register", {
    firstName: "Павел",
    lastName: "Иванов",
    gender: "male",
    login: "gear" + randomUUID().slice(0, 8),
    password: "Inventory-2026",
    confirm: "Inventory-2026",
  });
  return profile.user.id;
}

async function join(
  page: Page,
  roomId: string,
  firstName: string,
  classId: "fighter" | "wizard" = "fighter",
) {
  const userId = await register(page);
  const { draft } = await post<Profile>(page, "draft", {});
  const { characters } = await post<Profile>(page, "characters", {
    ...initial,
    classId,
    firstName,
    lastName: "Северный",
    revision: draft!.revision,
  });
  const hero = characters[0];
  await post(page, "rooms", { roomId, action: "join", characterId: hero.id });
  return { userId, hero };
}

async function openInventory(page: Page, roomId: string) {
  await page.goto("/#room=" + roomId);
  await button(page, "Инвентарь").click();
}

async function grant(master: Page, asset: string, count: number) {
  await button(master, "Выдать предмет").click();
  await master.locator('[data-option="' + asset + '"]').click();
  await field(master, "quantity").fill(String(count));
  await field(master, "reason").fill("Награда за спасение каравана");
  await button(master, "Выдать").click();
}

async function transfer(page: Page, recipient: string, count: number) {
  await button(page, "Передать").click();
  await page.locator('[data-recipient="' + recipient + '"]').click();
  await field(page, "quantity").fill(String(count));
  await button(page, "Передать").click();
}

async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(
    overflow,
    `Горизонтальная прокрутка на экране ${name}`,
  ).toBeLessThanOrEqual(1);
  const outcome = name === "rolled-result" || name === "battle-outcome";
  await page.screenshot({
    animations: outcome ? "allow" : "disabled",
    style: outcome
      ? ".outcomeFlash,.outcomeFlash * { animation-delay: -1s !important; animation-play-state: paused !important; }"
      : undefined,
    path: test.info().outputPath(`${name}.png`),
    fullPage: true,
  });
}

test("Вкладка экипировки показывает надетые вещи комнаты и сохраняет снятие щита", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(master);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Крепость",
      private: false,
    });
    // Compare the same idle pose before and after the shield is equipped.
    await player.emulateMedia({ reducedMotion: "reduce" });
    const { hero } = await join(player, roomId, "Эрик");
    await player.goto("/#gear");
    await player.locator(".card").click();
    const board = player.locator(".equipmentBoard");
    const model = board.locator(".gearFigure canvas");
    await expect(model).toHaveAccessibleName(/Щит/);
    const picture = () =>
      model.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
    const before = await picture();
    await board.locator('[data-loot="shield"]').click();
    await button(player, "Снять").click();
    await expect(model).not.toHaveAccessibleName(/Щит/);
    await expect(board.locator(".gearTitle")).toContainText(
      "КД " + (hero.ac - 2),
    );
    expect(await picture()).not.toBe(before);
    await player.reload();
    await expect(board.locator(".gearTitle")).toContainText(
      "КД " + (hero.ac - 2),
    );
    await board.locator('[data-loot="shield"]').click();
    await button(player, "Экипировать").click();
    await expect(model).toHaveAccessibleName(/Щит/);
    await expect.poll(picture).toBe(before);
    await openInventory(player, roomId);
    await expect(
      player.locator(".loadout .gearFigure canvas"),
    ).toHaveAccessibleName(/Щит/);
  } finally {
    await player.close();
  }
});

test("Кузница мастера сохраняет изменённый клинок и примерку после перезагрузки", async ({
  page,
}) => {
  await register(page);
  await page.goto("/#rooms");
  await button(page, "Новый набор").click();
  await expect(
    page.getByText(/Создайте комнату, чтобы открыть Кузницу/),
  ).toBeVisible();
  await expect(field(page, "forgeModel")).toHaveCount(0);
  await post(page, "rooms", {
    action: "create",
    name: "Башня алхимика",
    private: false,
  });
  await page.reload();
  await button(page, "Новый набор").click();
  await field(page, "packName").fill("Клинки рассвета");
  await field(page, "itemName").fill("Зимняя звезда");
  await field(page, "damage").fill("2к6");
  await field(page, "forgeCategory").selectOption("bow");
  await expect(field(page, "forgeModel")).toHaveValue("shortbow");
  await expect(field(page, "forgeEdge")).toHaveCount(0);
  await field(page, "forgeCategory").selectOption("blade");
  await field(page, "forgeModel").selectOption("katana");
  await expect(field(page, "forgeShape")).not.toBeChecked();
  await field(page, "forgeShape").check();
  await field(page, "rarity").selectOption("legendary");
  await button(page, "Эльфийский").click();
  await page.locator(".forgeDetails summary").click();
  await field(page, "forgeCondition").selectOption("0");
  const parts = page.locator(".forgeParts button");
  await expect(parts).toHaveCount(4);
  await expect(field(page, "forgeRunes")).toHaveAttribute("max", "4");
  await field(page, "rarity").selectOption("common");
  await expect(parts).toHaveCount(2);
  await expect(field(page, "forgeRunes")).toHaveCount(0);
  await expect(
    field(page, "forgeMaterial").locator('[value="gold"]'),
  ).toHaveCount(0);
  await expect(field(page, "forgeCondition")).toHaveValue("0");
  await button(page, "Сравнить износ").click();
  await expect(page.locator(".wearSamples button")).toHaveCount(5);
  await button(page, "Сравнить износ").click();
  const comparison = page.locator(".gradeCompare");
  await comparison.locator("summary").click();
  await expect(comparison.locator("canvas")).toHaveCount(6);
  await comparison
    .getByRole("button", { name: "Артефакт", exact: true })
    .click();
  const pictures = () =>
    page
      .locator(".forgeStage canvas")
      .evaluateAll((els) =>
        els.map((el) => (el as HTMLCanvasElement).toDataURL()),
      );
  await expect(field(page, "rarity")).toHaveValue("artifact");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator(".forgeStage").scrollIntoViewIfNeeded();
  const firstFrame = await pictures();
  await expect
    .poll(async () =>
      (await pictures()).every((src, i) => src !== firstFrame[i]),
    )
    .toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Wait for the media query event, then sample over two animation ticks.
  await page.evaluate(
    () =>
      new Promise<void>((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  );
  const paused = await pictures();
  await page.waitForTimeout(300);
  expect(await pictures()).toEqual(paused);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(field(page, "forgeCondition")).toHaveValue("0");
  await comparison
    .getByRole("button", { name: "Легендарный", exact: true })
    .click();
  await comparison.locator("summary").click();
  await expect(comparison.locator("canvas")).toHaveCount(0);
  await expect(field(page, "forgeEdge")).toHaveValue("wave");
  await parts.last().click();
  await field(page, "forgeRunes").press("End");
  await expect(field(page, "forgeRunes")).toHaveValue("4");
  const wave = await pictures();
  await field(page, "forgeEdge").selectOption("serrated");
  const old = await pictures();
  expect(old).toHaveLength(2);
  expect(old[0]).not.toEqual(wave[0]);
  expect(old[1]).not.toEqual(wave[1]);
  await field(page, "forgeMaterial").selectOption("obsidian");
  const fresh = await pictures();
  expect(fresh[0]).not.toEqual(old[0]);
  expect(fresh[1]).not.toEqual(old[1]);
  await expect(field(page, "damage")).toHaveValue("2к6");
  await capture(page, "forge");
  await button(page, "Сохранить набор").click();
  await expect(page.getByText(/Набор сохранён/)).toBeVisible();
  await page.reload();
  await button(page, /Клинки рассвета/).click();
  await expect(field(page, "forgeModel")).toHaveValue("katana");
  await expect(field(page, "forgeShape")).toBeChecked();
  await expect(field(page, "forgeEdge")).toHaveValue("serrated");
  await expect(field(page, "forgeRunes")).toHaveValue("4");
  await expect(button(page, "Эльфийский")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.locator(".forgeDetails summary").click();
  await expect(parts.last()).toHaveAttribute("aria-pressed", "true");
  await expect(field(page, "forgeCondition")).toHaveValue("0");
  await expect(field(page, "rarity")).toHaveValue("legendary");
  expect(await pictures()).toEqual(fresh);
});
test("Мастер подключает авторский набор к комнате и выдаёт новое оружие", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(master);
    await master.goto("/");
    await button(master, "Комнаты").click();
    await button(master, "Новый набор").click();
    await field(master, "packName").fill("Оружие перевала");
    await field(master, "itemName").fill("Меч бури");
    await field(master, "damage").fill("2к6+1к4+4");
    await master.locator(".art summary").click();
    await master.locator(".art input").setInputFiles("public/icon-192.png");
    await expect(master.locator(".art img")).toBeVisible();
    await capture(master, "editor");
    await button(master, "Сохранить набор").click();
    await master.getByRole("checkbox", { name: /Оружие перевала/ }).check();
    await field(master, "roomName").fill("Грозовой перевал");
    await button(master, "Публичная").click();
    await capture(master, "set-selection");
    await button(master, "Создать комнату").click();
    await expect(master).toHaveURL(/#room=/);
    const roomId = master.url().split("#room=")[1];
    await join(player, roomId, "Эрик");
    await openInventory(player, roomId);
    await button(master, "Инвентарь").click();
    await button(master, "Выдать предмет").click();
    const picker = master.locator("dialog.itemDialog");
    await picker.getByRole("button", { name: "Оружие", exact: true }).click();
    await picker.getByLabel("Сортировка по алфавиту").click();
    await picker.getByLabel("Поиск по названию").fill("бури");
    const option = picker.locator("[data-option]", {
      hasText: "Меч бури",
    });
    await expect(option).toHaveCount(1);
    await expect(button(player, /Меч бури/)).toHaveCount(0);
    await option.click();
    await button(master, "Выдать").click();
    await expect(button(player, /Меч бури/)).toBeVisible();
    await expect(button(player, /Меч бури/).locator("img")).toBeVisible();
    await button(player, /Меч бури/).click();
    await button(player, "Экипировать").click();
    await expect(
      player
        .locator(".gearSlot")
        .filter({ hasText: /Меч бури.*к20.*2к6\+1к4\+4/ }),
    ).toBeVisible();
  } finally {
    await player.close();
  }
});
test("Подкрепление входит в ручной бой, переходы и проверки возвращаются после боя", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage(),
    first = await browser.newPage();
  try {
    await register(master);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Тракт",
      private: false,
    });
    const lead = await join(first, roomId, "Рада");
    const late = await join(player, roomId, "Дарин");
    const run = (action: string, data = {}) =>
      post<Room>(master, "rooms", { action, roomId, ...data });
    const id = randomUUID(),
      checkId = randomUUID(),
      location = "Башня";
    await run("battle", {
      op: "save",
      id,
      title: "Стая",
      location,
      monsters: ["wolf"],
    });
    await run("check", {
      op: "save",
      id: checkId,
      spec: {
        title: "Осмотр кладки",
        location,
        private: true,
        mode: "check",
        stat: 2,
        dc: 11,
        formula: "1к20",
        description: "",
        tiers: [],
      },
    });
    await run("place", { op: "move", path: location, userId: lead.userId });
    await run("check", { op: "start", id: checkId });
    await Promise.all([master, player].map((p) => p.goto("/#room=" + roomId)));
    await expect(button(master, /Идёт проверка/)).toBeVisible();
    const started = await run("battle", { op: "start", id, revision: 0 });
    await expect(button(master, /Идёт проверка/)).toHaveCount(0);
    await button(player, location).click();
    const map = player.locator(".mapPanel");
    await expect(map).toContainText("Переходы откроются после боя");
    await expect(map.getByRole("button", { name: "Вне локации" })).toHaveCount(
      0,
    );
    await expect(button(player, /Идёт проверка/)).toHaveCount(0);
    const state = await run("read");
    const b = state.battles[0],
      before = started.battles[0];
    expect(b.fighters[b.index].id).toBe(before.fighters[before.index].id);
    expect(b.fighters.filter((f) => f.id === late.hero.id)).toHaveLength(1);
    expect(b.fighters.find((f) => f.id === late.hero.id)?.die).toBeGreaterThan(
      0,
    );
    for (const data of [
      { action: "place", op: "move", path: "" },
      { action: "check", op: "rollSelf", id: checkId },
    ]) {
      const response = await player.request.post("/api/rooms", {
        data: { ...data, roomId },
      });
      expect(response.status()).toBe(409);
    }
    for (const p of [master, player]) {
      await button(p, "События").click();
      await expect(p.locator(".unit").first()).toBeVisible();
      await expect(p.locator("#scene-" + checkId)).toHaveCount(0);
    }
    await run("battle", { op: "finish", id, revision: b.revision });
    await expect(player.locator("#scene-" + checkId)).toBeVisible();
    await expect(master.locator("#scene-" + checkId)).toBeVisible();
    await button(player, "Вне локации").click();
    await expect(button(player, location)).toBeVisible();
  } finally {
    await Promise.all([player.close(), first.close()]);
  }
});

test("Локации объединяют бои и проверки, порядок сохраняется только у мастера", async ({
  page: master,
  browser,
}, info) => {
  const player = await browser.newPage();
  try {
    await register(master);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Тайны перевала",
      private: false,
    });
    const { hero } = await join(player, roomId, "Эрик");
    const cmd = (action: string, data: object) =>
      post<Room>(master, "rooms", { roomId, action, ...data });
    const make = async (title: string, location: string, other = {}) => {
      const id = randomUUID();
      await cmd("check", {
        op: "save",
        id,
        spec: {
          title,
          location,
          stat: 4,
          dc: 13,
          formula: "1к20",
          description: "",
          private: false,
          mode: "check",
          tiers: [],
          ...other,
        },
      });
      return id;
    };
    const first = await make("Следы на опушке", "Лес", {
      description: "На влажной земле видны следы лап. Куда они ведут?",
    });
    const fight = randomUUID();
    await cmd("battle", {
      op: "save",
      id: fight,
      monsters: ["wolf", "wolf"],
      title: "Стая у ручья",
      location: "лес",
      after: first,
    });
    const next = await make("Осмотреть повозку", "Лес", {
      private: true,
      mode: "group",
      tiers: [{ item: "rope", qty: 1, threshold: 10 }],
    });
    await make("Поговорить со стражей", "Город", {
      mode: "story",
      options: ["Показать письмо", "Скрыться"],
    });
    await make("Загадочный спутник", "");
    await cmd("place", { op: "move", userId: "*", path: "Лес" });
    await Promise.all([player, master].map((p) => p.goto("/#room=" + roomId)));
    await button(master, "События").click();
    const forest = master.locator('[data-place="лес"]');
    await expect(forest.locator(".scene")).toHaveCount(3);
    await expect(
      forest
        .locator(".scene")
        .filter({ hasText: "Стая у ручья" })
        .getByRole("button", { name: "Начать" }),
    ).toBeDisabled();
    await forest.getByRole("button", { name: "Порядок" }).click();
    const names = forest.locator("h3:visible");
    await button(master, "Выше · Осмотреть повозку").click();
    await expect(names.nth(1)).toHaveText("Осмотреть повозку");
    if (info.project.name === "desktop") {
      await forest
        .locator(".handle")
        .last()
        .dragTo(forest.locator(".sequenceRow").first());
      await expect(names.first()).toHaveText("Стая у ручья");
      await button(master, "Ниже · Стая у ручья").click();
      await expect(names.first()).toHaveText("Следы на опушке");
      await button(master, "Ниже · Стая у ручья").click();
      await expect(names.last()).toHaveText("Стая у ручья");
    }
    await master.reload();
    await button(master, "События").click();
    await expect(names.last()).toHaveText("Стая у ручья");
    await master.getByLabel("Поиск по планам").fill("повоз");
    await expect(forest.locator(".scene")).toHaveCount(1);
    await master.getByLabel("Поиск по планам").clear();
    await button(master, "Добавить событие · Лес").click();
    await expect(master.getByPlaceholder("Вне локации")).toHaveValue("Лес");
    await button(master, "Закрыть").click();
    await cmd("check", { op: "start", id: first });
    await cmd("check", { op: "start", id: next, heroId: hero.id });
    await button(player, "События").click();
    await expect(player.locator(".scene")).toHaveCount(2);
    await expect(player.getByText("Стая у ручья")).toHaveCount(0);
    await expect(player.getByText("Город")).toHaveCount(0);
    await expect(forest.locator(".current")).toHaveCount(2);
    await capture(master, "master-places");
    await capture(player, "player-places");
    for (const [page, name] of [
      [master, "location"],
      [player, "hero-location"],
    ] as const) {
      await page
        .locator('[data-place="лес"]')
        .screenshot({ scale: "css", path: info.outputPath(name + ".png") });
    }
  } finally {
    await player.close();
  }
});

test("Вложенные локации, переходы и личные заметки", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(master);
    const { id } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Дом у реки",
      private: false,
    });
    await join(player, id, "Эрик");
    await Promise.all([player, master].map((p) => p.goto("/#room=" + id)));
    await button(master, /Эрик Северный/).click();
    await master
      .locator(".details")
      .getByRole("button", { name: "Инвентарь" })
      .click();
    await expect(button(master, "Выдать предмет")).toBeVisible();
    await button(master, "События").click();
    const panel = master.locator(".eventBoard .mapPanel");
    await button(master, "Новая локация").click();
    await panel.getByLabel("Название локации").fill("Дом");
    await panel.getByLabel("Комментарий мастера").fill("Тайный план");
    await button(master, "Сохранить локацию").click();
    await button(master, "Добавить подлокацию · Дом").click();
    await panel.getByLabel("Название локации").fill("Подвал");
    await panel.getByLabel("Описание для игроков").fill("Здесь темно");
    await button(master, "Сохранить локацию").click();
    await button(master, "Активировать").click();
    await button(player, "Дом").click();
    await expect(player.locator(".mapPanel")).not.toContainText("Тайный план");
    await button(master, "Добавить событие · Дом › Подвал").click();
    await field(master, "title").fill("Тайная надпись");
    await button(master, "Частная").click();
    await button(master, "Сохранить черновик").click();
    await button(master, "Начать").click();
    await expect(master.getByText(/Ожидаем активного героя/)).toBeVisible();
    await expect(player.getByText(/Тайная надпись/)).toHaveCount(0);
    await button(player, "Подвал").click();
    await button(player, /Идёт проверка/).click();
    await button(player, "Пройти проверку").click();
    await expect(master.locator(".scene")).toHaveCount(0);
    await expect(button(player, "Пройти проверку")).toHaveCount(0);
    await button(player, "Обзор").click();
    await expect(player.locator(".mapPanel")).toContainText("Здесь темно");
    const cellar = master.locator('[data-place="дом › подвал"]');
    await expect(cellar.locator(".placeParty")).toContainText("Эрик");
    const home = master.locator('[data-place="дом"]');
    const heading = home.locator(":scope > .placeHead .placeName");
    await heading.click();
    await expect(cellar).toBeHidden();
    await heading.click();
    await expect(cellar).toBeVisible();
    if (test.info().project.name === "mobile") {
      await home.evaluate((n) =>
        n.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      const grip = await cellar.locator(".touchGrip").boundingBox();
      const dest = await heading.boundingBox();
      const session = await master.context().newCDPSession(master);
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: grip!.x + 8, y: grip!.y + 10 }],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: dest!.x + 30, y: dest!.y + 20 }],
      });
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await session.detach();
    } else await cellar.locator(".placeParty [data-hero]").dragTo(heading);
    await expect(home.locator(":scope > .placeParty")).toContainText("Эрик");
    await home
      .locator(":scope > .placeParty [data-hero]")
      .dragTo(cellar.locator(".placeName"));
    await expect(cellar.locator(".placeParty")).toContainText("Эрик");
    await button(master, "Добавить событие · Дом › Подвал").click();
    await expect(master.getByPlaceholder("Вне локации")).toHaveValue(
      "Дом › Подвал",
    );
    await field(master, "title").fill("Ищем тайник");
    await master
      .locator(".eventEditor")
      .getByLabel("Комментарий мастера")
      .fill("Ключ в стене");
    await button(master, "Сохранить черновик").click();
    await button(master, "Диаграмма").click();
    const graph = master.locator("dialog.campaignMap");
    await expect(graph).toContainText("Ищем тайник");
    await graph.getByRole("button", { name: "Локации", exact: true }).click();
    await graph.getByRole("button", { name: /Ищем тайник/ }).click();
    await expect(graph).toBeHidden();
    await button(master, "Развернуть событие · Ищем тайник").click();
    await button(master, "Перенести").click();
    await master.getByLabel("Куда перенести событие").selectOption("Дом");
    await expect(home.locator(":scope > .placeList .scene")).toHaveCount(1);
    await button(master, "Развернуть событие · Ищем тайник").click();
    await button(master, "Перенести").click();
    await master
      .getByLabel("Куда перенести событие")
      .selectOption("Дом › Подвал");
    await expect(cellar.locator(".scene")).toHaveCount(1);
    await button(master, "Развернуть событие · Ищем тайник").click();
    await button(master, "Настроить условия").click();
    const gates = master.locator(".scene details.gates[data-quick]");
    await gates.locator("summary").first().click();
    await expect(button(master, "Сохранить условия")).toHaveCount(0);
    await gates.locator("summary").first().click();
    await expect(button(master, "Сохранить условия")).toBeVisible();
    await expect(
      master.locator(".scene").getByLabel("Завершённое событие"),
    ).toBeVisible();
    await expect(
      master
        .locator(".scene")
        .getByLabel("Завершённое событие")
        .locator("option"),
    ).toHaveCount(1);
    await master
      .locator(".scene")
      .getByRole("button", { name: "Закрыть" })
      .click();
    await master
      .locator(".scene")
      .getByRole("button", { name: "Начать", exact: true })
      .click();
    await expect(player.getByText(/Ищем тайник/).first()).toBeVisible();
    await expect(player.locator("body")).not.toContainText("Ключ в стене");
    await button(master, "Изменить локацию · Дом › Подвал").click();
    await panel.getByLabel("Название локации").fill("Погреб");
    await button(master, "Сохранить локацию").click();
    await expect(player.locator(".mapPanel")).toContainText("Дом › Погреб");
    await expect(player.getByText(/Ищем тайник/).first()).toBeVisible();
    await button(master, "Добавить подлокацию · Дом").click();
    await panel.getByLabel("Название локации").fill("Кухня");
    await button(master, "Сохранить локацию").click();
    await button(master, "Порядок подлокаций").click();
    await button(master, "Выше · Кухня").click();
    await expect(master.locator(".sequenceRow").first()).toContainText("Кухня");
    await button(master, "Изменить локацию · Дом › Кухня").click();
    await panel.getByLabel("Родительская локация").selectOption("Дом › Погреб");
    await button(master, "Сохранить локацию").click();
    master.once("dialog", (d) => d.accept());
    await button(master, "Удалить локацию · Дом › Погреб › Кухня").click();
    await expect(
      master.locator('[data-place="дом › погреб › кухня"]'),
    ).toHaveCount(0);
    await button(player, "Дом").click();
    await expect(player.getByText(/Ищем тайник/)).toHaveCount(0);
    await button(master, "Активна · отключить").click();
    await expect(player.locator(".mapPanel")).toHaveCount(0);
  } finally {
    await player.close();
  }
});
test("Зелье восстанавливает здоровье, а снятие щита меняет класс доспеха", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(master);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Ледяной тракт",
      private: false,
    });
    const { userId, hero } = await join(player, roomId, "Эрик");
    await post(master, "rooms", {
      action: "hp",
      roomId,
      userId,
      characterId: hero.id,
      id: randomUUID(),
      delta: -5,
    });
    await Promise.all([
      openInventory(master, roomId),
      openInventory(player, roomId),
    ]);
    await grant(master, "healing", 3);
    await expect(healing(player)).toContainText("3");
    await expect(player.locator(".lootToast")).toContainText(
      "Награда за спасение каравана",
    );
    await capture(master, "master-inventory");
    await healing(player).click();
    await expect(field(player, "roll")).toHaveCount(0);
    await expect(player.locator(".operations")).toHaveCount(0);
    await expect(player.getByRole("dialog")).toContainText("Зелье лечения");
    await player.getByRole("dialog").screenshot({
      scale: "css",
      path: test.info().outputPath("player-potion.png"),
    });
    await player
      .getByRole("dialog")
      .getByRole("button", { name: "Закрыть" })
      .click();
    await expect(player.getByRole("dialog")).toHaveCount(0);
    await capture(player, "player-inventory");
    await player.locator(".loadout").screenshot({
      scale: "css",
      path: test.info().outputPath("equipment.png"),
    });
    await healing(player).click();
    await button(player, "Применить").click();
    await expect(player.getByRole("dialog")).toHaveCount(0);
    await field(master, "roll").fill("3");
    await button(master, "Подтвердить лечение").click();
    await expect(healing(player)).toContainText("2");
    await expect(healing(master)).toContainText("2");
    const model = player.locator(".loadout .gearFigure canvas");
    await expect(model).toHaveAccessibleName(/Щит/);
    await player.locator('[data-item="shield"]').click();
    await button(player, "Снять").click();
    await expect(model).not.toHaveAccessibleName(/Щит/);
    await expect(player.locator("dialog.itemDialog")).toHaveCount(0);
    await player.locator('[data-item="shield"]').click();
    await expect(button(player, "Экипировать")).toBeVisible();
    await button(master, "Обзор").click();
    await expect(master.getByTestId("room-hp")).toHaveText(
      `${hero.hp} / ${hero.hp}`,
    );
    const member = button(master, /Эрик Северный/);
    await expect(member.locator(".ac")).toHaveText(String(hero.ac - 2));
    await button(player, "Экипировать").click();
    await expect(model).toHaveAccessibleName(/Щит/);
    await expect(member.locator(".ac")).toHaveText(String(hero.ac));
  } finally {
    await player.close();
  }
});

test("Активные герои передают золото напрямую, с неактивным героем обмен подтверждает мастер", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  const other = await browser.newPage();
  try {
    await register(master);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Путь каравана",
      private: false,
    });
    const sender = await join(player, roomId, "Эрик");
    const receiver = await join(other, roomId, "Томас");
    await Promise.all(
      [master, player, other].map((p) => openInventory(p, roomId)),
    );
    await field(master, "inventoryOwner").selectOption(sender.userId);
    await grant(master, "gp", 9);
    await expect(gold(player)).toContainText("9");
    await gold(player).click();
    await transfer(player, receiver.userId, 4);
    await expect(gold(player)).toContainText("5");
    await expect(gold(other)).toContainText("4");
    await expect(button(master, "Подтвердить")).toHaveCount(0);

    await grant(master, "healing", 3);
    await expect(healing(player)).toContainText("3");
    await button(other, "Покинуть комнату").click();
    await expect(button(other, "Инвентарь")).toHaveCount(0);
    await healing(player).click();
    await transfer(player, receiver.userId, 1);
    await expect(button(master, "Отклонить")).toBeVisible();
    await capture(master, "approval");
    await button(master, "Отклонить").click();
    await expect(button(master, "Подтвердить")).toHaveCount(0);
    await expect(healing(player)).toContainText("3");
    await healing(player).click();
    await transfer(player, receiver.userId, 1);
    await button(master, "Подтвердить").click();
    await expect(healing(player)).toContainText("2");
    await field(master, "inventoryOwner").selectOption(receiver.userId);
    await expect(healing(master)).toContainText("1");
    await healing(master).click();
    await button(master, "Передать").click();
    await master.locator('[data-recipient="' + sender.userId + '"]').click();
    await button(master, "Передать").click();
    await expect(healing(master)).toHaveCount(0);
    await expect(healing(player)).toContainText("3");
  } finally {
    await Promise.all([player.close(), other.close()]);
  }
});
test("Карточка участника и поиск с разными костями", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(master);
    const { id } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Руины",
      private: false,
    });
    await join(player, id, "Эрик");
    await Promise.all([player, master].map((p) => p.goto("/#room=" + id)));
    await button(master, "Участники").click();
    await button(master, /Эрик Северный/).click();
    await master
      .locator(".details")
      .getByRole("button", { name: "Инвентарь" })
      .click();
    await grant(master, "healing", 1);
    await healing(master).click();
    await button(master, "Выдать").click();
    await expect(master.locator("dialog.itemDialog .itemInfo")).toContainText(
      "лечения",
      { ignoreCase: true },
    );
    await button(master, "Выдать").click();
    await expect(player.getByText(/Мастер выдал/)).toBeVisible();
    await expect(healing(master)).toContainText("2");
    await healing(master).click();
    await button(master, "Изъять").click();
    await field(master, "quantity").fill("2");
    await button(master, "Изъять").click();
    await expect(healing(master)).toHaveCount(0);
    await expect(player.getByText(/Мастер изъял/)).toBeVisible();
    await button(master, /К карточке/).click();
    await button(master, "Нанести урон").click();
    await master.getByLabel("По формуле").check();
    await master.locator('input[list="weapons"]').fill("2к6+1к4+4");
    await master.locator('[name="dice"]').nth(0).fill("2");
    await master.locator('[name="dice"]').nth(1).fill("1");
    await button(master, "Применить").click();
    await button(player, "История событий").click();
    await expect(player.getByText(/7 урона/)).toBeVisible();
    await button(master, "События").click();
    await field(master, "title").fill("Тайник");
    await field(master, "formula").fill("2к6+1к4+4");
    await expect(
      field(master, "mode").locator('option[value="group"]'),
    ).toHaveCount(0);
    await field(master, "dc").fill("10");
    await master.getByText("При успехе", { exact: true }).click();
    await master
      .getByLabel("Текст после попытки")
      .first()
      .fill("Тайный ход открыт");
    await master.getByText("При провале", { exact: true }).click();
    const failure = master.locator(".rewards").last();
    await failure.getByText("Добавить предмет").click();
    await master.locator('[data-option="rope"]').click();
    await failure.getByLabel("Порог нахождения").fill("4");
    await failure.getByText("Готово").click();
    await expect(failure.locator("strong")).toHaveText("≥ 4");
    const rewards = master.locator(".rewards").first();
    await rewards.getByText("Добавить предмет").click();
    await master.locator('[data-option="rope"]').click();
    await rewards.getByLabel("Порог нахождения").fill("10");
    await rewards.getByText("Готово").click();
    await rewards.getByText("Добавить предмет").click();
    await master.locator('[data-option="rope"]').click();
    await rewards.getByLabel("Порог нахождения").fill("20");
    await rewards.getByText("Готово").click();
    await expect(rewards.locator("strong")).toHaveText(["≥ 20", "≥ 10"]);
    await rewards
      .getByRole("button", { name: /Удалить/ })
      .first()
      .click();
    await button(master, "Сохранить черновик").click();
    await button(master, "Начать").click();
    await button(player, /Идёт проверка/).click();
    await field(master, "dice").nth(0).fill("12");
    await field(master, "dice").nth(1).fill("4");
    await expect(button(player, "Записать бросок")).toHaveCount(0);
    await button(master, "Записать бросок").click();
    await expect(button(master, "Завершить и выдать находки")).toBeEnabled();
    await capture(master, "check");
    await button(master, "Завершить и выдать находки").click();
    await expect(player.getByText("Получена добыча")).toBeVisible();
    await expect(player.locator(".lootToast")).toContainText(
      "Тайный ход открыт",
    );
    await button(player, "История событий").click();
    await expect(
      player.getByText("Тайный ход открыт", { exact: true }),
    ).toBeVisible();
    await button(player, "Инвентарь").click();
    await expect(player.locator('[data-item="rope"]')).toBeVisible();
    await button(master, "История событий").click();
    await button(master, "Отменить событие").click();
    await button(master, "Подтвердить отмену").click();
    await expect(player.locator('[data-item="rope"]')).toHaveCount(0);
    await button(master, "История событий").click();
    await button(master, "Начать сессию").click();
    await field(master, "notes").fill("Личное");
    await field(master, "summary").fill("Нашли тайник");
    await button(master, "Завершить сессию").click();
    await expect(master.getByText("Нашли тайник")).toHaveCount(1);
    await button(player, "История событий").click();
    await player
      .getByText("Нашли тайник")
      .locator("..")
      .locator("summary")
      .click();
    await expect(player.getByText("Нашли тайник")).toBeVisible();
    await expect(player.getByText("Личное")).toHaveCount(0);
  } finally {
    await player.close();
  }
});
test("Бестиарий, бой, очередь и отдых", async ({ page: master, browser }) => {
  test.setTimeout(60000);
  const player = await browser.newPage();
  try {
    await register(master);
    const { id } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Застава",
      private: false,
    });
    await join(player, id, "Эрик");
    await Promise.all([player, master].map((p) => p.goto("/#room=" + id)));
    await button(master, "События").click();
    const source = randomUUID();
    await post(master, "rooms", {
      action: "check",
      roomId: id,
      op: "save",
      id: source,
      spec: {
        title: "Выследить волков",
        description: "",
        private: false,
        stat: 4,
        dc: 13,
        formula: "1к20",
        mode: "check",
        tiers: [],
      },
    });
    await field(master, "mode").selectOption("battle");
    await button(master, "Добавить монстра").click();
    await master.getByPlaceholder("Гоблин, волк, dragon").fill("Волк");
    await master.getByLabel("Противник", { exact: true }).selectOption("wolf");
    await field(master, "count").fill("2");
    await capture(master, "monster-picker");
    await button(master, "Добавить в бой").click();
    await expect(master.getByRole("dialog")).toBeHidden();
    await button(master, "Увеличить · Волк").click();
    await expect(master.locator(".enemyRow output")).toHaveText("3");
    await button(master, "Уменьшить · Волк").click();
    await expect(master.locator(".enemyRow output")).toHaveText("2");
    await master.getByPlaceholder("Засада на мосту").fill("Волчья стая");
    await button(master, "Сохранить бой").click();
    await button(master, "Изменить бой").click();
    await master.getByText("Условия запуска", { exact: true }).click();
    await master.getByLabel("Завершённое событие").selectOption(source);
    await master.getByLabel("Исход события").selectOption({ label: "Провал" });
    await master.getByLabel(/Начать бой автоматически/).check();
    await expect(master.getByLabel("Исход события")).toHaveValue("failure");
    await master.getByPlaceholder("Засада на мосту").fill("Охота");
    await button(master, "Сохранить изменения").click();
    await expect(master.getByRole("heading", { name: "Охота" })).toBeVisible();
    const runCheck = (op: string, more = {}) =>
      post<Room>(master, "rooms", {
        roomId: id,
        action: "check",
        id: source,
        op,
        ...more,
      });
    const active = await runCheck("start");
    const heroId = active.challenges.find((c) => c.id === source)!
      .participants[0].id;
    await runCheck("roll", { heroId, rolls: [1] });
    expect((await runCheck("finish")).battles[0].phase).toBe("active");
    await button(player, /Идёт бой/).click();
    await expect(player.locator(".playerTurn .unit")).toHaveCount(3);
    await capture(player, "player-battle");
    await expect(master.locator(".unit")).toHaveCount(3);
    await capture(master, "battle");
    await button(master, "Изменить бой").click();
    await master.getByPlaceholder("Засада на мосту").fill("Ночная охота");
    await button(master, "Сохранить изменения").click();
    await expect(
      player.getByText("Ночная охота", { exact: true }),
    ).toBeVisible();
    if (await master.locator(".turn").getByText(/Эрик/).count()) {
      await button(player, "Атака за столом").click();
    }
    await button(master, "Сгенерировать бросок").click();
    await expect(field(master, "d20")).toHaveValue(/^(?:[1-9]|1\d|20)$/);
    await expect(master.locator(".throwStage")).toHaveCount(0);
    await field(master, "d20").fill("20");
    await button(master, "Проверить попадание").click();
    await expect(button(master, "Нанести урон")).toBeVisible();
    await expect(master.locator(".throwStage.attack")).toBeVisible();
    await expect(button(player, "Нанести урон")).toHaveCount(0);
    await button(master, "Сгенерировать бросок").click();
    await expect(field(master, "dice").first()).toHaveValue(/^[1-9]/);
    await expect(master.locator(".throwStage.damage")).toHaveCount(0);
    await button(master, "Нанести урон").click();
    await expect(master.locator(".throwStage.damage")).toBeVisible();
    await expect(master.locator(".combatResult")).toContainText("урона");
    await button(master, "Отменить последнее действие").click();
    await expect(button(master, "Нанести урон")).toBeVisible();
    await expect(button(player, "Отменить последнее действие")).toHaveCount(0);
    await button(master, "Отменить бой").click();
    await expect(master.locator(".cancelActions button")).toHaveText([
      "Удалить навсегда",
      "Вернуть в планы",
      "Назад",
    ]);
    master.once("dialog", (dialog) => dialog.dismiss());
    await button(master, "Удалить навсегда").click();
    await button(master, "Вернуть в планы").click();
    await expect(player.locator(".playerTurn .unit")).toHaveCount(0);
    await button(master, "Обзор").click();
    await button(master, "Короткий отдых").click();
    await button(master, "Подтвердить отдых").click();
    await expect(
      master.getByText("Коротких отдыхов осталось · 1 из 2"),
    ).toBeVisible();
    await button(master, "Длительный отдых").click();
    await button(master, "Подтвердить отдых").click();
    await expect(master.getByRole("heading", { name: "День 2" })).toBeVisible();
  } finally {
    await player.close();
  }
});
test("Решение за столом открывает битву в городе, мастер обрабатывает магию", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(master);
    const { id } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Дорога",
      private: false,
    });
    await join(player, id, "Эрик", "wizard");
    await Promise.all([player, master].map((p) => p.goto("/#room=" + id)));
    await button(master, "События").click();
    await post(master, "rooms", {
      roomId: id,
      action: "place",
      op: "save",
      path: "Город",
    });
    await post(master, "rooms", {
      roomId: id,
      action: "place",
      op: "move",
      userId: "*",
      path: "Город",
    });
    await master.getByPlaceholder("Вне локации").fill("Город");
    await field(master, "title").fill("Дым над деревьями");
    await field(master, "mode").selectOption("story");
    await master.getByLabel(/Варианты решения/).fill("В город\nВ лес");
    await button(master, "Сохранить черновик").click();
    await button(master, "Начать выбор").click();
    await button(player, "События").click();
    await expect(player.getByText("В город", { exact: true })).toBeVisible();
    await master
      .getByLabel("Решение партии")
      .selectOption({ label: "В город" });
    await button(master, "Новое событие").click();
    await field(master, "mode").selectOption("battle");
    await button(master, "Добавить монстра").click();
    await button(master, "Добавить в бой").click();
    await master.getByPlaceholder("Засада на мосту").fill("Привратник");
    await master.getByPlaceholder("Вне локации").fill("Город");
    await master.getByText("Условия запуска", { exact: true }).click();
    await master
      .getByLabel("Завершённое событие")
      .selectOption({ label: "Город · Дым над деревьями" });
    await master.getByLabel("Исход события").selectOption({ label: "В город" });
    await master.getByLabel(/Начать бой автоматически/).check();
    await button(master, "Сохранить бой").click();
    await button(master, "Развернуть событие · Привратник").click();
    await expect(master.getByText(/Автозапуск ·/)).toBeVisible();
    await button(master, "Записать решение").click();
    await expect(master.locator(".unit")).toHaveCount(2);
    if (
      await master
        .locator(".turn")
        .getByText(/Гоблин/)
        .count()
    )
      await button(master, "Закончить ход").click();
    await button(player, "Магия").click();
    await field(player, "spell").selectOption("missile");
    await button(player, "Заклинание за столом").click();
    await button(master, "Применить заклинание").click();
    await field(master, "dice").fill("3");
    await button(master, "Нанести урон").click();
    await button(master, "История событий").click();
    await expect(master.getByText(/6 урона/)).toHaveCount(1);
    await expect(master.getByText("Решение партии · В город")).toBeVisible();
    await button(player, "Инвентарь").click();
    await expect(player.getByText(/Ячейки I · 1/)).toBeVisible();
  } finally {
    await player.close();
  }
});
test("Мастер добавляет монстра в набор и подключает его к существующей комнате", async ({
  page,
}) => {
  await register(page);
  const { id } = await post<Room>(page, "rooms", {
    action: "create",
    name: "Башня",
    private: false,
  });
  await page.goto("/#rooms");
  await button(page, "Новый набор").click();
  await field(page, "packName").fill("Подземелье");
  await field(page, "kind").selectOption("monster");
  await field(page, "monsterName").fill("Тень башни");
  await page.getByLabel("Добавить навык").selectOption("Скрытность");
  await page.getByLabel("Бонус · Скрытность").fill("5");
  await page.locator(".art summary").click();
  await page.locator(".art input").setInputFiles("public/icon-192.png");
  await expect(page.locator(".art img")).toBeVisible();
  await field(page, "monsterDamage").fill("2к6+1к4+4");
  await button(page, "Добавить предмет или монстра").click();
  await field(page, "kind").selectOption("armor");
  await field(page, "itemName").fill("Плащ сумрака");
  await field(page, "ac").fill("14");
  await button(page, "Добавить предмет или монстра").click();
  await field(page, "kind").selectOption("supply");
  await field(page, "itemName").fill("Мел");
  await page.locator(".packBrowser input").fill("плащ");
  await page
    .locator(".packBrowser select")
    .selectOption({ label: "Плащ сумрака" });
  await expect(field(page, "ac")).toHaveValue("14");
  await page
    .locator(".packBrowser select")
    .selectOption({ label: "Тень башни" });
  await expect(field(page, "monsterDamage")).toHaveValue("2к6+1к4+4");
  await expect(page.getByLabel("Бонус · Скрытность")).toHaveValue("5");
  await field(page, "kind").selectOption("weapon");
  await field(page, "kind").selectOption("monster");
  await expect(field(page, "monsterDamage")).toHaveValue("2к6+1к4+4");
  await capture(page, "monster-editor");
  await button(page, "Сохранить набор").click();
  await expect(page.getByText(/Набор сохранён/)).toBeVisible();
  await button(page, /Подземелье/).click();
  await expect(field(page, "kind")).toBeDisabled();
  await page.goto("/#room=" + id);
  await button(page, "Подключить набор").click();
  await expect(page.getByText(/Подземелье · версия/)).toBeVisible();
  await button(page, "События").click();
  await field(page, "mode").selectOption("battle");
  await button(page, "Добавить монстра").click();
  await page.getByPlaceholder("Гоблин, волк, dragon").fill("Тень башни");
  await expect(page.locator(".statblock")).toContainText("2к6+1к4+4");
  await expect(page.locator(".statblock")).toContainText("Скрытность +5");
  await expect(page.locator(".statblock img")).toBeVisible();
});
test("Повторная попытка взлома, расход набора и возврат в планы", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(master);
    const { id } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Замок",
      private: false,
    });
    const { userId, hero } = await join(player, id, "Эрик");

    await Promise.all([player, master].map((p) => p.goto("/#room=" + id)));
    await button(master, "События").click();
    await field(master, "title").fill("Взлом сундука");
    await button(master, "Частная").click();
    await field(master, "dc").fill("15");
    await master.getByText("Условия запуска", { exact: true }).click();
    const search = master.getByLabel("Поиск · Предмет у активного героя");
    await search.focus();
    const options = master.locator(".itemMatches button");
    expect(await options.count()).toBeGreaterThan(5);
    await search.fill("взлом");
    await options.filter({ hasText: "Набор взломщика" }).first().click();
    await expect(field(master, "requires").first()).toHaveValue("burglar");
    const consumable = master.getByLabel("Расходуемый", { exact: true });
    await expect(consumable).not.toBeChecked();
    await consumable.check();
    await expect(field(master, "requiredQty")).toHaveValue("1");
    await field(master, "requiredQty").fill("2");
    const failure = master
      .locator("details")
      .filter({ has: master.locator("summary", { hasText: "При провале" }) });
    await failure.locator("summary").first().click();
    await expect(failure.getByLabel("Завершает событие")).toBeChecked();
    await failure.getByLabel("Завершает событие").uncheck();
    await failure.getByLabel(/Потратить предмет/).check();
    await button(master, "Сохранить черновик").click();
    const select = master.getByLabel("Кто проходит проверку?");
    await expect(select).toHaveValue("");
    await button(master, "Начать").click();
    await button(player, /Идёт проверка/).click();
    await expect(player.getByText(/Ждём, пока у героя/)).toBeVisible();
    await expect(button(master, "Записать бросок")).toHaveCount(0);
    for (const n of [1, 2]) {
      await post(master, "rooms", {
        roomId: id,
        action: "economy",
        id: randomUUID(),
        op: "grant",
        item: "burglar",
        qty: 1,
        userId,
      });
      await expect(select).toHaveCount(n === 1 ? 0 : 1);
    }
    await select.selectOption(hero.id);
    await button(master, "Назначить исполнителя").click();
    await expect(player.getByText(/Ваш герой · Эрик/)).toBeVisible();
    await field(master, "dice").fill("1");
    await button(master, "Записать бросок").click();
    await button(master, "Подтвердить попытку").click();
    await expect(player.getByText(/Потрачено · Набор взломщика/)).toBeVisible();
    await expect(
      master.getByText(/Не хватает предметов · Набор взломщика × 2/),
    ).toBeVisible();
    await expect(button(master, "Записать бросок")).toHaveCount(0);
    await capture(master, "retry");
    for (const n of [1, 2]) {
      await post(master, "rooms", {
        roomId: id,
        action: "economy",
        id: randomUUID(),
        op: "grant",
        item: "burglar",
        qty: 1,
        userId,
      });
      await expect(button(master, "Записать бросок")).toHaveCount(
        n === 1 ? 0 : 1,
      );
    }
    await button(master, "Отменить событие").click();
    await button(master, "Вернуть в планы").click();
    await button(master, "Развернуть событие · Взлом сундука").click();
    await select.selectOption(hero.id);
    await button(master, "Начать").click();
    await expect(button(master, "Записать бросок")).toBeVisible();
    await button(master, "Отменить событие").click();
    await expect(master.locator(".cancelActions button")).toHaveText([
      "Удалить навсегда",
      "Вернуть в планы",
      "Назад",
    ]);
    master.once("dialog", (dialog) => dialog.dismiss());
    await button(master, "Удалить навсегда").click();
    await expect(button(master, "Вернуть в планы")).toBeVisible();
    master.once("dialog", (dialog) => dialog.accept());
    await button(master, "Удалить навсегда").click();
    await expect(master.getByText("Взлом сундука")).toHaveCount(0);
  } finally {
    await player.close();
  }
});
test("Бросок игрока с преимуществом, атака в браузере и отмена хода", async ({
  page: master,
  browser,
}, info) => {
  test.setTimeout(60000);
  const player = await browser.newPage({
    viewport:
      info.project.name === "mobile"
        ? { width: 375, height: 812 }
        : { width: 1280, height: 800 },
  });
  try {
    await register(master);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Крепость",
      private: false,
    });
    await join(player, roomId, "Эрик");
    await Promise.all([player, master].map((p) => p.goto("/#room=" + roomId)));
    await button(master, "События").click();
    await field(master, "title").fill("Отыскать следы");
    await field(master, "testType").selectOption("save");
    await field(master, "threat").selectOption("poison");
    await field(master, "stat").selectOption("2");
    await field(master, "testType").selectOption("skill");
    await expect(field(master, "threat")).toHaveCount(0);
    await expect(field(master, "skill").locator("option")).toHaveCount(18);
    await field(master, "skill").selectOption("survival");
    await field(master, "dc").fill(
      info.project.name === "mobile" ? "99" : "-99",
    );
    await button(master, "Сохранить черновик").click();
    await button(master, "Начать").click();
    await master.getByLabel("С преимуществом", { exact: true }).click();
    await expect(
      master.getByLabel("С преимуществом", { exact: true }),
    ).toBeChecked();
    await button(player, /Идёт проверка/).click();
    await expect(player.locator(".rollInfo")).toContainText("С преимуществом");
    await expect(player.locator(".rollInfo")).toContainText(
      "Выживание · Мудрость",
    );
    await button(player, "Пройти проверку").click();
    await expect(player.locator(".outcomeFlash")).toContainText(
      info.project.name === "mobile"
        ? "Проверка провалена"
        : "Проверка пройдена",
    );
    await expect(player.locator(".crest span")).toHaveText(/^-?\d+$/);
    await expect(player.locator(".throwStage canvas")).toBeVisible();
    await expect(player.locator(".throwStage")).toContainText("Преимущество");
    await player.waitForTimeout(1550);
    await player.screenshot({ path: test.info().outputPath("toss.png") });
    await expect(player.locator(".throwStage")).toHaveCount(0);
    await expect(player.locator(".outcomeFlash")).toHaveCSS("opacity", "1");
    await expect(player.locator(".outcomeFlash")).toHaveCSS(
      "animation-duration",
      "4.2s",
    );
    await capture(player, "rolled-result");
    await expect(master.locator(".participant .result")).toContainText(
      "Два броска",
    );
    await expect(button(player, "Пройти проверку")).toHaveCount(0);
    await button(master, /Завершить проверку/).click();
    await expect(button(master, /Завершить проверку/)).toHaveCount(0);
    const id = randomUUID();
    await post(master, "rooms", {
      roomId,
      action: "battle",
      op: "save",
      id,
      monsters: ["ogre"],
      title: "Схватка",
    });
    await post(master, "rooms", {
      roomId,
      action: "battle",
      op: "start",
      id,
      revision: 0,
      exclude: [],
    });
    await expect(master.locator(".unit")).toHaveCount(2);
    if (await master.locator(".turn").getByText(/Огр/).count())
      await button(master, "Закончить ход").click();
    await expect(master.locator(".unit.turn")).toContainText("Эрик");

    await expect(player.locator(".unit.turn")).toContainText("Эрик");
    await expect(button(player, "Закончить ход")).toHaveCount(0);
    await master.getByLabel("Бросок атаки игрока").selectOption("adv");
    await expect(player.getByText(/С преимуществом · 2к20/)).toBeVisible();
    await capture(player, "player-digital");
    await player.getByText("Другие действия", { exact: true }).click();
    const hint = button(player, "Как работает бонусное действие");
    if (info.project.name === "mobile") await hint.click();
    else await hint.hover();
    await expect(player.getByRole("tooltip")).toContainText("1к10 + 1");
    await expect(player.getByRole("tooltip")).toBeVisible();
    await player.screenshot({ path: test.info().outputPath("wind-hint.png") });
    await expect(player.getByRole("tooltip")).toBeVisible();
    await player.keyboard.press("Escape");
    await expect(player.getByRole("tooltip")).toHaveCount(0);
    await player.getByText("Другие действия", { exact: true }).click();
    await button(player, "Бросить на попадание").click();
    await expect(player.locator(".outcomeFlash")).toContainText(
      /попадание|промах/i,
    );
    await expect(master.locator(".combatResult")).toContainText("против КД");
    await button(master, "Отменить последнее действие").click();
    await expect(button(player, "Бросить на попадание")).toBeVisible();
    await button(player, "Атака за столом").click();
    await field(master, "d20").first().fill("20");
    await field(master, "d20").last().fill("1");
    await button(master, "Проверить попадание").click();
    await button(player, "Рассчитать урон").click();
    await expect(player.locator(".throwStage.damage canvas")).toBeVisible();
    await expect(player.locator(".unit.ally").first()).toBeVisible();
    await expect(player.locator(".unit.foe").first()).toBeVisible();
    await expect(master.locator(".combatResult")).toContainText("урона");
    await button(master, "Закончить ход").click();
    await expect(master.locator(".unit.turn")).toContainText("Огр");
    await button(master, "Отменить последнее действие").click();
    await expect(master.locator(".unit.turn")).toContainText("Эрик");
  } finally {
    await player.close();
  }
});
test("Итог битвы, досрочное завершение и серверный таймер", async ({
  page: master,
  browser,
}, info) => {
  test.setTimeout(120000);
  const player = await browser.newPage({
    viewport:
      info.project.name === "mobile"
        ? { width: 375, height: 812 }
        : { width: 1280, height: 800 },
  });
  try {
    await register(master);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Арена",
      private: false,
    });
    await join(player, roomId, "Эрик");
    await Promise.all([player, master].map((p) => p.goto("/#room=" + roomId)));
    await button(master, "События").click();
    const id = randomUUID();
    const cmd = (op: string, data = {}) =>
      post<Room>(master, "rooms", {
        roomId,
        action: "battle",
        op,
        id,
        ...data,
      });
    await cmd("save", { monsters: ["goblin"], title: "Подвал" });
    const active = (await cmd("start", { revision: 0, exclude: [] }))
      .battles[0];
    await button(player, /Идёт бой/).click();
    await expect(master.locator(".unit")).toHaveCount(2);
    const manual = info.project.name === "mobile";
    if (active.fighters[active.index].user)
      await button(master, "Закончить ход").click();
    const monsterHint = master.locator(".bonusLabel .bonusHint");
    if (manual) await monsterHint.tap();
    else await monsterHint.hover();
    await expect(master.getByRole("tooltip")).toContainText("Ловкий побег");
    await master.locator(".combat h2").click();
    await expect(master.getByRole("tooltip")).toHaveCount(0);
    await button(master, "Отход").click();
    await button(master, "Отход · применить").click();
    await expect(player.locator(".unit.turn")).toContainText("Отход");
    await button(master, "Отменить последнее действие").click();
    await master.getByLabel("Есть укрытие").check();
    await master.locator('.monsterPowers [name="roll"]').fill("20");
    await button(master, "Спрятаться · применить").click();
    await expect(player.locator(".unit.turn")).toContainText("Скрыт");
    await expect(field(master, "d20")).toHaveCount(2);
    await capture(master, "stealth");
    const target = active.fighters.find((f) => Boolean(f.user) === manual)!.id;
    const result = (
      await cmd("adjust", {
        target,
        delta: -999,
        revision:
          active.revision + (active.fighters[active.index].user ? 1 : 0) + 3,
      })
    ).battles[0];
    const label = manual ? "Поражение" : "Победа";
    await expect(player.locator(".outcomeFlash")).toContainText(label);
    await expect(master.locator(".battleClock")).toContainText(label);
    await expect(player.locator(".battleClock")).toContainText("До завершения");
    await capture(player, "battle-outcome");
    await button(player, "Обзор").click();
    if (manual) await button(master, "Завершить бой сейчас").click();
    else await button(master, "Обзор").click();
    for (const p of [player, master]) {
      await expect(p.locator(".battleClock")).toHaveCount(0, {
        timeout: 39000,
      });
      await expect(
        button(p, p === master && manual ? "События" : "Обзор"),
      ).toHaveAttribute("aria-pressed", "true");
    }
    const done = (
      await post<Room>(player, "rooms", { roomId, action: "read" })
    ).battles.find((x) => x.id === id)!;
    expect(done.phase).toBe("done");
    expect(done.resolution).toBe(manual ? "defeat" : "victory");
    if (!manual) expect(done.closedAt!).toBeGreaterThanOrEqual(result.endsAt!);
  } finally {
    await player.close();
  }
});
test("Эльф-плут сохраняет компетентность и бросает спасбросок от очарования", async ({
  page: master,
  browser,
}, info) => {
  const player = await browser.newPage({
    viewport:
      info.project.name === "mobile"
        ? { width: 375, height: 812 }
        : { width: 1280, height: 800 },
  });
  try {
    await register(master);
    await register(player);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Зачарованный лес",
      private: false,
    });
    await player.goto("/");
    await button(player, "Создать персонажа").click();
    await field(player, "firstName").fill("Элира");
    await field(player, "lastName").fill("Луна");
    await button(player, "Плут").click();
    await button(player, "Высший эльф").click();
    await button(player, "Далее").click();
    await button(player, "Далее").click();
    const select = (key: string) => player.getByLabel(key, { exact: true });
    await select("Навык 3").selectOption("deception");
    await select("Компетентность 1").selectOption("perception");
    await select("Компетентность 2").selectOption("tools");
    await button(player, "Сохранить и выйти").click();
    await button(player, "Продолжить создание").click();
    await button(player, "Далее").click();
    await button(player, "Далее").click();
    await expect(select("Компетентность 1")).toHaveValue("perception");
    await button(player, "Завершить создание").click();
    await expect(player.getByText("Элира Луна", { exact: true })).toBeVisible();
    const profile: Profile = await (await player.request.get("/api/me")).json();
    const hero = profile.characters[0];
    expect(hero.training?.expertise).toEqual(["perception", "tools"]);
    await post(player, "rooms", {
      roomId,
      action: "join",
      characterId: hero.id,
    });
    await Promise.all([player, master].map((p) => p.goto("/#room=" + roomId)));
    await button(master, "События").click();
    await field(master, "title").fill("Песня сирены");
    await field(master, "testType").selectOption("save");
    await field(master, "stat").selectOption("4");
    await field(master, "threat").selectOption("charm");
    await field(master, "dc").fill("12");
    await capture(master, "save-editor");
    await button(master, "Сохранить черновик").click();
    await button(master, "Начать").click();
    await button(player, /Идёт проверка/).click();
    await expect(player.locator(".rollInfo")).toContainText(
      "Спасбросок · Мудрость · Очарование",
    );
    await expect(player.locator(".participant .checkMath")).toContainText(
      "Наследие фей",
    );
    await button(player, "Пройти проверку").click();
    await expect(master.locator(".participant .result")).toContainText(
      "Два броска",
    );
    await expect(player.locator(".participant .result")).toContainText(
      "Преимущество",
    );
    await expect(master.locator(".participant .result")).toHaveText(
      (await player.locator(".participant .result").textContent())!,
    );
  } finally {
    await player.close();
  }
});
test("Удалённый герой оставляет добычу одному участнику и отправляет уведомление", async ({
  page: master,
  browser,
}) => {
  const p = await browser.newPage(),
    q = await browser.newPage();
  try {
    await register(master);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Поход",
      private: false,
    });
    const { userId, hero } = await join(p, roomId, "Никита");
    await join(q, roomId, "Борис");
    await q.goto("/#room=" + roomId);
    await expect(button(q, "Обзор")).toBeVisible();
    await post(master, "rooms", {
      roomId,
      action: "economy",
      id: randomUUID(),
      op: "grant",
      item: "rope",
      qty: 3,
      userId,
    });
    await p.goto("/#catalog=" + hero.id);
    await p.getByText("Выбрать навыки персонажа").click();
    await p.getByLabel("Навык 1", { exact: true }).selectOption("history");
    p.once("dialog", (d) => d.accept());
    await button(p, "Сохранить владения").click();
    await expect(p.locator(".trainingBook.legacy")).toHaveCount(0);
    p.once("dialog", (d) => d.accept());
    await button(p, "Удалить персонажа").click();
    await expect(q.locator(".lootToast")).toContainText(
      "Вещи от Никита Северный",
    );
    await expect(q.locator(".lootToast")).toContainText(
      "Пеньковая верёвка × 3",
    );
    await q.reload();
    await expect(button(q, "Обзор")).toBeVisible();
    await expect(q.locator(".lootToast")).toHaveCount(0);
  } finally {
    await p.close();
    await q.close();
  }
});
test("JSON сценария, подтверждение и понятные ошибки", async ({ page }) => {
  await register(page);
  const { id: roomId } = await post<Room>(page, "rooms", {
    action: "create",
    name: "Арка",
    private: false,
  });
  await post(page, "rooms", {
    roomId,
    action: "battle",
    op: "save",
    id: randomUUID(),
    title: "Охрана",
    monsters: ["goblin"],
  });
  await page.goto("/#room=" + roomId);
  await button(page, "События").click();
  const card = page.locator(".scene").filter({ hasText: "Охрана" });
  for (const name of ["Начать", "Изменить бой", "Отменить"])
    await expect(card.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(card.locator(".partySelect")).toBeHidden();
  await button(page, "Развернуть событие · Охрана").click();
  await expect(card.locator(".partySelect")).toBeVisible();
  await button(page, "Свернуть событие · Охрана").click();
  await expect(card.locator(".partySelect")).toBeHidden();
  expect(
    await page
      .locator(".scenarioTools")
      .evaluate(
        (el) =>
          el.getBoundingClientRect().top >=
          document.querySelector(".placeGroups")!.getBoundingClientRect()
            .bottom,
      ),
  ).toBeTruthy();
  const saved = page.waitForEvent("download");
  await button(page, "Экспорт JSON").click();
  const path = await (await saved).path();
  const scenario = JSON.parse(
    await (await import("node:fs/promises")).readFile(path, "utf8"),
  );
  expect(scenario.events[0].title).toBe("Охрана");
  const upload = async (data: string) => {
    const pick = page.waitForEvent("filechooser");
    await button(page, "Импорт JSON").click();
    await (
      await pick
    ).setFiles({
      name: "test.json",
      mimeType: "application/json",
      buffer: Buffer.from(data),
    });
  };
  const panel = page.locator(".scenarioFiles");
  await upload('{\n"events": ]}');
  await expect(panel).toContainText("строка 2");
  page.once("dialog", (d) => d.accept());
  scenario.events[0].monsters = ["bad"];
  await upload(JSON.stringify(scenario));
  await expect(panel).toContainText("events[0] «Охрана».monsters[0]");
  scenario.events[0].monsters = ["goblin"];
  scenario.events[0].title = "Стража моста";
  page.once("dialog", (d) => d.dismiss());
  await upload(JSON.stringify(scenario));
  await expect(page.getByText("Охрана", { exact: true }).first()).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await upload(JSON.stringify(scenario));
  await expect(panel).toContainText("Сценарий загружен");
  await expect(
    page.getByText("Стража моста", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByText("Охрана", { exact: true })).toHaveCount(0);
});
test("Автозапуск скрывает ручной старт и объясняет неподходящий исход", async ({
  page,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(page);
    const { id: roomId } = await post<Room>(page, "rooms", {
      action: "create",
      name: "Крепость",
      private: false,
    });
    const { hero } = await join(player, roomId, "Эрик");
    const cmd = (action: string, data: object) =>
      post<Room>(page, "rooms", { action, roomId, ...data });
    const id = randomUUID(),
      check = randomUUID(),
      fight = randomUUID();
    const spec = {
      title: "Осмотр",
      description: "",
      private: false,
      stat: 4,
      dc: 19,
      formula: "1к20",
      mode: "check",
      tiers: [],
    };
    const gate = { auto: true, after: id, outcome: "success" };
    await cmd("check", { op: "save", id, spec });
    await cmd("check", {
      op: "save",
      id: check,
      spec: { ...spec, title: "Секрет", ...gate },
    });
    await cmd("battle", {
      op: "save",
      id: fight,
      monsters: ["wolf"],
      title: "Стая",
      ...gate,
    });
    await page.goto("/#room=" + roomId);
    await button(page, "События").click();
    await expect(button(page, "Начать")).toHaveCount(1);
    await expect(
      page.locator(".sceneState").filter({ hasText: "Авто" }),
    ).toHaveCount(2);
    await cmd("check", { op: "start", id });
    await cmd("check", { op: "roll", id, heroId: hero.id, rolls: [1] });
    await cmd("check", { op: "finish", id });
    await expect(page.locator(".gateFailure:visible")).toHaveCount(2);
    await expect(page.locator(".gateFailure").first()).toContainText(
      "«Осмотр» — провал",
    );
    await expect(button(page, "Начать")).toHaveCount(0);
    await button(page, "Развернуть событие · Секрет").click();
    await button(page, "Настроить условия").click();
    await page
      .locator("#scene-" + check)
      .getByLabel("Завершённое событие")
      .selectOption("");
    await button(page, "Сохранить условия").click();
    await expect(button(page, "Начать")).toBeEnabled();
    await expect(page.locator(".gateFailure")).toHaveCount(1);
  } finally {
    await player.close();
  }
});
