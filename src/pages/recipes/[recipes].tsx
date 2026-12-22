import dynamic from "next/dynamic";

const loadRecipePage = () => import("../../components/RecipePage");

// Starts the download while the app hydrates instead of after it.
if (typeof window !== "undefined") {
  void loadRecipePage().catch(() => undefined);
  // A reload or a planned meal opens cook mode directly.
  if (new URLSearchParams(window.location.search).has("cook")) {
    void import("../../components/CookMode").catch(() => undefined);
  }
}

const RecipePage = dynamic(
  () => loadRecipePage().then((mod) => ({ default: mod.RecipePage })),
  {
    loading: () => null,
    ssr: false,
  },
);

export default function Recipes() {
  return <RecipePage />;
}
