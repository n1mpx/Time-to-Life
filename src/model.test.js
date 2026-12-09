import { describe, it, expect } from "vitest";
import {
  calculateValues,
  validateState,
  loadState,
  distribution,
  emptyState,
} from "./model";
describe("Круг ценностей", () => {
  it("распределяет ровно 100% и выделяет приоритет", () => {
    const v = calculateValues([5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(Object.values(v).reduce((a, b) => a + b, 0)).toBe(100);
    expect(v.health).toBe(50);
    expect(v.family).toBe(10);
  });
  it("корректно округляет равные ответы", () => {
    expect(
      Object.values(calculateValues(Array(12).fill(3))).reduce(
        (a, b) => a + b,
        0,
      ),
    ).toBe(100);
  });
  it("не принимает незавершённый опрос", () => {
    expect(() => calculateValues([1])).toThrow();
    expect(() => calculateValues(Array(12).fill(0))).toThrow();
  });
});
const task = {
  id: "a",
  title: "Прогулка",
  sphere: "health",
  minutes: 30,
  date: "2026-12-10",
  status: "todo",
};
describe("Данные", () => {
  it("проверяет экспортируемый формат", () => {
    expect(
      validateState({ ...emptyState(), tasks: [task] }).tasks,
    ).toHaveLength(1);
  });
  it.each([
    { ...task, minutes: -5 },
    { ...task, date: "2026-02-31" },
    { ...task, sphere: "unknown" },
    { ...task, status: "wrong" },
    { ...task, title: " " },
  ])("отклоняет повреждённую задачу %j", (bad) => {
    expect(() => validateState({ ...emptyState(), tasks: [bad] })).toThrow();
  });
  it("не принимает повторяющиеся id и некорректные ценности", () => {
    expect(() =>
      validateState({ ...emptyState(), tasks: [task, task] }),
    ).toThrow();
    expect(() =>
      validateState({ ...emptyState(), values: { health: 100 } }),
    ).toThrow();
  });
  it("восстанавливается после повреждённого хранилища", () => {
    expect(loadState({ getItem: () => "{broken" })).toEqual(emptyState());
  });
  it("считает минуты и доли, включая пустой план", () => {
    expect(distribution([])[0].share).toBe(0);
    const stats = distribution([
      task,
      { ...task, id: "b", sphere: "family", minutes: 90 },
    ]);
    expect(stats[0].share).toBe(25);
    expect(stats[1].minutes).toBe(90);
  });
});
