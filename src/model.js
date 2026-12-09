export const spheres = [
  {
    id: "health",
    name: "Здоровье",
    color: "#397b65",
    icon: "♡",
    questions: [
      "Мне важно заботиться о теле и чувствовать себя энергично.",
      "Я готов выделять время на сон, движение и восстановление.",
    ],
  },
  {
    id: "family",
    name: "Близкие",
    color: "#d99a66",
    icon: "☀",
    questions: [
      "Отношения с семьёй и друзьями наполняют мою жизнь смыслом.",
      "Я хочу чаще проводить время с близкими без отвлечений.",
    ],
  },
  {
    id: "growth",
    name: "Развитие",
    color: "#8b83b4",
    icon: "✧",
    questions: [
      "Мне важно узнавать новое и расширять свои возможности.",
      "Даже без внешней награды я готов учиться и исследовать.",
    ],
  },
  {
    id: "work",
    name: "Дело и карьера",
    color: "#648ca9",
    icon: "◇",
    questions: [
      "Мне важно создавать полезный результат в работе или учёбе.",
      "Профессиональное мастерство и значимые проекты для меня ценны.",
    ],
  },
  {
    id: "freedom",
    name: "Свобода",
    color: "#c6a54e",
    icon: "☁",
    questions: [
      "Мне важно самостоятельно выбирать, как жить и распоряжаться временем.",
      "Я хочу оставлять пространство для новых впечатлений и спонтанности.",
    ],
  },
  {
    id: "rest",
    name: "Отдых и радость",
    color: "#ca8298",
    icon: "❀",
    questions: [
      "Мне важно получать удовольствие от простых вещей и увлечений.",
      "Время без обязанностей помогает мне чувствовать полноту жизни.",
    ],
  },
];
export const questions = spheres.flatMap((s) =>
  s.questions.map((text) => ({ sphere: s.id, text })),
);
export function calculateValues(answers) {
  if (
    answers.length !== questions.length ||
    answers.some((n) => !Number.isInteger(n) || n < 1 || n > 5)
  )
    throw new Error("Ответьте на все вопросы");
  const scores = spheres.map((s) =>
    questions.reduce(
      (sum, q, i) => sum + (q.sphere === s.id ? answers[i] : 0),
      0,
    ),
  );
  const total = scores.reduce((a, b) => a + b, 0);
  const raw = scores.map((n) => (n / total) * 100),
    result = raw.map(Math.floor);
  [...raw.keys()]
    .sort((a, b) => raw[b] - result[b] - (raw[a] - result[a]) || a - b)
    .slice(0, 100 - result.reduce((a, b) => a + b, 0))
    .forEach((i) => result[i]++);
  return Object.fromEntries(spheres.map((s, i) => [s.id, result[i]]));
}
export const emptyState = () => ({ version: 1, values: null, tasks: [] });
export function validateState(data) {
  if (
    !data ||
    data.version !== 1 ||
    !Array.isArray(data.tasks) ||
    data.tasks.length > 10000
  )
    throw new Error("Неверный формат файла");
  if (
    data.values !== null &&
    (!data.values ||
      spheres.some(
        (s) =>
          !Number.isInteger(data.values[s.id]) ||
          data.values[s.id] < 0 ||
          data.values[s.id] > 100,
      ) ||
      spheres.reduce((n, s) => n + data.values[s.id], 0) !== 100)
  )
    throw new Error("Неверные ценности");
  const ids = new Set();
  for (const t of data.tasks) {
    if (
      !t ||
      typeof t.id !== "string" ||
      ids.has(t.id) ||
      typeof t.title !== "string" ||
      !t.title.trim() ||
      t.title.length > 200 ||
      !spheres.some((s) => s.id === t.sphere) ||
      !["todo", "doing", "done"].includes(t.status) ||
      !Number.isInteger(t.minutes) ||
      t.minutes < 5 ||
      t.minutes > 1440 ||
      typeof t.date !== "string" ||
      (t.date !== "" &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(t.date) ||
          Number.isNaN(Date.parse(t.date)) ||
          new Date(t.date).toISOString().slice(0, 10) !== t.date))
    )
      throw new Error("Неверная задача");
    ids.add(t.id);
  }
  const goals = data.goals || [];
  if (
    !Array.isArray(goals) ||
    goals.length > 1000 ||
    new Set(goals.map((g) => g.id)).size !== goals.length ||
    goals.some(
      (g) =>
        !g ||
        typeof g.id !== "string" ||
        !g.id ||
        typeof g.title !== "string" ||
        !g.title.trim() ||
        g.title.length > 200 ||
        !spheres.some((s) => s.id === g.sphere),
    )
  )
    throw new Error("Неверные цели");
  for (const t of data.tasks)
    if (
      (t.priority && !["low", "normal", "high"].includes(t.priority)) ||
      (t.goalId && !goals.some((g) => g.id === t.goalId))
    )
      throw new Error("Неверный приоритет или цель");
  return {
    version: 1,
    goals: goals.map((g) => ({
      id: g.id,
      title: g.title.trim(),
      sphere: g.sphere,
    })),
    values: data.values,
    tasks: data.tasks.map((t) => ({
      id: t.id,
      title: t.title.trim(),
      sphere: t.sphere,
      status: t.status,
      minutes: t.minutes,
      date: t.date,
      priority: t.priority || "normal",
      goalId: t.goalId || "",
    })),
  };
}
export function loadState(storage) {
  try {
    const raw = storage.getItem("vremya-zhit-v1");
    return raw ? validateState(JSON.parse(raw)) : emptyState();
  } catch {
    return emptyState();
  }
}
export function distribution(tasks) {
  const total = tasks.reduce((sum, t) => sum + t.minutes, 0);
  return spheres.map((s) => ({
    ...s,
    minutes: tasks
      .filter((t) => t.sphere === s.id)
      .reduce((sum, t) => sum + t.minutes, 0),
    share: total
      ? Math.round(
          (tasks
            .filter((t) => t.sphere === s.id)
            .reduce((sum, t) => sum + t.minutes, 0) /
            total) *
            100,
        )
      : 0,
  }));
}
