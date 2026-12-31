import { MoveRight } from "lucide-react";
import { useState } from "react";
import type { Room } from "./rooms";
import type { Battle } from "./battle";
import type { Challenge } from "./checks";

type Scene = Challenge | Battle;
type Send = (action: string, data: Record<string, unknown>) => Promise<void>;
type Payload = { userId: string } | { event: Scene };
let highlighted: HTMLElement | null = null;
function highlight(el: HTMLElement | null) {
  if (highlighted === el) return;
  highlighted?.classList.remove("dropHere");
  highlighted = el;
  el?.classList.add("dropHere");
}
function finish() {
  highlight(null);
}
function relocate(send: Send, room: Room, path: string, what: Payload) {
  const inactive = room.places?.some((p) => p.path === path && !p.active);
  if ("userId" in what) {
    if (room.members.find((m) => m.userId === what.userId)?.place === path)
      return;
    if (inactive && !window.confirm("Активировать ветку и переместить героя?"))
      return;
    void send("place", { op: "move", path, userId: what.userId });
  } else {
    const e = what.event;
    if ((e.location ?? "") === path) return;
    const live = e.phase === "active";
    if (
      live &&
      !window.confirm(
        "Перенести «" +
          e.title +
          "» вместе с участниками в «" +
          (path || "Вне локации") +
          "»?" +
          (inactive ? " Ветка будет активирована." : ""),
      )
    )
      return;
    void send("place", {
      op: "event",
      id: e.id,
      phase: e.phase,
      revision: e.revision ?? 0,
      kind: "fighters" in e ? "battle" : "check",
      from: e.location ?? "",
      path,
      withParty: live,
    });
  }
}
export function trackDrag(
  e: React.PointerEvent<HTMLElement>,
  selector: string,
  onDrop: (el: HTMLElement) => void,
) {
  if (!e.isPrimary || e.button !== 0) return;
  const handle = e.currentTarget;
  handle.setPointerCapture(e.pointerId);
  const fromX = e.clientX,
    fromY = e.clientY;
  let x = fromX,
    y = fromY,
    frame = 0,
    ghost: HTMLElement | undefined;
  const under = () =>
    document.elementFromPoint(x, y)?.closest<HTMLElement>(selector) ?? null;
  function cleanup() {
    cancelAnimationFrame(frame);
    ghost?.remove();
    finish();
    handle.onpointerup =
      handle.onpointermove =
      handle.onlostpointercapture =
      handle.onpointercancel =
        null;
  }
  function draw() {
    if (!handle.isConnected) {
      cleanup();
      return;
    }
    if (!ghost) return;
    ghost.style.transform =
      "translate(" + x + "px," + y + "px) translate(-50%,-115%)";
    if (y < 55 || y > innerHeight - 55) window.scrollBy(0, y < 55 ? -10 : 10);
    highlight(under());
    frame = requestAnimationFrame(draw);
  }
  handle.onpointermove = (ev) => {
    x = ev.clientX;
    y = ev.clientY;
    if (!ghost && Math.hypot(x - fromX, y - fromY) > 5) {
      ghost = handle.cloneNode(true) as HTMLElement;
      ghost.setAttribute("aria-hidden", "true");
      // cloneNode copies a canvas element but leaves its bitmap blank.
      const source = handle.querySelector("canvas");
      if (source)
        ghost
          .querySelector("canvas")
          ?.getContext("2d")
          ?.drawImage(source, 0, 0);
      ghost.classList.add("dragGhost");
      document.body.appendChild(ghost);
      draw();
    }
  };
  handle.onpointerup = (ev) => {
    x = ev.clientX;
    y = ev.clientY;
    const dest = under();
    cleanup();
    if (ghost) {
      handle.addEventListener("click", prevent, { capture: true, once: true });
      function prevent(click: MouseEvent) {
        click.preventDefault();
        click.stopPropagation();
      }
      setTimeout(() => handle.removeEventListener("click", prevent, true), 0);
      if (dest) onDrop(dest);
    }
  };
  handle.onpointercancel = handle.onlostpointercapture = cleanup;
}
export function movePointer(
  e: React.PointerEvent<HTMLElement>,
  payload: Payload,
  room: Room,
  send: Send,
) {
  if (
    "userId" in payload &&
    e.pointerType !== "mouse" &&
    !(e.target as Element).closest(".touchGrip")
  )
    return;
  trackDrag(e, "[data-destination]", (dest) =>
    relocate(send, room, dest.dataset.destination!, payload),
  );
}
export function MoveScene({
  event,
  room,
  send,
}: {
  event: Scene;
  room: Room;
  send: Send;
}) {
  const [open, set] = useState(false);
  if (!room.places?.length) return null;
  return (
    <div className="moveScene">
      <button
        className="quickGate"
        onPointerDown={(e) => movePointer(e, { event }, room, send)}
        onClick={() => set(!open)}
        aria-expanded={open}
        title="Перетащите в другую локацию или нажмите для выбора"
      >
        <MoveRight />
        Перенести
      </button>
      {open && (
        <label>
          Куда перенести событие
          <select
            value={event.location ?? ""}
            onChange={(e) => {
              relocate(send, room, e.target.value, { event });
              set(false);
            }}
          >
            <option value="">Вне локации</option>
            {room.places.map((p) => (
              <option key={p.path}>{p.path}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
