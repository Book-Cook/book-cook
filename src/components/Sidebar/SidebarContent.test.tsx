import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";

import { SidebarContent } from "./SidebarContent";

// It reads the pantry, which these tests have none of.
jest.mock("../Pantry/PantryDue", () => ({ PantryDue: () => null }));

const renderContent = (currentPath = "/") => {
  const onSearch = jest.fn();
  const onNewRecipe = jest.fn();
  const onImportRecipe = jest.fn();
  render(
    <SidebarContent
      currentPath={currentPath}
      onSearch={onSearch}
      onNewRecipe={onNewRecipe}
      onImportRecipe={onImportRecipe}
    />,
  );
  return { onSearch, onNewRecipe, onImportRecipe };
};

describe("SidebarContent", () => {
  it("offers search and every page", () => {
    const { onSearch } = renderContent("/recipes");
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(onSearch).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole("button", { name: "New recipe" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Your recipes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(
      screen.getAllByRole("link").map((link) => link.getAttribute("href")),
    ).toEqual([
      "/home",
      "/recipes",
      "/community",
      "/plan",
      "/groceries",
      "/pantry",
    ]);
  });

  it.each([
    ["Blank recipe", "onNewRecipe"],
    ["Import from link", "onImportRecipe"],
  ] as const)("New recipe offers %s", async (item, handler) => {
    const handlers = renderContent();

    // The menu loads lazily; the click opens it once loaded.
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "New recipe" }));
      await import("./NewRecipeMenu");
    });
    fireEvent.click(screen.getByRole("menuitem", { name: item }));

    expect(handlers[handler]).toHaveBeenCalledTimes(1);
  });
});
