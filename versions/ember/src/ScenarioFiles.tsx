import { visit, printParseErrorCode } from "jsonc-parser";
import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { api } from "./api";
import type { Room } from "./rooms";

function parse(text: string) {
  if (!text.trim()) throw Error("Файл пуст. Выберите JSON сценария.");
  const hints: Record<string, string> = {
    PropertyNameExpected:
      "Ожидается имя поля в двойных кавычках. Проверьте лишнюю запятую.",
    ValueExpected: "Пропущено значение или стоит лишняя запятая.",
    ColonExpected: "После имени поля нужно двоеточие.",
    CommaExpected: "Между значениями нужна запятая.",
    CloseBraceExpected: "Не хватает закрывающей фигурной скобки.",
    CloseBracketExpected: "Не хватает закрывающей квадратной скобки.",
    EndOfFileExpected: "Лишний текст после конца сценария.",
    InvalidCommentToken: "Уберите комментарий из JSON.",
    UnexpectedEndOfString: "Строка не закрыта двойной кавычкой.",
    InvalidNumberFormat: "Проверьте число. Дробная часть отделяется точкой.",
    InvalidEscapeCharacter: "Проверьте символ после обратной косой черты.",
  };
  const stack: Set<string>[] = [];
  const invalid = (line: number, col: number, hint: string) => {
    throw Error(
      "Ошибка JSON · строка " +
        (line + 1) +
        ", столбец " +
        (col + 1) +
        ". " +
        hint,
    );
  };
  try {
    visit(
      text,
      {
        onObjectBegin() {
          stack.push(new Set());
        },
        onObjectEnd() {
          stack.pop();
        },
        onObjectProperty(key, _offset, _length, line, col) {
          const keys = stack.at(-1)!;
          if (keys.has(key))
            invalid(line, col, "Поле «" + key.slice(0, 100) + "» повторяется.");
          if (["__proto__", "constructor"].includes(key))
            invalid(line, col, "Недопустимое имя поля.");
          keys.add(key);
        },
        onError(code, _offset, _length, line, col) {
          invalid(
            line,
            col,
            hints[printParseErrorCode(code)] ??
              "Проверьте символ, кавычки и скобки.",
          );
        },
      },
      { disallowComments: true, allowTrailingComma: false },
    );
    return JSON.parse(text);
  } catch (e) {
    if (e instanceof RangeError)
      throw Error("Слишком много уровней вложенности JSON.");
    if (e instanceof SyntaxError)
      throw Error("Не удалось прочитать JSON. Проверьте символы и кавычки.");
    throw e;
  }
}

export function ScenarioFiles({
  room,
  refresh,
}: {
  room: Room;
  refresh: () => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [status, show] = useState("");
  async function run(file?: File) {
    wait(true);
    fail("");
    show("");
    try {
      const roomId = room.id;
      if (!file) {
        const data = await api("rooms", { action: "exportScenario", roomId });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = room.name.replace(/[^\p{L}\p{N} _-]/gu, "_") + ".json";
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        return;
      }
      if (file.size > 16 * 1024 * 1024)
        throw Error("Файл больше 16 МБ. Уменьшите размер иконок в наборах.");
      const scenario = parse(await file.text());
      if (
        !Array.isArray(scenario?.events) ||
        !Array.isArray(scenario?.locations)
      )
        throw Error(
          "Нужен JSON сценария с массивами events (события) и locations (локации).",
        );
      if (
        !window.confirm(
          "Заменить сценарий комнаты «" +
            room.name +
            "» файлом «" +
            file.name +
            "»?\nЛокаций — " +
            scenario.locations.length +
            ", событий — " +
            scenario.events.length +
            ".\n\nТекущие события, бои, локации и история их прохождения будут удалены. Герои останутся вне локаций со своим здоровьем и инвентарём. Отменить замену нельзя.",
        )
      )
        return;
      const result = await api<{ restored: number }>("rooms", {
        action: "importScenario",
        roomId,
        scenario,
      });
      show(
        "Сценарий загружен. Событий — " +
          scenario.events.length +
          ", локаций — " +
          scenario.locations.length +
          "." +
          (result.restored
            ? " В новый набор восстановлено элементов — " +
              result.restored +
              "."
            : ""),
      );
      await refresh();
    } catch (e) {
      const err = e as Error & { status?: number };
      fail(
        err instanceof SyntaxError || err.status === 413
          ? "Сервер не принял файл. Проверьте размер JSON и подключение."
          : err instanceof TypeError
            ? "Связь прервалась. Обновите комнату и проверьте сценарий."
            : err.message,
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="scenarioFiles">
      <div className="createPair">
        <button disabled={busy} onClick={() => void run()}>
          <Download />
          Экспорт JSON
        </button>
        <button disabled={busy} onClick={() => input.current?.click()}>
          <Upload />
          Импорт JSON
        </button>
      </div>
      <input
        hidden
        ref={input}
        aria-label="Файл сценария"
        type="file"
        accept=".json,application/json"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void run(f);
        }}
      />
      {error && <p role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
    </div>
  );
}
