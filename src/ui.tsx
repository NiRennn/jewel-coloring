import { type ReactNode } from "react";
import { Link } from "react-router-dom";
import { brand, t } from "./config";
import { share } from "./telegram";
import { download, Preview, renderArt } from "./tiles";
import type { Level } from "./engine";
import s from "./style.module.scss";
const { ArrowLeft, Download, Send, RotateCcw } = brand.icons;
export function Back({ to = "/" }) {
  return (
    <Link aria-label="Назад" to={to}>
      <ArrowLeft />
    </Link>
  );
}
export function Result({
  l,
  victory,
  exit,
  children,
  replay,
}: {
  l: Level;
  victory?: boolean;
  exit: string;
  children?: ReactNode;
  replay?: () => void;
}) {
  return (
    <section className={s.result}>
      <header>
        <Back to={exit} />
        {victory ? t.won : l.name}
        {replay ? (
          <button aria-label={t.restart} onClick={replay}>
            <RotateCcw />
          </button>
        ) : (
          <i />
        )}
      </header>
      <div className={s.hero}>
        <Preview art={l} />
      </div>
      {victory && (
        <>
          <h2>{l.name}</h2>

          {brand.campaign.rewardsEnabled && <b>{brand.campaign.reward}</b>}
        </>
      )}
      {children}
      <div className={s.actions}>
        <button
          onClick={() =>
            download(renderArt(l, 64).toDataURL(), l.name + ".png")
          }
        >
          <Download />
          {t.save}
        </button>
        <button onClick={() => share(l.name)}>
          <Send />
          {t.share}
        </button>
      </div>
    </section>
  );
}
