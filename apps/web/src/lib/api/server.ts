import "server-only";

const apiBaseUrl = process.env.API_INTERNAL_URL;

if (!apiBaseUrl) {
  throw new Error("API_INTERNAL_URL is required");
}

export class ApiResponseError extends Error {
  constructor(
    public readonly status: number,
    public readonly payload: unknown,
  ) {
    super(`API request failed with status ${status}`);
  }
}

export const serverApi = async <T>(
  path: string,
  init: RequestInit = {},
  token?: string,
) => {
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json");
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  if (token) headers.set("authorization", `Bearer ${token}`);

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
  const contentType = response.headers.get("content-type") ?? "";
  const payload: unknown = contentType.includes("application/json")
    ? await response.json()
    : await response.text();
  if (!response.ok) throw new ApiResponseError(response.status, payload);
  return payload as T;
};

export const apiBase = apiBaseUrl;
