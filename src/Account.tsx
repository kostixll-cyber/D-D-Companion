import { available, inviteUrl } from "./connection";
import { TrainingEditor } from "./Training";
import { RaceIcon } from "./RaceIcon";
import { KitChoice, PhysiqueControls } from "./GearPreview";
import { PortraitStudio, Sprite } from "./studioEntry";
import { parseLook, lookCode } from "./portraitStyle";
import { suggested } from "./skills";
import { useEffect, useState, useRef, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Plus,
  Users,
  Dices,
  Shield,
  Crown,
  Heart,
  LogOut,
  Castle,
  Copy,
  ShieldCheck,
} from "lucide-react";
import {
  sheet,
  mod,
  signed,
  stats,
  priorities,
  recommendedOrder,
  classes,
  races,
  type Choices,
  type Panel,
  type Character,
  type Profile,
  type Draft,
} from "./rules";
import "./account.css";

import { api, AccessCheckRequired, SessionUnavailable } from "./api";
import { deferred } from "./deferred";
const Rooms = deferred(() => import("./RoomView").then((m) => m.Rooms));
function Brand() {
  return (
    <div className="logo">
      <img alt="" src="/icon.svg" />
      MyDungeon
    </div>
  );
}
import { DemoLink, Portrait, Summary } from "./Sheet";
const actions: Record<string, string> = {
  owner: "Регистрация владельца",
  promote: "Назначить администратором",
  block: "Заблокировать",
  unblock: "Разблокировать",
  reset: "Сбросить пароль",
  revoke: "Завершить сеансы",
};
type Run = (fn: () => Promise<void>) => void;
function Admin({ run }: { run: Run }) {
  const [data, set] = useState<Panel>(),
    [search, filter] = useState(""),
    [link, show] = useState(""),
    [copied, mark] = useState(false);
  const refresh = async () => set(await api<Panel>("admin"));
  useEffect(() => run(refresh), []);
  return (
    <section>
      <h1>Администрирование</h1>
      <input
        placeholder="Поиск по логину"
        value={search}
        onChange={(e) => {
          filter(e.target.value);
          show("");
        }}
      />
      {link && (
        <div className="notice">
          Одноразовая ссылка действует 15 минут. Передайте её лично владельцу
          после проверки его личности.
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
          <button
            onClick={() =>
              run(async () => {
                await navigator.clipboard.writeText(link);
                mark(true);
              })
            }
          >
            <Copy />
            {copied ? "Скопировано" : "Скопировать"}
          </button>
        </div>
      )}
      {data?.users
        .filter((u) => u.login.includes(search.trim().toLowerCase()))
        .map((u) => (
          <div className="user" key={u.id}>
            <b>{u.login}</b> {u.firstName} {u.lastName} ·{" "}
            {u.admin ? "Администратор" : u.blocked ? "Заблокирован" : "Игрок"}
            {!u.admin && (
              <div className="row">
                {(u.blocked
                  ? ["unblock"]
                  : ["block", "revoke", "reset", "promote"]
                ).map((a) => (
                  <button
                    key={a}
                    onClick={() => {
                      if (
                        !confirm(
                          a === "promote"
                            ? `Выдать ${u.login} полные права администратора? Пользователю потребуется войти заново.`
                            : actions[a] + " · " + u.login + "?",
                        )
                      )
                        return;
                      run(async () => {
                        show("");
                        mark(false);
                        const result = await api<{ token?: string }>("admin", {
                          id: u.id,
                          action: a,
                        });
                        if (result.token)
                          show(inviteUrl("#reset=" + result.token));
                        await refresh();
                      });
                    }}
                  >
                    {actions[a]}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      <h2>Журнал действий</h2>
      {data?.audit.length === 0 && <p>Действий пока нет</p>}
      {data?.audit.map((a, i) => (
        <p key={i}>
          {new Date(a.at).toLocaleString("ru")} · {a.actor} ·{" "}
          {actions[a.action]} · {a.target}
        </p>
      ))}
    </section>
  );
}
function Wizard({
  draft,
  run,
  update,
  exit,
}: {
  draft: Draft;
  run: Run;
  update: (d: Profile) => void;
  exit: () => void;
}) {
  const [c, change] = useState<Choices>(() => ({
      ...draft.choices,
      physique: draft.choices.physique && {
        ...draft.choices.physique,
        fantasy: false,
      },
      training: draft.choices.training ?? suggested(draft.choices),
    })),
    [step, next] = useState(0);
  const [hint, showHint] = useState<number | null>(null);
  useEffect(() => {
    if (hint === null) return;
    const close = (e: Event) => {
      if (
        e.target instanceof Element &&
        e.target.closest('.statHelp[aria-expanded="true"]') &&
        (e.type === "pointerdown" ||
          e.type === "click" ||
          (e instanceof KeyboardEvent && (e.key === "Enter" || e.key === " ")))
      )
        return;
      showHint(null);
    };
    const events = [
      "pointerdown",
      "keydown",
      "focusin",
      "scroll",
      "resize",
      "blur",
      "input",
      "wheel",
      "click",
    ];
    events.forEach((event) => window.addEventListener(event, close, true));
    return () =>
      events.forEach((event) => window.removeEventListener(event, close, true));
  }, [hint]);
  const hero = sheet(c, draft.rolls),
    role = classes[c.classId],
    race = races[c.race];
  const set = (v: Partial<Choices>) => {
    const next = { ...c, ...v };
    if (next.classId !== c.classId || next.race !== c.race)
      next.training = suggested(
        next,
        next.classId === c.classId ? c.training : undefined,
      );
    change(next);
  };
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const revision = useRef(draft.revision),
    queue = useRef(Promise.resolve());
  const [status, notify] = useState("Сохранено");
  const save = () => {
    clearTimeout(timerRef.current);
    const operation = queue.current.then(async () => {
      const p = await api("save", { ...c, revision: revision.current });
      revision.current = p.draft!.revision;
      update(p);
      notify("Сохранено");
      return revision.current;
    });
    queue.current = operation.then(
      () => {},
      () => notify("Не сохранено"),
    );
    return operation;
  };
  useEffect(() => {
    if (JSON.stringify(c) === JSON.stringify(draft.choices)) return;
    notify("Сохранение…");
    const timer = setTimeout(() => {
      void save().catch(() => {});
    }, 450);
    timerRef.current = timer;
    return () => clearTimeout(timer);
  }, [c]);

  const turn = (n: number) => {
    next(n);
    window.scrollTo(0, 0);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (step === 2) {
        const revision = await save();
        update(await api("characters", { ...c, revision }));
        exit();
      } else {
        await save();
        turn(step + 1);
      }
    });
  };
  return (
    <section className="wizard">
      <div className="row">
        <strong>ШАГ {step + 1} ИЗ 3</strong>
        <small>{status}</small>
        <button
          className="more"
          type="button"
          onClick={() =>
            run(async () => {
              await save();
              exit();
            })
          }
        >
          Сохранить и выйти
        </button>
      </div>
      <h1>
        {["Новый персонаж", "Характеристики", "Навыки и снаряжение"][step]}
      </h1>
      <form onSubmit={submit}>
        {step === 0 ? (
          <>
            <div className="pair">
              {(["firstName", "lastName"] as const).map((key, i) => (
                <label key={key}>
                  {i ? "Фамилия" : "Имя"}
                  <input
                    name={key}
                    required
                    maxLength={40}
                    value={c[key]}
                    onChange={(e) => set({ [key]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <PhysiqueControls
              sexOnly
              value={c.physique}
              change={(physique) => set({ physique })}
            />
            <h3>Раса</h3>
            <div className="pick">
              {(Object.keys(races) as Choices["race"][]).map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-label={races[r].name}
                  aria-pressed={c.race === r}
                  onClick={() => set({ race: r })}
                >
                  <Portrait race={r} />
                  {races[r].name}
                </button>
              ))}
            </div>
            <p>
              {race.bonus
                .map((v, i) => (v ? stats[i] + " +" + v : ""))
                .filter(Boolean)
                .join(" · ")}
              {c.race === "dwarf" && " · +1 ОЗ"}
            </p>
            <h3>Класс</h3>
            <div className="pick">
              {(Object.keys(classes) as Choices["classId"][]).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={c.classId === k}
                  onClick={() =>
                    set({
                      classId: k,
                      kit: 0,
                      order:
                        c.classId === k
                          ? c.order
                          : recommendedOrder(k, draft.rolls),
                    })
                  }
                >
                  {classes[k].name}
                </button>
              ))}
            </div>
            <p>Кость хитов · к{role.die}</p>
          </>
        ) : step === 1 ? (
          <>
            <p>
              Для каждого значения брошены 4к6, меньшая кость отброшена.
              Выберите значение, чтобы поменять две характеристики местами.
            </p>
            <div className="row">
              <button
                type="button"
                disabled={!draft.remaining}
                onClick={() =>
                  run(async () => {
                    await save();
                    const result = await api("reroll", {
                      revision: revision.current,
                    });
                    revision.current = result.draft!.revision;
                    change(result.draft!.choices);
                    update(result);
                  })
                }
              >
                <Dices />
                Перебросить
              </button>
              Осталось <b data-testid="rerolls">{draft.remaining}</b> из 3
            </div>
            <small>
              Золотым выделены основные характеристики класса. Лучшие два броска
              назначаются автоматически.
            </small>
            <div className="attributes" key={draft.remaining}>
              {stats.map((s, i) => (
                <div
                  key={s}
                  className={
                    priorities[c.classId].includes(i)
                      ? "attribute primaryStat"
                      : "attribute"
                  }
                >
                  <span>
                    {s}{" "}
                    <button
                      type="button"
                      className="statHelp"
                      aria-label={"О характеристике " + s}
                      aria-expanded={hint === i}
                      aria-describedby={hint === i ? "statHint" : undefined}
                      onClick={() => showHint(hint === i ? null : i)}
                    >
                      ?
                    </button>
                    {hint === i && (
                      <span role="tooltip" id="statHint">
                        {
                          [
                            "Атлетика, переносимый вес, атаки и урон большинством видов оружия ближнего боя.",
                            "Инициатива, скрытность, акробатика, класс доспеха и атаки дальнобойным оружием.",
                            "Максимум здоровья и спасброски для поддержания концентрации на заклинаниях.",
                            "Магия волшебника, расследование, история и другие проверки знаний.",
                            "Магия жреца, внимательность, проницательность, медицина и выживание.",
                            "Убеждение, обман, запугивание и выступления.",
                          ][i]
                        }
                      </span>
                    )}
                  </span>
                  <select
                    aria-label={s}
                    value={c.order[i]}
                    onChange={(e) => {
                      const order = [...c.order],
                        j = order.indexOf(Number(e.target.value));
                      [order[i], order[j]] = [order[j], order[i]];
                      set({ order });
                    }}
                  >
                    {draft.rolls.map((v, j) => (
                      <option key={j} value={j}>
                        {v} ·{" "}
                        {stats[c.order.indexOf(j)].slice(0, 3).toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <span>
                    +{race.bonus[i]} = <b>{hero.values[i]}</b> (
                    {signed(mod(hero.values[i]))})
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className="row">
              <div>
                {c.firstName} {c.lastName}
                <p>
                  {race.name} · {role.name} · 1 уровень
                </p>
              </div>
            </div>
            <TrainingEditor
              hero={hero}
              change={(training) => set({ training })}
            />
            <PhysiqueControls
              value={c.physique}
              change={(physique) => set({ physique })}
            />
            <h3>Стартовый комплект</h3>
            <KitChoice
              race={c.race}
              physique={c.physique}
              classId={c.classId}
              kit={c.kit}
              ac={hero.ac}
              choose={(kit) => set({ kit })}
            />
            <Summary hero={hero} />
          </>
        )}
        <div className="row foot">
          {step > 0 && (
            <button type="button" onClick={() => turn(step - 1)}>
              <ArrowLeft />
              Назад
            </button>
          )}
          <button className="primary">
            {step === 2 ? "Завершить создание" : "Далее"}
            <ArrowRight />
          </button>
        </div>
      </form>
    </section>
  );
}
function PasswordField({
  confirm = false,
  create = false,
}: {
  confirm?: boolean;
  create?: boolean;
}) {
  const [visible, toggle] = useState(false);
  const id = confirm ? "confirm" : "password";
  const title = confirm ? "Подтвердите пароль" : "Пароль";
  const action =
    (visible ? "Скрыть " : "Показать ") +
    (confirm ? "подтверждение пароля" : "пароль");
  return (
    <div>
      <label htmlFor={id}>{title}</label>
      <div className="passwordField">
        <input
          id={id}
          name={id}
          placeholder={confirm ? undefined : "От 10 символов"}
          type={visible ? "text" : "password"}
          required
          minLength={10}
          maxLength={128}
          autoComplete={confirm || create ? "new-password" : "current-password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button
          type="button"
          aria-label={action}
          title={action}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => toggle(!visible)}
        >
          {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
export function Account({ route }: { route: number }) {
  const preset = location.hash.startsWith("#avatar=")
    ? parseLook(location.hash.slice(8))
    : undefined;
  const atelier = preset ? "#atelier=" + lookCode(preset) : "#atelier";
  const [avatarTarget, chooseAvatar] = useState("");
  const [accessRequired, requireAccess] = useState(false);
  const renewAccess = () => {
    const path = import.meta.env.PROD ? "/connect.html" : "/";
    location.replace(path + "?renew=" + Date.now() + location.hash);
  };
  const gearList = location.hash === "#gear";
  const roomRoute = /^#(room=|rooms$|master$|catalog=|equipment=)/.test(
    location.hash,
  );
  const owner = location.hash.startsWith("#owner=");
  const [profile, update] = useState<Profile | null | undefined>(
      owner || location.hash.startsWith("#reset=") ? null : undefined,
    ),
    [view, go] = useState("home");
  const [error, fail] = useState(""),
    [busy, wait] = useState(true),
    [mode, tab] = useState(
      owner
        ? "register"
        : location.hash.startsWith("#reset=")
          ? "reset"
          : "login",
    );
  const lock = useRef(false),
    reset = mode === "reset",
    register = mode === "register";
  const home = () => {
    go("home");

    fail("");
  };
  function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    fail("");
    fn()
      .catch((e) => {
        if (e.status === 401) {
          update(null);
          home();
        }
        fail(
          e.message === "Failed to fetch" ? "Нет связи с сервером" : e.message,
        );
      })
      .finally(() => {
        lock.current = false;
        wait(false);
      });
  }
  useEffect(() => {
    go("home");
    chooseAvatar("");
    fail("");
  }, [route]);
  useEffect(() => {
    if (reset || owner) {
      wait(false);
      return;
    }
    if (profile !== undefined) return;
    let timer: number | undefined;
    let delay = 1000;
    let cancelled = false;
    const restore = () => {
      if (document.hidden || lock.current) return;
      clearTimeout(timer);
      if (!available()) {
        fail("Нет сети. Откроем приложение, когда связь восстановится.");
        wait(false);
        return;
      }
      run(async () => {
        try {
          const restored = await api("me");
          requireAccess(false);
          update(restored);
        } catch (e) {
          if (cancelled) return;
          if (e instanceof AccessCheckRequired) {
            requireAccess(true);
            return;
          }
          requireAccess(false);
          if ((e as any).status === 401) update(null);
          else {
            const reason =
              e instanceof SessionUnavailable
                ? e.message
                : "Нет связи с сервером.";
            fail(reason + " Повторим подключение автоматически.");
            timer = window.setTimeout(restore, delay);
            delay = Math.min(delay * 2, 30000);
          }
        }
      });
    };
    restore();

    window.addEventListener("online", restore);
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", restore);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener("online", restore);
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", restore);
    };
  }, [profile, reset, owner]);
  useEffect(() => {
    if (!profile) return;
    const check = async () => {
      if (document.hidden || !available() || lock.current) return;
      try {
        const p = await api("me");
        requireAccess(false);
        if (p.user.id !== profile.user.id) {
          home();
          update(p);
        }
      } catch (e) {
        if (e instanceof AccessCheckRequired) {
          requireAccess(true);
          return;
        }
        if ((e as any).status === 401) {
          requireAccess(false);
          update(null);
          home();
        }
      }
    };
    const timer = setInterval(check, 30000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    window.addEventListener("pageshow", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      window.removeEventListener("pageshow", check);
    };
  }, [profile]);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      if (reset) {
        await api("reset", { ...body, token: location.hash.slice(7) });
        if (!roomRoute && !preset && !gearList)
          history.replaceState(null, "", "/");
        tab("login");
        fail("Пароль изменён. Войдите с новым паролем.");
      } else {
        update(
          await api(
            mode,
            owner ? { ...body, invite: location.hash.slice(7) } : body,
          ),
        );
        if (!roomRoute && !preset && !gearList)
          history.replaceState(null, "", "/");
        tab("login");
        home();
      }
    });
  };
  const alert = accessRequired ? (
    <div role="alert">
      <p>Чтобы продолжить, подтвердите вход в браузере.</p>
      <button type="button" className="primary" onClick={renewAccess}>
        Подтвердить вход
      </button>
    </div>
  ) : (
    error && <p role="alert">{error}</p>
  );
  if (profile === undefined)
    return (
      <div className="account sessionPending">
        <Brand />
        {accessRequired ? (
          alert
        ) : error ? (
          <>
            {alert}
            <button
              className="secondary"
              onClick={renewAccess}
              disabled={!available()}
            >
              Повторить
            </button>
          </>
        ) : (
          <span role="status">Проверяем сеанс…</span>
        )}
      </div>
    );
  if (!profile)
    return (
      <div className="gate account">
        <div className="gateart" />
        <div className="wrap">
          <Brand />
          <section>
            {preset && (
              <div className="pendingAvatar">
                <Sprite look={preset} />
                <span>
                  Войдите или зарегистрируйтесь, чтобы выбрать героя для этой
                  аватарки.
                </span>
              </div>
            )}
            <strong>
              {location.hash.startsWith("#room=")
                ? "ПРИГЛАШЕНИЕ В КОМНАТУ"
                : "MYDUNGEON · D&D 5E"}
            </strong>
            <h1>
              {owner
                ? "Регистрация владельца"
                : register
                  ? "Регистрация"
                  : reset
                    ? "Новый пароль"
                    : "Вход в гильдию"}
            </h1>
            <form key={mode} onSubmit={submit}>
              {register && (
                <>
                  <div className="pair">
                    <label>
                      Имя
                      <input
                        name="firstName"
                        required
                        autoComplete="given-name"
                        maxLength={40}
                      />
                    </label>
                    <label>
                      Фамилия
                      <input
                        name="lastName"
                        required
                        autoComplete="family-name"
                        maxLength={40}
                      />
                    </label>
                  </div>
                  <label>
                    Пол
                    <select name="gender" required defaultValue="">
                      <option value="" disabled>
                        Выберите
                      </option>
                      <option value="male">Мужской</option>
                      <option value="female">Женский</option>
                      <option value="other">Не указывать</option>
                    </select>
                  </label>
                </>
              )}
              {!reset && (
                <label>
                  Логин
                  <input
                    name="login"
                    autoComplete="username"
                    required
                    minLength={3}
                    maxLength={32}
                  />
                </label>
              )}
              <PasswordField create={register || reset} />
              {(register || reset) && <PasswordField confirm />}
              {alert}
              <button disabled={busy} className="primary">
                {register
                  ? "Зарегистрироваться"
                  : reset
                    ? "Изменить пароль"
                    : "Войти"}
                <ArrowRight />
              </button>
            </form>
            <button
              className="secondary"
              onClick={() => {
                if (owner) {
                  location.hash = "home";
                  return;
                }
                if (!roomRoute && !preset && !gearList)
                  history.replaceState(null, "", "/");
                tab(register || reset ? "login" : "register");
                fail("");
              }}
            >
              {register || reset ? "Вернуться ко входу" : "Регистрация"}
            </button>
            {!register && !reset && (
              <details>
                <summary>Забыли пароль?</summary>Запросите у администратора
                одноразовую ссылку. Она действует 15 минут.
              </details>
            )}
          </section>
          <div className="portraitLinks">
            <DemoLink />
            <a href={atelier}>Мастерская персонажа</a>
          </div>
        </div>
      </div>
    );
  const { characters, draft, user } = profile;
  const target = characters.find((h) => h.id === avatarTarget);
  return (
    <div className="account">
      <header>
        <div className="wrap">
          <Brand />
          <span className="username">{user.login}</span>
          <button
            onClick={() =>
              run(async () => {
                await api("logout", {});
                update(null);
                home();
              })
            }
          >
            <LogOut />
            Выйти
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="row tools">
          {view !== "wizard" && (
            <>
              <button
                onClick={() => {
                  home();
                  if (roomRoute || preset || gearList) location.hash = "home";
                }}
              >
                <Users />
                Мои персонажи
              </button>
              <button
                onClick={() => {
                  home();
                  location.hash = "rooms";
                }}
              >
                <Crown />
                Комнаты
              </button>
              {user.admin && (
                <button
                  onClick={() => {
                    home();
                    go("admin");
                  }}
                >
                  <ShieldCheck />
                  Администрирование
                </button>
              )}
              <DemoLink />
              {!roomRoute && !gearList && <a href="#gear">Экипировка</a>}
              <a href={atelier}>Мастерская персонажа</a>
            </>
          )}
        </div>
        {alert}
        <fieldset disabled={busy}>
          {view === "admin" ? (
            <Admin run={run} />
          ) : view === "wizard" && draft ? (
            <Wizard run={run} draft={draft} update={update} exit={home} />
          ) : roomRoute ? (
            <Rooms
              key={user.id + ":" + route}
              profile={profile}
              updateProfile={update}
              newHero={() =>
                run(async () => {
                  update(await api("draft", {}));
                  go("wizard");
                })
              }
            />
          ) : (
            <>
              <div className="banner">
                <strong>КОЛЛЕКЦИЯ · {characters.length} / 20</strong>
                <h1>
                  {preset
                    ? "Кому назначить аватарку?"
                    : gearList
                      ? "Экипировка героев"
                      : "Мои персонажи"}
                </h1>
                {preset && (
                  <div className="pendingAvatar">
                    <Sprite look={preset} />
                    <span>
                      {characters.length ? "Выберите героя" : "Создайте героя"}{" "}
                      для примерки. Раса и класс подстроятся под его лист.
                      Подтвердите результат в редакторе.
                    </span>
                  </div>
                )}
                <button
                  className="primary"
                  disabled={characters.length >= 20}
                  onClick={() =>
                    run(async () => {
                      update(await api("draft", {}));
                      go("wizard");
                    })
                  }
                >
                  <Plus />
                  {draft ? "Продолжить создание" : "Создать персонажа"}
                </button>
              </div>
              {!characters.length ? (
                <section className="empty">
                  <Crown />
                  <h2>
                    {draft ? "Черновик сохранён" : "Здесь появятся ваши герои"}
                  </h2>
                  <p>
                    {draft
                      ? "Вернитесь к созданию персонажа, когда будете готовы."
                      : "Выберите расу и класс, распределите характеристики и соберите снаряжение."}
                  </p>
                </section>
              ) : (
                <div className="collection">
                  {characters.map((h) => (
                    <button
                      className="card"
                      key={h.id}
                      onClick={() =>
                        preset
                          ? chooseAvatar(h.id)
                          : (location.hash =
                              (gearList ? "equipment=" : "catalog=") + h.id)
                      }
                    >
                      <Portrait race={h.race} photo={h.photo} />
                      <div>
                        <b>
                          {h.firstName} {h.lastName}
                        </b>
                        <p>
                          {h.photo && (
                            <RaceIcon race={h.race} className="raceBadge" />
                          )}
                          {races[h.race].name} · {classes[h.classId].name} · Ур.&nbsp;{h.level}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {preset && target && (
                <PortraitStudio
                  hero={target}
                  preset={preset}
                  close={() => chooseAvatar("")}
                  update={(next) => {
                    update(next);
                    location.hash = "home";
                  }}
                />
              )}
            </>
          )}
        </fieldset>
      </main>
    </div>
  );
}
