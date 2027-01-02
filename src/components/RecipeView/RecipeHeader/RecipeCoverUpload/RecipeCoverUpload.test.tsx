import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";

import { server } from "src/mocks/server";
import { toast } from "src/utils/toast";
import { RecipeCoverUpload } from "./RecipeCoverUpload";

jest.mock("src/utils/toast", () => ({
  toast: {
    error: jest.fn(),
    success: jest.fn(),
  },
}));

// Mock phosphor icons
jest.mock("@phosphor-icons/react", () => ({
  CameraIcon: ({ size }: { size: number }) => (
    <span data-testid="camera-icon" data-size={size} />
  ),
  TrashIcon: ({ size }: { size: number }) => (
    <span data-testid="trash-icon" data-size={size} />
  ),
}));

// Mock Menu so items render inline (no portal/pointer-event complexity)
jest.mock("src/components/Menu", () => ({
  Menu: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  MenuTrigger: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
  MenuContent: ({ children }: { children: React.ReactNode }) => (
    <div role="menu">{children}</div>
  ),
  MenuItem: ({
    children,
    onSelect,
  }: {
    children: React.ReactNode;
    onSelect?: () => void;
  }) => (
    <button role="menuitem" onClick={onSelect}>
      {children}
    </button>
  ),
  MenuDeleteItem: ({ onSelect }: { onSelect?: () => void }) => (
    <button role="menuitem" onClick={onSelect}>
      Delete
    </button>
  ),
}));

// Mock canvas — jsdom doesn't implement it
HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue({
  drawImage: jest.fn(),
  fillRect: jest.fn(),
});
HTMLCanvasElement.prototype.toBlob = jest
  .fn()
  .mockImplementation((callback: BlobCallback) =>
    callback(new Blob(["photo"], { type: "image/jpeg" })),
  );

// Mock URL.createObjectURL / revokeObjectURL
global.URL.createObjectURL = jest.fn().mockReturnValue("blob:mock-preview-url");
global.URL.revokeObjectURL = jest.fn();

// Mock Image so onload fires asynchronously — jsdom doesn't load images
class MockImage {
  width = 1000;
  height = 800;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  static opens = true;

  set src(_val: string) {
    setTimeout(() => (MockImage.opens ? this.onload : this.onerror)?.(), 0);
  }
}
global.Image = MockImage as unknown as typeof Image;

// ----- constants -----
const RECIPE_ID = "6507a5a5a5a5a5a5a5a5a5a5";
const PHOTO_URL = "https://photos.book-cook.workers.dev/user123/abc.webp";

// ----- helpers -----
function makeWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  Wrapper.displayName = "TestWrapper";
  return Wrapper;
}

const choosePhoto = (): void => {
  fireEvent.change(document.querySelector("input[type='file']")!, {
    target: { files: [new File(["x"], "photo.jpg", { type: "image/jpeg" })] },
  });
};

// ----- tests -----
describe("RecipeCoverUpload", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders no interactive controls when no image", () => {
    render(<RecipeCoverUpload recipeId={RECIPE_ID} imageURL="" />, {
      wrapper: makeWrapper(),
    });
    // With no image, only the hidden file input is rendered — no buttons
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows a cover photo options button when image exists", () => {
    render(
      <RecipeCoverUpload
        recipeId={RECIPE_ID}
        imageURL="https://example.com/cover.jpg"
      />,
      { wrapper: makeWrapper() },
    );
    expect(
      screen.getByRole("button", { name: /cover photo options/i }),
    ).toBeInTheDocument();
  });

  it("reports the photo as gone when it fails to load", () => {
    const onPhotoShownChange = jest.fn();
    render(
      <RecipeCoverUpload
        recipeId={RECIPE_ID}
        imageURL="https://example.com/gone.jpg"
        onPhotoShownChange={onPhotoShownChange}
      />,
      { wrapper: makeWrapper() },
    );
    expect(onPhotoShownChange).toHaveBeenLastCalledWith(true);
    fireEvent.error(screen.getByAltText("Recipe cover photo"));
    expect(onPhotoShownChange).toHaveBeenLastCalledWith(false);
  });

  it("shows no overlay controls when no image", () => {
    render(<RecipeCoverUpload recipeId={RECIPE_ID} imageURL="" />, {
      wrapper: makeWrapper(),
    });
    expect(
      screen.queryByRole("button", { name: /cover photo options/i }),
    ).not.toBeInTheDocument();
  });

  it("says so when a file can't be opened as a photo", async () => {
    MockImage.opens = false;
    render(<RecipeCoverUpload recipeId={RECIPE_ID} imageURL="" />, {
      wrapper: makeWrapper(),
    });
    choosePhoto();
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        expect.stringMatching(/couldn't open that photo/i),
      ),
    );
    MockImage.opens = true;
  });

  it("sends the photo for its recipe", async () => {
    const sent = jest.fn();
    server.use(
      http.post("/api/upload", ({ request }) => {
        sent(new URL(request.url).searchParams.get("recipeId"));
        return HttpResponse.json({ url: PHOTO_URL });
      }),
    );
    render(<RecipeCoverUpload recipeId={RECIPE_ID} imageURL="" />, {
      wrapper: makeWrapper(),
    });
    choosePhoto();
    await waitFor(() => expect(sent).toHaveBeenCalledWith(RECIPE_ID));
    await waitFor(() =>
      expect(screen.queryByRole("button")).not.toBeInTheDocument(),
    );
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("shows why the server refused a photo", async () => {
    server.use(
      http.post("/api/upload", () =>
        HttpResponse.json({ error: "Too many uploads." }, { status: 429 }),
      ),
    );
    render(<RecipeCoverUpload recipeId={RECIPE_ID} imageURL="" />, {
      wrapper: makeWrapper(),
    });
    choosePhoto();
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Too many uploads."),
    );
  });

  it("deletes cover by calling PUT /api/recipes/:id with empty imageURL", async () => {
    const removeSpy = jest.fn();

    server.use(
      http.put(`/api/recipes/${RECIPE_ID}`, async ({ request }) => {
        const body = await request.json();
        removeSpy(body);
        return HttpResponse.json({ message: "Recipe updated successfully" });
      }),
    );

    render(
      <RecipeCoverUpload
        recipeId={RECIPE_ID}
        imageURL="https://example.com/cover.jpg"
      />,
      { wrapper: makeWrapper() },
    );

    // Open the cover options menu
    const optionsBtn = screen.getByRole("button", {
      name: /cover photo options/i,
    });
    fireEvent.click(optionsBtn);

    // Click Delete in the open menu
    const removeItem = await screen.findByText(/^delete$/i);
    fireEvent.click(removeItem);

    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledWith(
        expect.objectContaining({ imageURL: "" }),
      );
    });
  });
});
