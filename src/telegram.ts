import { Howl } from "howler";
import { brand } from "./config";
import { store } from "./store";
interface WebApp {
  initData: string;
  ready(): void;
  expand(): void;
  viewportHeight: number;
  safeAreaInset?: Record<string, number>;
  contentSafeAreaInset?: Record<string, number>;
  BackButton: {
    show(): void;
    hide(): void;
    onClick(fn: () => void): void;
    offClick(fn: () => void): void;
  };
  HapticFeedback?: { impactOccurred(style: string): void };
  onEvent(name: string, fn: () => void): void;
  openTelegramLink(url: string): void;
}
export const telegram = () =>
  (window as Window & { Telegram?: { WebApp: WebApp } }).Telegram?.WebApp;
export function init() {
  const tg = telegram();
  if (!tg) return;
  tg.ready();
  tg.expand();
  if (!tg.initData) return;
  function resize() {
    const style = document.documentElement.style;
    style.setProperty("--height", tg!.viewportHeight + "px");
    for (const edge of ["top", "bottom", "left", "right"])
      style.setProperty(
        "--" + edge,
        (tg!.safeAreaInset?.[edge] || 0) +
          (tg!.contentSafeAreaInset?.[edge] || 0) +
          "px",
      );
  }
  resize();
  for (const name of [
    "viewportChanged",
    "safeAreaChanged",
    "contentSafeAreaChanged",
  ])
    tg.onEvent(name, resize);
}
const click = new Howl({ src: [brand.sound], volume: 0.52 });
export function feedback(rate = 1, haptic = true) {
  const p = store.getState();
  if (p.sound) click.rate(rate, click.play());
  if (haptic && p.vibration) {
    const tg = telegram();
    if (tg?.initData) tg.HapticFeedback?.impactOccurred("light");
    else navigator.vibrate?.(9);
  }
}
export function share(name: string) {
  const url =
    "https://t.me/share/url?" +
    new URLSearchParams({
      url: location.href.split("#")[0],
      text: brand.name + " · " + name + " ✓",
    });
  const tg = telegram();
  if (tg?.initData) tg.openTelegramLink(url);
  else window.open(url, "_blank", "noopener");
}
