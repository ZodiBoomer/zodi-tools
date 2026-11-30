import { NextRequest } from "next/server";
import { requireCredential } from "@/lib/auth";
import { extractText, googleDocsRequest } from "@/lib/google";

export const runtime = "nodejs";

type GoogleDocument = { documentId: string; title?: string; body?: { content?: Array<{ endIndex?: number }> } };

export async function GET(request: NextRequest) {
  try {
    const credential = requireCredential(request);
    const doc = await googleDocsRequest<GoogleDocument>(credential, `/documents/${encodeURIComponent(credential.documentId)}`);
    return Response.json({ documentId: doc.documentId, title: doc.title || "", text: extractText(doc.body), account: credential.email });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to read the document." }, { status: 400 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const credential = requireCredential(request);
    const body = await request.json() as { action?: string; text?: string; findText?: string; replaceText?: string };
    if (body.action === "append") {
      if (!body.text?.trim()) return Response.json({ error: "text is required." }, { status: 400 });
      const doc = await googleDocsRequest<GoogleDocument>(credential, `/documents/${encodeURIComponent(credential.documentId)}`);
      const contents = doc.body?.content || [];
      const endIndex = contents.length ? (contents[contents.length - 1].endIndex || 2) - 1 : 1;
      await googleDocsRequest(credential, `/documents/${encodeURIComponent(credential.documentId)}:batchUpdate`, {
        method: "POST", body: JSON.stringify({ requests: [{ insertText: { location: { index: Math.max(1, endIndex) }, text: body.text } }] })
      });
      return Response.json({ ok: true, action: "append" });
    }
    if (body.action === "replace") {
      if (!body.findText) return Response.json({ error: "findText is required." }, { status: 400 });
      const result = await googleDocsRequest<{ replies?: Array<{ replaceAllText?: { occurrencesChanged?: number } }> }>(credential, `/documents/${encodeURIComponent(credential.documentId)}:batchUpdate`, {
        method: "POST", body: JSON.stringify({ requests: [{ replaceAllText: { containsText: { text: body.findText, matchCase: true }, replaceText: body.replaceText ?? "" } }] })
      });
      return Response.json({ ok: true, action: "replace", occurrencesChanged: result.replies?.[0]?.replaceAllText?.occurrencesChanged ?? 0 });
    }
    return Response.json({ error: "action must be 'append' or 'replace'." }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Unable to modify the document." }, { status: 400 });
  }
}
