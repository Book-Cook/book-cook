import { takeEarlyResponse } from "./earlyFetch";

/** The server answered, but not with success. */
export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function fetchJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  const early =
    typeof input === "string" && !init ? takeEarlyResponse(input) : undefined;
  const response = await (early ?? fetch(input, init));
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    data = undefined;
  }
  if (!response.ok) {
    const message =
      data && typeof data === "object" && "message" in data
        ? (data as { message?: string }).message
        : response.statusText;
    throw new HttpError(
      message ?? "Network response was not ok",
      response.status,
    );
  }
  return data as T;
}
