import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { generate, validate, start, type Level } from "./engine";
import { pixelate } from "./generator";
import { Preview, download } from "./tiles";
import { GamePage } from "./Game";
import { save, store } from "./store";
import { Back } from "./ui";
import s from "./style.module.scss";
export default function Editor() {
  const [image, setImage] = useState<HTMLImageElement>(),
    [name, setName] = useState(""),
    [params, set] = useState([16, 16, 6, 2, 4]),
    [seed, setSeed] = useState("studio"),
    [error, fail] = useState(""),
    [level, put] = useState<Level>(),
    [query, setQuery] = useSearchParams();
  const [w, h, count, d, b] = params;
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.src);
    },
    [image],
  );
  const preview = useMemo(() => {
    try {
      if (image) return pixelate(image, w, h, count, name);
    } catch {
      return;
    }
  }, [image, w, h, count, name]);
  async function upload(file?: File) {
    if (!file) return;
    fail("");
    put(undefined);
    setImage(undefined);
    try {
      if (file.name.endsWith(".json")) {
        put(validate(JSON.parse(await file.text())));
        return;
      }
      const img = new Image();
      img.src = URL.createObjectURL(file);
      await img.decode();
      setName(file.name.split(".")[0]);
      setImage(img);
    } catch {
      fail("Не удалось прочитать изображение или уровень");
    }
  }
  if (query.has("test") && level)
    return <GamePage l={level} id="test" index={0} />;
  return (
    <section className={s.editor}>
      <header>
        <Back />
        Редактор
      </header>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp,.json"
        onChange={(e) => upload(e.target.files?.[0])}
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
        {image && <img src={image.src} />}
        {(preview || level) && <Preview art={(preview || level)!} flat />}
      </div>
      {["Ширина", "Высота", "Цвета", "Сложность", "Буфер"].map((k, i) => (
        <label key={k}>
          {k} · {params[i]}
          <input
            type="range"
            min={[8, 8, 2, 1, 1][i]}
            max={[40, 40, 16, 3, 48][i]}
            value={params[i]}
            onChange={(e) => {
              put(undefined);
              set(params.map((v, j) => (j === i ? +e.target.value : v)));
            }}
          />
        </label>
      ))}
      <label>
        Seed
        <input
          value={seed}
          onChange={(e) => {
            put(undefined);
            setSeed(e.target.value);
          }}
        />
      </label>
      <button
        disabled={!image}
        onClick={() => {
          try {
            if (!preview) throw Error("Нет видимых пикселей");
            put(generate(preview, seed, d, b));
            fail("");
          } catch (e) {
            fail(String(e));
          }
        }}
      >
        Создать уровень
      </button>
      {error}
      {level && (
        <>
          <Preview art={{ ...level, target: level.initial }} />
          <button
            onClick={() => {
              store.dispatch(
                save({ id: "test", index: 0, l: level, g: start(level) }),
              );
              setQuery({ test: "1" });
            }}
          >
            Играть
          </button>
          <button
            onClick={() =>
              download(
                "data:application/json;charset=utf-8," +
                  encodeURIComponent(JSON.stringify(level)),
                "level.json",
              )
            }
          >
            Экспорт JSON
          </button>
        </>
      )}
    </section>
  );
}
