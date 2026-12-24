import { ErrorScreen } from "../components/FallbackScreens/ErrorScreen";

export default function ServerError() {
  return (
    <ErrorScreen
      action={{ label: "Reload", onClick: () => window.location.reload() }}
    />
  );
}
