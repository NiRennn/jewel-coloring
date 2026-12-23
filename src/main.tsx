import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  HashRouter,
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
  useParams,
  Navigate,
} from "react-router-dom";
import { Provider } from "react-redux";
import { gsap } from "gsap";
import "@fontsource-variable/nunito";
import { store, useProgress, toggle } from "./store";
import { brand, t, levels, today, provider, Logo } from "./config";
import { init, telegram, feedback } from "./telegram";
import { Preview } from "./tiles";
import { Back, Result } from "./ui";
import s from "./style.module.scss";
const Game = lazy(() =>
  import("./Game").then((m) => ({ default: m.GamePage })),
);
const Editor = import.meta.env.DEV ? lazy(() => import("./Editor")) : null;
const {
  Settings,
  Play,
  CalendarDays,
  LayoutGrid,
  Images,
  ChevronRight,
  Lock,
  Check,
  Volume2,
  Vibrate,
} = brand.icons;
const { campaign } = brand;
function Home({ date }: { date: string }) {
  const p = useProgress((p) => p.current),
    a = levels[p] || levels[0],
    dailyDone = useProgress((p) => p.daily === "day" + date);
  return (
    <section className={s.home}>
      <header>
        <div className={s.logo}>
          {Logo ? (
            <Logo />
          ) : brand.logo ? (
            <img src={brand.logo} alt="" />
          ) : (
            <i>
              <b />
              <b />
              <b />
              <b />
            </i>
          )}
          {brand.name}
        </div>
        <Link to="/settings" aria-label={t.settings}>
          <Settings />
        </Link>
      </header>
      <div className={s.hero}>
        <i />
        <i />
        <i />
        <i />
        <Preview art={a} />
      </div>
      <div className={s.menu}>
        <Link className={s.primary} to={"/play/" + p}>
          <Play fill="currentColor" />
          <div>
            {t.play}
            <small>
              {t.level} {p + 1} · {a.name}
            </small>
          </div>
        </Link>
        {campaign.dailyEnabled && (
          <Link className={s.daily} to="/daily">
            <CalendarDays />
            {t.daily}
            {dailyDone ? <Check /> : <ChevronRight />}
          </Link>
        )}
        <div className={s.actions}>
          <Link to="/levels">
            <LayoutGrid />
            {t.levels}
          </Link>
          {campaign.collectionsEnabled && (
            <Link to="/collection">
              <Images />
              {t.collection}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
function Gallery({ collection = false }) {
  const p = useProgress((p) => (collection ? p.unlocked : p.completed));
  const sections = collection
    ? brand.collections
    : t.difficulty.map((name, k) => ({
        name,
        ids: levels.flatMap((l, i) =>
          (Math.max(l.w, l.target.length / l.w) <= 12
            ? 0
            : Math.max(l.w, l.target.length / l.w) <= 20
              ? 1
              : 2) === k
            ? [i]
            : [],
        ),
      }));
  return (
    <>
      <header>
        <Back />
        {collection ? t.collection : t.levels}
        <b>
          {p.length}/{levels.length}
        </b>
      </header>
      {sections.map(({ name, ids }) => (
        <section key={name}>
          <h3>
            {name}
            <small>
              {ids.filter((i) => p.includes(i)).length} / {ids.length}
            </small>
          </h3>
          <div className={s.grid}>
            {ids.map((i) =>
              collection && !p.includes(i) ? (
                <div key={i}>
                  <Lock />
                  {levels[i].name}
                </div>
              ) : (
                <Link key={i} to={(collection ? "/view/" : "/play/") + i}>
                  <Preview art={levels[i]} />
                  {collection ? levels[i].name : t.level + " " + (i + 1)}
                  {p.includes(i) && <Check size={18} />}
                </Link>
              ),
            )}
          </div>
        </section>
      ))}
    </>
  );
}
function PlayPage({ view = false }) {
  const i = Number(useParams().index),
    l = levels[i],
    open = useProgress((p) => p.unlocked.includes(i));
  if (!l || (view && !open)) return <Navigate to="/" />;
  return view ? (
    <Result exit="/collection" l={l} />
  ) : (
    <Game l={l} id={String(i)} index={i} />
  );
}
function Daily({ date }: { date: string }) {
  const [data, set] = useState<Awaited<ReturnType<typeof provider.load>>>();
  useEffect(() => {
    provider.load(date).then(set);
  }, [date]);
  return data ? (
    <Game id={"day" + date} index={data.index} l={data.level} />
  ) : null;
}
function SettingsPage() {
  const sound = useProgress((p) => p.sound),
    vibration = useProgress((p) => p.vibration);
  return (
    <>
      <header>
        <Back />
        {t.settings}
        <i />
      </header>
      {(["sound", "vibration"] as const).map((k) => (
        <button
          key={k}
          className={s.option}
          role="switch"
          aria-checked={k === "sound" ? sound : vibration}
          onClick={() => {
            store.dispatch(toggle(k));
            feedback();
          }}
        >
          {k === "sound" ? <Volume2 /> : <Vibrate />}
          {t[k]}
          <i />
        </button>
      ))}
      <p>{t.help}</p>
    </>
  );
}
function App() {
  const { pathname, search } = useLocation(),
    nav = useNavigate();
  const [date, set] = useState(today);
  useEffect(() => {
    const update = () => {
      set(today());
      gsap.globalTimeline.paused(document.hidden);
    };
    const timer = setInterval(() => {
      if (!document.hidden) set(today());
    }, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  useEffect(() => {
    const back = () =>
      nav(
        pathname === "/editor" && search
          ? "/editor"
          : pathname.startsWith("/play/")
            ? "/levels"
            : pathname.startsWith("/view/")
              ? "/collection"
              : "/",
      );
    function connect() {
      const tg = telegram();
      if (!tg?.initData) return;
      const b = tg.BackButton;
      if (pathname === "/") b.hide();
      else b.show();
      b.onClick(back);
    }
    connect();
    window.addEventListener("load", connect);
    return () => {
      window.removeEventListener("load", connect);
      telegram()?.BackButton?.offClick(back);
    };
  }, [pathname, search]);
  return (
    <main className={s.app} key={pathname}>
      <Suspense fallback={<progress />}>
        <Routes>
          <Route path="/" element={<Home date={date} />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/levels" element={<Gallery />} />
          <Route path="/play/:index" element={<PlayPage />} />
          {campaign.collectionsEnabled && (
            <>
              <Route path="/collection" element={<Gallery collection />} />
              <Route path="/view/:index" element={<PlayPage view />} />
            </>
          )}
          {campaign.dailyEnabled && (
            <Route path="/daily" element={<Daily key={date} date={date} />} />
          )}
          {Editor && <Route path="/editor" element={<Editor />} />}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </main>
  );
}
document.title = brand.name;
for (const [k, v] of Object.entries(brand.theme))
  document.documentElement.style.setProperty("--" + k, v);
document.body.style.fontFamily = brand.font;
if (telegram()) init();
else window.addEventListener("load", init);
createRoot(document.getElementById("root")!).render(
  <Provider store={store}>
    <HashRouter>
      <App />
    </HashRouter>
  </Provider>,
);
