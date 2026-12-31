import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });

const playerPassword = "E2e-Player-2026";

async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const width = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(
    width,
    `Горизонтальная прокрутка на экране ${name}`,
  ).toBeLessThanOrEqual(1);
  await page.screenshot({
    animations: "disabled",
    path: test.info().outputPath(`${name}.png`),
    fullPage: true,
  });
}

async function login(page: Page, username: string, password: string) {
  await page.goto("/");
  await page.locator('[name="login"]').fill(username);
  await page.locator('[name="password"]').fill(password);
  await button(page, "Войти").click();
}

async function register(page: Page) {
  const username = `hero${randomUUID().slice(0, 8)}`;
  await page.goto("/");
  await button(page, "Регистрация").click();
  await page.locator('[name="firstName"]').fill("Павел");
  await page.locator('[name="lastName"]').fill("Иванов");
  await page.locator('[name="gender"]').selectOption("male");
  await page.locator('[name="login"]').fill(username);
  await page.locator('[name="password"]').fill(playerPassword);
  await page.locator('[name="confirm"]').fill(playerPassword);
  await button(page, "Зарегистрироваться").click();
  await expect(
    page.getByRole("heading", { name: "Мои персонажи" }),
  ).toBeVisible();
  return username;
}

test("Игрок регистрируется, создаёт героя и находит его после повторного входа", async ({
  page,
}) => {
  const username = await register(page);
  await expect(button(page, "Администрирование")).toHaveCount(0);
  await button(page, "Создать персонажа").click();
  await page.locator('[name="firstName"]').fill("Лира");
  await page.locator('[name="lastName"]').fill("Лунная");
  await capture(page, "identity");
  await button(page, "Далее").click();
  const remaining = page.getByTestId("rerolls");
  await expect(remaining).toHaveText("3");
  await button(page, /Перебросить/).click();
  await expect(remaining).toHaveText("2");
  await expect(page.locator(".primaryStat")).toHaveCount(2);
  await button(page, "О характеристике Сила").click();
  await expect(page.getByRole("tooltip")).toContainText("Атлетика");
  await button(page, "О характеристике Сила").click();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await button(page, "О характеристике Мудрость").click();
  await expect(page.getByRole("tooltip")).toContainText("внимательность");
  await remaining.click();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await capture(page, "attributes");
  await page.reload();
  await button(page, "Продолжить создание").click();
  await expect(page.locator('[name="firstName"]')).toHaveValue("Лира");
  await expect(page.locator('[name="lastName"]')).toHaveValue("Лунная");
  await button(page, "Далее").click();
  await expect(remaining).toHaveText("2");
  for (const count of ["1", "0"]) {
    await button(page, /Перебросить/).click();
    await expect(remaining).toHaveText(count);
  }
  await expect(button(page, /Перебросить/)).toBeDisabled();
  await button(page, "Далее").click();
  await page.getByLabel("Навык 1", { exact: true }).selectOption("survival");
  await capture(page, "training");
  await button(page, "Завершить создание").click();
  const hero = page.getByText("Лира Лунная", { exact: true });
  await expect(hero).toBeVisible();
  await capture(page, "heroes");
  await button(page, "Выйти").click();
  await expect(button(page, "Войти")).toBeVisible();
  await login(page, username, playerPassword);
  await expect(hero).toBeVisible();
  await hero.click();
  await page.locator(".trainingBook summary").click();
  await expect(
    page.locator(".trainingBook .trained").filter({ hasText: "Выживание" }),
  ).toHaveCount(1);
  await expect(page.locator(".trainingBook .trainingGrid>div")).toHaveCount(24);
  await capture(page, "skill-sheet");
  const input = page.locator('.portraitActions input[type="file"]');
  await input.setInputFiles("public/icon-192.png");
  await button(page, "Сохранить фото").click();
  const photo = page.locator(".portraitActions img.avatar");
  await expect(photo).toHaveAttribute("src", /\/api\/portrait\//);
  await page.reload();
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBe(320);
  const src = await photo.getAttribute("src");
  await capture(page, "photo-card");
  await button(page, "Вернуть стандартное фото").click();
  await expect(photo).toHaveCount(0);
  expect((await page.request.get(src!)).status()).toBe(404);
  page.once("dialog", (d) => d.dismiss());
  await button(page, "Удалить персонажа").click();
  await expect(hero).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await button(page, "Удалить персонажа").click();
  await expect(page.getByText("Здесь появятся ваши герои")).toBeVisible();
  await page.reload();
  await expect(hero).toHaveCount(0);
});

test("Переходы между комнатами и героями не показывают форму входа", async ({
  page,
}) => {
  test.setTimeout(60000);
  await register(page);
  await page.evaluate(() => {
    const marker = document.documentElement;
    new MutationObserver((records) => {
      for (const record of records)
        for (const node of record.addedNodes)
          if (
            node instanceof Element &&
            (node.matches(".gate") || node.querySelector(".gate"))
          )
            marker.dataset.authFlash = "yes";
    }).observe(document.body, { subtree: true, childList: true });
  });
  let calls = 0;
  await page.route("**/api/me", async (route) => {
    calls++;
    await new Promise((resolve) => setTimeout(resolve, 450));
    await route.continue();
  });
  for (const name of ["Комнаты", "Мои персонажи", "Комнаты"]) {
    await button(page, name).click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  }
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Мои персонажи" }),
  ).toBeVisible();
  expect(calls).toBe(0);
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-auth-flash",
    "yes",
  );
  await page.reload();
  await expect(page.getByRole("status")).toHaveText("Проверяем сеанс…");
  await expect(page.locator(".gate")).toHaveCount(0);
  await expect(button(page, "Выйти")).toBeVisible();
});

