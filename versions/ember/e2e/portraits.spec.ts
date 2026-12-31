import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";

const button = (root: Page | Locator, name: string) =>
  root.getByRole("button", { name, exact: true });

function portrait(page: Page) {
  return page
    .locator(".pxCrop canvas")
    .evaluate((el) => (el as HTMLCanvasElement).toDataURL());
}

async function startHero(page: Page, fromStudio = false) {
  if (!fromStudio) await page.goto("/");
  await button(page, "Регистрация").click();
  await page.locator('[name="firstName"]').fill("Павел");
  await page.locator('[name="lastName"]').fill("Иванов");
  await page.locator('[name="gender"]').selectOption("male");
  await page.locator('[name="login"]').fill(`art${randomUUID().slice(0, 8)}`);
  await page.locator('[name="password"]').fill("E2e-Player-2026");
  await page.locator('[name="confirm"]').fill("E2e-Player-2026");
  await button(page, "Зарегистрироваться").click();
  await button(page, "Создать персонажа").click();
  await page.locator('[name="firstName"]').fill("Лира");
  await page.locator('[name="lastName"]').fill("Лунная");
}

async function showKits(page: Page) {
  await button(page, "Далее").click();
  await expect(page.getByTestId("rerolls")).toBeVisible();
  await button(page, "Далее").click();
  await expect(page.locator(".wizard .gearFigure canvas")).toBeVisible();
}

async function backToIdentity(page: Page) {
  await button(page, "Назад").click();
  await button(page, "Назад").click();
  await expect(page.locator('.wizard [name="firstName"]')).toBeVisible();
}

async function noKitSelector(root: Page | Locator) {
  await expect(
    root.getByRole("button", { name: /^(Набор|Комплект)( [12])?$/ }),
  ).toHaveCount(0);
}

async function openGear(page: Page) {
  const tab = button(page, "Экипировка");
  await expect(tab).toBeVisible();
  if ((await tab.getAttribute("aria-pressed")) !== "true") await tab.click();
  await expect(tab).toHaveAttribute("aria-pressed", "true");
  await noKitSelector(page);
}

async function createHero(
  page: Page,
  fromStudio = false,
  secondKit = false,
  customFit = false,
) {
  await startHero(page, fromStudio);
  if (customFit) await button(page, "Женский").click();
  await showKits(page);
  if (customFit) {
    await expect(button(page, "Женский")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(button(page, "Грязные фантазии")).toHaveCount(0);
  }
  if (secondKit) {
    await button(page, "Комплект 2").click();
    await expect(page.locator(".wizard .avatar")).toHaveCount(0);
  }
  await button(page, "Завершить создание").click();
  await page.getByText("Лира Лунная", { exact: true }).click();
}

test("Единый редактор сохраняет внешность и не меняет снаряжение", async ({
  page,
}) => {
  await createHero(page, false, false, true);
  const model = page.locator(".gearFigure canvas");
  await noKitSelector(page);
  await button(page, "Внешний вид персонажа").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await noKitSelector(dialog);
  await button(dialog, "Сохранить внешний вид").click();
  const avatar = page.locator(".portraitActions img.avatar");
  await expect(avatar).toHaveJSProperty("naturalWidth", 320);
  const before = await avatar.getAttribute("src");
  await openGear(page);
  const toggle = button(page, "Грязные фантазии");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  const stats = await page.locator(".gearTitle").innerText();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(model).toHaveAccessibleName(/с усиленными пропорциями/);
  expect(await page.locator(".gearTitle").innerText()).toBe(stats);
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await button(page, "Персонаж").click();
  await expect(avatar).toHaveJSProperty("naturalWidth", 320);
  const src = await avatar.getAttribute("src");
  expect(src).not.toBe(before);
  await expect(page.locator(".portraitActions .pixelOpen")).toHaveCount(1);
  await button(page, "Внешний вид персонажа").click();
  await expect(dialog.locator(".pxFigure canvas")).toBeVisible();
  await expect(dialog.locator(".pxCrop canvas")).toBeVisible();
  await button(dialog, "Тело").click();
  const studioToggle = button(dialog, "Грязные фантазии");
  await expect(studioToggle).toBeEnabled();
  await expect(studioToggle).toHaveAttribute("aria-pressed", "true");
  const enhanced = await portrait(page);
  await studioToggle.click();
  await expect(studioToggle).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => portrait(page)).not.toBe(enhanced);
  await button(dialog, "Отменить изменение").click();
  await expect(studioToggle).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => portrait(page)).toBe(enhanced);
  await studioToggle.click();
  await button(dialog, "Мужской").click();
  await noKitSelector(dialog);
  await button(dialog, "Сохранить внешний вид").click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(avatar).toHaveJSProperty("naturalWidth", 320);
  await expect(avatar).not.toHaveAttribute("src", src!);
  await openGear(page);
  await expect(model).toHaveAccessibleName(/Мужской персонаж.*Щит/);
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
});

