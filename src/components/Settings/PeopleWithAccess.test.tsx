import { fireEvent, render, screen } from "@testing-library/react";

import { PeopleWithAccess } from "./PeopleWithAccess";

const mockRemove = jest.fn();
let mockPeople: string[] = [];

jest.mock("../../clientToServer/fetch/useSharedUsers", () => ({
  useSharedUsers: () => ({ data: mockPeople }),
}));
jest.mock("../../clientToServer/delete/useDeleteSharedUser", () => ({
  useDeleteSharedUser: () => ({ mutate: mockRemove, isPending: false }),
}));

describe("PeopleWithAccess", () => {
  it("shows nothing to someone who never shared their account", () => {
    mockPeople = [];
    const { container } = render(<PeopleWithAccess />);
    expect(container).toBeEmptyDOMElement();
  });

  it("removes someone only after confirming", async () => {
    mockPeople = ["alice@example.com"];
    render(<PeopleWithAccess />);

    fireEvent.click(
      screen.getByRole("button", { name: "Remove alice@example.com" }),
    );
    const confirm = await screen.findByRole("button", { name: "Remove" });
    expect(mockRemove).not.toHaveBeenCalled();

    fireEvent.click(confirm);
    expect(mockRemove).toHaveBeenCalledWith(
      "alice@example.com",
      expect.anything(),
    );
  });
});
