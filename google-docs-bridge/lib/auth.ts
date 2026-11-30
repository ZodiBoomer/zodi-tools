import { NextRequest } from "next/server";
import { openCredential } from "./token";

export function requireCredential(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new Error("Missing Authorization: Bearer token. Connect Google on the setup page first.");
  return openCredential(match[1].trim());
}
