import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";

import { SidebarContent } from "./SidebarContent";

const push = jest.fn();
jest.mock("next/router", () => ({
  useRouter: () => ({ push }),
}));

// It reads the pantry, which these tests have none of.
jest.mock("../Pantry/PantryDue", () => ({ PantryDue: () => null }));

const renderContent = (currentPath = "/") => {
  const onNewRecipe = jest.fn();
  const onImportRecipe = jest.fn();
  render(
    <SidebarContent
      currentPath={currentPath}
      onNewRecipe={onNewRecipe}
      onImportRecipe={onImportRecipe}
    />,
  );
  return { onNewRecipe, onImportRecipe };
};

describe("SidebarContent", () => {
  beforeEach(() => {
    push.mockClear();
  });

  it("renders New recipe, Home, Plan, Groceries and Pantry", () => {
    renderContent("/recipes");

    expect(
      screen.getByRole("button", { name: "New recipe" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Home" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Plan" })).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(5);
  });

  it("navigates from the nav items", () => {
    renderContent();
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(push).toHaveBeenCalledWith("/recipes");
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
