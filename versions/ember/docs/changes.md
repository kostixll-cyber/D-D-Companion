# Угли · карта изменений по файлам

[← Сводка для разработчика](../DEVELOPER.md) · [Снимок исходников](https://github.com/kostixll-cyber/D-D-Companion/tree/f776da1d963fd3c8964e35e9a8f2a17cc1e5a590/versions/ember)

Здесь сопоставлены пути в корне двух предыдущих ревизий с путями внутри `f776da1:versions/ember`. Подсчёт сделан по Git до добавления этой документации. Сравнение по именам, без распознавания переименований. В колонке «Угли» открывается файл новой версии. Ссылка в колонке базы ведёт к прежнему содержимому.

| База | Добавлено | Изменено | Совпало | Вне поставки |
| --- | ---: | ---: | ---: | ---: |
| Предыдущая мастерская и стол · `a3ee61b` | 53 | 33 | 114 | 32 |
| Основная игра · `2cd443c` | 92 | 41 | 67 | 29 |

**Как читать таблицы.** «Совпадает» в первой колонке сравнения при отличии от основной игры означает, что файл пришёл из предыдущей ветки. Эти изменения уже есть у разработчика, работающего с `a3ee61b`. Файлы, одинаковые во всех трёх снимках, пропущены.

Для ревью Кузницы начните с [сервера](../server/economy.ts), [модели предмета](../src/equipment.ts) и [валидатора](../src/forge.ts). Для проверки обновления с основной игры дополнительно откройте [инициализацию стола](../server/desk.ts).

<details open>
<summary><strong>Сервер · 8</strong></summary>

| Угли | К мастерской · a3ee61b | К основной игре · 2cd443c |
| --- | --- | --- |
| [`server/accounts.ts`](../server/accounts.ts) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/server/accounts.ts) |
| [`server/battle.ts`](../server/battle.ts) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/server/battle.ts) |
| [`server/cache.mjs`](../server/cache.mjs) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/server/cache.mjs) |
| [`server/characters.ts`](../server/characters.ts) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/server/characters.ts) |
| [`server/desk.ts`](../server/desk.ts) | Совпадает | Добавлен |
| [`server/economy.ts`](../server/economy.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/server/economy.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/server/economy.ts) |
| [`server/places.ts`](../server/places.ts) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/server/places.ts) |
| [`server/rooms.ts`](../server/rooms.ts) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/server/rooms.ts) |

</details>

<details>
<summary><strong>Клиент · 74</strong></summary>

