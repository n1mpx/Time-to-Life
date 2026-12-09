import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import Root from "./Root";
const json = (data, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => data,
});
beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());
it("регистрирует пользователя, сохраняет личную задачу и выходит", async () => {
  let saved;
  const account = {
    user: { id: "u", name: "Анна", email: "anna@example.com" },
    data: { version: 1, values: null, tasks: [] },
    revision: 0,
  };
  const fetchMock = vi.fn(async (url, options = {}) => {
    if (url === "/api/auth/me") return json({ error: "Войдите" }, 401);
    if (url === "/api/auth/register") return json(account);
    if (url === "/api/data") {
      saved = JSON.parse(options.body);
      return json({ revision: saved.revision + 1 });
    }
    if (url === "/api/auth/logout") return json({ ok: true });
    throw Error(url);
  });
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<Root />);
  await screen.findByRole("heading", { name: "Давай знакомиться" });
  await user.type(screen.getByLabelText("Как тебя зовут?"), "Анна");
  await user.type(screen.getByLabelText("Email"), "anna@example.com");
  await user.type(screen.getByLabelText("Пароль"), "password123");
  await user.click(screen.getByRole("button", { name: "Создать аккаунт" }));
  await screen.findByRole("heading", { name: "Больше жизни в каждом дне" });
  await user.click(screen.getByRole("button", { name: "Новая задача" }));
  await user.type(screen.getByLabelText("Название задачи"), "Моя задача");
  await user.click(screen.getByRole("button", { name: "Сохранить задачу" }));
  await screen.findByText("Сохранено");
  expect(saved.data.tasks[0].title).toBe("Моя задача");
  expect(localStorage.getItem("vremya-zhit-v1")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Выйти из аккаунта" }));
  await screen.findByRole("heading", { name: "Давай знакомиться" });
  expect(screen.queryByText("Моя задача")).not.toBeInTheDocument();
});
it("показывает ошибку входа и открывает гостевой режим", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => json({ error: "Неверный email или пароль" }, 401)),
  );
  const user = userEvent.setup();
  render(<Root />);
  await screen.findByRole("button", { name: "Вход", exact: true });
  await user.click(screen.getByRole("button", { name: "Вход", exact: true }));
  await user.type(screen.getByLabelText("Email"), "wrong@example.com");
  await user.type(screen.getByLabelText("Пароль"), "password123");
  await user.click(screen.getByRole("button", { name: "Войти", exact: true }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Неверный email или пароль",
  );
  await user.click(
    screen.getByRole("button", { name: "Попробовать без регистрации" }),
  );
  expect(await screen.findByText("Гостевой режим")).toBeInTheDocument();
});
it("сообщает об ошибке автосохранения вместо ложного успеха", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) =>
      url === "/api/auth/me"
        ? json({
            user: { id: "u", name: "Я", email: "a@b.c" },
            data: { version: 1, values: null, tasks: [] },
            revision: 0,
          })
        : json({ error: "Конфликт версий" }, 409),
    ),
  );
  const user = userEvent.setup();
  render(<Root />);
  await screen.findByRole("button", { name: "Новая задача" });
  await user.click(screen.getByRole("button", { name: "Новая задача" }));
  await user.type(screen.getByLabelText("Название задачи"), "Сохранить меня");
  await user.click(screen.getByRole("button", { name: "Сохранить задачу" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Конфликт версий");
  expect(screen.getByText("Не сохранено")).toBeInTheDocument();
  await user.selectOptions(
    screen.getByLabelText("Статус: Сохранить меня"),
    "doing",
  );
  expect(screen.getByText("Не сохранено")).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Сохранить меня" }),
  ).toBeInTheDocument();
});
