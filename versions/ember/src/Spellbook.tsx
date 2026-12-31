import { roman, limits, charges } from "./progression";
import { useState } from "react";
import { Sparkles, Hexagon } from "lucide-react";

export function Circles({
  owner,
  level,
  choose,
}: {
  owner: Member;
  level?: number;
  choose: (n?: number) => void;
}) {
  return (
    <div className="circles">
      {spellbook(owner.character, owner.bag).spells.some((s) => !s.level) && (
        <button
          type="button"
          aria-pressed={level === 0}
          onClick={() => choose(level === 0 ? undefined : 0)}
        >
          <Sparkles />
          Заговоры <small>∞</small>
        </button>
      )}
      {limits(owner.character).map((max, i) => {
        const n = i + 1,
          left = charges(owner.bag, n);
        return (
          <button
            key={n}
            type="button"
            aria-pressed={level === n}
            disabled={!left}
            onClick={() => choose(level === n ? undefined : n)}
          >
            <Hexagon />
            {roman[n]} круг
            <small>
              {left} / {max}
            </small>
          </button>
        );
      })}
    </div>
  );
}
import type { Member } from "./rooms";
import { spellbook, spellStats } from "./magic";
import { signed } from "./rules";
// Spells resolved at the physical table still need a reminder in the turn form.
const concentration = new Set([
  "guidance",
  "bless",
  "bane",
  "resist",
  "detect",
  "invisible",
  "web",
  "fly",
  "haste",
  "polymorph",
  "force",
  "telekinesis",
  "cloud",
  "globe",
  "sunbeam",
  "maze",
  "shape",
  "gate",
  "silence",
  "beacon",
  "guardians",
  "banish",
  "aura",
  "earthquake",
]);
const details: Record<string, [string, string, string, string]> = {
  fire: [
    "Воплощение",
    "120 фт.",
    "В, С",
    "Дальняя атака по существу или предмету. Оставленный без присмотра горючий предмет загорается.",
  ],
  frost: [
    "Воплощение",
    "60 фт.",
    "В, С",
    "Дальняя атака по существу. Отметьте снижение скорости за столом.",
  ],
  shock: [
    "Воплощение",
    "Касание",
    "В, С",
    "Ближняя атака. Преимущество против цели в металлической броне задаёт мастер. Попадание лишает цель реакции.",
  ],
  hand: [
    "Вызов",
    "30 фт. · 1 минута",
    "В, С",
    "Действием перемещайте руку на 30 фт. Можно взять предмет или открыть незапертую дверь. Нельзя атаковать и активировать магические предметы.",
  ],
  missile: [
    "Воплощение",
    "120 фт.",
    "В, С",
    "Попадает автоматически по видимым целям. Каждый дротик наносит 1к4 + 1 силовым полем. Все достигают целей одновременно.",
  ],
  chromatic: [
    "Некромантия",
    "60 фт.",
    "В, С",
    "Дальняя атака. При провале спасброска Телосложения существо отравлено до конца вашего следующего хода.",
  ],
  sleep: [
    "Очарование",
    "90 фт. · 1 минута",
    "В, С, М",
    "Вычитайте текущие ОЗ каждой цели из броска. Сон заканчивается при уроне или если разбудить действием. Нежить и невосприимчивые к очарованию не засыпают.",
  ],
  armor: [
    "Ограждение",
    "Касание · до ближайшего отдыха",
    "В, С, М",
    "Выберите согласное существо без доспехов. В броне бонус не действует. Эффект заканчивается после короткого или длительного отдыха.",
  ],
  wave: [
    "Воплощение",
    "От себя · куб 15 фт.",
    "В, С",
    "Гром слышен на 300 фт. Свободно лежащие незакреплённые предметы внутри области отлетают на 10 фт.",
  ],
  hands: [
    "Воплощение",
    "От себя · конус 15 фт.",
    "В, С",
    "Затрагивает всех существ в конусе, включая союзников. Воспламеняет горючие предметы, которые никто не несёт.",
  ],
  flame: [
    "Воплощение",
    "60 фт.",
    "В, С",
    "Нужна видимая цель. Укрытие не даёт бонуса к спасброску Ловкости.",
  ],
  guidance: [
    "Прорицание",
    "Касание · концентрация до 1 минуты",
    "В, С",
    "Нужен согласный союзник или вы сами. Можно добавить кость до или после проверки, после чего эффект заканчивается.",
  ],
  light: [
    "Воплощение",
    "Касание · 1 час",
    "В, М",
    "Предмет до 10 фт. в каждом измерении. Враждебный носитель может избежать эффекта спасброском Ловкости. Повторное применение гасит прежний свет.",
  ],
  cure: [
    "Воплощение",
    "Касание",
    "В, С",
    "Выберите раненого союзника или себя. Не действует на нежить и конструктов. Здоровье не превысит максимум.",
  ],
  bolt: [
    "Воплощение",
    "120 фт. · 1 раунд",
    "В, С",
    "Дальняя атака по существу. При попадании цель мерцает. Преимущество следующей атаки задайте за столом.",
  ],
  inflict: [
    "Некромантия",
    "Касание",
    "В, С",
    "Ближняя атака заклинанием против КД одной цели. При критическом попадании бросьте 6к10.",
  ],
  bless: [
    "Очарование",
    "30 фт. · концентрация до 1 минуты",
    "В, С, М",
    "Выберите до трёх существ. Дополнительная кость применяется при каждом подходящем броске, пока длится эффект.",
  ],
  bane: [
    "Очарование",
    "30 фт. · концентрация до 1 минуты",
    "В, С, М",
    "Только видимые цели. Вычитайте кость отдельно при каждой атаке и каждом спасброске до конца действия.",
  ],
  command: [
    "Очарование",
    "60 фт. · 1 раунд",
    "В",
    "Вы должны видеть цель. Она должна понимать язык и не быть нежитью. Приказ не может требовать очевидного вреда себе. Исполнение — в следующий ход цели.",
  ],
};
export function SpellDetail({
  s,
  h,
}: {
  s: import("./magic").Spell;
  h: Member["character"];
}) {
  const [school, range, parts, text] = details[s.id] ?? [
    roman[s.level] + " круг",
    "",
    "",
    "",
  ];
  const stats = spellStats(s, h);
  return (
    <details key={s.id} className="spellDetail">
      <summary>
        Подробнее · {school}
        {concentration.has(s.id) && " · Концентрация"}
      </summary>
      {concentration.has(s.id) && (
        <p>
          Прежняя концентрация прервётся. При уроне сделайте спасбросок
          Телосложения. Сл равна 10 или половине урона, если она больше.
        </p>
      )}
      {details[s.id] && (
        <>
          <p>
            {details[s.id] && "1 действие · "}
            {range}
            {details[s.id] && !range.match(/час|раунд|минут/)
              ? " · мгновенно"
              : ""}
          </p>
          <p>
            {parts
              .replace("В", "Слова")
              .replace("С, ", "жесты, ")
              .replace(/ С$/, " жесты")
              .replace("М", "материал или фокусировка")}
          </p>
        </>
      )}
      <p>
        {s.stat === 3 ? "Интеллект" : "Мудрость"} · атака {signed(stats.bonus)}{" "}
        · Сл спасброска {stats.dc} ·{" "}
        {s.level
          ? "1 ячейка " + roman[s.level] + " круга"
          : "Без расхода ячеек"}
      </p>
      {text && <p>{text}</p>}
      {s.kind === "manual" && !["sleep", "armor"].includes(s.id) && (
        <b>Эффект разыгрывается за столом.</b>
      )}
    </details>
  );
}
export function Spellbook({
  owner,
  mine,
  busy,
  save,
  castArmor,
}: {
  owner: Member;
  mine: boolean;
  busy: boolean;
  castArmor: () => void;
  save: (args: Record<string, unknown>) => void;
}) {
  const { character: h, bag } = owner;
  const { spells, elf, racial, prepared, options, count, fixed } = spellbook(
    h,
    bag,
  );
  const [level, choose] = useState<number>();
  if (!spells.length) return null;
  return (
    <>
      {h.classId === "wizard" && (
        <p>
          Книга · {options.length} заклинаний · подготовлено {prepared.length}{" "}
          из {count}
        </p>
      )}
      <Circles owner={owner} level={level} choose={choose} />
      <details className="gates" key={String(level)} open={level !== undefined}>
        <summary>Магия · {spells.length}</summary>
        {spells
          .filter((s) => level === undefined || s.level === level)
          .map((s) => {
            const stat = spellStats(s, h);
            return (
              <div key={s.id}>
                <b>{s.name}</b> ·{" "}
                {s.level
                  ? roman[s.level] + " круг"
                  : s === racial
                    ? "Заговор эльфа"
                    : "Заговор"}{" "}
                {stat.formula}{" "}
                {s.kind === "attack"
                  ? " · к20" + signed(stat.bonus)
                  : s.kind === "save"
                    ? " · Сл " + stat.dc
                    : ""}
                <br />
                {s.desc}
                {mine && !busy && s.id === "armor" && (
                  <button
                    type="button"
                    disabled={!bag.slots || bag.mageArmor}
                    onClick={castArmor}
                  >
                    Наложить на себя · 1 ячейка
                  </button>
                )}
                <SpellDetail s={s} h={h} />
              </div>
            );
          })}
        {level !== undefined && !spells.some((s) => s.level === level) && (
          <p>
            В этом круге нет подготовленных заклинаний. Выберите их ниже или
            используйте ячейку для младшего круга.
          </p>
        )}
        {mine && !busy && (
          <form
            key={prepared.join() + racial?.id}
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              save({
                prepared: data.getAll("prepared"),
                elfSpell: data.get("elfSpell"),
              });
            }}
          >
            {elf.length > 0 && (
              <label>
                Заговор высшего эльфа
                <select name="elfSpell" defaultValue={racial?.id}>
                  {elf.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {count > 0 && (
              <>
                <p>
                  Подготовьте до {count} заклинаний после длительного отдыха
                </p>
                {fixed.length > 0 && (
                  <p>
                    Всегда подготовлены · {fixed.map((s) => s.name).join(", ")}
                  </p>
                )}
                {options.map((s) => (
                  <label key={s.id} className="pack-check">
                    <input
                      type="checkbox"
                      name="prepared"
                      value={s.id}
                      defaultChecked={prepared.includes(s.id)}
                    />
                    {roman[s.level]} · {s.name}
                  </label>
                ))}
              </>
            )}
            <button>Подготовить магию</button>
          </form>
        )}
      </details>
    </>
  );
}
