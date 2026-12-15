import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import { ImportRecipeDialog } from "./ImportRecipeDialog";

import {
  importRecipe,
  RecipeImportError,
} from "../../clientToServer/post/importRecipe";

const push = jest.fn();
jest.mock("next/router", () => ({ useRouter: () => ({ push }) }));
jest.mock("../../clientToServer/post/importRecipe", () => ({
  ...jest.requireActual("../../clientToServer/post/importRecipe"),
  importRecipe: jest.fn(),
}));

const renderDialog = (initialUrl?: string) => {
  const onOpenChange = jest.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ImportRecipeDialog
        open
        onOpenChange={onOpenChange}
        initialUrl={initialUrl}
      />
    </QueryClientProvider>,
  );
  return onOpenChange;
};

beforeEach(() => jest.clearAllMocks());

describe("ImportRecipeDialog", () => {
  it("imports the pasted link and opens the recipe", async () => {
    jest
      .mocked(importRecipe)
      .mockResolvedValue({ recipeId: "abc", existing: false });
    const onOpenChange = renderDialog();

    const input = screen.getByRole("textbox", { name: "Recipe link" });
    expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: "example.com/pasta" } });
    fireEvent.click(screen.getByRole("button", { name: "Import" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/recipes/abc"));
    expect(importRecipe).toHaveBeenCalledWith({
      url: "https://example.com/pasta",
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("starts straight away with a shared link and shows why it failed", async () => {
    jest
      .mocked(importRecipe)
      .mockRejectedValue(
        new RecipeImportError("no-recipe", "Couldn't find a recipe on that page."),
      );
    await act(async () => {
      renderDialog("https://x.com/r");
      // Let the rejected import settle inside act.
      await Promise.resolve();
    });

    expect(
      await screen.findByText("Couldn't find a recipe on that page."),
    ).toBeInTheDocument();
    expect(importRecipe).toHaveBeenCalledWith({ url: "https://x.com/r" });
    expect(screen.getByRole("textbox", { name: "Recipe link" })).toHaveValue(
      "https://x.com/r",
    );
    expect(push).not.toHaveBeenCalled();
  });
});
