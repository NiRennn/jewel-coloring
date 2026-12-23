import { art } from "./art";
import { generate, validate, random, type Level } from "./engine";
import {
  Settings,
  LayoutGrid,
  CalendarDays,
  Images,
  Play,
  Coffee,
  Shirt,
  ArrowLeft,
  Volume2,
  VolumeX,
  Vibrate,
  Download,
  Send,
  Lock,
  Check,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
const base = {
  id: "studio",
  name: "Pixel Studio",
  logo: "",
  font: '"Nunito Variable", sans-serif',
  theme: {
    primary: "#7554ed",
    secondary: "#52cdb0",
    accent: "#ffb649",
    background: "#f5f2ff",
    text: "#2b2450",
  },
  icons: {
    Settings,
    LayoutGrid,
    CalendarDays,
    Images,
    Play,
    ArrowLeft,
    Volume2,
    VolumeX,
    Vibrate,
    Download,
    Send,
    Lock,
    Check,
    ChevronRight,
    RotateCcw,
  },
  radius: 0.26,
  sound: "/tile.wav",
  art,
  campaign: {
    timezone: "Europe/Moscow",
    seed: "pixel26",
    dailyEnabled: true,
    collectionsEnabled: true,
    rewardsEnabled: false,
    reward: "",
  },
  text: {
    levels: "Уровни",
    daily: "Уровень дня",
    collection: "Коллекции",
    settings: "Настройки",
    play: "Продолжить",
    level: "Уровень",

    won: "Картина готова!",
    next: "Следующий уровень",
    save: "Сохранить",
    share: "Поделиться",
    sound: "Звук",
    vibration: "Вибрация",
    restart: "Начать заново",
    stuck: "Нет доступных ходов",
    done: "Собрано",
    tray: "Буфер",
    home: "На главную",
    difficulty: ["Лёгкие", "Средние", "Сложные"],
    help: "Перенесите кристаллы в буфер, затем заполните лунки по цвету. Остаток группы остаётся выделенным. Можно сразу нажать на следующую лунку.",
  },
  collections: [
    { name: "Вкусное", ids: [0, 1, 2, 4, 5, 7] },
    { name: "Природа", ids: [3, 6, 9, 13] },
    { name: "Вещи и путешествия", ids: [8, 10, 11, 12, 14] },
  ],
};
export type BrandConfig = typeof base;
const brands: Record<string, BrandConfig> = {
  studio: base,
  coffee: {
    ...base,
    id: "coffee",
    name: "Coffee Break",
    logo: "coffee",
    radius: 0.46,
    theme: {
      primary: "#985034",
      secondary: "#84c2a3",
      accent: "#ffb552",
      background: "#fff5e3",
      text: "#4a302b",
    },
    campaign: {
      ...base.campaign,
      seed: "latte",
      rewardsEnabled: true,
      reward: "Виртуальный значок бариста",
    },
  },
  wear: {
    ...base,
    id: "wear",
    name: "Street Pixels",
    logo: "wear",
    radius: 0.1,
    theme: {
      primary: "#2754d5",
      secondary: "#93dc61",
      accent: "#fe8c63",
      background: "#eff4fc",
      text: "#162144",
    },
    campaign: { ...base.campaign, seed: "denim" },
  },
};
// The first five pictures share the same difficulty band.
function feature(config: BrandConfig, index: number) {
  const swap = (i: number) => (i === 0 ? index : i === index ? 0 : i);
  config.art = base.art.map((_, i) => base.art[swap(i)]);
  config.collections = base.collections.map((c) => ({
    ...c,
    ids: c.ids.map(swap),
  }));
}
feature(brands.coffee, 2);
const key =
  new URLSearchParams(globalThis.location?.search).get("brand") ||
  import.meta.env.VITE_BRAND;
export const brand = Object.hasOwn(brands, key) ? brands[key] : base;
export const Logo =
  brand.logo === "coffee" ? Coffee : brand.logo === "wear" ? Shirt : null;
export const t = brand.text;
export const levels = brand.art.map((a, i) => {
  const side = Math.max(a.w, a.target.length / a.w),
    tier = side <= 12 ? 0 : side <= 20 ? 1 : 2;
  return "initial" in a
    ? validate(a as Level)
    : generate(a, brand.id + i, 1 + tier, [12, 24, 48][tier]);
});
export interface DailyProvider {
  load(date: string): Promise<{ index: number; level: Level }>;
}
export function daily(date: string, seed: string, list = levels) {
  const day = Math.floor(Date.parse(date + "T00:00:00Z") / 86400000);
  const index = (day + Math.floor(random(seed)() * list.length)) % list.length;
  return {
    index,
    level: generate(list[index], seed + date, 2, list[index].capacity),
  };
}
export const provider: DailyProvider = {
  async load(date) {
    return daily(date, brand.campaign.seed);
  },
};
const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: brand.campaign.timezone,
});
export function today(now = new Date()) {
  return calendar.format(now);
}