| Угли | К мастерской · a3ee61b | К основной игре · 2cd443c |
| --- | --- | --- |
| [`src/Account.tsx`](../src/Account.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/Account.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/Account.tsx) |
| [`src/Adventure.tsx`](../src/Adventure.tsx) | Совпадает | Добавлен |
| [`src/BattlePanel.tsx`](../src/BattlePanel.tsx) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/BattlePanel.tsx) |
| [`src/Catalog.tsx`](../src/Catalog.tsx) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/Catalog.tsx) |
| [`src/CharacterActions.tsx`](../src/CharacterActions.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/CharacterActions.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/CharacterActions.tsx) |
| [`src/ChecksPanel.tsx`](../src/ChecksPanel.tsx) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/ChecksPanel.tsx) |
| [`src/DeskTools.tsx`](../src/DeskTools.tsx) | Совпадает | Добавлен |
| [`src/EquipmentBoard.tsx`](../src/EquipmentBoard.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/EquipmentBoard.tsx) | Добавлен |
| [`src/ForgeEditor.tsx`](../src/ForgeEditor.tsx) | Добавлен | Добавлен |
| [`src/GearComparison.tsx`](../src/GearComparison.tsx) | Совпадает | Добавлен |
| [`src/GearPreview.tsx`](../src/GearPreview.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/GearPreview.tsx) | Добавлен |
| [`src/Inventory.tsx`](../src/Inventory.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/Inventory.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/Inventory.tsx) |
| [`src/ItemArt.tsx`](../src/ItemArt.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/ItemArt.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/ItemArt.tsx) |
| [`src/Packs.tsx`](../src/Packs.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/Packs.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/Packs.tsx) |
| [`src/PlaceDrag.tsx`](../src/PlaceDrag.tsx) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/PlaceDrag.tsx) |
| [`src/PortraitStudio.tsx`](../src/PortraitStudio.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/PortraitStudio.tsx) | Добавлен |
| [`src/RaceIcon.tsx`](../src/RaceIcon.tsx) | Добавлен | Добавлен |
| [`src/RoomView.tsx`](../src/RoomView.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/RoomView.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/RoomView.tsx) |
| [`src/Sheet.tsx`](../src/Sheet.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/Sheet.tsx) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/Sheet.tsx) |
| [`src/Spellbook.tsx`](../src/Spellbook.tsx) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/Spellbook.tsx) |
| [`src/TablePlay.tsx`](../src/TablePlay.tsx) | Совпадает | Добавлен |
| [`src/account.css`](../src/account.css) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/account.css) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/account.css) |
| [`src/adventure.css`](../src/adventure.css) | Совпадает | Добавлен |
| [`src/adventureData.ts`](../src/adventureData.ts) | Совпадает | Добавлен |
| [`src/adventureMap.ts`](../src/adventureMap.ts) | Совпадает | Добавлен |
| [`src/api.ts`](../src/api.ts) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/api.ts) |
| [`src/armorLayers.ts`](../src/armorLayers.ts) | Добавлен | Добавлен |
| [`src/armorStyles.ts`](../src/armorStyles.ts) | Добавлен | Добавлен |
| [`src/artifactFx.ts`](../src/artifactFx.ts) | Добавлен | Добавлен |
| [`src/checks.css`](../src/checks.css) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/checks.css) |
| [`src/deferred.tsx`](../src/deferred.tsx) | Совпадает | Добавлен |
| [`src/deskLoot.ts`](../src/deskLoot.ts) | Совпадает | Добавлен |
| [`src/deskTools.css`](../src/deskTools.css) | Совпадает | Добавлен |
| [`src/emberBlades.ts`](../src/emberBlades.ts) | Добавлен | Добавлен |
| [`src/emberBody.ts`](../src/emberBody.ts) | Добавлен | Добавлен |
| [`src/emberBows.ts`](../src/emberBows.ts) | Добавлен | Добавлен |
| [`src/emberForm.ts`](../src/emberForm.ts) | Добавлен | Добавлен |
| [`src/emberHead.ts`](../src/emberHead.ts) | Добавлен | Добавлен |
| [`src/emberHeavy.ts`](../src/emberHeavy.ts) | Добавлен | Добавлен |
| [`src/emberPortrait.ts`](../src/emberPortrait.ts) | Добавлен | Добавлен |
| [`src/emberRelics.ts`](../src/emberRelics.ts) | Добавлен | Добавлен |
| [`src/emberRig.ts`](../src/emberRig.ts) | Добавлен | Добавлен |
| [`src/emberSky.ts`](../src/emberSky.ts) | Добавлен | Добавлен |
| [`src/emberSmith.ts`](../src/emberSmith.ts) | Добавлен | Добавлен |
| [`src/equipment.ts`](../src/equipment.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/equipment.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/equipment.ts) |
| [`src/equipmentBoard.css`](../src/equipmentBoard.css) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/equipmentBoard.css) | Добавлен |
| [`src/fonts.css`](../src/fonts.css) | Совпадает | Добавлен |
| [`src/forge.ts`](../src/forge.ts) | Добавлен | Добавлен |
| [`src/forgeArt.ts`](../src/forgeArt.ts) | Добавлен | Добавлен |
| [`src/forgeEditor.css`](../src/forgeEditor.css) | Добавлен | Добавлен |
| [`src/forgeStyles.ts`](../src/forgeStyles.ts) | Добавлен | Добавлен |
| [`src/gearPreview.css`](../src/gearPreview.css) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/gearPreview.css) | Добавлен |
| [`src/hair.ts`](../src/hair.ts) | Добавлен | Добавлен |
| [`src/heroState.ts`](../src/heroState.ts) | Совпадает | Добавлен |
| [`src/inventory.css`](../src/inventory.css) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/inventory.css) |
| [`src/itemMagic.ts`](../src/itemMagic.ts) | Добавлен | Добавлен |
| [`src/itemSprites.ts`](../src/itemSprites.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/itemSprites.ts) | Добавлен |
| [`src/liveHero.ts`](../src/liveHero.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/liveHero.ts) | Добавлен |
| [`src/main.tsx`](../src/main.tsx) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/main.tsx) |
| [`src/mannequin.ts`](../src/mannequin.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/mannequin.ts) | Добавлен |
| [`src/pixelPortrait.ts`](../src/pixelPortrait.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/pixelPortrait.ts) | Добавлен |
| [`src/pixelTools.ts`](../src/pixelTools.ts) | Добавлен | Добавлен |
| [`src/portraitDetail.ts`](../src/portraitDetail.ts) | Добавлен | Добавлен |
| [`src/portraitGear.ts`](../src/portraitGear.ts) | Добавлен | Добавлен |
| [`src/portraitStudio.css`](../src/portraitStudio.css) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/portraitStudio.css) | Добавлен |
| [`src/portraitStyle.ts`](../src/portraitStyle.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/portraitStyle.ts) | Добавлен |
| [`src/racePixels.ts`](../src/racePixels.ts) | Добавлен | Добавлен |
| [`src/rarity.ts`](../src/rarity.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/src/rarity.ts) | Добавлен |
| [`src/rooms.css`](../src/rooms.css) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/rooms.css) |
| [`src/rooms.ts`](../src/rooms.ts) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/rooms.ts) |
| [`src/rules.ts`](../src/rules.ts) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/rules.ts) |
| [`src/studioEntry.tsx`](../src/studioEntry.tsx) | Совпадает | Добавлен |
| [`src/style.css`](../src/style.css) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/src/style.css) |
| [`src/tablePlay.css`](../src/tablePlay.css) | Совпадает | Добавлен |

