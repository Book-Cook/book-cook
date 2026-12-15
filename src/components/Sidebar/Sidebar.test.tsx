import { fireEvent, render, screen } from "@testing-library/react";

import { Sidebar } from "./Sidebar";

describe("Sidebar collapse preference", () => {
  beforeEach(() => localStorage.clear());

  it("remembers a collapse across reloads", () => {
    const { unmount } = render(<Sidebar />);
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    unmount();

    render(<Sidebar />);

    expect(
      screen.getByRole("button", { name: "Expand sidebar" }),
    ).toBeInTheDocument();
    expect(document.documentElement.dataset.sidebar).toBe("collapsed");
  });

  it("remembers an expand across reloads", () => {
    localStorage.setItem("sidebar-collapsed", "1");
    const { unmount } = render(<Sidebar />);
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    unmount();

    render(<Sidebar />);

    expect(
      screen.getByRole("button", { name: "Collapse sidebar" }),
    ).toBeInTheDocument();
  });
});
