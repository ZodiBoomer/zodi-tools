import { NextRequest, NextResponse } from "next/server";
import { sealCredential } from "@/lib/token";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const expectedState = request.cookies.get("gdocs_oauth_state")?.value;
  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) return new NextResponse("Google authorization failed.", { status: 400 });
  if (!code || !state || !expectedState || state !== expectedState) return new NextResponse("OAuth state validation failed. Please restart the connection.", { status: 400 });

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.OAUTH_REDIRECT_URI;
  const documentId = process.env.GOOGLE_DOC_ID;
  if (!clientId || !clientSecret || !redirectUri || !documentId) return new NextResponse("The bridge is not fully configured.", { status: 503 });

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
    cache: "no-store"
  });
  const tokens = await tokenResponse.json() as { access_token?: string; refresh_token?: string; error?: string; error_description?: string };
  if (!tokenResponse.ok || !tokens.access_token) return new NextResponse("Google token exchange failed. Please restart the connection.", { status: 400 });
  if (!tokens.refresh_token) return new NextResponse("Google did not return a refresh token. Revoke this app in Google Account permissions, then reconnect and approve access again.", { status: 400 });

  const userResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${tokens.access_token}` }, cache: "no-store"
  });
  const user = await userResponse.json() as { email?: string; email_verified?: boolean };
  if (!userResponse.ok || !user.email || !user.email_verified) return new NextResponse("Unable to verify the Google account email.", { status: 400 });
  const allowed = process.env.ALLOWED_GOOGLE_EMAIL?.trim().toLowerCase();
  if (allowed && user.email.toLowerCase() !== allowed) return new NextResponse("This Google account is not allowed for this bridge.", { status: 403 });

  const bridgeToken = sealCredential({ refreshToken: tokens.refresh_token, email: user.email, documentId, issuedAt: Date.now() });
  const safeEmail = user.email.replace(/[&<>"']/g, "");
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connexion Google réussie</title><body style="font:16px Arial;max-width:760px;margin:48px auto;padding:24px;color:#172033"><h1>Compte Google connecté</h1><p>Compte autorisé : <b>${safeEmail}</b></p><p>Copie le jeton ci-dessous puis colle-le dans la clé API de ton connecteur ChatGPT privé.</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere;padding:16px;background:#f2f4f7;border-radius:8px">${bridgeToken}</pre><p>Conserve ce jeton comme un mot de passe. Il donne accès au document configuré.</p></body></html>`;
  const response = new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } });
  response.cookies.delete("gdocs_oauth_state");
  return response;
}