test("Видимость пароля переключается отдельно для каждого поля", async ({
  page,
}) => {
  await page.goto("/");
  const field = page.locator('[name="password"]'),
    confirm = page.locator('[name="confirm"]');
  await expect(field).toHaveAttribute("type", "password");
  await field.fill(playerPassword);
  await button(page, "Показать пароль").click();
  await expect(field).toHaveAttribute("type", "text");
  await expect(field).toHaveValue(playerPassword);
  await button(page, "Скрыть пароль").click();
  await expect(field).toHaveAttribute("type", "password");
  await capture(page, "password");
  await button(page, "Регистрация").click();
  for (const path of ["", "#reset=test"]) {
    if (path) await page.goto("/" + path);
    await expect(field).toHaveAttribute("type", "password");
    await expect(confirm).toHaveAttribute("type", "password");
    await confirm.fill(playerPassword);
    await button(page, "Показать подтверждение пароля").click();
    await expect(confirm).toHaveAttribute("type", "text");
    await expect(field).toHaveAttribute("type", "password");
    await button(page, "Скрыть подтверждение пароля").click();
    await expect(confirm).toHaveValue(playerPassword);
  }
});

test("Администратор находит и блокирует зарегистрированного игрока", async ({
  page,
  browser,
}) => {
  const username = await register(page);
  const admin = await browser.newPage();
  try {
    await login(admin, "e2eadmin", "Demo-Admin-2026");
    await button(admin, "Администрирование").click();
    await admin.getByPlaceholder("Поиск по логину").fill(username);
    await expect(admin.getByText(username, { exact: true })).toBeVisible();
    admin.once("dialog", (dialog) => dialog.accept());
    await button(admin, "Заблокировать").click();
    await expect(button(admin, "Разблокировать")).toBeVisible();
    await capture(admin, "admin");
    await page.reload();
    await expect(button(page, "Войти")).toBeVisible();
    await login(page, username, playerPassword);
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(button(page, "Создать персонажа")).toHaveCount(0);
    admin.once("dialog", (dialog) => dialog.accept());
    await button(admin, "Разблокировать").click();
    admin.once("dialog", (dialog) => dialog.accept());
    await button(admin, "Назначить администратором").click();
    await expect(button(admin, "Назначить администратором")).toHaveCount(0);
  } finally {
    await admin.close();
  }
});
