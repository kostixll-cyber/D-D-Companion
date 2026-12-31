import { adjacent, fullName, type JournalNpc, type Room } from "./rooms";
import { settings, type Look } from "./portraitStyle";

type Event = Room["events"][number];
type Session = Room["sessions"][number];

export function category({ notice, text, fx }: Event) {
  if (/^(Победа|Поражение|Бой завершён|Начало боя) · /.test(text)) return "Бой";
  if (
    notice ||
    /^Обмен |^Запрос обмена | · (выдано |изъято |экипировано|снято|применено)| × \d+/.test(
      text,
    )
  )
    return "Вещи";
  if (
    /^(Начата проверка|Завершена проверка|Отменена проверка|Проверка с |Обычная проверка|Попытка ·|Открыто событие|Исполнитель ·)/.test(
      text,
    )
  )
    return "События";
  if (/^(Длительный|Короткий) отдых/.test(text)) return "Отдых";
  if (/ · (новый уровень|\+\d+ опыта)/.test(text)) return "Развитие";
  if (fx || / → |спасбросок| урона| лечения| ОЗ|Второе дыхание/.test(text))
    return "Бой";
  return "Кампания";
}

export function chapters(events: Event[]) {
  const grouped: Record<string, Event[]> = {};
  for (const event of events) (grouped[category(event)] ??= []).push(event);
  return grouped;
}

export function sessionEvents(events: Event[], session?: Session) {
  if (!session) return events;
  const start = Date.parse(session.started),
    end = session.ended ? Date.parse(session.ended) : Infinity;
  return events.filter(
    ({ at }) => Date.parse(at) >= start && Date.parse(at) <= end,
  );
}

// Only award hero actions with a matching actor. A monster can also score a critical.
export function achievements(events: Event[], members: Room["members"]) {
  const names = new Set(members.map((m) => fullName(m.character)));
  const combat = events.filter((e) => category(e) === "Бой");
  const actions = combat.filter((e) =>
    names.has(e.text.split(/ → | · /, 1)[0]),
  );
  const wins = combat.filter((e) => e.text.startsWith("Победа · "));
  const boss = (e: Event) =>
    /(?:^|[^\p{L}\p{N}_])босс(?:$|[^\p{L}\p{N}_])/iu.test(e.text);
  return [
    {
      title: "В яблочко",
      hint: "Критическое попадание героя",
      event: actions.find(
        (e) =>
          e.text.includes(" → ") && e.text.includes(" · критическое попадание"),
      ),
    },
    {
      title: "Спасение союзника",
      hint: "Вернуть сознание другому герою",
      event: actions.find((e) => {
        const [actor, target] = e.text.split(" → ");
        const ally = target?.split(" · ")[0];
        return (
          actor !== ally &&
          names.has(ally) &&
          / · (?:[1-9]\d* лечения · .+|\+[1-9]\d* ОЗ) · снова в сознании$/.test(
            e.text,
          )
        );
      }),
    },
    {
      title: "Второй шанс",
      hint: "20 на спасброске от смерти",
      event: actions.find((e) =>
        e.text.endsWith(" · спасбросок от смерти · 20"),
      ),
    },
    {
      title: "Победители",
      hint: "Выиграть бой",
      event: wins.find((e) => !boss(e)),
    },
    {
      title: "Гроза боссов",
      hint: "Победить в бою с пометкой «Босс»",
      event: wins.find(boss),
    },
  ].flatMap((feat) => (feat.event ? [{ ...feat, event: feat.event }] : []));
}

export function atlas(room: Room, uid: string, selected?: string) {
  const master = room.role === "master";
  const here = room.members.find((m) => m.userId === uid)?.place;
  const visited = new Set(room.journal?.visited);
  const occupied = new Set(room.members.map((m) => m.place).filter(Boolean));
  const places = (room.places ?? []).map((p) => {
    const current = master ? occupied.has(p.path) : p.path === here;
    const known = master || current || visited.has(p.path);
    return {
      path: p.path,
      current,
      label: known ? p.path : "Неизведано",
      description: known ? p.description : undefined,
      status: current
        ? master
          ? "Здесь герои"
          : "Вы здесь"
        : visited.has(p.path)
          ? "Посещено"
          : !p.active
            ? "Закрыто"
            : "Неизведано",
    };
  });
  const focus =
    places.find((p) => p.path === selected) ??
    places.find((p) => p.current) ??
    places[0];
  return {
    places,
    focus,
    neighbors: focus ? places.filter((p) => adjacent(focus.path, p.path)) : [],
  };
}

// Keep the portrait stable across browsers without storing image data.
export function npcLook(seed: number) {
  const look = {} as Look;
  for (const key of Object.keys(settings) as (keyof Look)[]) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    look[key] = Math.floor((seed / 4294967296) * settings[key].length);
  }
  return { ...look, weapon: 0, frame: 0, beard: look.sex ? 0 : look.beard };
}
export function generateNpc(): JournalNpc {
  const pick = (words: string[]) =>
    words[Math.floor(Math.random() * words.length)];
  const seed = Math.floor(Math.random() * 2147483648);
  const first = npcLook(seed).sex
    ? ["Ива", "Нэра", "Янка", "Лея", "Тайра", "Кира"]
    : ["Рун", "Брам", "Ивар", "Тай", "Гран", "Нильс"];
  const work = pick([
    "Чинит часы.",
    "Варит зелья.",
    "Переписывает старые карты.",
    "Меняет монеты на слухи.",
    "Охраняет переправу.",
    "Сдаёт комнаты.",
  ]);
  const manner = pick([
    "Говорит тихо и долго подбирает слова.",
    "Любит поспорить даже по мелочам.",
    "Легко доверяет незнакомцам и часто об этом жалеет.",
    "Волнуясь, начинает торопливо шутить.",
    "На любой вопрос отвечает собственной историей.",
  ]);
  const hook = pick([
    "Хочет вернуть ключ от затопленной башни.",
    "Ищет пропавшую сестру.",
    "Просит доставить письмо до заката, чтобы остановить дуэль.",
    "Хочет узнать, чей герб на старой монете.",
    "Мечтает выяснить, почему под землёй звонят колокола.",
  ]);
  return {
    id: crypto.randomUUID(),
    seed,
    name:
      pick(first) +
      " " +
      pick(["Лис", "Мель", "Фарн", "Арден", "Рив", "Соль", "Клён"]),
    place: pick(["У переправы", "На рынке", "В трактире", "У старой башни"]),
    attitude: pick(["Дружелюбие", "Нейтралитет", "Недоверие", "Вражда"]),
    notes: [work, manner, hook].join(" "),
  };
}
