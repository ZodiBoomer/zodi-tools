import { NextRequest } from "next/server";
import { requireCredential } from "@/lib/auth";
import { extractText, googleDocsRequest } from "@/lib/google";

export const runtime = "nodejs";

type RpcRequest = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
};

type GoogleDocument = {
  documentId: string;
  title?: string;
  body?: { content?: Array<{ endIndex?: number }> };
};

const toolDefinitions = [
  {
    name: "read_google_doc",
    description: "Read the single Google Doc connected to this bridge. No document ID is accepted because access is restricted to the configured document.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false }
  },
  {
    name: "append_to_google_doc",
    description: "Append the supplied text to the end of the connected Google Doc. Only call when the user explicitly asks to add this text.",
    inputSchema: {
      type: "object",
      properties: { text: { type: "string", minLength: 1, description: "Exact text to append." } },
      required: ["text"],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false }
  },
  {
    name: "replace_text_in_google_doc",
    description: "Replace every exact, case-sensitive occurrence of findText in the connected Google Doc. Only call when the user explicitly asks for this precise replacement.",
    inputSchema: {
      type: "object",
      properties: {
        findText: { type: "string", minLength: 1, description: "Exact text to find." },
        replaceText: { type: "string", description: "Replacement text; may be empty." }
      },
      required: ["findText", "replaceText"],
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true }
  }
];

function rpcResult(id: string | number, result: unknown) {
  return Response.json({ jsonrpc: "2.0", id, result }, { headers: { "cache-control": "no-store" } });
}

function rpcError(id: string | number | null, code: number, message: string) {
  return Response.json({ jsonrpc: "2.0", id, error: { code, message } }, { headers: { "cache-control": "no-store" } });
}

function toolText(value: unknown, isError = false) {
  return { content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }], isError };
}

export async function POST(request: NextRequest) {
  let payload: RpcRequest;
  try {
    payload = await request.json() as RpcRequest;
  } catch {
    return rpcError(null, -32700, "Invalid JSON.");
  }

  if (payload.jsonrpc !== "2.0" || typeof payload.method !== "string") {
    return rpcError(typeof payload.id === "string" || typeof payload.id === "number" ? payload.id : null, -32600, "Invalid JSON-RPC request.");
  }

  const id = typeof payload.id === "string" || typeof payload.id === "number" ? payload.id : null;
  if (payload.method.startsWith("notifications/")) return new Response(null, { status: 202 });

  if (payload.method === "initialize") {
    if (id === null) return new Response(null, { status: 202 });
    return rpcResult(id, {
      protocolVersion: "2025-03-26",
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: "google-docs-bridge", version: "0.1.0" }
    });
  }

  if (payload.method === "ping") return id === null ? new Response(null, { status: 202 }) : rpcResult(id, {});
  if (payload.method === "tools/list") return id === null ? new Response(null, { status: 202 }) : rpcResult(id, { tools: toolDefinitions });
  if (payload.method !== "tools/call") return rpcError(id, -32601, "Method not found.");
  if (id === null) return new Response(null, { status: 202 });

  try {
    const credential = requireCredential(request);
    const params = payload.params || {};
    const name = params.name;
    const args = (params.arguments && typeof params.arguments === "object" ? params.arguments : {}) as Record<string, unknown>;

    if (name === "read_google_doc") {
      const doc = await googleDocsRequest<GoogleDocument>(credential, `/documents/${encodeURIComponent(credential.documentId)}`);
      return rpcResult(id, toolText({
        documentId: doc.documentId,
        title: doc.title || "",
        text: extractText(doc.body),
        connectedAccount: credential.email
      }));
    }

    if (name === "append_to_google_doc") {
      const text = args.text;
      if (typeof text !== "string" || !text.trim()) return rpcResult(id, toolText("The text argument is required.", true));
      const doc = await googleDocsRequest<GoogleDocument>(credential, `/documents/${encodeURIComponent(credential.documentId)}`);
      const contents = doc.body?.content || [];
      const endIndex = contents.length ? (contents[contents.length - 1].endIndex || 2) - 1 : 1;
      await googleDocsRequest(credential, `/documents/${encodeURIComponent(credential.documentId)}:batchUpdate`, {
        method: "POST",
        body: JSON.stringify({ requests: [{ insertText: { location: { index: Math.max(1, endIndex) }, text } }] })
      });
      return rpcResult(id, toolText({ ok: true, action: "append", charactersAdded: text.length }));
    }

    if (name === "replace_text_in_google_doc") {
      const findText = args.findText;
      const replaceText = args.replaceText;
      if (typeof findText !== "string" || !findText || typeof replaceText !== "string") {
        return rpcResult(id, toolText("findText and replaceText string arguments are required.", true));
      }
      const result = await googleDocsRequest<{ replies?: Array<{ replaceAllText?: { occurrencesChanged?: number } }> }>(
        credential,
        `/documents/${encodeURIComponent(credential.documentId)}:batchUpdate`,
        {
          method: "POST",
          body: JSON.stringify({ requests: [{ replaceAllText: { containsText: { text: findText, matchCase: true }, replaceText } }] })
        }
      );
      return rpcResult(id, toolText({
        ok: true,
        action: "replace",
        occurrencesChanged: result.replies?.[0]?.replaceAllText?.occurrencesChanged ?? 0
      }));
    }

    return rpcResult(id, toolText(`Unknown tool: ${String(name)}`, true));
  } catch (error) {
    return rpcResult(id, toolText(error instanceof Error ? error.message : "Google Docs operation failed.", true));
  }
}

export async function GET() {
  return Response.json({ error: "Use POST with the Streamable HTTP MCP protocol." }, { status: 405 });
}
