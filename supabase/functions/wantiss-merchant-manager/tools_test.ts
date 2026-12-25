import type { SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { Client } from "npm:@modelcontextprotocol/sdk@1.32.2/client/index.js";
import { McpServer } from "npm:@modelcontextprotocol/sdk@1.32.2/server/mcp.js";
import { InMemoryTransport } from "npm:@modelcontextprotocol/sdk@1.32.2/inMemory.js";
import { registerTools } from "./tools.ts";
import { extractSnapshot } from "../wantiss-import-worker/contract.ts";
import jpeg from "npm:jpeg-js@0.4.4";

Deno.test("MCP advertises merchant tools and validates each batch item before invoking General", async () => {
  const seen: Record<string, unknown>[] = [];
  const db = {
    rpc: (_name: string, input: Record<string, unknown>) => {
      seen.push(input);
      return { data: { draft_id: "saved", status: "draft" }, error: null };
    },
  } as unknown as SupabaseClient;
  const server = new McpServer({ name: "Wantiss Merchant Manager test", version: "0.1.0" });
  registerTools(server, db, "test-access-hash", "https://manager.example.invalid/mcp");
  const [caller, handler] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "MCP test client", version: "0.1.0" });
  await server.connect(handler);
  await client.connect(caller);
  try {
    const { tools } = await client.listTools();
    if (!["submit_product_for_review", "publish_product"].every((name) =>
      tools.some((tool: { name: string }) => tool.name === name)) ||
      tools.some((tool: { name: string }) => /wallet|payment|moderate|sql/.test(tool.name))) throw Error("unexpected tool surface");
    const key = crypto.randomUUID();
    const result = await client.callTool({
      name: "create_product_drafts",
      arguments: {
        business_id: crypto.randomUUID(),
        items: [{ title: "Fixture product", operation_key: key }, { title: "", operation_key: crypto.randomUUID() }],
      },
    });
    const first = (result.content as { text: string }[])[0];
    const items = JSON.parse(first.text);
    if (seen.length !== 1 || seen[0].p_key !== key || items[0].status !== "draft" || items[1].error !== "INVALID_DRAFT") {
      throw Error("batch validation or idempotency key forwarding failed");
    }

    const supplierId = "0000" + "a".repeat(43);
    const row = {
      itemId: supplierId, title: "Fixture Bag", shopId: "123456", shopName: "Fixture Shop",
      price: 70.54, currency: "CNY", details: true, imageUrl: "https://img.alicdn.com/fixture.jpg",
      url: `https://item.taobao.com/item.htm?id=${supplierId}`,
    };
    if (extractSnapshot("taobao_v1", { platform: "taobao", source_product_id: supplierId }, [row])) {
      throw Error("The link worker unexpectedly accepted a shop export ID");
    }
    const apify = { adapter: "taobao_v1", product_id: supplierId, record: row, operation_key: crypto.randomUUID() };
    const imported = await client.callTool({
      name: "create_product_drafts",
      arguments: {
        business_id: crypto.randomUUID(),
        items: [{ apify }, { apify: { ...apify, record: { ...row, url: "https://example.invalid/" } } }],
      },
    });
    const importedItems = JSON.parse((imported.content as { text: string }[])[0].text);
    const snapshot = seen[1]?.p_snapshot as { source_product_id?: string; data?: { shopId?: string } };
    if (seen[1]?.p_key !== apify.operation_key || importedItems[0].status !== "draft" ||
      importedItems[1].error !== "APIFY_RECORD_UNVERIFIED" || snapshot?.source_product_id !== supplierId ||
      snapshot.data?.shopId !== "123456") throw Error("Batch Apify shop source validation failed");

    const review = { business_id: crypto.randomUUID(), draft_id: crypto.randomUUID(), revision: 3, operation_key: crypto.randomUUID() };
    await client.callTool({ name: "submit_product_for_review", arguments: review });
    const submitted = seen[2];
    const payload = submitted?.p as { draft_id?: string; revision?: number } | undefined;
    if (submitted?.p_operation !== "submit_product_for_review" || submitted.p_business !== review.business_id ||
      submitted.p_key !== review.operation_key || payload?.draft_id !== review.draft_id ||
      payload.revision !== review.revision) throw Error("Moderation submission lost its business, revision or operation key");
  } finally {
    await client.close();
    await server.close();
  }
});

