import type { Game } from "./engine";
export interface Progress {
  version: 1;
  current: number;
  completed: number[];
  unlocked: number[];
  daily: string;
  sound: boolean;
  vibration: boolean;
  games: Record<string, Game>;
}
export const fresh = (): Progress => ({
  version: 1,
  current: 0,
  completed: [],
  unlocked: [],
  daily: "",
  sound: true,
  vibration: true,
  games: {},
});
export function repository(key: string) {
  return {
    read(): Progress {
      try {
        const p = JSON.parse(localStorage.getItem(key) || "null");
        if (
          p?.version === 1 &&
          Array.isArray(p.completed) &&
          Array.isArray(p.unlocked) &&
          Number.isInteger(p.current) &&
          p.games &&
          typeof p.games === "object"
        )
          return { ...fresh(), ...p };
      } catch {}
      return fresh();
    },
    write(value: Progress) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        console.warn("Прогресс доступен только в этой вкладке");
      }
    },
  };
}
