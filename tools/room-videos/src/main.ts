import type { Film } from "./film.ts";

interface Listed {
  title: string;
  /** Works it out, which only the one that's wanted needs. */
  load: () => Promise<Film>;
}

/** Every film, by what the page's address calls it. */
const FILMS = new Map<string | null, Listed>([
  [
    "seat-mapping",
    { title: "Seat Mapping", load: async () => (await import("./seat-mapping/film.ts")).film },
  ],
  [
    "watch-party",
    {
      title: "Valence Watch Party",
      load: async () => (await import("./watch-party/film.ts")).film,
    },
  ],
  [
    "arrivals-deep-note",
    {
      title: "Arrivals: THX Deep Note",
      load: async () => (await import("./arrivals/film.ts")).deepNote,
    },
  ],
  [
    "arrivals-jungle",
    { title: "Arrivals: Jungle", load: async () => (await import("./arrivals/film.ts")).jungle },
  ],
  [
    "statements",
    {
      title: "Valence Gyro (Statements)",
      load: async () => (await import("./statements/film.ts")).film,
    },
  ],
]);

/** A link to each film, in place of the page. */
function listFilms() {
  const list = document.createElement("ul");
  for (const [name, { title }] of FILMS) {
    const link = document.createElement("a");
    link.href = `?film=${name}`;
    link.textContent = title;
    const item = document.createElement("li");
    item.append(link);
    list.append(item);
  }
  document.body.replaceChildren(list);
}

const query = new URLSearchParams(location.search);
const wanted = FILMS.get(query.get("film"));
if (wanted) {
  document.title = `${wanted.title} · Room videos`;
  const [{ openFilm }, film] = await Promise.all([import("./player.ts"), wanted.load()]);
  await openFilm(film, query);
} else {
  listFilms();
}
