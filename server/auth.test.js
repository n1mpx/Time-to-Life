import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "./index.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const credentials = {
  name: "Анна",
  email: "anna@example.com",
  password: "long-password-123",
};
async function start(dbPath) {
  const s = createApp({ dbPath });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${s.address().port}`;
  return {
    s,
    async call(path, method = "GET", body, cookie, headers = {}) {
      const res = await fetch(base + "/api" + path, {
        method,
        headers: {
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      return {
        status: res.status,
        data: await res.json(),
        cookie: res.headers.get("set-cookie")?.split(";")[0],
        fullCookie: res.headers.get("set-cookie"),
      };
    },
  };
}
const close = (s) => new Promise((r) => s.close(r));
test("регистрация, вход, изоляция аккаунтов, профиль, выход и защита запросов", async () => {
  const { s, call } = await start();
  try {
    assert.equal((await call("/data", "PUT", { data: {} })).status, 401);
    assert.equal(
      (
        await call("/auth/register", "POST", {
          ...credentials,
          password: "123",
        })
      ).status,
      400,
    );
    const a = await call("/auth/register", "POST", credentials);
    assert.equal(a.status, 200);
    assert.match(a.fullCookie, /HttpOnly/);
    assert.match(a.fullCookie, /SameSite=Lax/);
    assert.equal(a.data.user.password, undefined);
    assert.equal(
      (
        await call("/auth/register", "POST", {
          ...credentials,
          email: "ANNA@example.com",
        })
      ).status,
      409,
    );
    assert.equal(
      (
        await call("/auth/login", "POST", {
          ...credentials,
          password: "wrong-pass",
        })
      ).status,
      401,
    );
    const login = await call("/auth/login", "POST", credentials);
    assert.equal(login.data.user.name, "Анна");
    const b = await call("/auth/register", "POST", {
      ...credentials,
      email: "other@example.com",
    });
    const data = {
      version: 1,
      values: null,
      goals: [{ id: "g", title: "Моя цель", sphere: "health" }],
      tasks: [
        {
          id: "t",
          title: "Личная задача",
          sphere: "health",
          minutes: 30,
          date: "",
          status: "todo",
          priority: "high",
          goalId: "g",
        },
      ],
    };
    assert.equal(
      (await call("/data", "PUT", { data, revision: 0 }, a.cookie)).status,
      200,
    );
    assert.equal(
      (await call("/auth/me", "GET", null, b.cookie)).data.data.tasks.length,
      0,
    );
    assert.equal(
      (await call("/auth/me", "GET", null, login.cookie)).data.data.tasks[0]
        .title,
      "Личная задача",
    );
    assert.equal(
      (await call("/data", "PUT", { data, revision: 0 }, a.cookie)).status,
      409,
    );
    assert.equal(
      (
        await call(
          "/data",
          "PUT",
          {
            data: { ...data, tasks: [{ ...data.tasks[0], priority: "bad" }] },
            revision: 1,
          },
          a.cookie,
        )
      ).status,
      400,
    );
    assert.equal(
      (await call("/profile", "PATCH", { name: "Новое имя" }, a.cookie)).data
        .user.name,
      "Новое имя",
    );
    assert.equal(
      (await call("/profile", "PATCH", { name: " " }, a.cookie)).status,
      400,
    );
    assert.equal(
      (
        await call("/auth/logout", "POST", {}, a.cookie, {
          Origin: "https://evil.example",
        })
      ).status,
      403,
    );
    assert.equal(
      (await call("/auth/logout", "POST", {}, a.cookie)).status,
      200,
    );
    assert.equal((await call("/auth/me", "GET", null, a.cookie)).status, 401);
  } finally {
    await close(s);
  }
});
test("данные и сессия сохраняются после перезапуска сервера", async () => {
  const dir = mkdtempSync(join(tmpdir(), "vz-test-"));
  let server;
  try {
    let app = await start(join(dir, "app.sqlite"));
    server = app.s;
    const a = await app.call("/auth/register", "POST", credentials);
    await close(server);
    server = null;
    app = await start(join(dir, "app.sqlite"));
    server = app.s;
    const me = await app.call("/auth/me", "GET", null, a.cookie);
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, credentials.email);
  } finally {
    if (server) await close(server);
    rmSync(dir, { recursive: true, force: true });
  }
});
test("ограничивает частые попытки входа", async () => {
  const { s, call } = await start();
  try {
    for (let i = 0; i < 30; i++) await call("/auth/login", "POST", {});
    assert.equal((await call("/auth/login", "POST", {})).status, 429);
  } finally {
    await close(s);
  }
});