</details>

<details>
<summary><strong>Тесты и браузерные сценарии · 18</strong></summary>

| Угли | К мастерской · a3ee61b | К основной игре · 2cd443c |
| --- | --- | --- |
| [`e2e/desk.spec.ts`](../e2e/desk.spec.ts) | Совпадает | Добавлен |
| [`e2e/economy.spec.ts`](../e2e/economy.spec.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/e2e/economy.spec.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/e2e/economy.spec.ts) |
| [`e2e/portraits.spec.ts`](../e2e/portraits.spec.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/e2e/portraits.spec.ts) | Добавлен |
| [`e2e/rooms.spec.ts`](../e2e/rooms.spec.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/e2e/rooms.spec.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/e2e/rooms.spec.ts) |
| [`e2e/wardrobe.spec.ts`](../e2e/wardrobe.spec.ts) | Совпадает | Добавлен |
| [`tests/accounts.test.ts`](../tests/accounts.test.ts) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/tests/accounts.test.ts) |
| [`tests/adventure.test.ts`](../tests/adventure.test.ts) | Совпадает | Добавлен |
| [`tests/desk.test.ts`](../tests/desk.test.ts) | Совпадает | Добавлен |
| [`tests/deskLoot.test.ts`](../tests/deskLoot.test.ts) | Совпадает | Добавлен |
| [`tests/economy.test.ts`](../tests/economy.test.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/tests/economy.test.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/tests/economy.test.ts) |
| [`tests/ember.test.ts`](../tests/ember.test.ts) | Добавлен | Добавлен |
| [`tests/forge.test.ts`](../tests/forge.test.ts) | Добавлен | Добавлен |
| [`tests/forgeArt.test.ts`](../tests/forgeArt.test.ts) | Добавлен | Добавлен |
| [`tests/gearFx.test.ts`](../tests/gearFx.test.ts) | Совпадает | Добавлен |
| [`tests/gearPreview.test.ts`](../tests/gearPreview.test.ts) | Совпадает | Добавлен |
| [`tests/portraitStyle.test.ts`](../tests/portraitStyle.test.ts) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/tests/portraitStyle.test.ts) | Добавлен |
| [`tests/tablePlay.test.tsx`](../tests/tablePlay.test.tsx) | Совпадает | Добавлен |
| [`tests/wardrobe.test.ts`](../tests/wardrobe.test.ts) | Совпадает | Добавлен |

</details>

<details>
<summary><strong>Примерочная и проверки графики · 20</strong></summary>