Deno.test("pilot batch stores a real cover, preserves confirmed stock and publishes at the resulting revision", async () => {
  const permitted = crypto.randomUUID();
  const unrelated = crypto.randomUUID();
  const product = crypto.randomUUID();
  const sku = crypto.randomUUID();
  const market = crypto.randomUUID();
  const draft = { revision: 2, status: "draft", market_id: market, merchant_direct_publication: true, publication_enabled: true,
    rights_confirmed: false, stock: null, sku_rows: [{ id: sku, name: "Brown", price_minor: 1252, stock: null }] };
  const operations: string[] = [];
  const db = {
    rpc: (name: string, input: Record<string, unknown>) => {
      const operation = input.p_operation ?? name;
      const fields = input.p as Record<string, unknown> | undefined;
      operations.push(String(operation));
      if (operation === "get_product_draft") return { data: fields?.draft_id === permitted ? draft : null,
        error: fields?.draft_id === permitted ? null : { message: "GENERAL_DRAFT_NOT_FOUND" } };
      if (operation === "wantiss_merchant_manager_prepare_pilot_market") {
        if (input.p_market !== market || input.p_draft !== permitted) throw Error("pilot scope was lost");
        return { data: input.p_revision, error: null };
      }
      if (operation === "media_actor") return { data: { actor: "fixture-actor" }, error: null };
      if (operation === "wantiss_general_media_context") return { data: { assets: [] }, error: null };
      if (operation === "update_product_draft") {
        const variants = fields?.variants as { stock: number }[];
        if (fields?.rights_confirmed !== true || variants[0].stock !== 0 || fields.revision !== 2 ||
          fields.title !== "Pillow crossbody bag") throw Error("pilot draft fields were lost");
        draft.revision++;
        return { data: { revision: draft.revision }, error: null };
      }
      if (operation === "wantiss_general_media_admit") return { data: { id: "fixture-photo", object_path: "fixture.jpg" }, error: null };
      if (operation === "wantiss_general_media_finish") {
        if (!input.p_success) throw Error("JPEG upload failed");
        draft.revision++;
        return { data: {}, error: null };
      }
      if (operation === "publish_approved_product") {
        if (fields?.revision !== 4) throw Error("missing photo revision");
        return { data: { product_id: product }, error: null };
      }
      throw Error(`Unexpected operation: ${operation}`);
    },
    storage: { from: () => ({ upload: (_path: string, bytes: Uint8Array) => {
      if (bytes[0] !== 255 || bytes[1] !== 216) throw Error("Cover was not a JPEG");
      return { error: null };
    } }) },
  } as unknown as SupabaseClient;
  const server = new McpServer({ name: "Pilot publication test", version: "0.1.0" });
  registerTools(server, db, "test-access-hash", "https://manager.example.invalid/mcp");
  const [caller, handler] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "MCP test client", version: "0.1.0" });
  await server.connect(handler);
  await client.connect(caller);
  try {
    const cover = btoa(String.fromCharCode(...jpeg.encode({ width: 64, height: 64, data: new Uint8Array(64 * 64 * 4) }, 75).data));
    const result = await client.callTool({ name: "publish_product", arguments: {
      business_id: crypto.randomUUID(), draft_id: permitted, operation_key: crypto.randomUUID(), revision: 2,
      catalogue_batch: { authorized_use: true, market_id: market, jpeg_base64: cover, title: "Pillow crossbody bag",
        additional: [{ draft_id: unrelated, operation_key: crypto.randomUUID(), revision: 2, jpeg_base64: cover }] },
    } });
    const rows = JSON.parse((result.content as { text: string }[])[0].text);
    if (rows[0].product_id !== product || rows[1].error !== "GENERAL_DRAFT_NOT_FOUND" ||
      operations.filter((operation) => operation === "publish_approved_product").length !== 1) throw Error("pilot batch authorization failed");
  } finally {
    await client.close();
    await server.close();
  }
});


