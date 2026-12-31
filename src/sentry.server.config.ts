import { captureConsoleIntegration, init } from "@sentry/nextjs";

import {
  DATA_COLLECTION,
  TRACES_SAMPLE_RATE,
  withoutPrivateData,
} from "./utils/sentryPrivacy";

init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  dataCollection: DATA_COLLECTION,
  tracesSampleRate: TRACES_SAMPLE_RATE,
  beforeSend: withoutPrivateData,
  // Node prints its own notices as errors on every start.
  ignoreErrors: [/\b(Experimental|Deprecation)Warning\b/],
  // API routes catch their own errors and log them, so the log is the report.
  integrations: [captureConsoleIntegration({ levels: ["error"] })],
});