test("У четырёх рас уникальные пиксельные иконки, при создании доступен только обычный силуэт", async ({
  page,
}) => {
  await startHero(page);
  const picture = () =>
    page
      .locator(".gearFigure canvas")
      .evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const images = new Set<string>();
  const toggle = button(page, "Грязные фантазии");
  const icons = await page
    .locator(".wizard .pick .avatar canvas")
    .evaluateAll((nodes) =>
      nodes.map((n) => (n as HTMLCanvasElement).toDataURL()),
    );
  expect(new Set(icons).size).toBe(4);
  await expect(toggle).toHaveCount(0);
  for (const name of [
    "Высший эльф",
    "Человек",
    "Легконогий полурослик",
    "Холмовой дварф",
  ]) {
    await button(page, name).click();
    await showKits(page);
    for (const sex of ["Мужской", "Женский"]) {
      await button(page, sex).click();
      await expect(toggle).toHaveCount(0);
      images.add(await picture());
    }
    await backToIdentity(page);
  }
  expect(images.size).toBe(8);
});

test("Выбор второго комплекта сохраняется в листе воина", async ({ page }) => {
  await createHero(page, false, true);
  await openGear(page);
  await expect(page.locator(".gearFigure canvas")).toHaveAccessibleName(
    /Кожаный доспех.*Рапира/,
  );
  await expect(
    page.locator(".gearSlot").filter({ hasText: "Рапира" }),
  ).toBeVisible();
  const loot = page.locator(".lootGrid [data-loot]");
  await expect(loot).toHaveCount(7);
  await loot.locator("canvas[data-sprite=longbow]").click();
  await expect(
    page.getByText("Длинный лук", { exact: true }).last(),
  ).toBeVisible();
  await page.reload();
  await openGear(page);
  await expect(loot.locator("canvas[data-sprite=longbow]")).toHaveCount(1);
});

test("Гостевая ссылка на экипировку требует входа", async ({ page }) => {
  await page.goto("/#gear");
  await expect(button(page, "Регистрация")).toBeVisible();
  await expect(page.locator(".gearFigure")).toHaveCount(0);
  await noKitSelector(page);
});

test("Оба набора каждого класса меняют рисунок на манекене", async ({
  page,
}) => {
  await startHero(page);
  const model = page.locator(".gearFigure canvas");
  const images = new Set<string>();
  const picture = () =>
    model.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  for (const [name, count] of [
    ["Воин", [5, 7]],
    ["Плут", [7, 7]],
    ["Жрец", [7, 7]],
    ["Волшебник", [4, 4]],
  ] as const) {
    await button(page, name).click();
    await showKits(page);
    await expect(
      page.locator(".wizard .pxShowcase,.wizard .pxFrame,.wizard .avatar"),
    ).toHaveCount(0);
    for (const n of [1, 2]) {
      await button(page, "Комплект " + n).click();
      await expect(page.locator(".gearEntry canvas")).toHaveCount(count[n - 1]);
      if (name === "Воин" && n === 2)
        await expect(page.locator(".gearContents")).toContainText("Стрела ×20");
      await expect(model).toBeVisible();
      images.add(await picture());
      const list = await page.locator(".gearContents").boundingBox();
      expect((await model.boundingBox())!.x).toBeGreaterThanOrEqual(
        list!.x + list!.width - 1,
      );
    }
    await backToIdentity(page);
    await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
  }
  expect(images.size).toBe(8);
});

