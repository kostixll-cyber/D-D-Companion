import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });

const roomHp = (page: Page) => page.getByTestId("room-hp");
const hero = /Алия Серебряная/;

async function register(page: Page, url = "/") {
  await page.goto(url);
  await button(page, "Регистрация").click();
  await page.locator('[name="firstName"]').fill("Алексей");
  await page.locator('[name="lastName"]').fill("Иванов");
  await page.locator('[name="gender"]').selectOption("male");
  await page.locator('[name="login"]').fill(`room${randomUUID().slice(0, 8)}`);
  await page.locator('[name="password"]').fill("E2e-Room-2026");
  await page.locator('[name="confirm"]').fill("E2e-Room-2026");
  await button(page, "Зарегистрироваться").click();
}

async function createRoom(master: Page, name: string, isPublic = false) {
  await button(master, "Комнаты").click();
  await master.locator('[name="roomName"]').fill(name);
  if (isPublic) await button(master, "Публичная").click();
  await button(master, "Создать комнату").click();
  await expect(master.getByRole("heading", { name })).toBeVisible();
  await expect(master).toHaveURL(
    /\/#room=[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i,
  );
  return master.url();
}

async function selectNewHero(player: Page) {
  await button(player, "Создать персонажа").click();
  await player.locator('[name="firstName"]').fill("Алия");
  await player.locator('[name="lastName"]').fill("Серебряная");
  await button(player, "Далее").click();
  await expect(player.getByTestId("rerolls")).toBeVisible();
  await button(player, "Далее").click();
  await button(player, "Завершить создание").click();
  await button(player, hero).click();
  if (!player.url().includes("#room=")) {
    await expect(player.getByText("Лист персонажа")).toBeVisible();
    await button(player, "Комнаты").click();
  }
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
  await page.screenshot({
    path: test.info().outputPath(`${name}.png`),
    fullPage: true,
    animations: "disabled",
  });
}

test("Аватарку меняет только владелец, мастер и второй игрок видят изменения без перезагрузки", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  const other = await browser.newPage();
  try {
    await register(master);
    const invite = await createRoom(master, "Портретная галерея", true);
    for (const p of [player, other]) {
      await register(p, invite);
      await selectNewHero(p);
      await button(p, "Войти в комнату").click();
      await expect(p.locator(".hero").first()).toBeVisible();
    }
    await expect(master.locator(".hero")).toHaveCount(2);
    for (const row of await player.locator(".hero").all()) {
      await row.click();
      if (await button(player, "Внешний вид персонажа").count()) break;
    }
    const edit = button(player, "Внешний вид персонажа");
    const photo = (p: Page) => p.locator(".hero img.avatar");
    await edit.click();
    await button(player, "Страж").click();
    await button(player, "Сохранить внешний вид").click();
    await expect(photo(player)).toHaveJSProperty("naturalWidth", 320);
    const first = await photo(player).getAttribute("src");
    for (const p of [master, other]) {
      await expect(photo(p)).toHaveAttribute("src", first!);
      await expect(photo(p)).toHaveJSProperty("naturalWidth", 320);
      await photo(p).click();
      await expect(p.locator(".details img.avatar")).toHaveAttribute(
        "src",
        first!,
      );
      await expect(button(p, "Внешний вид персонажа")).toHaveCount(0);
    }
    await edit.click();
    await expect(button(player, "Страж")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await button(player, "Дуэлянт").click();
    await button(player, "Сохранить внешний вид").click();
    await expect(photo(player)).not.toHaveAttribute("src", first!);
    const second = await photo(player).getAttribute("src");
    for (const p of [master, other]) {
      await expect(photo(p)).toHaveAttribute("src", second!);
      await expect(p.locator(".details img.avatar")).toHaveAttribute(
        "src",
        second!,
      );
      await expect(photo(p)).toHaveJSProperty("naturalWidth", 320);
      await expect(p.locator(".hero span.avatar")).toHaveCount(1);
    }
    const id = randomUUID();
    for (const step of [
      { op: "save", monsters: ["rat"], title: "Засада" },
      { op: "start", revision: 0, exclude: [] },
    ]) {
      const response = await master.request.post("/api/rooms", {
        data: {
          action: "battle",
          roomId: invite.split("#room=")[1],
          id,
          ...step,
        },
      });
      await expect(response).toBeOK();
    }
    for (const p of [master, other]) {
      await button(p, /Идёт бой/).click();
      await expect(p.locator(".unit.ally img.avatar")).toHaveAttribute(
        "src",
        second!,
      );
      await expect(p.locator(".unit.ally img.avatar")).toHaveJSProperty(
        "naturalWidth",
        320,
      );
      await expect(p.locator(".unit.ally span.avatar")).toHaveCount(1);
      await expect(p.locator(".unit.foe .avatar")).toHaveCount(0);
      await capture(p, p === master ? "master-avatars" : "player-avatars");
    }
  } finally {
    await player.close();
    await other.close();
  }
});

