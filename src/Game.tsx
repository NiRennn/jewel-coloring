import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fly } from "./flight";
import type { gsap } from "gsap";
import { brand, t, levels } from "./config";
import { useProgress, save, store, toggle } from "./store";
import { feedback } from "./telegram";
import {
  group,
  movable,
  move,
  next,
  plan,
  start,
  won,
  restore,
  remainingSelection,
  trayColumns,
  colorReward,
  type Level,
} from "./engine";
import { mount } from "./board";
import { tile } from "./tiles";
import { Back, Result } from "./ui";
import s from "./style.module.scss";
const { Settings, Vibrate, Volume2, VolumeX, RotateCcw } = brand.icons;
export function GamePage({
  l,
  id,
  index,
}: {
  l: Level;
  id: string;
  index: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const vibration = useProgress((p) => p.vibration);
  const navigate = useNavigate(),
    saved = useProgress((p) => p.games[id]),
    sound = useProgress((p) => p.sound);
  const g = useMemo(() => restore(l, saved), [saved, l]);
  const trayTextures = useMemo(
    () => l.colors.map((color) => tile(color).toDataURL()),
    [l],
  );
  const [sel, select] = useState(-1),
    [flying, setFlying] = useState<number[]>([]);
  const [finale, setFinale] = useState(false);
  const busy = flying.length > 0 || finale;
  const board = useRef<ReturnType<typeof mount> | null>(null),
    host = useRef<HTMLDivElement>(null),
    tray = useRef<HTMLDivElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null),
    layer = useRef<HTMLDivElement>(null);
  const done = won(l, g) && !finale,
    n = l.target.length,
    daily = id.startsWith("day"),
    test = id === "test";
  const capacity = g.cells.length - n - (finale ? colorReward : 0);
  // Reserve the largest playable tray once. The last colour ends the game.
  const trayLimit =
    g.cells.length -
    n -
    (g.bonusSlots ?? 0) +
    Math.max(0, l.colors.length - 1) * colorReward;
  const rows = Math.ceil(trayLimit / trayColumns);
  const [reservation, reserve] = useState<{
    start: number;
    count: number;
  } | null>(null);
  const slots = g.cells.slice(n, n + capacity);
  if (reservation) {
    const { start, count } = reservation;
    slots.copyWithin(start + count, start, slots.length - count);
    slots.fill(0, start, start + count);
  }
  const [reward, setReward] = useState(0);
  const exit = test ? "/editor" : daily ? "/" : "/levels";
  const persist = (value: typeof g) =>
    store.dispatch(save({ id, l, g: value, index }));
  const restart = () => {
    select(-1);
    setReward(0);
    board.current?.reset();
    persist(start(l));
  };
  const tap = useRef<(i: number) => void>(() => {});
  tap.current = (i) => {
    if (timeline.current || done || finale) return;
    const paths = plan(l, g, sel, i);
    if (!paths.length) {
      if (!movable(l, g, i)) return;
      select(group(l, g, sel).includes(i) ? -1 : i);
      feedback(1.25);
      return;
    }
    const updated = move(l, g, sel, i);
    const rect = (k: number) =>
      k < n
        ? board.current!.rect(k)
        : tray.current!.children[k - n].getBoundingClientRect();
    const moving = paths.map((p) => p.from);
    const remaining = remainingSelection(l, g, sel, moving);
    timeline.current = fly(
      layer.current!,
      paths,
      rect,
      n,
      l.colors[g.cells[sel] - 1],
      () => {
        timeline.current = null;
        layer.current?.replaceChildren();
        reserve(null);
        if (won(l, updated)) {
          feedback(1.65);
          setReward(0);
          setFinale(true);
          board.current!.finish(() => setFinale(false));
        } else if ((updated.bonusSlots ?? 0) > (g.bonusSlots ?? 0)) {
          setReward(updated.bonusSlots!);
          board.current!.shine(g.cells[sel]);
        }
        select(remaining);
        setFlying([]);
        persist(updated);
      },
    );
    if (i >= n) reserve({ start: paths[0].to - n, count: paths.length });
    setFlying(moving);
    board.current!.paint(g, sel, moving);
  };
  useLayoutEffect(() => {
    if (done) return;
    board.current = mount(host.current!, l, (i) => tap.current(i));
    persist(g);
    return () => {
      timeline.current?.kill();
      board.current?.destroy();
      board.current = null;
    };
  }, [l, done]);
  useLayoutEffect(() => {
    if (!flying.length) board.current?.paint(g, sel);
  }, [g, sel, flying, done]);
  const active = group(l, g, sel);
  if (done)
    return (
      <Result l={l} victory exit={exit} replay={daily ? undefined : restart}>
        <button
          className={s.primary}
          onClick={() =>
            navigate(
              test
                ? "/editor"
                : daily
                  ? "/"
                  : index + 1 < levels.length
                    ? "/play/" + (index + 1)
                    : "/levels",
            )
          }
        >
          {test
            ? "Редактор"
            : daily
              ? t.home
              : index + 1 < levels.length
                ? t.next
                : t.levels}
        </button>
      </Result>
    );
  return (
    <section className={s.game} data-selection={sel} aria-busy={busy}>
      <header>
        <Back to={exit} />
        <div>
          <strong>
            {test ? l.name : daily ? t.daily : t.level + " " + (index + 1)}
          </strong>
        </div>
        <button
          aria-label={t.settings}
          disabled={busy}
          onClick={() => dialog.current?.showModal()}
        >
          <Settings />
        </button>
      </header>
      <dialog className={s.pause} ref={dialog}>
        <strong>Пауза</strong>
        <p>{t.help}</p>
        <div>
          <button
            aria-label={t.sound}
            aria-pressed={sound}
            onClick={() => store.dispatch(toggle("sound"))}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button
            aria-label={t.vibration}
            aria-pressed={vibration}
            onClick={() => store.dispatch(toggle("vibration"))}
          >
            <Vibrate />
          </button>
        </div>
        <button
          onClick={() => {
            dialog.current?.close();
            restart();
          }}
        >
          <RotateCcw size={18} />
          {t.restart}
        </button>
        <button onClick={() => dialog.current?.close()}>{t.play}</button>
      </dialog>
      <div className={s.board} ref={host} inert={finale} />
      {!finale && !next(l, g) && (
        <button onClick={restart}>
          {t.stuck} · {t.restart}
        </button>
      )}
      <div
        className={s.trayDock}
        data-dense={trayLimit > 72}
        style={
          { "--rows": rows, "--columns": trayColumns } as React.CSSProperties
        }
      >
        {reward > 0 && (
          <div className={s.notice}>
            <output key={reward} className={s.reward}>
              +{colorReward}
            </output>
          </div>
        )}
        <div
          ref={tray}
          aria-label={t.tray}
          onClick={(e) => {
            if (e.target === e.currentTarget && sel >= 0 && sel < n) {
              const free = g.cells.indexOf(0, n);
              if (free >= 0) tap.current(free);
            }
          }}
          className={s.tray}
          style={{
            gridTemplateColumns:
              "repeat(" + Math.min(capacity, trayColumns) + ",minmax(0,1fr))",
          }}
        >
          {slots.map((v, k) => (
            <button
              key={k}
              disabled={busy}
              aria-label={t.tray + " " + (k + 1)}
              onClick={() => tap.current(n + k)}
              data-open={!busy && !v && sel >= 0 && sel < n}
              data-selected={active.includes(n + k)}
            >
              {v && !flying.includes(n + k) ? (
                <img src={trayTextures[v - 1]} alt="" />
              ) : null}
            </button>
          ))}
        </div>
      </div>
      <div ref={layer} className={s.effects} />
    </section>
  );
}
