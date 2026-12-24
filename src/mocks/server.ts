import { setupServer } from "msw/node";

/** Answers nothing by default; each test adds the replies it needs. */
export const server = setupServer();
