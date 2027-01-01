import { networkInterfaces } from "node:os";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import files from "@fastify/static";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QRCodeSVG } from "qrcode.react";
import { createApp } from "./app.ts";

const candidates = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
  (list ?? [])
    .filter(
      (n) =>
        n.family === "IPv4" &&
        !n.internal &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address) &&
        !/vpn|happ|xray|virtual|vethernet|docker|wsl|bridge|vbox|vmware|tun\d|tailscale|wireguard|outline|loopback|zerotier/i.test(
          name,
        ),
    )
    .map((n) => ({ ...n, name })),
);
const wireless = candidates.filter((n) =>
  /wi-?fi|wlan|беспровод|wireless/i.test(n.name),
);
const explicit = process.argv[2];
const local = {
  address: "127.0.0.1",
  netmask: "255.255.255.255",
  name: "Только этот компьютер",
};
const nic =
  explicit === local.address
    ? local
    : explicit
      ? candidates.find((n) => n.address === explicit)
      : wireless.length === 1
        ? wireless[0]
        : candidates.length === 1
          ? candidates[0]
          : candidates.length === 0
            ? local
            : null;
if (!nic) {
  for (const n of candidates) console.log(n.name, n.address);
  throw Error("Выберите адаптер. Пример команды: Start.cmd 192.168.1.15");
}
const testId = process.env.EMBER_TEST_ID ?? "";
const testing = /^[a-f0-9]{16}$/.test(testId);
const port = testing ? 3817 : 3187;
const desk = "http://127.0.0.1:" + (port + 1);
const origin = "http://" + nic.address + ":" + port;
const code = randomBytes(5).toString("hex");
const path = "/join/" + code;
const url = origin + path;
const ticket = "ember_wifi=" + randomBytes(24).toString("hex");
const owner = randomBytes(32).toString("hex");
const stopToken = randomBytes(24).toString("hex");
const mask = nic.netmask.split(".").map(Number);
const network = (ip) =>
  ip
    .split(".")
    .map((v, i) => Number(v) & mask[i])
    .join(".");
const valid = (req) =>
  req.headers.host === origin.slice(7) &&
  (!req.headers.origin || req.headers.origin === origin);
const paired = (req) =>
  (req.headers.cookie ?? "").split(/;\s*/).includes(ticket);
