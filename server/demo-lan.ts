import { networkInterfaces } from "node:os";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import files from "@fastify/static";
import { createApp } from "./app.js";

const host = process.argv[2];
const adapter = Object.values(networkInterfaces())
  .flat()
  .find(
    (nic) => nic?.family === "IPv4" && !nic.internal && nic.address === host,
  );
if (!adapter || !/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host))
  throw Error("Укажите локальный IPv4 компьютера");
const port = 3101;
const origin = "http://" + host + ":" + port;
const subnet = (ip: string) =>
  ip
    .split(".")
    .map((octet, i) => Number(octet) & Number(adapter.netmask.split(".")[i]))
    .join(".");
const app = await createApp();
app.server.prependListener("connection", (socket) => {
  if (!socket.remoteAddress || subnet(socket.remoteAddress) !== subnet(host))
    socket.destroy();
});
app.addHook("onRequest", async (req, reply) => {
  const path = req.url.split("?")[0];
  if (
    req.headers.host !== host + ":" + port ||
    (req.headers.origin && req.headers.origin !== origin) ||
    !(
      [
        "/",
        "/index.html",
        "/api/hp",
        "/api/state",
        "/manifest.webmanifest",
        "/icon.svg",
        "/icon-192.png",
        "/icon-512.png",
        "/atlas.png",
        "/atlas.webp",
      ].includes(path) || /^\/assets\/[\w.-]+$/.test(path)
    )
  )
    return reply.code(403).send("Доступно только демо");
});
// HTTP on a LAN address lacks randomUUID in several mobile browsers.
const html = (await readFile("dist/index.html", "utf8")).replace(
  "<head>",
  `<head>
<script>
if(location.hash!=="#demo") location.replace("#demo");
if(!crypto.randomUUID) crypto.randomUUID=function(){
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  return Array.from(bytes,(v,i)=>([4,6,8,10].includes(i)?"-":"")+v.toString(16).padStart(2,"0")).join("");
};
</script>`,
);
for (const path of ["/", "/index.html"])
  app.get(path, async (_, reply) =>
    reply.type("text/html; charset=utf-8").send(html),
  );
await app.register(files, { root: resolve("dist"), index: false });
await app.listen({ host, port });
console.log(origin + "/#demo");
setTimeout(() => void app.close(), 4 * 60 * 60 * 1000).unref();
