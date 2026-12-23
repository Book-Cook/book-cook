import { RecipePage } from "../../components/RecipePage";
import { loadTextEditor } from "../../components/TextEditor/loadTextEditor";

// Starts the download while the app hydrates instead of after it.
if (typeof window !== "undefined") {
  void loadTextEditor().catch(() => undefined);
  // A reload or a planned meal opens cook mode directly.
  if (new URLSearchParams(window.location.search).has("cook")) {
    void import("../../components/CookMode").catch(() => undefined);
  }
}

export default function Recipes() {
  return <RecipePage />;
}
