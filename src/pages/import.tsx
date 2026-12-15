import dynamic from "next/dynamic";

import { LoadingScreen } from "../components/FallbackScreens";

const ImportPage = dynamic(
  () =>
    import("../components/ImportPage").then((mod) => ({
      default: mod.ImportPage,
    })),
  { loading: () => <LoadingScreen />, ssr: false },
);

export default function Import() {
  return <ImportPage />;
}
