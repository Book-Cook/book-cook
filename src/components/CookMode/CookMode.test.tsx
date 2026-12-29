import { act, fireEvent, render, screen } from "@testing-library/react";

import { CookMode } from "./CookMode";

jest.mock("./UsedUp", () => ({ UsedUp: () => null }));

const markdown = `## Ingredients

- 2 cups flour
- 1 tsp salt

## Steps

1. Whisk the flour and salt.
2. Bake for 20 minutes.
`;

const renderCookMode = (text = markdown) =>
  render(
    <CookMode
      recipeId="r1"
      title="Bread"
      emoji="ðŸž"
      markdown={text}
      onClose={jest.fn()}
    />,
  );

describe("CookMode", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("walks from ingredients through each step to done", () => {
    renderCookMode();
    expect(screen.getByText("Ingredients", { selector: "*" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Start cooking" }));
    expect(screen.getByText("Step 1 of 2")).toBeTruthy();
    expect(screen.getByText("2 cups")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(screen.getByText("Enjoy your meal")).toBeTruthy();
  });

  it("starts a timer from a time in the step", () => {
    renderCookMode();
    fireEvent.click(screen.getByRole("button", { name: "Start cooking" }));
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));

    fireEvent.click(
      screen.getByRole("button", { name: "Start a 20 min timer" }),
    );
    expect(
      screen.getByRole("button", { name: /Timer running, 20:00 left/ }),
    ).toBeTruthy();
    expect(screen.getByRole("list", { name: "Timers" })).toBeTruthy();
  });

  it("resumes where the cook left off", async () => {
    const first = renderCookMode();
    fireEvent.click(screen.getByRole("button", { name: "Start cooking" }));
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    await act(async () => {});
    first.unmount();

    renderCookMode();
    await act(async () => {});
    expect(screen.getByText("Step 2 of 2")).toBeTruthy();
    expect(screen.getByText(/Resumed/)).toBeTruthy();
  });

  it("explains when a recipe has no steps", () => {
    renderCookMode("Just a note.");
    expect(screen.getByText("No steps to cook yet")).toBeTruthy();
  });
});
