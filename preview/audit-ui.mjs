import { chromium, webkit } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
for (const [engine, w, h] of [
  [chromium, 1366, 820],
  [webkit, 390, 844],
  [chromium, 320, 568],
  [chromium, 815, 390],
  [chromium, 768, 1024],
]) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: w, height: h },
      isMobile: w < 760,
      hasTouch: w < 1000,
    });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const selector = (s) => page.locator(s);
    const button = (n) => page.getByRole("button", { name: n, exact: true });
    const snap = async (key) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: ".test-data/ui-" + w + "-" + key + ".png",
      });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        w,
        key,
      );
    };
    await page.goto(
      new URL(
        process.argv[2] || "../.test-data/MyDungeon-Ember.html",
        import.meta.url,
      ).href,
    );
    await selector(".examples button").first().waitFor();
    await snap("start");
    assert.equal(await button("В полный рост").count(), 0);
    await selector('canvas[aria-label="Портрет героя"]').waitFor();
    await selector('canvas[aria-label="Герой в выбранной экипировке"]').waitFor();
    if (engine === chromium && w > 1000) {
      const [file] = await Promise.all([
        page.waitForEvent("download"),
        button("Скачать PNG").click(),
      ]);
      const bytes = await readFile(await file.path());
      assert.equal(bytes.readUInt32BE(16), 672);
      assert.equal(bytes.readUInt32BE(20), 672);
    }
    await button("Рыцарь").click();
    assert.equal(await selector(".fantasy input").count(),0);
    await button("Экипировка").click();
    await selector(".fantasy input").check();
    await snap("scrolled");
    await page.evaluate(() => window.scrollTo(0, 0));
    await button("Лучница").click();
    await button("Экипировка").click();
    await selector("nav button").nth(2).click();
    assert(await selector(".toggle").isDisabled());
    await page.evaluate(() => window.scrollTo(0, 0));
    await button("Рыцарь").click();
    if (w === 390 || w === 1366) {
      await selector("nav button").first().click();
      const shape = selector("[name=forgeShape]");
      assert.equal(await shape.isChecked(),false);
      const images = () => selector(".forgeStage canvas").evaluateAll(els=>els.map(c=>c.toDataURL()));
      const normal = await images();
      await shape.check();
      const special = await images();
      assert(special.every((pic,i)=>pic!==normal[i]));
      await shape.uncheck();
      assert.deepEqual(await images(),normal);
      await shape.check();
      await selector("[name=rarity]").selectOption("legendary");
      const variants = selector(".forgeGallery button");
      assert.equal(await variants.count(), 11);
      const icons = new Set(), worn = new Set();
      for (let i = 0; i < 11; i++) {
        await variants.nth(i).click();
        await selector(".forgeGallery button[aria-pressed=true]").nth(0).waitFor();
        await page.evaluate(() => new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        const [icon, mannequin] = await selector(".forgeStage canvas")
          .evaluateAll(list => list.map(c => c.toDataURL()));
        icons.add(icon);
        worn.add(mannequin);
      }
      assert.equal(icons.size, 11);
      assert.equal(worn.size, 11);
      await selector("[name=forgeModel]").selectOption("club");
      assert(await shape.isChecked());
      await snap("form");
      await selector("[name=forgeModel]").selectOption("longsword");
      await shape.uncheck();
      await snap("weapons");
    }
    await selector("nav button").nth(1).click();
    await snap("bench");
    await selector(".forgeDetails summary").click();
    assert.equal(await selector("[name=forgeMaterial]").inputValue(), "steel");
    await selector("[name=rarity]").selectOption("artifact");
    await selector("[name=forgeCondition]").selectOption("0");
    await snap("details");
    await selector(".gradeCompare summary").click();
    await selector(".gradeChoices button").nth(5).waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    await button("Витрина").click();
    await snap("atlas");
    assert.equal(await selector(".company button").count(), 6);
    await selector(".company button").last().click();
    assert.equal(
      await selector("[name=itemName]").inputValue(),
      "Наборный доспех",
    );
    await selector("nav button").nth(2).click();
    assert.equal(await selector("[name=itemName]").inputValue(), "Круглый щит");
    assert(await selector(".fantasy input").isChecked());
    await button("Герой").click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await button("Витрина").click();
    for (const [id, n] of [
      [0, 11],
      [1, 6],
      [2, 5],
      [3, null],
      [4, 71],
    ]) {
      await selector(".atlasModes button").nth(id).click();
      if (n) assert.equal(await selector(".atlasGrid button").count(), n);
    }
    await selector("input[type=search]").fill("копье");
    await selector(".atlasGrid button").first().click();
    assert.match(await selector("[name=itemName]").inputValue(), /копь[её]/i);
    assert.deepEqual(errors, []);
    console.log(w, "ok");
  } finally {
    await browser.close();
  }
}