test("Приватная комната сохраняет приглашение при регистрации и героя после выхода", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(master);
    const invite = await createRoom(master, "Пепельная цитадель");
    await register(player, invite);
    await selectNewHero(player);
    await button(player, "Подать заявку").click();
    await expect(player.getByText("Заявка отправлена")).toBeVisible();
    await expect(roomHp(player)).toHaveCount(0);
    await expect(button(master, "Подтвердить")).toBeVisible();
    await capture(master, "private-room");
    await button(master, "Подтвердить").click();
    await expect(roomHp(player)).toBeVisible();
    await expect(roomHp(master)).toHaveText(await roomHp(player).innerText());
    const [current, max] = (await roomHp(player).innerText())
      .split("/")
      .map(Number);
    await expect(button(player, "Нанести урон")).toHaveCount(0);
    await button(master, hero).click();
    await button(master, "Нанести урон").click();
    await master.locator('[name="amount"]').fill("2");
    await button(master, "Применить").click();
    const expected = new RegExp(`^${current - 2}\\s*/\\s*${max}$`);
    await expect(roomHp(player)).toHaveText(expected);
    await expect(roomHp(master)).toHaveText(expected);
    await capture(master, "master");
    await capture(player, "player");
    await player.reload();
    await expect(roomHp(player)).toHaveText(expected);
    await button(player, "Покинуть комнату").click();
    await expect(master.getByText("Неактивен", { exact: true })).toBeVisible();
    await player.goto(invite);
    await expect(roomHp(player)).toHaveText(expected);
    await expect(master.getByText("Неактивен", { exact: true })).toHaveCount(0);
    await expect(button(master, "Подтвердить")).toHaveCount(0);
  } finally {
    await player.close();
  }
});

test("Публичная комната доступна из каталога без одобрения мастера", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    const name = `Лунная гавань ${randomUUID().slice(0, 6)}`;
    await register(master);
    await createRoom(master, "Скрытый проход");
    await master.goto("/");
    const invite = await createRoom(master, name, true);
    await register(player);
    await selectNewHero(player);
    await expect(button(player, new RegExp(name))).toBeVisible();
    await expect(player.getByText(/Скрытый проход/)).toHaveCount(0);
    await button(player, new RegExp(name)).click();
    await button(player, hero).click();
    await button(player, "Войти в комнату").click();
    await expect(player).toHaveURL(invite);
    await expect(roomHp(player)).toBeVisible();
    await expect(roomHp(master)).toHaveText(await roomHp(player).innerText());
    await expect(button(master, "Подтвердить")).toHaveCount(0);
  } finally {
    await player.close();
  }
});

test("Вход по коду, отказ, повторная заявка, отзыв и возврат доступа", async ({
  page: master,
  browser,
}) => {
  const player = await browser.newPage();
  try {
    await register(master);
    const invite = await createRoom(master, "Перевал");
    await button(master, "QR").click();
    await expect(master.locator(".qr svg")).toBeVisible();
    await register(player);
    await selectNewHero(player);
    const input = player.getByLabel("Код комнаты или ссылка");
    await input.fill("wrong");
    await button(player, "Открыть комнату").click();
    await expect(player.getByRole("alert")).toBeVisible();
    await input.fill(invite.split("#room=")[1]);
    await button(player, "Открыть комнату").click();
    await button(player, hero).click();
    await button(player, "Подать заявку").click();
    await button(master, "Отклонить").click();
    await expect(player.getByText("Заявка отклонена")).toBeVisible();
    await button(player, "Подать заявку").click();
    await button(master, "Подтвердить").click();
    await expect(roomHp(player)).toBeVisible();
    await button(master, hero).click();
    master.once("dialog", (d) => d.accept());
    await button(master, "Отозвать доступ").click();
    await expect(player.getByText("Мастер отозвал доступ")).toBeVisible();
    await expect(roomHp(player)).toHaveCount(0);
    await button(master, /Разрешить вход/).click();
    await expect(button(player, "Подать заявку")).toBeVisible();
  } finally {
    await player.close();
  }
});
