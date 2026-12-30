import { COLLECTIONS_URL } from "./collections";
import { EARLY_FETCH_GLOBAL, SESSION_URL } from "./earlyFetch";
import { earlyPageScript } from "./earlyPageScript";
import { EARLY_SLOT_ATTRIBUTE } from "./earlySlot";
import { fetchJson } from "./fetchJson";
import { SIGNED_IN_HINT_KEY } from "./signedInHint";
import { buildRecipesUrl } from "../clientToServer/fetch/fetchAllRecipes";
import { buildRecipeUrl } from "../clientToServer/fetch/fetchRecipe";
import { EARLY_SHELF_ATTRIBUTE } from "../components/Collections/earlyShelf";
import { planQueryOptions } from "../components/Plan/planApi";
import { today, weekStartOf } from "../components/Plan/planDates";
import { PLAN_SNAPSHOT_KEY } from "../components/Plan/planSnapshot";
import {
  getFullRowPageSize,
  getRecipeGridColumnCount,
  RECIPE_LIST_ATTRIBUTE,
} from "../components/VirtualizedRecipeList/gridLayout";
import { RECIPES_SNAPSHOT_KEY } from "../components/VirtualizedRecipeList/recipesSnapshot";
import { DEFAULT_RECIPE_SORT } from "../context/RecipeSortProvider/RecipeSortProvider";

const jsonResponse = (body: unknown) =>
  ({ ok: true, json: () => Promise.resolve(body) }) as Response;

const runScript = (listWidth: number) => {
  const list = document.createElement("div");
  list.setAttribute(RECIPE_LIST_ATTRIBUTE, "");
  list.getBoundingClientRect = () => ({ width: listWidth }) as DOMRect;
  document.body.appendChild(list);
  // Executes the inline script the same way the browser does
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function(earlyPageScript)();
};

describe("earlyPageScript", () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn(() => Promise.resolve(jsonResponse({ recipes: [] })));
    global.fetch = fetchMock;
    window.history.pushState({}, "", "/recipes");
    localStorage.setItem(SIGNED_IN_HINT_KEY, "1");
  });

  afterEach(() => {
    document.body.innerHTML = "";
    localStorage.clear();
    delete (window as unknown as Record<string, unknown>)[EARLY_FETCH_GLOBAL];
  });

  it.each([320, 700, 1100, 1500])(
    "requests the same first page the recipes page asks for at %ipx",
    (width) => {
      runScript(width);

      const pageUrl = buildRecipesUrl({
        searchBoxValue: "",
        orderBy: DEFAULT_RECIPE_SORT,
        offset: 0,
        limit: getFullRowPageSize(getRecipeGridColumnCount(width)),
      });
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        SESSION_URL,
        pageUrl,
        COLLECTIONS_URL,
      ]);
    },
  );

  it("hands the early response to fetchJson once instead of refetching", async () => {
    runScript(1100);
    const [, [pageUrl]] = fetchMock.mock.calls;

    await expect(fetchJson(pageUrl)).resolves.toEqual({ recipes: [] });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    await fetchJson(pageUrl);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("requests the open recipe on a recipe page", () => {
    const id = "6b283439fc3981e32af5fc63";
    window.history.pushState({}, "", `/recipes/${id}`);
    runScript(1100);

    expect(fetchMock.mock.calls).toEqual([[SESSION_URL], [buildRecipeUrl(id)]]);
  });

  it.each([
    ["2026-12-21T00:30:00", "2026-12-21", "2026-12-27"],
    ["2027-01-03T23:30:00", "2026-12-28", "2027-01-03"],
  ])("requests the week the plan opens on at %s", async (now, start, end) => {
    jest.useFakeTimers({ now: new Date(now) });
    window.history.pushState({}, "", "/plan");
    runScript(1100);
    expect(weekStartOf(today())).toBe(start);
    jest.useRealTimers();

    await planQueryOptions(start, end).queryFn();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("draws the week as last seen, then as the server replies", async () => {
    const start = weekStartOf(today());
    const week = (title: string) => [
      {
        date: start,
        items: [{ id: "a", recipeId: "r", scale: 1, recipe: { title } }],
      },
    ];
    localStorage.setItem(
      PLAN_SNAPSHOT_KEY,
      JSON.stringify({ start, days: week("Old soup") }),
    );
    const reply = jsonResponse({ days: week("<b>New soup</b>") });
    fetchMock.mockResolvedValue({ ...reply, clone: () => reply });
    document.body.innerHTML = `<div ${EARLY_SLOT_ATTRIBUTE}="{}"></div><div>${"<section><h2>Mon<span></span></h2><button></button></section>".repeat(7)}</div>`;
    const slot = document.body.firstElementChild;
    window.history.pushState({}, "", "/plan");

    runScript(1100);
    expect(slot?.querySelector("a")?.textContent).toContain("Old soup");
    await new Promise((resolve) => setTimeout(resolve));

    expect(slot?.querySelectorAll("a")).toHaveLength(1);
    expect(slot?.querySelector("a")?.textContent).toContain("<b>New soup</b>");
  });

  it("draws the cards as the server replies, titles as plain text", async () => {
    const reply = jsonResponse({
      recipes: [{ _id: "a", title: "<b>Soup</b>", tags: ["a", "b", "c", "d"] }],
    });
    fetchMock.mockResolvedValue({ ...reply, clone: () => reply });
    document.body.innerHTML = `<div ${EARLY_SLOT_ATTRIBUTE}="{}"></div>`;

    runScript(1100);
    await new Promise((resolve) => setTimeout(resolve));

    const card = document.querySelector("a");
    expect(card?.getAttribute("href")).toBe("/recipes/a");
    expect(card?.querySelector("h3")?.textContent).toBe("<b>Soup</b>");
    expect(card?.textContent).toContain("+1 more");
  });

  it("draws the collections as last seen, names as plain text", () => {
    localStorage.setItem(
      RECIPES_SNAPSHOT_KEY,
      JSON.stringify({ collections: [{ name: "<b>baking", count: 3 }] }),
    );
    document.body.innerHTML = `<div ${EARLY_SHELF_ATTRIBUTE}="{}"></div><div ${EARLY_SLOT_ATTRIBUTE}="{}"></div>`;
    runScript(1100);

    const tile = document.querySelector("a");
    expect(tile?.getAttribute("href")).toBe(
      "/recipes?collection=%3Cb%3Ebaking",
    );
    expect(tile?.textContent).toBe("🍲<b>baking3");
  });

  it("leaves a collection to its page", () => {
    window.history.pushState({}, "", "/recipes?collection=baking");
    runScript(1100);
    expect(fetchMock.mock.calls).toEqual([[SESSION_URL]]);
  });

  it.each(["/recipes", "/plan", "/recipes/6b283439fc3981e32af5fc63"])(
    "does nothing for signed-out visitors on %s",
    (path) => {
      localStorage.clear();
      window.history.pushState({}, "", path);
      runScript(1100);

      expect(fetchMock).not.toHaveBeenCalled();
    },
  );
});
