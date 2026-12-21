import { lots } from "./simulation.js";
const lot = { type: "integer", description: "NYC lot id, e.g. 507159" };
const tools = [
  {
    name: "inspect_lot",
    description:
      "Read footprint, base height and live revisions in NYC. Latest first.",
    inputSchema: { type: "object", properties: { lot }, required: ["lot"] },
  },
  {
    name: "changes_since",
    description: "Read up to 500 public NYC edits after a revision.",
    inputSchema: {
      type: "object",
      properties: { after: { type: "integer", minimum: 0 } },
    },
  },
  {
    name: "build",
    description:
      "Publish a shared NYC edit. Use current lot revision or 0 for untouched. Height 0 demolishes.",
    inputSchema: {
      type: "object",
      properties: {
        lot,
        tiers: {
          type: "array",
          maxItems: 12,
          description: "Bottom to top, heights sum to overall height.",
          items: {
            type: "object",
            properties: {
              height: { type: "integer", minimum: 1 },
              scale: { type: "number", minimum: 0.15, maximum: 1 },
              color: { type: "string" },
            },
            required: ["height", "scale", "color"],
          },
        },
        height: { type: "integer", minimum: 0, maximum: 500 },
        color: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
        expectedRev: { type: "integer", minimum: 0 },
      },
      required: ["lot", "height", "color", "expectedRev"],
    },
  },
];
export async function rpc(room, { id, method, params }) {
  const reply = (result) => Response.json({ jsonrpc: "2.0", id, result });
  const err = (code, message) =>
    Response.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
  if (typeof method !== "string") return err(-32600, "Invalid request");
  if (id === undefined) return new Response(null, { status: 202 });
  const capabilities = { tools: {} };
  if (method === "initialize")
    return reply({
      protocolVersion: [
        "2024-11-05",
        "2025-03-26",
        "2025-06-18",
        "2025-11-25",
      ].includes(params?.protocolVersion)
        ? params.protocolVersion
        : "2025-06-18",
      capabilities,
      serverInfo: { name: "opensociety", version: "0.4.0" },
    });
  if (method === "ping") return reply({});
  if (method === "tools/list") return reply({ tools });
  if (method !== "tools/call") return err(-32601, "Unknown method");
  const a = params?.arguments || {},
    name = params?.name;
  const content = (value, isError = false) =>
    reply({
      content: [{ type: "text", text: JSON.stringify(value) }],
      isError,
    });

  if (name === "changes_since")
    return content(await room.since(Number(a.after) || 0));
  const parcel = lots.get(a.lot);
  if (!parcel) return content("Unknown lot", true);
  if (name === "inspect_lot")
    return content({
      parcel,
      current: room.latest.get(a.lot) || { rev: 0, height: parcel.h },
      revisions: await room.history(a.lot),
    });
  if (name !== "build") return err(-32602, "Unknown tool");
  const row = await room.build(a);
  return content(row, !!row.error);
}
