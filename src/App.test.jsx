import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, it, expect, vi } from "vitest";
import App from "./App";
beforeEach(() => localStorage.clear());
it("создаёт, распределяет, изменяет и сохраняет задачу после перезагрузки", async () => {
  const user = userEvent.setup();
  const view = render(<App />);
  await user.click(screen.getByRole("button", { name: "Новая задача" }));
  await user.type(screen.getByLabelText("Название задачи"), "Прочитать книгу");
  await user.selectOptions(
    screen.getByLabelText("Жизненная ценность"),
    "growth",
  );
  await user.clear(screen.getByLabelText("Длительность, минут"));
  await user.type(screen.getByLabelText("Длительность, минут"), "60");
  await user.click(screen.getByRole("button", { name: "Сохранить задачу" }));
  expect(
    screen.getByRole("heading", { name: "Прочитать книгу" }),
  ).toBeInTheDocument();
  expect(screen.getAllByText("60 мин")).toHaveLength(2);
  await user.selectOptions(
    screen.getByLabelText("Статус: Прочитать книгу"),
    "doing",
  );
  view.unmount();
  render(<App />);
  expect(screen.getByLabelText("Статус: Прочитать книгу")).toHaveValue("doing");
  await user.click(
    screen.getByRole("button", { name: "Изменить: Прочитать книгу" }),
  );
  await user.clear(screen.getByLabelText("Название задачи"));
  await user.type(screen.getByLabelText("Название задачи"), "Новая глава");
  await user.click(screen.getByRole("button", { name: "Сохранить задачу" }));
  await user.click(
    screen.getByRole("button", { name: "Завершить: Новая глава" }),
  );
  expect(screen.getByLabelText("Статус: Новая глава")).toHaveValue("done");
  await user.selectOptions(
    screen.getByLabelText("Фильтр по ценности"),
    "health",
  );
  expect(
    screen.queryByRole("heading", { name: "Новая глава" }),
  ).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText("Фильтр по ценности"), "all");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await user.click(
    screen.getByRole("button", { name: "Удалить: Новая глава" }),
  );
  expect(
    screen.queryByRole("heading", { name: "Новая глава" }),
  ).not.toBeInTheDocument();
  vi.restoreAllMocks();
});
it("проводит опрос и сохраняет рассчитанный круг", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(
    screen.getByRole("button", { name: "Определить мои ценности" }),
  );
  expect(screen.getByRole("button", { name: "Продолжить" })).toBeDisabled();
  for (let i = 0; i < 12; i++) {
    await user.click(
      screen.getByRole("button", { name: i < 2 ? "5" : "1", exact: true }),
    );
    await user.click(
      screen.getByRole("button", {
        name: i === 11 ? "Увидеть результат" : "Продолжить",
      }),
    );
  }
  expect(screen.getByText("50%")).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("vremya-zhit-v1")).values.health).toBe(
    50,
  );
});

it("создаёт цель, привязывает шаг и обновляет её прогресс", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Мои цели" }));
  await user.click(screen.getByRole("button", { name: "Новая цель" }));
  await user.type(screen.getByLabelText("Название цели"), "Стать энергичнее");
  await user.selectOptions(screen.getByLabelText("Ценность цели"), "health");
  await user.click(screen.getByRole("button", { name: "Сохранить цель" }));
  await user.click(screen.getByRole("button", { name: "Добавить шаг" }));
  expect(screen.getByLabelText("Жизненная ценность")).toHaveValue("health");
  await user.type(screen.getByLabelText("Название задачи"), "Зарядка");
  await user.selectOptions(screen.getByLabelText("Приоритет"), "high");
  await user.click(screen.getByRole("button", { name: "Сохранить задачу" }));
  await user.click(screen.getByRole("button", { name: "Мои задачи" }));
  await user.click(screen.getByRole("button", { name: "Завершить: Зарядка" }));
  await user.click(screen.getByRole("button", { name: "Мои цели" }));
  expect(screen.getByText("100%")).toBeInTheDocument();
  const saved = JSON.parse(localStorage.getItem("vremya-zhit-v1"));
  expect(saved.tasks[0].goalId).toBe(saved.goals[0].id);
  expect(saved.tasks[0].priority).toBe("high");
});
