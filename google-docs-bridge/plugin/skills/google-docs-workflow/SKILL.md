---
name: google-docs-workflow
description: Use when the user asks to read or edit the single Google Doc connected through Google Docs Bridge.
---

# Google Docs workflow

- Use `read_google_doc` to inspect the connected document.
- The connection is intentionally restricted to one preconfigured Google Doc; never request or invent another document ID.
- Before any write, ensure the user has explicitly requested the exact change. Ask one precise clarification if the target text or replacement is ambiguous.
- Use `append_to_google_doc` only for text the user explicitly wants added at the end.
- Use `replace_text_in_google_doc` only for an exact, case-sensitive replacement. It replaces every matching occurrence, so report the returned count.
- Never claim a change succeeded unless the MCP tool confirms it.
- Do not expose, repeat, or store the bridge token. Treat it as a password.
