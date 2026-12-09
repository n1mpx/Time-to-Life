import React, { useState, useEffect, useRef } from "react";
import {
  Leaf,
  Plus,
  LayoutDashboard,
  CircleDot,
  ListTodo,
  Download,
  Upload,
  X,
  Check,
  Pencil,
  Trash2,
  Target,
  UserRound,
  LogOut,
  LogIn,
} from "lucide-react";
import {
  spheres,
  questions,
  calculateValues,
  loadState,
  validateState,
  distribution,
} from "./model";
import { Goals, Profile, Progress } from "./Features";
const blank = () => ({
  title: "",
  sphere: "health",
  minutes: 30,
  date: "",
  status: "todo",
  priority: "normal",
  goalId: "",
});
const statuses = { todo: "Запланировано", doing: "В процессе", done: "Готово" };
export default function App({
  initialData,
  onPersist,
  user,
  sync,
  onLogout,
  onLogin,
  onProfile,
  accountBusy,
}) {
  const [data, setData] = useState(
      () => initialData || loadState(localStorage),
    ),
    [page, setPage] = useState("overview"),
    [quiz, setQuiz] = useState(false),
    [step, setStep] = useState(0),
    [answers, setAnswers] = useState(Array(12).fill(0)),
    [edit, setEdit] = useState(null),
    [form, setForm] = useState(blank),
    [filter, setFilter] = useState("all"),
    [search, setSearch] = useState(""),
    [message, setMessage] = useState("");
  const file = useRef();
  useEffect(() => {
    if (onPersist) {
      onPersist(data);
      return;
    }
    try {
      localStorage.setItem("vremya-zhit-v1", JSON.stringify(data));
    } catch {
      setMessage("Сохранение недоступно. Экспортируйте резервную копию.");
    }
  }, [data]);
  function start() {
    setQuiz(true);
    setStep(0);
    setAnswers(Array(12).fill(0));
    setPage("values");
  }
  function open(t) {
    setForm(t || blank());
    setEdit(t?.id || "new");
  }
  function save(e) {
    e.preventDefault();
    try {
      const task = {
        ...form,
        title: form.title.trim(),
        minutes: Number(form.minutes),
        id: edit === "new" ? crypto.randomUUID() : edit,
      };
      if (!task.title) return;
      setData(
        validateState({
          ...data,
          tasks:
            edit === "new"
              ? [...data.tasks, task]
              : data.tasks.map((t) => (t.id === edit ? task : t)),
        }),
      );
      setEdit(null);
    } catch {
      setMessage("Проверьте поля задачи");
    }
  }
  function patch(id, values) {
    setData({
      ...data,
      tasks: data.tasks.map((t) => (t.id === id ? { ...t, ...values } : t)),
    });
  }
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "vremya-zhit.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  async function upload(e) {
    try {
      const f = e.target.files[0];
      if (!f) return;
      if (f.size > 5000000) throw Error();
      const next = validateState(JSON.parse(await f.text()));
      if (confirm("Заменить текущие данные из файла?")) {
        setData(next);
        setMessage("Данные импортированы");
      }
    } catch {
      setMessage("Не удалось импортировать. Нужен JSON из приложения.");
    }
    e.target.value = "";
  }
  const visible = data.tasks.filter(
    (t) =>
      (filter === "all" || filter === t.sphere) &&
      t.title.toLowerCase().includes(search.toLowerCase()),
  );
  let angle = 0;
  const gradient = spheres
    .map((s) => {
      const from = angle;
      angle += data.values?.[s.id] || 0;
      return `${s.color} ${from}% ${angle}%`;
    })
    .join(",");
  return (
    <div className="app">
      <aside>
        <div className="brand">
          <span className="brand-mark">
            <Leaf />
          </span>
          <div>
            время жить<small>важное — в каждом дне</small>
          </div>
        </div>
        <div className="nav-caption">МОЁ ПРОСТРАНСТВО</div>
        <nav>
          {[
            ["overview", LayoutDashboard, "Обзор"],
            ["values", CircleDot, "Мои ценности"],
            ["tasks", ListTodo, "Мои задачи"],
            ["goals", Target, "Мои цели"],
            ["profile", UserRound, "Профиль"],
          ].map(([id, Icon, label]) => (
            <button
              key={id}
              className={page === id ? "active" : ""}
              onClick={() => setPage(id)}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>
        <div className="side-note">
          <Leaf />
          <h3>
            Маленькие шаги.
            <br />
            Большие смыслы.
          </h3>
          <p>Освободи время для того, что по-настоящему важно.</p>
        </div>
        <div className="data-actions">
          <button onClick={download}>
            <Download size={16} />
            Экспорт данных
          </button>
          <button onClick={() => file.current.click()}>
            <Upload size={16} />
            Импорт данных
          </button>
          <input
            hidden
            ref={file}
            type="file"
            accept=".json"
            onChange={upload}
          />
        </div>
        <button
          className="account-action"
          disabled={accountBusy}
          onClick={user ? onLogout : onLogin}
        >
          {user ? <LogOut size={17} /> : <LogIn size={17} />}{" "}
          {user ? "Выйти из аккаунта" : "Войти в аккаунт"}
        </button>
      </aside>
      <main>
        <header>
          <span>Осознанное планирование</span>
          <div className="header-account">
            <span className="sync-status">
              {user ? sync : "Гостевой режим"}
            </span>
            <button onClick={() => setPage("profile")}>
              <span className="avatar">
                {(user?.name || "Я").slice(0, 1).toUpperCase()}
              </span>
              <span>{user?.name || "Гость"}</span>
            </button>
          </div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">ТВОЁ ВРЕМЯ. ТВОИ СМЫСЛЫ.</div>
              <h1>
                {page === "overview"
                  ? "Больше жизни в каждом дне"
                  : page === "values"
                    ? "Что для тебя важно?"
                    : page === "goals"
                      ? "Твои цели обретают форму"
                      : page === "profile"
                        ? "Пространство для себя"
                        : "От смысла — к действию"}
              </h1>
              <p>Планируй не больше. Планируй то, что имеет значение.</p>
            </div>
            <button className="primary" onClick={() => open()}>
              <Plus size={18} />
              Новая задача
            </button>
          </div>
          {message && (
            <div role="status" className="notice">
              {message}
              <button
                aria-label="Закрыть уведомление"
                onClick={() => setMessage("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          {page === "goals" && (
            <Goals
              data={data}
              setData={setData}
              onTask={(g) => {
                setForm({ ...blank(), sphere: g.sphere, goalId: g.id });
                setEdit("new");
              }}
            />
          )}
          {page === "profile" && (
            <Profile
              user={user}
              onProfile={onProfile}
              sync={sync}
              onLogin={onLogin}
            />
          )}
          {page === "overview" && (
            <>
              <Progress
                data={data}
                onValues={start}
                onGoals={() => setPage("goals")}
              />
              <section className="hero">
                <div>
                  <span className="pill">ЖИТЬ В СОГЛАСИИ С СОБОЙ</span>
                  <h2>
                    {data.values
                      ? "Твои ценности — твой компас."
                      : "Начни с того, что важно тебе."}
                  </h2>
                  <p>
                    Несколько простых вопросов помогут увидеть твои жизненные
                    приоритеты. Преврати их в реальные дела и найди место для
                    себя.
                  </p>
                  <button
                    className="primary"
                    onClick={data.values ? () => setPage("values") : start}
                  >
                    {data.values
                      ? "Посмотреть мой круг"
                      : "Определить мои ценности"}
                  </button>
                  <small>
                    12 вопросов · около 3 минут · без правильных ответов
                  </small>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <div className="orbit" />
                  <div className="orbit second" />
                  <div className="art-center">
                    <Leaf size={52} />
                  </div>
                  <span className="a1">баланс</span>
                  <span className="a2">смысл</span>
                  <span className="a3">ты</span>
                </div>
              </section>
              <div className="metrics">
                <article>
                  <span>Всего задач</span>
                  <strong>{data.tasks.length}</strong>
                  <small>Шаги к тому, что важно</small>
                </article>
                <article>
                  <span>Завершено</span>
                  <strong>
                    {data.tasks.filter((t) => t.status === "done").length}
                  </strong>
                  <small>Каждый шаг имеет значение</small>
                </article>
                <article>
                  <span>Время на важное</span>
                  <strong>
                    {(
                      data.tasks.reduce((n, t) => n + t.minutes, 0) / 60
                    ).toLocaleString("ru", { maximumFractionDigits: 1 })}{" "}
                    ч
                  </strong>
                  <small>По всем добавленным задачам</small>
                </article>
              </div>
            </>
          )}
          {["overview", "values"].includes(page) && (
            <div className="two-columns">
              <section className="panel">
                <div className="section-title">
                  <h2>Мой круг ценностей</h2>
                  {data.values && (
                    <button className="text-button" onClick={start}>
                      Пройти заново
                    </button>
                  )}
                </div>
                {quiz ? (
                  <div className="quiz">
                    <p>Вопрос {step + 1} из 12</p>
                    <progress value={step} max="12" />
                    <h3>{questions[step].text}</h3>
                    <p>Насколько это похоже на тебя сейчас?</p>
                    <div className="rating">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          className={answers[step] === n ? "selected" : ""}
                          onClick={() =>
                            setAnswers(
                              answers.map((a, i) => (i === step ? n : a)),
                            )
                          }
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <div className="scale">
                      <span>Совсем не похоже</span>
                      <span>Очень похоже</span>
                    </div>
                    <div className="quiz-buttons">
                      <button
                        onClick={() =>
                          step ? setStep(step - 1) : setQuiz(false)
                        }
                      >
                        {step ? "Назад" : "Отмена"}
                      </button>
                      <button
                        className="primary"
                        disabled={!answers[step]}
                        onClick={() => {
                          if (step < 11) setStep(step + 1);
                          else {
                            setData({
                              ...data,
                              values: calculateValues(answers),
                            });
                            setQuiz(false);
                          }
                        }}
                      >
                        {step === 11 ? "Увидеть результат" : "Продолжить"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="wheel-wrap">
                      <div
                        className="wheel"
                        role="img"
                        aria-label={
                          data.values
                            ? "Круг ценностей"
                            : "Круг ценностей пока не определён"
                        }
                        style={
                          data.values
                            ? { background: `conic-gradient(${gradient})` }
                            : {}
                        }
                      >
                        <div>
                          <Leaf />
                          <strong>
                            {data.values ? "Мой ориентир" : "Твой ориентир"}
                          </strong>
                          <small>то, что важно</small>
                        </div>
                      </div>
                    </div>
                    {data.values ? (
                      <div className="legend">
                        {spheres.map((s) => (
                          <div key={s.id}>
                            <i style={{ background: s.color }} />
                            {s.name}
                            <b>{data.values[s.id]}%</b>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="empty compact">
                        <p>У каждого свой круг. Давай найдём твой.</p>
                        <button className="text-button" onClick={start}>
                          Пройти опрос
                        </button>
                      </div>
                    )}
                    <p className="footnote">
                      Опрос для саморефлексии. Доли отражают твои ответы, а не
                      психологический диагноз.
                    </p>
                  </>
                )}
              </section>
              <section className="panel">
                <div className="section-title">
                  <h2>Куда уходит время</h2>
                  <span className="tag">Все задачи</span>
                </div>
                <p className="muted">Есть ли в твоём плане место важному?</p>
                <div className="bars">
                  {distribution(data.tasks).map((s) => (
                    <div className="bar-row" key={s.id}>
                      <div>
                        <span>
                          <i style={{ background: s.color }} />
                          {s.name}
                        </span>
                        <b>{s.minutes} мин</b>
                      </div>
                      <div className="track">
                        <div
                          style={{ width: s.share + "%", background: s.color }}
                        />
                      </div>
                      <small>
                        {data.values ? `Ценность ${data.values[s.id]}% · ` : ""}
                        В плане {s.share}%
                      </small>
                    </div>
                  ))}
                </div>
                {!data.tasks.length && (
                  <p className="hint">
                    Добавь первую задачу — здесь появится распределение времени.
                  </p>
                )}
              </section>
            </div>
          )}
          {["overview", "tasks"].includes(page) && (
            <section className="panel tasks-panel">
              <div className="section-title">
                <h2>Мои ближайшие шаги</h2>
                <span className="tag">{data.tasks.length} задач</span>
              </div>
              <div className="filters">
                <input
                  aria-label="Поиск задач"
                  placeholder="Найти задачу…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <select
                  aria-label="Фильтр по ценности"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="all">Все ценности</option>
                  {spheres.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              {visible.length ? (
                visible.map((t) => {
                  const s = spheres.find((s) => s.id === t.sphere);
                  return (
                    <article
                      key={t.id}
                      className={"task " + (t.status === "done" ? "done" : "")}
                    >
                      <button
                        className="check"
                        aria-label={`Завершить: ${t.title}`}
                        onClick={() =>
                          patch(t.id, {
                            status: t.status === "done" ? "todo" : "done",
                          })
                        }
                      >
                        {t.status === "done" && <Check size={16} />}
                      </button>
                      <div className="task-body">
                        <h3>{t.title}</h3>
                        <div className="task-meta">
                          <span style={{ color: s.color }}>{s.name}</span>
                          <span>{t.minutes} мин</span>
                          <span
                            className={"priority " + (t.priority || "normal")}
                          >
                            {
                              {
                                high: "Высокий приоритет",
                                normal: "Обычный",
                                low: "Без спешки",
                              }[t.priority || "normal"]
                            }
                          </span>
                          {t.goalId && (
                            <span>
                              ◎{" "}
                              {
                                (data.goals || []).find(
                                  (g) => g.id === t.goalId,
                                )?.title
                              }
                            </span>
                          )}
                          <span>
                            {t.date
                              ? new Date(
                                  t.date + "T12:00:00",
                                ).toLocaleDateString("ru")
                              : "Без срока"}
                          </span>
                        </div>
                      </div>
                      <select
                        aria-label={`Статус: ${t.title}`}
                        value={t.status}
                        onChange={(e) =>
                          patch(t.id, { status: e.target.value })
                        }
                      >
                        {Object.entries(statuses).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <button
                        className="icon-button"
                        aria-label={`Изменить: ${t.title}`}
                        onClick={() => open(t)}
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={`Удалить: ${t.title}`}
                        onClick={() => {
                          if (confirm("Удалить задачу?"))
                            setData({
                              ...data,
                              tasks: data.tasks.filter((x) => x.id !== t.id),
                            });
                        }}
                      >
                        <Trash2 size={17} />
                      </button>
                    </article>
                  );
                })
              ) : (
                <div className="empty">
                  <ListTodo size={30} />
                  <h3>
                    {data.tasks.length
                      ? "Ничего не найдено"
                      : "Здесь начинаются перемены"}
                  </h3>
                  <p>
                    Прогулка, звонок близкому, новая глава книги.
                    <br />
                    Начни с одного небольшого дела.
                  </p>
                  <button className="secondary" onClick={() => open()}>
                    Добавить первую задачу
                  </button>
                </div>
              )}
            </section>
          )}
          <footer>
            Время жить <span>Меньше суеты. Больше своего.</span>
            <span>
              {user
                ? "Личное пространство · данные на сервере"
                : "Данные хранятся в этом браузере"}
            </span>
          </footer>
        </div>
      </main>
      {edit && (
        <div
          className="modal-backdrop"
          onKeyDown={(e) => {
            if (e.key === "Escape") setEdit(null);
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-heading"
          >
            <div className="section-title">
              <h2 id="task-heading">
                {edit === "new" ? "Небольшой шаг к важному" : "Изменить задачу"}
              </h2>
              <button
                aria-label="Закрыть"
                className="icon-button"
                onClick={() => setEdit(null)}
              >
                <X />
              </button>
            </div>
            <form onSubmit={save}>
              <label>
                Название задачи
                <input
                  autoFocus
                  required
                  maxLength="200"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </label>
              <label>
                Жизненная ценность
                <select
                  value={form.sphere}
                  onChange={(e) => setForm({ ...form, sphere: e.target.value })}
                >
                  {spheres.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="form-grid">
                <label>
                  Дата
                  <input
                    type="date"
                    min="0001-01-01"
                    max="9999-12-31"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </label>
                <label>
                  Длительность, минут
                  <input
                    required
                    type="number"
                    min="5"
                    max="1440"
                    value={form.minutes}
                    onChange={(e) =>
                      setForm({ ...form, minutes: e.target.value })
                    }
                  />
                </label>
              </div>
              <label>
                Приоритет
                <select
                  value={form.priority || "normal"}
                  onChange={(e) =>
                    setForm({ ...form, priority: e.target.value })
                  }
                >
                  <option value="low">Без спешки</option>
                  <option value="normal">Обычный</option>
                  <option value="high">Высокий</option>
                </select>
              </label>
              <label>
                Связать с целью
                <select
                  value={form.goalId || ""}
                  onChange={(e) => setForm({ ...form, goalId: e.target.value })}
                >
                  <option value="">Без цели</option>
                  {(data.goals || []).map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Статус
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  {Object.entries(statuses).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <div className="quiz-buttons">
                <button type="button" onClick={() => setEdit(null)}>
                  Отмена
                </button>
                <button className="primary">Сохранить задачу</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
