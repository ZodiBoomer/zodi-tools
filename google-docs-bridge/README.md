# Google Docs Bridge

Private Vercel service for one explicitly configured Google Doc.

## Security model
- OAuth 2.0 authorization-code flow with offline access.
- Google scope limited to `documents`; OpenID email is used only to identify the connected account.
- The document ID is fixed by `GOOGLE_DOC_ID`; callers cannot choose another file.
- The refresh token is encrypted using AES-256-GCM in the bridge token.
- API calls require `Authorization: Bearer <bridge-token>`.
- No Google password, client secret, or refresh token is stored in the repository.

## Vercel environment variables
Set all values in Vercel Project Settings > Environment Variables:
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET` (Sensitive)
- `OAUTH_REDIRECT_URI` (must exactly match the Google OAuth client redirect URI)
- `GOOGLE_DOC_ID` (preconfigured for the user's existing document)
- `TOKEN_ENCRYPTION_KEY` (Sensitive; base64-encoded 32 random bytes)
- `ALLOWED_GOOGLE_EMAIL` (optional account allowlist)

Generate an encryption key with:
`openssl rand -base64 32`

## OAuth setup
Create a Google OAuth 2.0 Web application client. Add the deployed callback URL as an authorized redirect URI:
`https://<deployment-domain>/api/oauth/callback`

## API
- `GET /api/health`: configuration status only.
- `GET /api/document`: read the configured document.
- `POST /api/document`: append text or replace all exact occurrences of text.
- `GET /api/oauth/start`: start Google authorization.
