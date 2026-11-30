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
  if (Array.isArray(obj.content)) {
    for (const child of obj.content) output += extractText(child);
  }
  if (obj.textRun && typeof obj.textRun === "object") {
    const content = (obj.textRun as Record<string, unknown>).content;
    if (typeof content === "string") output += content;
  }
  if (obj.paragraph && typeof obj.paragraph === "object") output += extractText(obj.paragraph);
  if (obj.table && typeof obj.table === "object") output += extractText(obj.table);
  if (obj.tableRows && Array.isArray(obj.tableRows)) output += extractText({ content: obj.tableRows });
  if (obj.tableCells && Array.isArray(obj.tableCells)) output += extractText({ content: obj.tableCells });
  return output;
}
