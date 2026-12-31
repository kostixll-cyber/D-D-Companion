import { randomUUID } from "node:crypto";
import { expect, test, type Page, type Locator } from "@playwright/test";
import { initial, type Profile } from "../src/rules";
import type { Room } from "../src/rooms";

async function post<T>(page: Page, path: string, data: object): Promise<T> {
  const res = await page.request.post("/api/" + path, { data });
  await expect(res).toBeOK();
  return res.json();
}

async function signup(page: Page) {
  await post(page, "register", {
    login: "kit" + randomUUID().slice(0, 8),
    firstName: "Лев",
    lastName: "Смелый",
    gender: "male",
    password: "Wardrobe-2026",
    confirm: "Wardrobe-2026",
  });
}

async function createHero(page: Page) {
  await signup(page);
  const { draft } = await post<Profile>(page, "draft", {});
  const { characters } = await post<Profile>(page, "characters", {
    ...initial,
    kit: 1,
    firstName: "Лев",
    lastName: "Стальной",
    revision: draft!.revision,
  });
  return characters[0];
}

async function drag(
  page: Page,
  source: Locator,
  target: Locator,
  touch: boolean,
) {
  if (!touch) return source.dragTo(target);
  await source.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const from = (await source.boundingBox())!,
    to = (await target.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const send = async (
    type: "touchStart" | "touchMove" | "touchEnd",
    t: number,
  ) => {
    const x = (1 - t) * (from.x + from.width / 2) + t * (to.x + to.width / 2);
    const y = (1 - t) * (from.y + from.height / 2) + t * (to.y + to.height / 2);
    await client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y }],
    });
  };
  await send("touchStart", 0);
  for (let n = 1; n <= 10; n++) await send("touchMove", n / 10);
  await send("touchEnd", 1);
  await client.detach();
}

test("Личный комплект — перетаскивание, свободная рука и сохранение", async ({
  page,
  isMobile,
  browserName,
}) => {
  const hero = await createHero(page);
  const touch = isMobile && browserName === "chromium";
  await page.goto("/#gear");
  await page.locator(".card").click();
  const shield = page.locator(".gearPos2");
  const weapon = page.locator(".gearPos0");
  const bow = page.locator('[data-loot="longbow"]');
  await expect(shield).toContainText("Щит");
  await expect(weapon).toContainText("Рапира");
  await drag(page, bow, page.locator(".wornHero canvas"), touch);
  await expect(weapon).toContainText("Длинный лук");
  await expect(shield).toBeDisabled();
  await expect(page.locator(".gearTitle")).toContainText("КД " + (hero.ac - 2));
  await expect(page.locator(".dragGhost, .dropHere")).toHaveCount(0);
  await page.reload();
  await expect(weapon).toContainText("Длинный лук");
  await drag(page, weapon, page.locator(".gearPos3"), touch);
  await expect(weapon).toBeDisabled();
  await page.locator('[data-loot="shield"]').click();
  await page.getByRole("button", { name: "Экипировать", exact: true }).click();
  await expect(shield).toBeEnabled();
  await expect(page.locator(".gearTitle")).toContainText("КД " + hero.ac);
  await page.setViewportSize({ width: 320, height: 680 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("Снаряжение комнаты меняется отдельно без возврата в сессию", async ({
  page,
  browser,
}) => {
  const hero = await createHero(page);
  const master = await browser.newPage();
  try {
    await signup(master);
    const { id: roomId } = await post<Room>(master, "rooms", {
      action: "create",
      name: "Замок",
      private: false,
    });
    await post(page, "rooms", { action: "join", roomId, characterId: hero.id });
    await post(page, "rooms", { action: "leave", roomId });
    await page.goto("/#equipment=" + hero.id);
    const select = page.locator(".bagSource select");
    const shield = page.locator(".gearPos2");
    await expect(select).toHaveValue(roomId);
    await shield.dragTo(page.locator(".lootGrid"));
    await expect(shield).toBeDisabled();
    expect(
      (await post<Room>(page, "rooms", { action: "read", roomId })).status,
    ).toBe("inactive");
    await select.selectOption("personal");
    await expect(shield).toBeEnabled();
    await select.selectOption(roomId);
    await expect(shield).toBeDisabled();
    await page.goto("/#room=" + roomId);
    await page.getByRole("button", { name: "Инвентарь", exact: true }).click();
    await page.locator('[data-item="shield"] .itemIcon').dragTo(shield);
    await expect(shield).toBeEnabled();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } finally {
    await master.close();
  }
});
