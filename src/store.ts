import {
  configureStore,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";
import { useSelector } from "react-redux";
import { brand, levels } from "./config";
import { repository, type Progress } from "./storage";
import { won, type Game, type Level } from "./engine";
const repo = repository("pixel:" + brand.id);
const initialState = repo.read();
if (!levels[initialState.current]) initialState.current = 0;
const slice = createSlice({
  name: "studio",
  initialState,
  reducers: {
    toggle(p, a: PayloadAction<"sound" | "vibration">) {
      p[a.payload] = !p[a.payload];
    },
    save(
      p,
      a: PayloadAction<{ id: string; g: Game; l: Level; index: number }>,
    ) {
      const { id, g, l, index } = a.payload;
      const daily = id.startsWith("day");
      if (daily)
        for (const k of Object.keys(p.games))
          if (k.startsWith("day") && k !== id) delete p.games[k];
      p.games[id] = g;
      if (id === "test") return;
      if (!daily) p.current = index;
      if (won(l, g)) {
        if (!p.unlocked.includes(index)) p.unlocked.push(index);
        if (daily) p.daily = id;
        else {
          if (!p.completed.includes(index)) p.completed.push(index);
          p.current = levels.findIndex(
            (_, i) => i > index && !p.completed.includes(i),
          );
          if (p.current < 0)
            p.current = Math.max(
              0,
              levels.findIndex((_, i) => !p.completed.includes(i)),
            );
        }
      }
    },
  },
});
export const store = configureStore({ reducer: slice.reducer });
export const { save, toggle } = slice.actions;
export const useProgress = useSelector.withTypes<Progress>();
store.subscribe(() => {
  const p = store.getState();
  const { test, ...games } = p.games;
  repo.write({ ...p, games });
});