| Угли | К мастерской · a3ee61b | К основной игре · 2cd443c |
| --- | --- | --- |
| [`preview/Atlas.tsx`](../preview/Atlas.tsx) | Добавлен | Добавлен |
| [`preview/audit-armor.mjs`](../preview/audit-armor.mjs) | Добавлен | Добавлен |
| [`preview/audit-effects.mjs`](../preview/audit-effects.mjs) | Добавлен | Добавлен |
| [`preview/audit-ember.mjs`](../preview/audit-ember.mjs) | Добавлен | Добавлен |
| [`preview/audit-form.mjs`](../preview/audit-form.mjs) | Добавлен | Добавлен |
| [`preview/audit-head.mjs`](../preview/audit-head.mjs) | Добавлен | Добавлен |
| [`preview/audit-stance.mjs`](../preview/audit-stance.mjs) | Добавлен | Добавлен |
| [`preview/audit-ui.mjs`](../preview/audit-ui.mjs) | Добавлен | Добавлен |
| [`preview/audit-weapons.mjs`](../preview/audit-weapons.mjs) | Добавлен | Добавлен |
| [`preview/audit.mjs`](../preview/audit.mjs) | Добавлен | Добавлен |
| [`preview/build.mjs`](../preview/build.mjs) | Добавлен | Добавлен |
| [`preview/company.ts`](../preview/company.ts) | Добавлен | Добавлен |
| [`preview/e2e.mjs`](../preview/e2e.mjs) | Добавлен | Добавлен |
| [`preview/ember-review.mjs`](../preview/ember-review.mjs) | Добавлен | Добавлен |
| [`preview/forge.tsx`](../preview/forge.tsx) | Добавлен | Добавлен |
| [`preview/isolated.config.ts`](../preview/isolated.config.ts) | Добавлен | Добавлен |
| [`preview/preview.css`](../preview/preview.css) | Добавлен | Добавлен |
| [`preview/sprites.ts`](../preview/sprites.ts) | Добавлен | Добавлен |
| [`preview/stances.mjs`](../preview/stances.mjs) | Добавлен | Добавлен |
| [`preview/weapons-review.mjs`](../preview/weapons-review.mjs) | Добавлен | Добавлен |

</details>

<details>
<summary><strong>Сборка, ресурсы и документация · 13</strong></summary>

| Угли | К мастерской · a3ee61b | К основной игре · 2cd443c |
| --- | --- | --- |
| [`.gitattributes`](../.gitattributes) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/.gitattributes) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/.gitattributes) |
| [`.gitignore`](../.gitignore) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/.gitignore) |
| [`README.md`](../README.md) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/README.md) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/README.md) |
| [`docs/HD-Forge.md`](../docs/HD-Forge.md) | Добавлен | Добавлен |
| [`docs/HD-Principles.md`](../docs/HD-Principles.md) | Добавлен | Добавлен |
| [`docs/appearance.png`](../docs/appearance.png) | Добавлен | Добавлен |
| [`docs/equipment.png`](../docs/equipment.png) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/docs/equipment.png) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/docs/equipment.png) |
| [`docs/portraits.png`](../docs/portraits.png) | Добавлен | Добавлен |
| [`index.html`](../index.html) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/index.html) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/index.html) |
| [`public/atlas.webp`](../public/atlas.webp) | Совпадает | Добавлен |
| [`public/manifest.webmanifest`](../public/manifest.webmanifest) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/public/manifest.webmanifest) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/public/manifest.webmanifest) |
| [`pwa/mobile.mjs`](../pwa/mobile.mjs) | Совпадает | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/pwa/mobile.mjs) |
| [`tsconfig.json`](../tsconfig.json) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/a3ee61be53275c468b6579a374ef0ef5be2bb922/tsconfig.json) | [Изменён](https://github.com/kostixll-cyber/D-D-Companion/blob/2cd443cfd41c168331906ac5390a7ad3d52b068d/tsconfig.json) |

</details>

<details>
<summary><strong>Вне поставки · 32</strong></summary>

Это файлы из корня предыдущих ревизий, которые не копировались в подкаталог. При переносе сохраняйте существующие настройки окружения и инфраструктуру целевой ветки.

- `.dockerignore`
- `.env.example`
- `Caddyfile`
- `Dockerfile`
- `ROADMAP.md`
- `compose.prod.yaml`
- `compose.proxy.yaml`
- `compose.yaml`
- `deploy/README.md`
- `deploy/mydungeon.service`
- `deploy/mydungeon.timer`
- `deploy/update.sh`
- `deploy/verify-backup.sh`
- `docs/battle.png`
- `docs/check.png`
- `docs/creation.png`
- `docs/desktop.png`
- `docs/events-master.png`
- `docs/events-player.png`
- `docs/gear-compare.png` (только в предыдущей мастерской)
- `docs/gear-editor.png`
- `docs/gear-longbow.png` (только в предыдущей мастерской)
- `docs/inventory.png`
- `docs/login.png`
- `docs/mobile.png`
- `docs/monster-editor.png`
- `docs/room-master.png`
- `docs/room-player.png`
- `docs/studio-mobile.png` (только в предыдущей мастерской)
- `server/demo-lan.ts`
- `server/lan.mjs`
- `server/lan.ps1`

</details>

## Воспроизведение

Из корня полного клона форка выполните

```sh
git diff --no-renames --name-status a3ee61b f776da1:versions/ember
git diff --no-renames --name-status 2cd443c f776da1:versions/ember
```

Строки `D` указывают на файлы из раздела «Вне поставки».
