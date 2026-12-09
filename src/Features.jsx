import React, { useState } from "react";
import { Target, Plus, Trash2, Sparkles, Flag } from "lucide-react";
import { spheres } from "./model";
import { api } from "./api";
export function Goals({ data, setData, onTask }) {
  const [adding, setAdding] = useState(false),
    [title, setTitle] = useState(""),
    [sphere, setSphere] = useState("growth");
  return (
    <section className="goals-section">
      <div className="section-title">
        <div>
          <h2>Большие смыслы, маленькие шаги</h2>
          <p className="muted">
            Свяжи задачи с целью и наблюдай, как продвигаешься.
          </p>
        </div>
        <button className="primary" onClick={() => setAdding(!adding)}>
          <Plus size={18} />
          Новая цель
        </button>
      </div>
      {adding && (
        <form
          className="goal-form panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            setData({
              ...data,
              goals: [
                ...(data.goals || []),
                { id: crypto.randomUUID(), title: title.trim(), sphere },
              ],
            });
            setTitle("");
            setAdding(false);
          }}
        >
          <label>
            Название цели
            <input
              autoFocus
              required
              maxLength={200}
              placeholder="Например, вернуть энергию и хорошее самочувствие"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Ценность цели
            <select value={sphere} onChange={(e) => setSphere(e.target.value)}>
              {spheres.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <button className="primary">Сохранить цель</button>
        </form>
      )}
      <div className="goal-grid">
        {(data.goals || []).map((g) => {
          const tasks = data.tasks.filter((t) => t.goalId === g.id),
            done = tasks.filter((t) => t.status === "done").length,
            s = spheres.find((s) => s.id === g.sphere),
            progress = tasks.length
              ? Math.round((done / tasks.length) * 100)
              : 0;
          return (
            <article className="panel goal-card" key={g.id}>
              <div className="section-title">
                <span className="goal-symbol" style={{ color: s.color }}>
                  <Target />
                </span>
                <button
                  aria-label={`Удалить цель: ${g.title}`}
                  className="icon-button"
                  onClick={() => {
                    if (confirm("Удалить цель? Связанные задачи останутся."))
                      setData({
                        ...data,
                        goals: data.goals.filter((x) => x.id !== g.id),
                        tasks: data.tasks.map((t) =>
                          t.goalId === g.id ? { ...t, goalId: "" } : t,
                        ),
                      });
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </div>
              <span className="goal-sphere" style={{ color: s.color }}>
                {s.name}
              </span>
              <h3>{g.title}</h3>
              <div className="section-title">
                <span className="muted">
                  {done} из {tasks.length} шагов
                </span>
                <b>{progress}%</b>
              </div>
              <div className="track">
                <div style={{ width: progress + "%", background: s.color }} />
              </div>
              <button className="text-button" onClick={() => onTask(g)}>
                <Plus size={16} />
                Добавить шаг
              </button>
            </article>
          );
        })}
      </div>
      {!data.goals?.length && (
        <div className="panel empty">
          <Target size={38} />
          <h3>Чего ты хочешь для себя?</h3>
          <p>Добавь цель и разбей её на посильные действия.</p>
          <button className="secondary" onClick={() => setAdding(true)}>
            Создать первую цель
          </button>
        </div>
      )}
    </section>
  );
}
export function Profile({ user, onProfile, sync, onLogin }) {
  const [name, setName] = useState(user?.name || ""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <div className="two-columns">
      <section className="panel">
        <h2>Мой профиль</h2>
        <div className="profile-avatar">
          {(user?.name || "Г").slice(0, 1).toUpperCase()}
        </div>
        {user ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const r = await api("/profile", "PATCH", { name });
                onProfile(r.user);
                setMessage("Имя сохранено");
              } catch (e) {
                setMessage(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Имя
              <input
                required
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Email
              <input value={user.email} readOnly />
            </label>
            <button className="primary" disabled={busy}>
              Сохранить профиль
            </button>
            {message && <p role="status">{message}</p>}
          </form>
        ) : (
          <>
            <h3>Ты в гостевом режиме</h3>
            <p className="muted">
              Создай аккаунт, чтобы сохранять планы на сервере. Гостевые данные
              можно перенести через экспорт и импорт.
            </p>
            <button className="primary" onClick={onLogin}>
              Войти или зарегистрироваться
            </button>
          </>
        )}
      </section>
      <section className="panel">
        <span className="goal-symbol">
          <Sparkles />
        </span>
        <h2>Твоё личное пространство</h2>
        <p>
          Здесь можно остановиться, выбрать важное и двигаться в своём темпе.
        </p>
        <div className="profile-fact">
          <span>Хранение данных</span>
          <b>{user ? "Сервер приложения" : "Этот браузер"}</b>
        </div>
        <div className="profile-fact">
          <span>Состояние</span>
          <b>{user ? sync : "Гостевой режим"}</b>
        </div>
        <p className="footnote">
          Экспорт в боковом меню создаёт резервную копию ценностей, целей и
          задач. Пароль в экспорт не включается.
        </p>
      </section>
    </div>
  );
}
export function Progress({ data, onValues, onGoals }) {
  const completed = data.tasks.filter((t) => t.status === "done").length,
    percent = data.tasks.length
      ? Math.round((completed / data.tasks.length) * 100)
      : 0;
  const top =
    data.values &&
    spheres.reduce((a, b) => (data.values[a.id] >= data.values[b.id] ? a : b));
  return (
    <section className="progress-banner">
      <div
        className="progress-ring"
        style={{ background: `conic-gradient(#4e8167 ${percent}%,#e0e9e1 0)` }}
      >
        <span>{percent}%</span>
      </div>
      <div>
        <h2>
          {completed ? "Ты уже движешься вперёд" : "У каждого дня есть смысл"}
        </h2>
        <p>
          {completed
            ? `Завершено ${completed} из ${data.tasks.length} задач. Заметь свой прогресс.`
            : "Выбери одно небольшое действие. Этого достаточно, чтобы начать."}
        </p>
      </div>
      <div className="focus-value">
        <Flag size={18} />
        <span>
          {top ? `Твой ориентир: ${top.name}` : "Начни со своих ценностей"}
        </span>
        <button className="text-button" onClick={top ? onGoals : onValues}>
          {top ? "К моим целям" : "Определить ценности"}
        </button>
      </div>
    </section>
  );
}
