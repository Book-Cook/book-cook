import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/router";

import { RecipePage } from "./RecipePage";
import type { RecipeViewProps } from "../RecipeView";

import { createRecipe, deleteRecipe, updateRecipe } from "../../clientToServer";
import { fetchRecipe } from "../../clientToServer/fetch/fetchRecipe";
import { recipeTextsQueryOptions } from "../../clientToServer/fetch/recipeTexts";
import type { Recipe } from "../../clientToServer/types";
import { HttpError } from "../../utils/fetchJson";

jest.mock("next/router", () => ({
  useRouter: jest.fn(),
}));

jest.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { id: "u1" } }, status: "authenticated" }),
}));

jest.mock("../../clientToServer", () => ({
  createRecipe: jest.fn(),
  deleteRecipe: jest.fn(),
  updateRecipe: jest.fn(),
}));

jest.mock("../../clientToServer/fetch/fetchRecipe", () => ({
  fetchRecipe: jest.fn(),
}));

jest.mock("../../clientToServer/fetch/collections", () => ({
  useCollections: jest.fn(),
}));

let editorMounts = 0;

// Stands in for the header and Lexical editor, driving the same callbacks.
jest.mock("../RecipeView", () => ({
  RecipeView: ({ onTitleChange, onContentChange }: RecipeViewProps) => {
    useEffect(() => {
      editorMounts += 1;
    }, []);
    return (
      <>
        <button type="button" onClick={() => onTitleChange("Edited")}>
          Edit title
        </button>
        <button type="button" onClick={onContentChange}>
          Edit body
        </button>
        <button type="button" onClick={() => onTitleChange("Renamed")}>
          Rename
        </button>
      </>
    );
  },
}));

const recipe: Recipe = {
  _id: "abc",
  title: "Original",
  data: "Body",
  emoji: "🍲",
  tags: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  imageURL: "",
  owner: "u1",
  isPublic: false,
};

const replace = jest.fn(() => Promise.resolve(true));

const mockRouter = (overrides: Record<string, unknown> = {}) =>
  (useRouter as jest.Mock).mockReturnValue({
    asPath: "/recipes/abc",
    isReady: true,
    query: { recipes: "abc" },
    push: jest.fn(),
    replace,
    ...overrides,
  });

beforeEach(() => {
  editorMounts = 0;
  replace.mockClear();
  (fetchRecipe as jest.Mock).mockReset().mockResolvedValue(recipe);
  (updateRecipe as jest.Mock).mockReset().mockResolvedValue(undefined);
  (createRecipe as jest.Mock).mockReset().mockResolvedValue("created123");
  (deleteRecipe as jest.Mock).mockReset();
  mockRouter();
});

const renderPage = (saved?: Recipe[]) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  queryClient.setQueryData(recipeTextsQueryOptions.queryKey, saved);
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RecipePage />
    </QueryClientProvider>,
  );
  return { ...view, queryClient };
};

const SAVE_WAIT = { timeout: 3000 };

describe("RecipePage autosave", () => {
  it("saves edits shortly after typing stops, in one request", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit body" }));
    await user.click(screen.getByRole("button", { name: "Edit title" }));

    expect(await screen.findByText("Saved", {}, SAVE_WAIT)).toBeInTheDocument();
    expect(updateRecipe).toHaveBeenCalledTimes(1);
    expect(updateRecipe).toHaveBeenCalledWith(
      "abc",
      { title: "Edited", data: "Body", emoji: "🍲", tags: [] },
      { keepalive: false },
    );
  });

  it("keeps the same editor mounted through a save", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit title" }));
    await screen.findByText("Saved", {}, SAVE_WAIT);

    expect(editorMounts).toBe(1);
  });

  it("sends nothing while the recipe is untouched", async () => {
    renderPage();
    await screen.findByRole("button", { name: "Edit title" });
    await new Promise((resolve) => setTimeout(resolve, 1000));

    expect(updateRecipe).not.toHaveBeenCalled();
  });

  it("saves a pending edit straight away when leaving the page", async () => {
    const user = userEvent.setup();
    const { unmount } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit title" }));

    unmount();

    expect(updateRecipe).toHaveBeenCalledWith(
      "abc",
      expect.objectContaining({ title: "Edited" }),
      { keepalive: false },
    );
  });

  it("warns before closing the tab while an edit is unsaved", async () => {
    (updateRecipe as jest.Mock).mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit title" }));

    const event = new Event("beforeunload", { cancelable: true });
    act(() => {
      window.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(true);
    expect(updateRecipe).toHaveBeenCalledWith("abc", expect.anything(), {
      keepalive: true,
    });
  });

  it("reports a failed save and retries on request", async () => {
    (updateRecipe as jest.Mock)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit title" }));
    // The failed save settles outside any act() scope, so wait inside one.
    await act(() => new Promise((resolve) => setTimeout(resolve, 1500)));
    await user.click(
      screen.getByRole("button", { name: "Save failed · Retry" }),
    );

    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(updateRecipe).toHaveBeenCalledTimes(2);
  });
});

