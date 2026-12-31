import { expect, test, type Page } from "@playwright/test";

const hp = (page: Page) => page.getByTestId("hp").first();
const damage = (page: Page) =>
  page.getByRole("button", { name: "Нанести урон" });

async function openRoom(page: Page) {
  await page.goto("/#demo");
  await expect(
    page.getByRole("heading", { name: "Зимнее проклятие" }),
  ).toBeVisible();
  await expect(page.getByText("В сети", { exact: true }).first()).toBeVisible();
  await expect(hp(page)).toHaveText(/\d+\s*\/\s*\d+/);
}

async function checkWidth(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(
    overflow,
    "Страница не должна прокручиваться по горизонтали",
  ).toBeLessThanOrEqual(1);
}

async function applyDamage(page: Page, amount: number) {
  await damage(page).click();
  await page.getByLabel("Количество").fill(String(amount));
  await checkWidth(page);
  await page.getByRole("button", { name: "Применить" }).click();
}

test("Урон синхронизируется у двух клиентов и сохраняется после перезагрузки", async ({
  page,
  browser,
}) => {
  const second = await browser.newPage();
  try {
    await Promise.all([openRoom(page), openRoom(second)]);
    await checkWidth(page);
    const [current, max] = (await hp(page).innerText()).split("/").map(Number);
    await expect(hp(second)).toHaveText(await hp(page).innerText());
    await applyDamage(page, 3);
    await expect(page.getByTestId("effect").first()).toBeVisible();
    const expected = new RegExp(`^${current - 3}\\s*/\\s*${max}$`);
    await expect(hp(page)).toHaveText(expected);
    await expect(hp(second)).toHaveText(expected);
    await page.screenshot({
      path: test.info().outputPath("room.png"),
      fullPage: true,
    });
    await page.reload();
    await expect(hp(page)).toHaveText(expected);
    await page.getByRole("button", { name: "Журнал событий" }).click();
    await expect(page.getByTestId("event").first()).toContainText(/3\s*урона/i);
    await checkWidth(page);
  } finally {
    await second.close();
  }
});

test("После обрыва связи обновляются пропущенные изменения", async ({
  page,
  browser,
}) => {
  await openRoom(page);
  const before = await hp(page).innerText();
  await page.context().setOffline(true);
  await expect(
    page.getByText("Нет связи", { exact: true }).first(),
  ).toBeVisible();
  await expect(damage(page)).toBeDisabled();

  const second = await browser.newPage();
  try {
    await openRoom(second);
    await applyDamage(second, 1);
    await expect(hp(second)).not.toHaveText(before);
    await expect(hp(page)).toHaveText(before);
    await page.context().setOffline(false);
    await expect(page.getByText("В сети", { exact: true }).first()).toBeVisible(
      { timeout: 15_000 },
    );
    await expect(hp(page)).toHaveText(await hp(second).innerText());
    await expect(damage(page)).toBeEnabled();
  } finally {
    await second.close();
  }
});

test("Лечение из карточки затрагивает только выбранного героя и ограничено максимумом", async ({
  page,
}) => {
  await openRoom(page);
  await page.getByRole("button", { name: "Персонажи", exact: true }).click();
  const firstBefore = await hp(page).innerText();
  const target = page.getByRole("button", { name: /Элира/ });
  await target.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Элира");
  await dialog.getByRole("button", { name: "Лечение" }).click();
  const amount = dialog.getByLabel("Количество");
  const apply = dialog.getByRole("button", { name: "Применить" });
  await amount.fill("0");
  await apply.click();
  await expect(amount).toBeVisible();
  await amount.fill("50");
  await apply.click();
  await expect(dialog).not.toBeVisible();
  await expect(target.getByTestId("hp")).toHaveText("22 / 22");
  await expect(hp(page)).toHaveText(firstBefore);
  await expect(page.getByTestId("event").first()).toContainText("Элира");
});