test("Рост манекена зависит от расы, а комплект и подставка остаются на месте", async ({
  page,
}) => {
  await startHero(page);
  await button(page, "Воин").click();
  let previousTop = -1;
  const plinths = new Set<string>();
  for (const name of [
    "Высший эльф",
    "Человек",
    "Холмовой дварф",
    "Легконогий полурослик",
  ]) {
    await button(page, name).click();
    await showKits(page);
    if (previousTop === -1) await button(page, "Комплект 2").click();
    await expect(button(page, "Комплект 2")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const model = page.locator(".gearFigure canvas");
    await expect(model).toHaveAccessibleName(/Рапира/);
    const { top, base } = await model.evaluate((el) => {
      const ctx = (el as HTMLCanvasElement).getContext("2d")!;
      const column = ctx.getImageData(144, 0, 1, 300).data;
      const index = column.findIndex((v, i) => i % 4 === 3 && v > 0);
      return {
        top: Math.floor(index / 4),
        base: ctx.getImageData(0, 309, 288, 27).data.join(","),
      };
    });
    expect(top).toBeGreaterThan(previousTop);
    previousTop = top;
    plinths.add(base);
    await backToIdentity(page);
  }
  expect(plinths.size).toBe(1);
});

test("Ширина плеч различается при одинаковом комплекте без щита", async ({
  page,
}) => {
  await startHero(page);
  await button(page, "Волшебник").click();
  let previousWidth = 0;
  for (const race of [
    "Легконогий полурослик",
    "Высший эльф",
    "Человек",
    "Холмовой дварф",
  ]) {
    await button(page, race).click();
    await showKits(page);
    await button(page, "Комплект 2").click();
    const width = await page.locator(".gearFigure canvas").evaluate((el) => {
      const { data, width } = (el as HTMLCanvasElement)
        .getContext("2d")!
        .getImageData(0, 0, 288, 336);
      const solid = (x: number, y: number) =>
        data[4 * (y * width + x) + 3] === 255;
      let top = 0;
      while (top < 300 && !solid(144, top)) top++;
      let widest = 0;
      // Measure connected pixels across the shoulders, excluding the weapon.
      for (
        let y = Math.round(top + (306 - top) * 0.4);
        y <= Math.round(top + (306 - top) * 0.48);
        y++
      ) {
        let l = 144,
          r = 144;
        while (l > 0 && solid(l - 1, y)) l--;
        while (r < 287 && solid(r + 1, y)) r++;
        widest = Math.max(widest, r - l + 1);
      }
      return widest;
    });
    expect(width, race).toBeGreaterThan(previousWidth);
    previousWidth = width;
    await backToIdentity(page);
  }
});

test("Образ проходит регистрацию, примерку и становится аватаркой выбранного героя", async ({
  page,
}) => {
  await page.goto("/#atelier");
  await button(page, "Волосы").click();
  await button(page, "Волосы: Медь").click();
  await button(page, "Сделать аватаркой").click();
  await expect(page.locator(".pendingAvatar canvas")).toBeVisible();
  await page.reload();
  await createHero(page, true);
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".pxTitle")).toContainText("Человек · Воин");
  await button(dialog, "Волосы").click();
  await expect(button(dialog, "Волосы: Медь")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button(dialog, "Закрыть").click();
  await expect(page.locator(".card img.avatar")).toHaveCount(0);
  await page.locator(".card").click();
  await button(dialog, "Сохранить внешний вид").click();
  await expect(page).toHaveURL(/#home$/);
  await expect(page.locator(".card img.avatar")).toHaveJSProperty(
    "naturalWidth",
    320,
  );
  await page.locator(".card").click();
  await button(page, "Внешний вид персонажа").click();
  await button(dialog, "Волосы").click();
  await expect(button(dialog, "Волосы: Медь")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("Старая ссылка показывает оба вида и передаёт только портрет", async ({
  page,
}) => {
  // MDPX3 stores the legacy framing flag at offset 17.
  const legacy = "00022202010110102105";
  await page.goto("/#atelier=" + legacy);
  const canvas = page.locator(".pxCrop canvas");
  await expect(canvas).toHaveCount(1);
  await expect(page.locator(".pxPair canvas")).toHaveCount(2);
  await expect(page.locator(".pxPair button")).toHaveCount(0);
  await button(page, "Лицо").click();
  await expect(button(page, "Ромбовидная")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  for (const [width, height] of [
    [320, 568],
    [740, 360],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(canvas).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".pxFigure canvas")).toBeInViewport({ ratio: 1 });
    const overflow = await page
      .locator(".pxStudio")
      .evaluate((el) =>
        Math.max(
          el.scrollWidth - el.clientWidth,
          document.documentElement.scrollWidth - window.innerWidth,
        ),
      );
    expect(overflow).toBeLessThanOrEqual(1);
  }
  await button(page, "Сделать аватаркой").click();
  await expect(page).toHaveURL(/#avatar=00022202010110102005$/);
});

test("Новые причёски различимы на портрете", async ({ page }) => {
  await page.goto("/#atelier");
  await button(page, "Воин").click();
  await button(page, "Волосы").click();
  const styles = page.getByRole("group", { name: "Причёска", exact: true });
  const images = new Set<string>();
  const names = [
    "Без волос",
    "Ирокез",
    "Эльфийские косы",
    "Афро",
    "Высокий пучок",
    "Эльфийский каскад",
    "Дреды",
  ];
  for (const name of names) {
    const choice = button(styles, name);
    await choice.click();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    images.add(await portrait(page));
  }
  expect(images.size).toBe(names.length);
});

test("Портрет сохраняет сетку 28×28, шлем закрывает макушку", async ({
  page,
}) => {
  await page.goto("/#atelier");
  await button(page, "Человек").click();
  await button(page, "Воин").click();
  const canvas = page.locator(".pxCrop canvas");
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toHaveCSS("image-rendering", "pixelated");
  const colors = await canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const block = c.width / 28;
    if (c.width !== c.height || !Number.isInteger(block)) return 0;
    const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    const pixels = new Uint32Array(data.buffer);
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const first = (y - (y % block)) * c.width + x - (x % block);
        if (pixels[y * c.width + x] !== pixels[first]) return 0;
      }
    }
    return new Set(pixels).size;
  });
  expect(colors).toBeGreaterThan(10);
  await button(page, "Наряд").click();
  await button(page, "Шлем").click();
  await button(page, "Волосы").click();
  const helmet = await portrait(page);
  await button(page, "Афро").click();
  expect(await portrait(page)).toEqual(helmet);
  await button(page, "Снять головной убор").click();
  expect(await portrait(page)).not.toEqual(helmet);
});

test("Портрет сохраняет цвет волос после перезагрузки и отмены случайного образа", async ({
  page,
}) => {
  await createHero(page);
  const open = button(page, "Внешний вид персонажа");
  const dialog = page.getByRole("dialog");
  const hair = dialog.getByText("Волосы", { exact: true });
  const copper = button(dialog, "Волосы: Медь");
  await open.click();
  await expect(dialog).toBeVisible();
  await hair.click();
  await copper.click();
  await expect(copper).toHaveAttribute("aria-pressed", "true");
  const overflow = await dialog.evaluate(async (element) => {
    await document.fonts.ready;
    return Math.max(
      document.documentElement.scrollWidth - window.innerWidth,
      element.scrollWidth - element.clientWidth,
    );
  });
  expect(overflow).toBeLessThanOrEqual(1);
  await button(dialog, "Сохранить внешний вид").click();
  await expect(dialog).toBeHidden();
  const photo = page.locator(".portraitActions img.avatar");
  await expect(photo).toHaveJSProperty("naturalWidth", 320);
  const src = await photo.getAttribute("src");
  const portraitUrl = await photo.evaluate(
    (img) => (img as HTMLImageElement).currentSrc,
  );
  expect(portraitUrl.startsWith("data:image/png")).toBe(true);
  // Simulate a saved MDPX3 with the former full-body flag. The list
  // should still use the same head, without rewriting the server photo.
  await page.route("**/api/portrait/*", async (route) => {
    const response = await route.fetch();
    const bytes = await response.body();
    expect(bytes.toString("ascii", 6, 11)).toBe("MDPX3");
    bytes[11 + 17] = 1;
    await route.fulfill({ response, body: bytes });
  });
  await page.reload();
  await expect(photo).toHaveAttribute("src", src!);
  await expect(photo).toHaveJSProperty("naturalWidth", 320);
  expect(
    await photo.evaluate((img) => (img as HTMLImageElement).currentSrc),
  ).toBe(portraitUrl);
  await open.click();
  await hair.click();
  await expect(copper).toHaveAttribute("aria-pressed", "true");
  await button(dialog, "Случайный образ").click();
  await button(dialog, "Закрыть").click();
  await expect(dialog).toBeHidden();
  await expect(photo).toHaveAttribute("src", src!);
});

test("Общий вид меняется с комплекцией, аватаркой остаётся портрет", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#atelier");
  await button(page, "Человек").click();
  await button(page, "Воин").click();
  await button(page, "Тело").click();
  await expect(page.locator(".pxCrop canvas")).toHaveCount(1);
  await expect(page.locator(".pxPair button")).toHaveCount(0);
  const figure = () =>
    page
      .locator(".pxFigure canvas")
      .evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const male = await figure();
  await button(page, "Женский").click();
  const regular = await figure();
  expect(regular).not.toBe(male);
  for (const build of ["Стройное", "Обычное", "Крепкое"])
    await expect(button(page, build)).toBeVisible();
  await button(page, "Крепкое").click();
  const strong = await figure();
  expect(strong).not.toBe(regular);
  await noKitSelector(page);
  await expect(button(page, "Грязные фантазии")).toHaveCount(0);
  await button(page, "Стройное").click();
  expect(new Set([await figure(), regular, strong]).size).toBe(3);
  await button(page, "Отменить изменение").click();
  expect(await figure()).toBe(strong);
  await expect(button(page, "Крепкое")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Волосы").click();
  await button(page, "Эльфийский каскад").click();
  await button(page, "Волосы: Бирюза").click();
  await button(page, "Лицо").click();
  const faces = [
    "Овальная",
    "Круглая",
    "Квадратная",
    "Вытянутая",
    "Сердцевидная",
    "Ромбовидная",
  ];
  const heads = new Set<string>();
  const tiles = await page
    .locator(".pxOpt-face canvas")
    .evaluateAll((nodes) =>
      nodes.map((c) => (c as HTMLCanvasElement).toDataURL()),
    );
  expect(new Set(tiles).size).toBe(faces.length);
  for (const name of faces) {
    await button(page, name).click();
    heads.add(await portrait(page));
  }
  expect(heads.size).toBe(faces.length);
  const final = await portrait(page);
  await button(page, "Сделать аватаркой").click();
  const pending = page.locator(".pendingAvatar canvas");
  await expect(pending).toBeVisible();
  await expect
    .poll(() => pending.evaluate((el) => (el as HTMLCanvasElement).toDataURL()))
    .toBe(final);
  await createHero(page, true);
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".pxCrop canvas")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: /^Аватарка:/ })).toHaveCount(
    0,
  );
  await button(dialog, "Сохранить внешний вид").click();
  await expect(page.locator(".card img.avatar")).toHaveJSProperty(
    "naturalWidth",
    320,
  );
  await page.reload();
  await page.locator(".card").click();
  await button(page, "Внешний вид персонажа").click();
  await button(dialog, "Тело").click();
  for (const name of ["Женский", "Крепкое"]) {
    await expect(button(dialog, name)).toHaveAttribute("aria-pressed", "true");
  }
  await noKitSelector(dialog);
  await button(dialog, "Лицо").click();
  await expect(button(dialog, "Ромбовидная")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect.poll(() => portrait(page)).toEqual(final);
  await button(dialog, "Закрыть").click();
  await openGear(page);
  await button(page, "Грязные фантазии").click();
  await expect(page.locator(".gearFigure canvas")).toHaveAccessibleName(
    /Женский персонаж.*с усиленными пропорциями.*Кольчуга/,
  );
});

test("Гость скачивает PNG эльфа-плута в мастерской", async ({ page }) => {
  await page.goto("/#atelier");
  await button(page, "Эльф").click();
  await button(page, "Плут").click();
  const downloading = page.waitForEvent("download");
  await button(page, "Скачать PNG").click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/\.png$/i);
  const png = await readFile(await download.path());
  expect(png.readUInt32BE(16)).toBe(1024);
  expect(png.readUInt32BE(20)).toBe(1024);
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
});
