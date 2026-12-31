import {
  breadcrumbsIntegration,
  browserTracingIntegration,
  captureException,
  init,
} from "@sentry/nextjs";

import {
  DATA_COLLECTION,
  TRACES_SAMPLE_RATE,
  withoutPrivateData,
} from "./sentryPrivacy";

export const startSentry = (): ((error: unknown) => void) => {
  init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    dataCollection: DATA_COLLECTION,
    tracesSampleRate: TRACES_SAMPLE_RATE,
    beforeSend: withoutPrivateData,
    integrations: [
      // Both describe what was tapped by its label, which can be a recipe name.
      breadcrumbsIntegration({ dom: false }),
      browserTracingIntegration({ webVitals: { ignore: ["inp"] } }),
    ],
    ignoreErrors: [
      "ResizeObserver loop",
      // The offline library, in a browser that blocks service workers.
      /undefined.*\bwaiting\b/,
      // Being offline is normal in a kitchen, and the app copes with it.
      /^(TypeError: )?(Failed to fetch|Load failed|NetworkError)/,
    ],
  });
  return (error) => void captureException(error);
};
