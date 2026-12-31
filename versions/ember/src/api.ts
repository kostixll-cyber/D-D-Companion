import type { Profile } from "./rules";
export class AccessCheckRequired extends Error {
  constructor() {
    super("Чтобы продолжить, подтвердите вход в браузере.");
  }
}
export class SessionUnavailable extends Error {}

// Keep a stalled mobile connection from blocking the next session check.
async function sessionResponse() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("/api/me", {
      cache: "no-store",
      redirect: "manual",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    const type = response.headers.get("content-type") ?? "";
    if (
      response.type === "opaqueredirect" ||
      (response.status >= 300 && response.status < 400)
    )
      throw new AccessCheckRequired();
    if (!type.includes("application/json")) {
      if (response.ok || response.status === 401 || response.status === 403)
        throw new AccessCheckRequired();
      const code = (await response.text()).match(/ERR_NGROK_\d+/)?.[0];
      throw new SessionUnavailable(
        "Сервис доступа не отвечает. Код " + (code ?? response.status) + ".",
      );
    }
    return { response, result: await response.json() };
  } catch (e) {
    if (controller.signal.aborted)
      throw new SessionUnavailable("Сервер не ответил за 12 секунд.");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
export async function api<T = Profile>(
  path: string,
  body?: object,
): Promise<T> {
  if (path === "me" && !body) {
    const { response, result } = await sessionResponse();
    if (!response.ok)
      throw Object.assign(
        new SessionUnavailable(
          result.message || "Ошибка сервера " + response.status,
        ),
        { status: response.status },
      );
    return result;
  }
  const response = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const result = await response.json();
  if (!response.ok)
    throw Object.assign(
      Error(result.message || "Не удалось выполнить команду"),
      { status: response.status },
    );
  return result;
}