describe("RecipePage new recipe draft", () => {
  beforeEach(() => {
    mockRouter({ asPath: "/recipes/new", query: { recipes: "new" } });
  });

  it("creates the recipe on the first edit and moves onto its URL in place", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit title" }));

    await waitFor(() => expect(createRecipe).toHaveBeenCalled(), SAVE_WAIT);
    expect(fetchRecipe).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith("/recipes/created123", undefined, {
      shallow: true,
    });

    await user.click(screen.getByRole("button", { name: "Rename" }));
    await waitFor(
      () =>
        expect(updateRecipe).toHaveBeenCalledWith(
          "created123",
          expect.objectContaining({ title: "Renamed" }),
          expect.anything(),
        ),
      SAVE_WAIT,
    );
    expect(createRecipe).toHaveBeenCalledTimes(1);
  });

  it("creates nothing and offers no delete until edited", async () => {
    renderPage();
    await screen.findByRole("button", { name: "Edit title" });

    expect(createRecipe).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", { name: "Recipe options" }),
    ).not.toBeInTheDocument();
  });
});

const openDeleteDialog = async () => {
  const trigger = await screen.findByRole("button", { name: "Recipe options" });
  await userEvent.click(trigger);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  return screen.findByText("Delete this recipe?");
};

describe("RecipePage delete", () => {
  it("deletes only after confirming, then leaves", async () => {
    (deleteRecipe as jest.Mock).mockResolvedValue({ message: "ok" });
    const user = userEvent.setup();
    renderPage();

    await openDeleteDialog();
    expect(deleteRecipe).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/recipes"));
    expect(deleteRecipe).toHaveBeenCalledWith("abc");
  });

  it("stays on the recipe after a failed delete and still saves edits", async () => {
    (deleteRecipe as jest.Mock).mockRejectedValue(new Error("nope"));
    const user = userEvent.setup();
    renderPage();

    await openDeleteDialog();
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByText("Couldn't delete")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Edit title" }));
    await waitFor(() => expect(updateRecipe).toHaveBeenCalled(), SAVE_WAIT);
  });
});

describe("RecipePage with a saved recipe", () => {
  it.each([
    ["keeps it when the refresh fails", new TypeError("Failed to fetch"), true],
    ["drops it once the server says it is gone", new HttpError("", 404), false],
  ])("%s", async (_name, failure, shown) => {
    (fetchRecipe as jest.Mock).mockRejectedValue(failure);
    const { queryClient } = renderPage([recipe]);
    await waitFor(() =>
      expect(queryClient.getQueryState(["recipe", "abc"])?.status).toBe(
        "error",
      ),
    );
    await waitFor(() =>
      expect(Boolean(screen.queryByText("Edit title"))).toBe(shown),
    );
  });
});

describe("RecipePage before the router is ready", () => {
  it("shows a loader and does not treat the missing id as a recipe", () => {
    mockRouter({ isReady: false, query: {} });
    renderPage();

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(fetchRecipe).not.toHaveBeenCalled();
  });
});
