import { useRouter } from "next/router";

import { ErrorScreen } from "../components/FallbackScreens/ErrorScreen";

export default function NotFound() {
  const router = useRouter();
  return (
    <ErrorScreen
      title="Page not found"
      message="The link may be wrong, or the page may have moved."
      action={{ label: "Go home", onClick: () => void router.push("/") }}
    />
  );
}
