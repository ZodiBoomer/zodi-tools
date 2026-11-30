import type { BridgeCredential } from "./token";

const DOCS_API = "https://docs.googleapis.com/v1";

export async function getGoogleAccessToken(credential: BridgeCredential): Promise<string> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google OAuth client credentials are not configured.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: credential.refreshToken,
      grant_type: "refresh_token"
    }),
    cache: "no-store"
  });
  const data = await response.json() as { access_token?: string; error?: string; error_description?: string };
  if (!response.ok || !data.access_token) throw new Error(data.error_description || data.error || "Google token refresh failed.");
  return data.access_token;
}

export async function googleDocsRequest<T>(credential: BridgeCredential, path: string, init?: RequestInit): Promise<T> {
  const accessToken = await getGoogleAccessToken(credential);
  const response = await fetch(`${DOCS_API}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${accessToken}`,
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...init?.headers
    },
    cache: "no-store"
  });
  const data = await response.json() as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(data.error?.message || `Google Docs API returned HTTP ${response.status}.`);
  return data;
}

export function extractText(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const obj = value as Record<string, unknown>;
  let output = "";
  if (typeof (obj.textRun as Record<string, unknown> | undefined)?.content === "string") {
    output += (obj.textRun as Record<string, unknown>).content as string;
  }
  for (const key of ["content", "elements", "tableRows", "tableCells"]) {
    if (Array.isArray(obj[key])) {
      for (const child of obj[key] as unknown[]) output += extractText(child);
    }
  }
  for (const key of ["paragraph", "table"]) {
    if (obj[key] && typeof obj[key] === "object") output += extractText(obj[key]);
  }
  return output;
}
