import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { validateState, emptyState } from "../src/model.js";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const fail = (status, message) => Object.assign(new Error(message), { status });
export function createApp({ dbPath = ":memory:", secure = false } = {}) {
  if (dbPath !== ":memory:")
    mkdirSync(dirname(resolve(dbPath)), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,data TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);`);
  const attempts = new Map();
  const cookie = (token) =>
    `vz_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure ? "; Secure" : ""}`;
  const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name });
  const server = createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    const send = (status, body) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(body));
    };
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      if (!path.startsWith("/api/")) {
        if (!["GET", "HEAD"].includes(req.method))
          throw fail(405, "Метод не поддерживается");
        const dist = resolve(root, "dist");
        let target = resolve(dist, "." + decodeURIComponent(path));
        if (target !== dist && !target.startsWith(dist + sep))
          throw fail(404, "Не найдено");
        if (path === "/") target = resolve(dist, "index.html");
        if (!existsSync(target))
          throw fail(404, "Страница не найдена. Выполните npm run build.");
        const types = {
          ".html": "text/html; charset=utf-8",
          ".js": "text/javascript; charset=utf-8",
          ".css": "text/css; charset=utf-8",
          ".svg": "image/svg+xml",
          ".png": "image/png",
        };
        res.writeHead(200, {
          "Content-Type": types[extname(target)] || "application/octet-stream",
        });
        res.end(req.method === "HEAD" ? undefined : readFileSync(target));
        return;
      }
      if (!["GET", "HEAD"].includes(req.method)) {
        const origin = req.headers.origin;
        if (origin && new URL(origin).host !== req.headers.host)
          throw fail(403, "Недопустимый источник запроса");
        if (!req.headers["content-type"]?.startsWith("application/json"))
          throw fail(415, "Ожидается JSON");
      }
      let body = {};
      if (["POST", "PUT", "PATCH"].includes(req.method)) {
        let size = 0;
        const chunks = [];
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 2000000) throw fail(413, "Слишком большой запрос");
          chunks.push(chunk);
        }
        try {
          body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
        } catch {
          throw fail(400, "Некорректный JSON");
        }
      }
      const token = req.headers.cookie
        ?.split(";")
        .map((x) => x.trim())
        .find((x) => x.startsWith("vz_session="))
        ?.slice(11);
      const user = token
        ? db
            .prepare(
              "SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE token=? AND expires>?",
            )
            .get(hash(token), Date.now())
        : null;
      if (path === "/api/auth/register" || path === "/api/auth/login") {
        if (req.method !== "POST") throw fail(405, "Метод не поддерживается");
        const key = req.socket.remoteAddress,
          now = Date.now();
        if (attempts.size > 1000)
          for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
        let rate = attempts.get(key);
        if (!rate || rate.until < now) {
          rate = { count: 0, until: now + 600000 };
          attempts.set(key, rate);
        }
        if (++rate.count > 30)
          throw fail(429, "Слишком много попыток. Попробуйте через 10 минут.");
        const email =
          typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        const password = body.password;
        if (
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          email.length > 254 ||
          typeof password !== "string" ||
          password.length < 8 ||
          password.length > 128
        )
          throw fail(400, "Укажите email и пароль от 8 до 128 символов");
        let account = db
          .prepare("SELECT * FROM users WHERE email=?")
          .get(email);
        if (path.endsWith("register")) {
          const name = typeof body.name === "string" ? body.name.trim() : "";
          if (!name || name.length > 60)
            throw fail(400, "Имя должно содержать от 1 до 60 символов");
          if (account) throw fail(409, "Этот email уже зарегистрирован");
          const salt = randomBytes(16).toString("hex");
          const passwordHash = scryptSync(password, salt, 64).toString("hex");
          const id = randomUUID();
          db.prepare(
            "INSERT INTO users(id,email,name,password,data) VALUES(?,?,?,?,?)",
          ).run(
            id,
            email,
            name,
            `${salt}:${passwordHash}`,
            JSON.stringify(emptyState()),
          );
          account = db.prepare("SELECT * FROM users WHERE id=?").get(id);
        } else {
          const [salt, expected] = (
            account?.password ||
            "00000000000000000000000000000000:" + "0".repeat(128)
          ).split(":");
          const actual = scryptSync(password, salt, 64);
          if (
            !timingSafeEqual(actual, Buffer.from(expected, "hex")) ||
            !account
          )
            throw fail(401, "Неверный email или пароль");
        }
        db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
        const session = randomBytes(32).toString("hex");
        db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
          hash(session),
          account.id,
          Date.now() + 604800000,
        );
        res.setHeader("Set-Cookie", cookie(session));
        send(200, {
          user: publicUser(account),
          data: JSON.parse(account.data),
          revision: account.revision,
        });
        return;
      }
      if (!user) throw fail(401, "Войдите в аккаунт");
      if (path === "/api/auth/me" && req.method === "GET") {
        send(200, {
          user: publicUser(user),
          data: JSON.parse(user.data),
          revision: user.revision,
        });
        return;
      }
      if (path === "/api/auth/logout" && req.method === "POST") {
        db.prepare("DELETE FROM sessions WHERE token=?").run(hash(token));
        res.setHeader(
          "Set-Cookie",
          "vz_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0" +
            (secure ? "; Secure" : ""),
        );
        send(200, { ok: true });
        return;
      }
      if (path === "/api/profile" && req.method === "PATCH") {
        const name = typeof body.name === "string" ? body.name.trim() : "";
        if (!name || name.length > 60)
          throw fail(400, "Имя должно содержать от 1 до 60 символов");
        db.prepare("UPDATE users SET name=? WHERE id=?").run(name, user.id);
        send(200, { user: { ...publicUser(user), name } });
        return;
      }
      if (path === "/api/data" && req.method === "PUT") {
        let data;
        try {
          data = validateState(body.data);
        } catch (e) {
          throw fail(400, e.message);
        }
        if (!Number.isInteger(body.revision))
          throw fail(400, "Не указана версия данных");
        const result = db
          .prepare(
            "UPDATE users SET data=?,revision=revision+1 WHERE id=? AND revision=?",
          )
          .run(JSON.stringify(data), user.id, body.revision);
        if (!result.changes)
          throw fail(
            409,
            "Данные изменились в другой вкладке. Экспортируйте текущие данные и обновите страницу.",
          );
        send(200, { revision: body.revision + 1 });
        return;
      }
      throw fail(404, "Не найдено");
    } catch (e) {
      if (!res.headersSent)
        send(e.status || 500, {
          error: e.status ? e.message : "Ошибка сервера",
        });
      else res.end();
    }
  });
  server.on("close", () => db.close());
  return server;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const port = Number(process.env.PORT || 3001);
  createApp({
    dbPath: process.env.DB_PATH || resolve(root, "data/app.sqlite"),
    secure: process.env.COOKIE_SECURE === "true",
  }).listen(port, process.env.HOST || "127.0.0.1", () =>
    console.log(`Время жить: http://localhost:${port}`),
  );
}
