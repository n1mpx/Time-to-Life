import React, { useEffect, useRef, useState } from "react";
import { Leaf, ShieldCheck, Target, Heart, LogIn } from "lucide-react";
import App from "./App";
import { api } from "./api";
export default function Root() {
  const [session, setSession] = useState(null),
    [loading, setLoading] = useState(true),
    [guest, setGuest] = useState(false),
    [mode, setMode] = useState("register"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [sync, setSync] = useState("Сохранено");
  const revision = useRef(0),
    queue = useRef(Promise.resolve()),
    failed = useRef(false),
    last = useRef("");
  function accept(s) {
    revision.current = s.revision;
    last.current = JSON.stringify(s.data);
    failed.current = false;
    queue.current = Promise.resolve();
    setSession(s);
    setGuest(false);
    setError("");
    setSync("Сохранено");
  }
  useEffect(() => {
    let active = true;
    api("/auth/me")
      .then((s) => {
        if (active) accept(s);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  function persist(data) {
    if (failed.current) {
      setSync("Не сохранено");
      return;
    }
    const text = JSON.stringify(data);
    if (text === last.current) return;
    last.current = text;
    setSync("Сохраняем…");
    queue.current = queue.current.then(async () => {
      if (failed.current) return;
      try {
        const result = await api("/data", "PUT", {
          data,
          revision: revision.current,
        });
        revision.current = result.revision;
        setSync("Сохранено");
      } catch (e) {
        failed.current = true;
        setSync("Не сохранено");
        setError(e.message + " Сохраните экспорт, затем обновите страницу.");
      }
    });
  }
  async function logout() {
    setBusy(true);
    await queue.current;
    if (
      failed.current &&
      !confirm(
        "Есть несохранённые изменения. Выйти? Сначала рекомендуем экспортировать данные.",
      )
    ) {
      setBusy(false);
      return;
    }
    try {
      await api("/auth/logout", "POST", {});
      setSession(null);
      setGuest(false);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const f = new FormData(e.currentTarget);
    try {
      accept(await api("/auth/" + mode, "POST", Object.fromEntries(f)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (loading)
    return (
      <div className="loading-screen">
        <Leaf size={40} />
        <p>Открываем твоё пространство…</p>
      </div>
    );
  if (session || guest)
    return (
      <>
        <App
          key={session?.user.id || "guest"}
          initialData={session?.data}
          onPersist={session ? persist : undefined}
          user={session?.user}
          sync={sync}
          onLogout={logout}
          onLogin={() => setGuest(false)}
          onProfile={(user) => setSession((s) => ({ ...s, user }))}
          accountBusy={busy}
        />
        {error && (
          <div className="sync-error" role="alert">
            {error}
            <button onClick={() => setError("")} aria-label="Закрыть ошибку">
              ×
            </button>
          </div>
        )}
      </>
    );
  return (
    <div className="auth-page">
      <section className="auth-story">
        <div className="brand">
          <Leaf /> время жить
        </div>
        <div>
          <span className="eyebrow">МЕСТО ДЛЯ ТВОЕЙ ЖИЗНИ</span>
          <h1>
            Не просто успевать.
            <br />
            Успевать жить.
          </h1>
          <p>
            Соедини повседневные дела с тем, что действительно ценно для тебя.
          </p>
          <div className="auth-orbit">
            <div>
              <Leaf size={50} />
              <span>в своём ритме</span>
            </div>
          </div>
          <div className="auth-features">
            <span>
              <Heart />
              Пойми свои ценности
            </span>
            <span>
              <Target />
              Двигайся к своим целям
            </span>
            <span>
              <ShieldCheck />
              Сохраняй личное пространство
            </span>
          </div>
        </div>
        <small>Маленькие шаги. Большие смыслы.</small>
      </section>
      <section className="auth-form">
        <div className="auth-card">
          <span className="tag">ТВОЁ НОВОЕ НАЧАЛО</span>
          <h2>
            {mode === "register" ? "Давай знакомиться" : "С возвращением"}
          </h2>
          <p className="muted">
            {mode === "register"
              ? "Создай аккаунт и собери важное в одном месте."
              : "Твои планы и ценности ждут тебя."}
          </p>
          <div className="auth-tabs">
            <button
              className={mode === "register" ? "active" : ""}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              Регистрация
            </button>
            <button
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Вход
            </button>
          </div>
          <form onSubmit={submit}>
            {mode === "register" && (
              <label>
                Как тебя зовут?
                <input
                  name="name"
                  autoComplete="given-name"
                  placeholder="Твоё имя"
                  required
                  maxLength={60}
                />
              </label>
            )}
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                placeholder="you@example.com"
              />
            </label>
            <label>
              Пароль
              <input
                name="password"
                type="password"
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                required
                minLength={8}
                maxLength={128}
                placeholder="Не меньше 8 символов"
              />
            </label>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <button disabled={busy} className="primary wide">
              {busy
                ? "Подождите…"
                : mode === "register"
                  ? "Создать аккаунт"
                  : "Войти"}
            </button>
          </form>
          <div className="auth-divider">или познакомься с приложением</div>
          <button
            className="secondary wide"
            onClick={() => {
              setGuest(true);
              setError("");
            }}
          >
            <LogIn size={18} />
            Попробовать без регистрации
          </button>
          <p className="footnote">
            В аккаунте данные сохраняются на сервере приложения. В гостевом
            режиме — только в этом браузере.
          </p>
        </div>
      </section>
    </div>
  );
}
