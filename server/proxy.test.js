import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer as createVite } from "vite";
import { createApp } from "./index.js";
import config from "../vite.config.js";
test("регистрация и вход через Vite с браузерным Origin", async () => {
  const api = createApp();
  await new Promise((r) => api.listen(0, "127.0.0.1", r));
  const vite = await createVite({
    ...config,
    configFile: false,
    server: {
      ...config.server,
      port: 0,
      host: "127.0.0.1",
      proxy: {
        "/api": {
          ...(typeof config.server.proxy["/api"] === "string"
            ? { changeOrigin: true }
            : config.server.proxy["/api"]),
          target: `http://127.0.0.1:${api.address().port}`,
        },
      },
    },
  });
  try {
    await vite.listen();
    const origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
    async function call(path, body, cookie, source = origin) {
      const res = await fetch(origin + "/api" + path, {
        method: "POST",
        headers: {
          Origin: source,
          "Content-Type": "application/json",
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify(body),
      });
      return {
        status: res.status,
        data: await res.json(),
        cookie: res.headers.get("set-cookie")?.split(";")[0],
      };
    }
    const credentials = {
      name: "Проверка",
      email: "proxy@example.com",
      password: "password-test-123",
    };
    const registration = await call("/auth/register", credentials);
    assert.equal(registration.status, 200, JSON.stringify(registration.data));
    assert.equal(
      (await call("/auth/logout", {}, registration.cookie)).status,
      200,
    );
    const login = await call("/auth/login", credentials);
    assert.equal(login.status, 200, JSON.stringify(login.data));
    const me = await fetch(origin + "/api/auth/me", {
      headers: { Cookie: login.cookie },
    });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).user.email, credentials.email);
    assert.equal(
      (await call("/auth/logout", {}, login.cookie, "https://evil.example"))
        .status,
      403,
    );
  } finally {
    await vite.close();
    await new Promise((r) => api.close(r));
  }
});
