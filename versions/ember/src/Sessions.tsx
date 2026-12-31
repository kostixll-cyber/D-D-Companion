import type { Room } from "./rooms";
import { BookOpen } from "lucide-react";
export function Sessions({
  room,
  send,
}: {
  room: Room;
  send: (action: string, params: Record<string, unknown>) => Promise<void>;
}) {
  const master = room.role === "master";
  const current = room.sessions.find((s) => !s.ended);
  const stamp = (time: string) =>
    new Date(time).toLocaleString("ru", {
      dateStyle: "short",
      timeStyle: "short",
    });
  return (
    <section>
      <h2>
        <BookOpen />
        Сессии
      </h2>
      {current ? (
        <>
          <p>Сессия идёт с {stamp(current.started)}</p>
          {master && (
            <form
              key={current.id}
              onSubmit={(e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                void send("session", {
                  id: current.id,
                  op:
                    (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                      "value",
                    ) || "save",
                  notes: fields.get("notes"),
                  summary: fields.get("summary"),
                });
              }}
            >
              <label>
                Личные заметки мастера
                <textarea
                  rows={5}
                  name="notes"
                  maxLength={3000}
                  defaultValue={current.notes}
                />
              </label>
              <label>
                Итоги для игроков после завершения
                <textarea
                  rows={3}
                  name="summary"
                  maxLength={1000}
                  defaultValue={current.summary}
                />
              </label>
              <button value="save">Сохранить заметки</button>
              <button value="end" className="secondary">
                Завершить сессию
              </button>
            </form>
          )}
        </>
      ) : master ? (
        <button onClick={() => send("session", { op: "begin" })}>
          Начать сессию
        </button>
      ) : (
        <p>Нет текущей сессии</p>
      )}
      {room.sessions
        .filter((s) => s.ended)
        .map((s) => (
          <details key={s.id}>
            <summary>
              {stamp(s.started)} — {stamp(s.ended!)}
            </summary>
            <p style={{ whiteSpace: "pre-wrap" }}>
              {s.summary || "Без итогов"}
            </p>
            {master && s.notes && (
              <p style={{ whiteSpace: "pre-wrap" }}>
                Личные заметки мастера
                <br />
                {s.notes}
              </p>
            )}
          </details>
        ))}
    </section>
  );
}
