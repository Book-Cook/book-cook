import React from "react";
import { render, screen, within } from "@testing-library/react";

const signedIn = {
  data: { user: { email: "cook@example.com" } },
  status: "authenticated",
};
let mockSession: { data: unknown; status: string } = signedIn;
let mockPathname = "/recipes";

jest.mock("next-auth/react", () => ({
  useSession: () => mockSession,
}));
jest.mock("next/router", () => ({
  __esModule: true,
  default: { beforePopState: jest.fn() },
  useRouter: () => ({
    pathname: mockPathname,
    asPath: mockPathname,
    query: {},
    push: jest.fn(),
  }),
}));
jest.mock("../../hooks/useMediaQuery", () => ({
  useMediaQuery: () => false,
}));
jest.mock("../Sidebar/AppSidebar", () => ({ loadProfileMenu: jest.fn() }));
jest.mock("../Sidebar", () => ({
  AppSidebar: () => <nav aria-label="Main navigation" />,
}));

import { AppShell } from "./AppShell";

const renderShell = (): void => {
  render(
    <AppShell>
      <p>page content</p>
    </AppShell>,
  );
};

describe("AppShell", () => {
  beforeEach(() => {
    mockSession = signedIn;
    mockPathname = "/recipes";
  });

  it("renders page content inside the shell", () => {
    renderShell();

    expect(screen.getByText("page content")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).toBeInTheDocument();
  });

  it("puts every page and search within reach on a phone", () => {
    mockPathname = "/recipes/[recipes]";
    renderShell();

    const tabs = within(screen.getByRole("navigation", { name: "Pages" }));
    expect(
      tabs.getAllByRole("link").map(({ textContent }) => textContent),
    ).toEqual(["Home", "Recipes", "Community", "Plan", "Groceries"]);
    expect(tabs.getByRole("link", { name: "Recipes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Search" })).toBeInTheDocument();
  });

  // Swapping the shell in once the session resolved remounted the whole page
  // (dropping its state and refetching) and shifted it by the sidebar width
  it("keeps the same page mounted while the session resolves", () => {
    mockSession = { data: null, status: "loading" };
    const { rerender } = render(
      <AppShell>
        <p>page content</p>
      </AppShell>,
    );
    const pageBefore = screen.getByText("page content");
    expect(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).toBeInTheDocument();

    mockSession = signedIn;
    rerender(
      <AppShell>
        <p>page content</p>
      </AppShell>,
    );

    expect(screen.getByText("page content")).toBe(pageBefore);
  });

  it("shows the landing page without chrome while the session resolves", () => {
    mockSession = { data: null, status: "loading" };
    mockPathname = "/";
    renderShell();

    expect(screen.getByText("page content")).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Main navigation" }),
    ).not.toBeInTheDocument();
  });

  it("gives visitors Community with a way in, and no app around it", () => {
    mockSession = { data: null, status: "unauthenticated" };
    mockPathname = "/community";
    renderShell();

    expect(screen.getByText("page content")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
