export const runtime = "nodejs";
export async function GET() {
  return Response.json({
    ok: true,
    service: "google-docs-bridge",
    oauthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.OAUTH_REDIRECT_URI),
    documentConfigured: Boolean(process.env.GOOGLE_DOC_ID),
    encryptionConfigured: Boolean(process.env.TOKEN_ENCRYPTION_KEY)
  });
}
