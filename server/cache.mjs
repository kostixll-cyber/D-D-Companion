import { copyFile, readdir, writeFile, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
// A direct address survives the mobile sign-in redirects and old cached home pages.
await copyFile("dist/index.html", "dist/atelier.html");
await copyFile("dist/index.html", "dist/gear.html");
const files = (await readdir("dist", { recursive: true, withFileTypes: true }))
  .filter(
    (f) =>
      f.isFile() &&
      f.name !== "atlas.png" &&
      f.name !== "connect.html" &&
      f.name !== "sw.js",
  )
  .map((f) => f.parentPath.replaceAll("\\", "/").slice(4) + "/" + f.name);
// A top-level visit must reach the authentication gateway even with a cached app.
const bytes = (
  await Promise.all(files.map(async (path) => (await stat("dist" + path)).size))
).reduce((a, b) => a + b, 0);
console.log("Офлайн-кеш", files.length, "файлов,", bytes, "байт");
if (bytes > 3_000_000)
  console.warn(
    "Объём офлайн-кеша превысил 3 МБ. Проверьте вес новых ресурсов.",
  );
await copyFile("dist/index.html", "dist/connect.html");
await writeFile(
  "dist/sw.js",
  `
const name="mydungeon-${randomUUID()}"
const paths=${JSON.stringify(files)}
self.addEventListener("install",event=>event.waitUntil(caches.open(name).then(c=>c.addAll(paths.map(path=>new Request(path,{cache:"reload"})))).then(()=>self.skipWaiting())))
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("mydungeon-")&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener("fetch",event=>{
 const url=new URL(event.request.url)
 const path=url.pathname==="/"?"/index.html":url.pathname
 if(event.request.method==="GET"&&url.origin===self.location.origin&&paths.includes(path))
 event.respondWith(caches.open(name).then(async c=>await c.match(path)||fetch(event.request)))
})
`,
);
