import { createRoot } from "react-dom/client";
import { parseLook } from "./portraitStyle";
import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import {
  Crown,
  LayoutDashboard,
  Users,
  ScrollText,
  Shield,
  ChevronRight,
  Swords,
  HeartPulse,
  Heart,
  CloudCheck,
  X,
  Castle,
  ArrowRight,
  WifiOff,
} from "lucide-react";
import type { State } from "./model";
import "./fonts.css";
import "./style.css";

const key = "demo:v1";
const pages = ["Обзор", "Персонажи", "Журнал событий"];
const clock = (value: string) =>
  new Date(value).toLocaleTimeString("ru", {
    hour: "2-digit",
    minute: "2-digit",
  });
import { Account } from "./Account";
import { PortraitStudio } from "./studioEntry";
import { Effect } from "./Effect";
function App() {
  const [state, set] = useState<State | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  });
  const [online, connect] = useState(false),
    [page, go] = useState(0),
    [busy, wait] = useState(false);
  const [hero, select] = useState(0),
    [sign, mode] = useState(-1),
    [error, fail] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const command = useRef("");
  const heroes = state?.heroes ?? [],
    current = heroes[hero];
  useEffect(() => {
    const socket = io({ transports: ["websocket"] });
    let first = true;
    socket
      .on("state", (data: State) => {
        const reset = first;
        first = false;
        set((prev) =>
          reset || !prev || prev.version < data.version ? data : prev,
        );
        connect(true);
      })
      .on("disconnect", () => {
        first = true;
        connect(false);
      });
    const offline = () => {
      socket.disconnect();
      connect(false);
    };
    const resume = () => {
      if (navigator.onLine && !socket.connected) socket.connect();
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      socket.disconnect();
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  useEffect(() => {
    if (state)
      try {
        localStorage.setItem(key, JSON.stringify(state));
      } catch {}
  }, [state]);
  function open(action: number, index = 0) {
    select(index);
    mode(action);
    fail("");
    command.current = crypto.randomUUID();
    dialog.current?.showModal();
  }
  const actions = (
    <div className="actions">
      <button disabled={!online} onClick={() => open(-1)}>
        <Swords />
        Нанести урон
      </button>
      <button disabled={!online} onClick={() => open(1)}>
        <HeartPulse />
        Лечение
      </button>
    </div>
  );
  const log = (
    <section className="log">
      <h2>
        <ScrollText />
        Журнал событий
        {page !== 2 && (
          <button className="more" onClick={() => go(2)}>
            Все <ArrowRight />
          </button>
        )}
      </h2>
      {state?.events.slice(0, page === 2 ? undefined : 4).map((e) => (
        <div className="entry" data-testid="event" key={e.id}>
          {e.delta < 0 ? <Swords /> : <HeartPulse />}
          <span>{e.text}</span>
          <time title={new Date(e.at).toLocaleString("ru")}>{clock(e.at)}</time>
        </div>
      ))}
      <div className="entry">
        <Castle />
        Кампания создана
      </div>
    </section>
  );
  return (
    <>
      <header>
        <div className="wrap">
          <a className="logo" href="#home" title="К аккаунту">
            <img src="/icon.svg" />
            MyDungeon
          </a>
          <nav>
            {[LayoutDashboard, Users, ScrollText].map((Icon, i) => (
              <button
                key={i}
                aria-current={page === i ? "page" : undefined}
                onClick={() => go(i)}
              >
                <Icon />
                {pages[i]}
              </button>
            ))}
          </nav>
          <span className="status" role="status">
            {online ? (
              <>
                <i />В сети
              </>
            ) : (
              <>
                <WifiOff />
                Нет связи
              </>
            )}
          </span>
          <b className="master">
            <Crown />
            Мастер
          </b>
        </div>
      </header>
      <main className="wrap">
        <div className="banner">
          <strong>ДЕМОКАМПАНИЯ</strong>
          <h1>Зимнее проклятие</h1>
          <div className="meta">
            <Users /> {heroes.length} героя <em /> 3 уровень
          </div>
        </div>
        <div className={page === 2 ? "" : "grid"}>
          {page !== 2 && (
            <section className="roster">
              <h2>
                <Users />
                {page === 0 ? "Участники партии" : "Персонажи"}
                <small>{heroes.length}</small>
              </h2>
              {heroes.map((h, i) => (
                <button key={h.id} className="hero" onClick={() => open(0, i)}>
                  <span
                    className="avatar"
                    style={{ backgroundPosition: (i * 100) / 3 + "% 97%" }}
                  />
                  <Effect hp={h.hp} />
                  <span className="name">
                    {h.name}
                    <small>{h.role}</small>
                  </span>
                  <span
                    className="health"
                    style={{
                      color: h.hp / h.maxHp < 0.5 ? "#f6b765" : "#59d6ac",
                    }}
                  >
                    <span>
                      <Heart fill="currentColor" />
                      <span data-testid="hp">
                        {h.hp} / {h.maxHp}
                      </span>
                    </span>
                    <progress value={h.hp} max={h.maxHp} />
                  </span>
                  <span className="ac" title="Класс доспеха">
                    <Shield />
                    {h.ac}
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </section>
          )}
          <div className="stack">
            {page !== 2 && (
              <section>
                <h2>
                  <Crown />
                  Действия мастера
                </h2>
                {actions}
              </section>
            )}
            {log}
          </div>
        </div>
        <footer>
          <CloudCheck />
          {online
            ? "Все изменения сохранены"
            : "Показаны последние сохранённые данные"}
        </footer>
      </main>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        {current && (
          <form
            key={sign}
            onChange={() => {
              command.current = crypto.randomUUID();
              fail("");
            }}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!online || busy || !sign) return;
              const delta =
                sign * Number(new FormData(e.currentTarget).get("amount"));
              wait(true);
              try {
                const response = await fetch("/api/hp", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    id: command.current,
                    heroId: current.id,
                    delta,
                  }),
                  signal: AbortSignal.timeout(8000),
                });
                if (!response.ok) throw Error();
                const data: State = await response.json();
                set((prev) =>
                  !prev || prev.version < data.version ? data : prev,
                );
                dialog.current?.close();
              } catch {
                fail(
                  "Нет подтверждения. Проверьте журнал или повторите команду.",
                );
              } finally {
                wait(false);
              }
            }}
          >
            <h2>
              {sign === 0
                ? current.name
                : sign < 0
                  ? "Нанести урон"
                  : "Лечение"}
              <button
                disabled={busy}
                type="button"
                className="more"
                aria-label="Закрыть"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </h2>
            {sign === 0 ? (
              <>
                <p>{current.role} · 3 уровень</p>
                <p>
                  Здоровье {current.hp} / {current.maxHp} · Класс доспеха{" "}
                  {current.ac}
                </p>
                <div className="actions">
                  <button
                    type="button"
                    disabled={!online}
                    onClick={() => mode(-1)}
                  >
                    Урон
                  </button>
                  <button
                    type="button"
                    disabled={!online}
                    onClick={() => mode(1)}
                  >
                    Лечение
                  </button>
                </div>
              </>
            ) : (
              <>
                <label>
                  Персонаж
                  <select
                    value={hero}
                    disabled={busy}
                    onChange={(e) => select(Number(e.target.value))}
                  >
                    {heroes.map((h, i) => (
                      <option key={h.id} value={i}>
                        {h.name} ({h.hp}/{h.maxHp})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Количество
                  <input
                    required
                    autoFocus
                    name="amount"
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="999"
                    disabled={busy}
                  />
                </label>
                {error && <p role="alert">{error}</p>}
                <button className="apply" disabled={busy || !online}>
                  Применить
                </button>
              </>
            )}
          </form>
        )}
      </dialog>
    </>
  );
}
function UpdateNotice() {
  const [available, show] = useState(false);
  const [offline, disconnect] = useState(!navigator.onLine);
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    let controlled = !!sw.controller;
    const changed = () => {
      if (controlled && sw.controller) show(true);
      controlled = !!sw.controller;
    };
    sw.addEventListener("controllerchange", changed);
    const registration = sw
      .register("/sw.js", { updateViaCache: "none" })
      .catch(() => null);
    const check = () => {
      disconnect(!navigator.onLine);
      if (!document.hidden && navigator.onLine)
        void registration.then((r) => r?.update()).catch(() => {});
    };
    const lost = () => disconnect(true);
    window.addEventListener("online", check);
    window.addEventListener("offline", lost);
    window.addEventListener("pageshow", check);
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, 15 * 60 * 1000);
    return () => {
      clearInterval(timer);
      sw.removeEventListener("controllerchange", changed);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", lost);
      window.removeEventListener("pageshow", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  if (!available || offline) return null;
  return (
    <aside className="updateNotice" role="status">
      <div>
        <strong>Доступна новая версия</strong>
        <small>Сохраните изменения перед перезагрузкой.</small>
      </div>
      <button onClick={() => location.reload()}>Обновить</button>
      <button aria-label="Позже" onClick={() => show(false)}>
        <X />
      </button>
    </aside>
  );
}
const root = createRoot(document.getElementById("root")!);
if (location.pathname === "/atelier.html") {
  history.replaceState(null, "", "/#atelier");
} else if (location.pathname === "/gear.html") {
  history.replaceState(null, "", "/#gear");
} else if (location.pathname === "/connect.html") {
  history.replaceState(null, "", "/" + location.hash);
}
let routeNumber = 0;
function render() {
  root.render(
    <>
      <UpdateNotice />
      {/^#atelier(=|$)/.test(location.hash) ? (
        <PortraitStudio
          key={location.hash}
          preset={parseLook(location.hash.slice(9))}
        />
      ) : import.meta.env.VITE_DISABLE_DEMO !== "1" &&
        location.hash === "#demo" ? (
        <App />
      ) : (
        <Account
          key={
            /^#(reset|owner)=/.test(location.hash) ? location.hash : "session"
          }
          route={++routeNumber}
        />
      )}
    </>,
  );
}
window.addEventListener("hashchange", render);
render();