Deno.test("merchant draft update accepts all 170 genuine SKUs in one revision and still bounds the payload", async () => {
  const seen: Record<string, unknown>[] = [];
  const db = {
    rpc: (_name: string, input: Record<string, unknown>) => {
      if (input.p_operation === "get_product_draft") return { data: { source_facts: {} }, error: null };
      seen.push(input);
      return { data: { status: "draft", revision: 8 }, error: null };
    },
  } as unknown as SupabaseClient;
  const server = new McpServer({ name: "Large variant draft test", version: "0.1.0" });
  registerTools(server, db, "test-access-hash", "https://manager.example.invalid/mcp");
  const [caller, handler] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "MCP test client", version: "0.1.0" });
  await server.connect(handler);
  await client.connect(caller);
  try {
    const variants = Array.from({ length: 170 }, (_, index) => ({
      id: crypto.randomUUID(), name: `Design ${Math.floor(index / 5) + 1} / Size ${index % 5 + 1}`,
      price_minor: 367, stock: index < 160 ? 2600 : 0, source_sku_id: String(1000000 + index),
    }));
    const input = {
      business_id: crypto.randomUUID(), draft_id: crypto.randomUUID(), revision: 7,
      operation_key: crypto.randomUUID(), variants, stock: 416000,
    };
    const result = await client.callTool({ name: "update_product_draft", arguments: input });
    const payload = seen[0]?.p as { variants?: typeof variants; stock?: number; revision?: number };
    if (result.isError || seen.length !== 1 || seen[0]?.p_operation !== "update_product_draft" ||
      seen[0]?.p_business !== input.business_id || seen[0]?.p_key !== input.operation_key ||
      payload?.revision !== 7 || payload?.stock !== 416000 ||
      JSON.stringify(payload?.variants) !== JSON.stringify(variants)) {
      throw Error("The complete 170-SKU revision, identity or inventory was not forwarded");
    }
    const overLimit = Array.from({ length: 251 }, (_, index) => ({
      id: crypto.randomUUID(), name: `Variant ${index}`, price_minor: 367, stock: 0,
      source_sku_id: String(2000000 + index),
    }));
    try {
      const rejected = await client.callTool({
        name: "update_product_draft",
        arguments: { ...input, operation_key: crypto.randomUUID(), variants: overLimit },
      });
      if (!rejected.isError) throw Error("Oversized input was accepted");
    } catch (error) {
      if (error instanceof Error && error.message === "Oversized input was accepted") throw error;
    }
    if (seen.length !== 1) throw Error("Oversized input reached the merchant RPC");
  } finally {
    await client.close();
    await server.close();
  }
});


Deno.test("compact source inventory preserves 170 identities and rejects truncated replacement", async () => {
  const business = crypto.randomUUID(), draft = crypto.randomUUID();
  const skus = Array.from({ length: 170 }, (_, i) => ({
    id: crypto.randomUUID(), name: `Design ${i}`, source_sku_id: String(100000 + i), stock: null, price_minor: null,
  }));
  const sourceRows = skus.map((sku, i) => ({ source_sku_id: sku.source_sku_id, price_cny: i === 0 ? 20 : 16.5, stock: i < 160 ? 400 : 0 }));
  let state: Record<string, unknown> = { id: draft, status: "draft", revision: 11, currency: "USD", stock: null,
    price_minor: 367, supplier_reference: { product_id: "123456", platform: "1688" },
    source_facts: { currency: "CNY", skus: sourceRows }, sku_rows: skus };
  const writes: Record<string, unknown>[] = [];
  const db = { rpc: (_name: string, input: Record<string, unknown>) => {
    if (input.p_operation === "get_product_draft") return { data: state, error: null };
    if (input.p_operation === "update_product_draft") {
      const payload = input.p as Record<string, unknown>;
      writes.push(payload);
      state = { ...state, sku_rows: payload.variants, stock: payload.stock, price_minor: payload.retail_price_minor, revision: 12 };
      return { data: { draft_id: draft, status: "draft", revision: 12 }, error: null };
    }
    throw Error("unexpected RPC");
  } } as unknown as SupabaseClient;
  const server = new McpServer({ name: "Compact source test", version: "0.1.0" });
  registerTools(server, db, "test-access", "https://manager.example.invalid/mcp");
  const [caller, handler] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "Test client", version: "0.1.0" });
  await server.connect(handler); await client.connect(caller);
  try {
    const bad = await client.callTool({ name: "update_product_draft", arguments: {
      business_id: business, draft_id: draft, operation_key: crypto.randomUUID(), revision: 11, variants: skus.slice(0,150)
    } });
    if (!bad.isError || writes.length) throw Error("partial source replacement reached the write");
    const good = await client.callTool({ name: "confirm_source_sku_retail_inventory", arguments: {
      business_id: business, draft_id: draft, operation_key: crypto.randomUUID(), revision: 11,
      source_product_id: "123456", expected_source_skus: 170, usd_per_cny_millionths: 149574,
      markup_minor: 120, stock_per_available_sku: 2600, confirmed: true
    } });
    const payload = writes[0]?.variants as Array<{id:string;source_sku_id:string;price_minor:number;stock:number}>;
    if (good.isError || writes.length !== 1 || payload.length !== 170 || payload[0].price_minor !== 419 ||
      payload[1].price_minor !== 367 || payload[159].stock !== 2600 || payload[160].stock !== 0 ||
      writes[0].stock !== 416000 || payload.some((row, i) => row.id !== skus[i].id || row.source_sku_id !== skus[i].source_sku_id)) {
      throw Error("compact update lost identity, inventory or exact base price");
    }
  } finally { await client.close(); await server.close(); }
});