const qr = renderToStaticMarkup(
  createElement(QRCodeSVG, {
    value: url,
    size: 288,
    marginSize: 4,
    level: "M",
  }),
);
const style = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Угли · Wi-Fi</title><style>
*{box-sizing:border-box}body{margin:0;background:#15131b;color:#fcf1d8;font:17px/1.48 system-ui,sans-serif;display:grid;min-height:100svh;place-items:center;padding:20px}
main{width:min(100%,850px);padding:clamp(20px,4vw,40px);border:1px solid #534139;background:linear-gradient(130deg,#34242a,#211e29 65%);border-radius:24px}
section{display:grid;grid-template-columns:1fr minmax(230px,288px);gap:30px;align-items:center}
h1{font:600 clamp(32px,5vw,47px)/1.07 Georgia,serif;margin:14px 0 24px}p,small{color:#d9c9c5}
b{color:#ffb874;letter-spacing:2px;font-size:14px}a{color:#ffd090}a.primary,button,input{display:inline-block;background:#ffb567;color:#241722;font:600 16px system-ui;padding:13px 18px;border:0;border-radius:10px;text-decoration:none;cursor:pointer;margin:4px 0}
input{max-width:100%;background:#fff}button.stop{background:transparent;color:#ebcbbb;border:1px solid #785848;padding:9px 14px}
aside{text-align:center}svg{display:block;width:100%;height:auto;border-radius:13px;margin:0 auto 10px;max-width:288px}
code{font-size:16px;word-break:break-all}footer{margin-top:24px;border-top:1px solid #534139;padding-top:16px;display:flex;gap:15px;align-items:center;justify-content:space-between}
@media(max-width:680px){section{grid-template-columns:1fr}footer{flex-wrap:wrap}}
</style>`;
const gate =
  style +
  `<main><b>MYDUNGEON · УГЛИ</b><h1>Вход в игру</h1>
<p>Сканируйте свежий QR-код на ноутбуке или введите код с его экрана.</p>
<form><input aria-label="Код" placeholder="Код сети" required pattern="[a-fA-F0-9]{10}" maxlength="10" autocapitalize="off" autocomplete="off">
<button>Подключиться</button></form></main>
<script>document.querySelector("form").onsubmit=e=>{e.preventDefault();location.replace("/join/"+e.target.elements[0].value.toLowerCase()+location.hash)}</script></html>`;
let registered = false,
  ready = false,
  stopping = false;
function dashboard() {
  return (
    style +
    `<main><section><div><b>MYDUNGEON · УГЛИ</b><h1>Игра за одним столом</h1>
  <a class="primary" target="_blank" rel="noreferrer" href="${url}#rooms">Открыть игру</a>
  ${registered ? "" : `<p><a target="_blank" rel="noreferrer" href="${url}#owner=${owner}">Создать аккаунт владельца</a><br><small>Для управления аккаунтами. Вести игру может любой участник.</small></p>`}
  <p>В разделе «Комнаты» создайте комнату. Для входа сразу в неё покажите игрокам QR-код из раздела «Приглашение».</p>
  </div><aside>${
    nic === local
      ? "<h2>Только на ноутбуке</h2>Подключитесь к Wi-Fi и перезапустите хост."
      : qr +
        "<strong>Подключение с телефона</strong><br><code>" +
        origin +
        "</code><br>Код <b>" +
        code +
        "</b>"
  }</aside></section>
  <footer><small>Одна доверенная сеть Wi-Fi · HTTP без шифрования.<br>Выберите отдельный игровой пароль. Не закрывайте консоль.</small>
  <form method="post" action="/stop/${stopToken}"><button class="stop">Остановить хост</button></form></footer></main></html>`
  );
}
// Reserve the loopback dashboard before opening the single-process database.
const control = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  if (req.headers.host !== desk.slice(7)) return res.writeHead(403).end();
  if (!ready || stopping) return res.writeHead(503).end("Подождите…");
  if (req.method === "GET" && req.url === "/") return res.end(dashboard());
  if (
    req.method === "POST" &&
    req.headers.origin === desk &&
    req.url === "/stop/" + stopToken
  ) {
    res.end(
      style +
        "<main><h1>Завершение игры</h1>Дождитесь закрытия консоли.</main>",
    );
    void stop();
    return;
  }
  res.writeHead(404).end();
});
const open = () => {
  if (!testing && process.platform === "win32" && !process.env.EMBER_NO_BROWSER)
    spawn("rundll32.exe", ["url.dll,FileProtocolHandler", desk + "/"], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    }).unref();
};
control.listen(port + 1, "127.0.0.1");
try {
  await once(control, "listening");
} catch (e) {
  if (e.code !== "EADDRINUSE") throw e;
  const r = await fetch(desk + "/", {
    signal: AbortSignal.timeout(3000),
    redirect: "error",
  });
  if (r.ok && (await r.text()).includes("<title>Угли · Wi-Fi</title>")) {
    console.log("Хост уже работает", desk);
    open();
    process.exit(0);
  }
  throw Error("Порт панели занят. Проверьте уже открытое окно хоста.");
}
process.env.DISABLE_DEMO = "1";
process.env.BEHIND_CADDY = "0";
process.env.SECURE_COOKIE = "0";
const html = (await readFile("dist/index.html", "utf8")).replace(
  "<head>",
  '<head><meta name="ember-entry" content="' + path + '">',
);
const app = await createApp(
  resolve(testing ? ".test-data/wifi-" + testId : ".data"),
  undefined,
  { invite: owner },
  {
    authorize: (req) =>
      valid(req) && req.headers.origin === origin && paired(req),
    owner: (exists) => {
      registered = exists;
    },
  },
);
app.server.prependListener("connection", (s) => {
  if (!s.remoteAddress || network(s.remoteAddress) !== network(nic.address))
    s.destroy();
});
app.addHook("onRequest", async (req, res) => {
  res.header("Referrer-Policy", "no-referrer");
  res.header("X-Frame-Options", "DENY");
  if (!valid(req)) return res.code(403).send();
  if (req.method === "GET" && req.url === path) {
    return res
      .header("Cache-Control", "no-store")
      .header("Set-Cookie", ticket + "; Path=/; HttpOnly; SameSite=Lax")
      .redirect("/", 303);
  }
  if (!paired(req)) {
    res.header("Cache-Control", "no-store");
    if (
      req.method === "GET" &&
      (req.url.startsWith("/join/") || req.url.split("?")[0] === "/")
    )
      return res.type("text/html; charset=utf-8").send(gate);
    return res
      .code(403)
      .send({ message: "Сканируйте новый QR-код на ноутбуке." });
  }
});
for (const route of [
  "/",
  "/index.html",
  "/atelier.html",
  "/gear.html",
  "/connect.html",
])
  app.get(route, async (_, res) =>
    res
      .header("Cache-Control", "no-store")
      .type("text/html; charset=utf-8")
      .send(html),
  );
await app.register(files, { root: resolve("dist"), index: false });
async function stop() {
  if (stopping) return;
  stopping = true;
  control.close();
  await app.close();
  console.log("Игра сохранена. Хост остановлен.");
}
try {
  await app.listen({ host: nic.address, port });
} catch (err) {
  await stop();
  throw err;
}
ready = true;
for (const signal of ["SIGINT", "SIGTERM", "SIGBREAK"])
  process.once(signal, stop);
console.log("Угли ·", nic.name, "·", origin);
console.log("Панель с QR-кодом на ноутбуке:", desk + "/");
console.log("Чтобы завершить игру, нажмите «Остановить хост» или Ctrl+C.");
open();
