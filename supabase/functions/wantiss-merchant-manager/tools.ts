import type { SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import type { McpServer } from "npm:@modelcontextprotocol/sdk@1.32.2/server/mcp.js";
import { z } from "npm:zod@4.3.6";
import { registerMediaTools } from "./media.ts";
import { extractSnapshot, REGISTRY } from "../wantiss-import-worker/contract.ts";

const id = z.uuid();
const currency = z.enum(["USD", "HTG", "DOP", "PHP", "CAD"]);
const retail = z.number().int().min(1).max(100_000_000_000);
const inventory = z.number().int().min(0).max(100_000_000);
const source = z.object({ platform: z.enum(["taobao", "1688"]), product_id: z.string().regex(/^\d{1,32}$/) }).strict();
const variant = z.object({
  id, name: z.string().trim().min(1).max(500),
  price_minor: retail.nullable(), stock: inventory.nullable(),
  source_sku_id: z.string().max(160).nullable().optional(),
}).strict();

const productFields = {
  title: z.string().trim().min(1).max(4096),
  description: z.string().max(30_000),
  currency: currency.nullable(),
  retail_price_minor: retail.nullable(),
  compare_at_minor: retail.nullable(),
  stock: inventory.nullable(),
  category: z.string().trim().max(160).nullable(),
  market_id: id.nullable(),
  weight_grams: z.number().int().min(1).max(1_000_000).nullable(),
  rights_confirmed: z.boolean(),
  variants: z.array(variant).max(150),
  source,
};
const fields = z.object(productFields).partial();
const create = fields.extend({ title: productFields.title, operation_key: id }).strict();
const update = fields.extend({ draft_id: id, revision: z.number().int().min(1), operation_key: id }).strict();
const business = { business_id: id };
const operation = { ...business, operation_key: id };
const apifyStage = z.object({
  operation_key: id,
  adapter: z.enum(["taobao_v1", "1688_primary_v1", "1688_fallback_v1"]),
  product_id: z.string().regex(/^(?:\d{1,32}|0000[A-Za-z0-9_-]{43})$/),
  record: z.record(z.string(), z.unknown()),
  overrides: fields.omit({ source: true }).strict().optional(),
}).strict();
const batchApify = z.object({ apify: apifyStage }).strict();
const draft = { ...business, draft_id: id };
const revision = { ...draft, operation_key: id, revision: z.number().int().min(1) };
const scope = "wantiss.catalogue.manage";
const securitySchemes = [{ type: "oauth2", scopes: [scope] }];

const ok = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data) }] });
const failed = (code: string) => ({ isError: true, ...ok({ error: code }) });
const readableErrors = /^(MANAGER_NOT_AUTHORIZED|MANAGER_IDEMPOTENCY_CONFLICT|INVALID_SUPPLIER_REFERENCE|SUPPLIER_DUPLICATE|GENERAL_[A-Z_]+)$/;

export function registerTools(server: McpServer, db: SupabaseClient, access: string, resource: string, consentUrl?: string) {
  async function stageApify(businessId: string, input: z.infer<typeof apifyStage>) {
    const snapshot = extractSnapshot(input.adapter, {
      platform: REGISTRY[input.adapter].platform, source_product_id: input.product_id,
    }, [input.record], true);
    if (!snapshot) return failed("APIFY_RECORD_UNVERIFIED");
    const { data, error } = await db.rpc("wantiss_merchant_manager_stage_apify", {
      p_access: access, p_resource: resource, p_business: businessId, p_key: input.operation_key,
      p_fields: input.overrides ?? {}, p_snapshot: snapshot,
    });
    if (error) return failed(error.code === "23505" ? "SUPPLIER_DUPLICATE" :
      readableErrors.test(error.message) ? error.message : "OPERATION_REJECTED");
    return ok(data);
  }

  async function call(name: string, input: Record<string, unknown>) {
    const { business_id = null, operation_key = null, ...args } = input;
    const { data, error } = await db.rpc("wantiss_merchant_manager_tool", {
      p_access: access, p_resource: resource, p_operation: name, p_business: business_id, p_key: operation_key, p: args,
    });
    if (error) {
      if (error.code === "23505" && !readableErrors.test(error.message)) return failed("SUPPLIER_DUPLICATE");
      return failed(readableErrors.test(error.message) ? error.message : "OPERATION_REJECTED");
    }
    return ok(data);
  }

  function tool<T extends z.ZodRawShape>(
    name: string,
    description: string,
    inputSchema: T,
    readOnlyHint = true,
    operationName = name,
  ) {
    server.registerTool(name, {
      title: name.replaceAll("_", " "), description, inputSchema, _meta: { securitySchemes },
      annotations: { readOnlyHint, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    }, async (args: Record<string, unknown>) => await call(operationName, args));
  }

  registerMediaTools(server, db, access, resource);
  tool("get_authenticated_merchant", "Get the Wantiss identity linked to this connection.", {});
  tool("list_my_businesses", "List only General workspaces explicitly authorized for this connection.", {});
  tool("list_product_categories", "List categories already used in this business. General also accepts a new category name.", business);
  tool("list_markets", "List active General selling markets.", business);
  tool("list_my_general_products", "List or search the merchant's drafts, including revision and publication status.", {
    ...business, query: z.string().trim().max(200).optional(), offset: z.number().int().min(0).max(3000).optional(),
  });
  tool("get_product_draft", "Read a private product draft, including moderation status and feedback.", draft);
  tool("find_supplier_duplicate", "Find a matching Taobao or 1688 product ID already recorded in this business.", { ...business, source });
  tool("create_product_draft", "Create a private General draft. Retail prices are merchant inputs in minor currency units.", {
    ...business, ...create.shape,
  }, false);
  tool("update_product_draft", "Apply supplied fields to a draft at the specified revision. Omitted fields keep their existing values.", {
    ...business, ...update.shape,
  }, false);

  server.registerTool("create_product_drafts", {
    title: "Create a batch of product drafts",
    description: "Create up to ten private drafts, including items with an apify object carrying a retrieved actor record. Each item has its own validation and result. Reuse operation keys on a retry.",
    inputSchema: { ...business, items: z.array(z.unknown()).min(1).max(10) },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { securitySchemes },
  }, async ({ business_id, items }: { business_id: string; items: unknown[] }) => {
    const results = [];
    for (const [index, item] of items.entries()) {
      if (item && typeof item === "object" && "apify" in item) {
        const parsed = batchApify.safeParse(item);
        if (!parsed.success) {
          results.push({ index, error: "INVALID_DRAFT", fields: parsed.error.issues.map((issue) => issue.path.join(".")) });
          continue;
        }
        const result = await stageApify(business_id, parsed.data.apify);
        results.push({ index, ...JSON.parse(result.content[0].text) });
        continue;
      }
      const parsed = create.safeParse(item);
      if (!parsed.success) {
        results.push({ index, error: "INVALID_DRAFT", fields: parsed.error.issues.map((issue) => issue.path.join(".")) });
        continue;
      }
      const result = await call("create_product_draft", { business_id, ...parsed.data });
      results.push({ index, ...JSON.parse(result.content[0].text) });
    }
    return ok(results);
  });

  server.registerTool("stage_apify_product", {
    description: "Create a private draft from one genuine output row already retrieved from the supported Apify actor. Does not run an actor. Keep retail price and inventory separate and pass only explicitly approved values.",
    inputSchema: { ...business, ...apifyStage.shape },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { securitySchemes },
  }, async ({ business_id, ...input }: { business_id: string } & z.infer<typeof apifyStage>) =>
    await stageApify(business_id, input));

  server.registerTool("get_apify_source_facts", {
    description: "Read the private supplier facts recorded for this draft, including uncertainty warnings and provider extraction time when supplied.",
    inputSchema: draft, annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { securitySchemes },
  }, async (input: Record<string, unknown>) => {
    const { data, error } = await db.rpc("wantiss_merchant_manager_source_facts", {
      p_access: access, p_resource: resource, p_business: input.business_id, p_draft: input.draft_id,
    });
    return error ? failed("OPERATION_REJECTED") : ok(data);
  });

  server.registerTool("browse_my_consumer_storefront", {
    description: "See the same published General products an authorized pilot buyer sees in this store and market.",
    inputSchema: { ...business, market_id: id, offset: z.number().int().min(0).max(3000).optional() },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { securitySchemes },
  }, async (input: Record<string, unknown>) => {
    const { data, error } = await db.rpc("wantiss_merchant_manager_storefront", {
      p_access: access, p_resource: resource, p_business: input.business_id, p_market: input.market_id,
      p_offset: input.offset ?? 0,
    });
    return error ? failed("OPERATION_REJECTED") : ok(data);
  });

  tool("order_product_photos", "Order photos already present in the merchant's draft. Pass every photo ID exactly once.", {
    ...revision, photo_ids: z.array(id).max(24),
  }, false);
  if (consentUrl?.startsWith("https://")) {
    server.registerTool("request_product_withdrawal", {
      description: "Ask the merchant to confirm withdrawal of one published product in Wantiss. The request does not withdraw the product.",
      inputSchema: { ...operation, product_id: id },
      _meta: { securitySchemes },
      annotations: { destructiveHint: true, idempotentHint: true, openWorldHint: false },
    }, async (args: { business_id: string; operation_key: string; product_id: string }) => {
      const result = await call("request_product_withdrawal", args);
      if ("isError" in result && result.isError) return result;
      const request = JSON.parse(result.content[0].text);
      if (request.status !== "pending") return result;
      const url = new URL(consentUrl);
      url.hash = new URLSearchParams({ withdrawal: args.operation_key, business: args.business_id }).toString();
      return ok({ ...request, approval_url: url.href });
    });
  }
  tool("submit_product_for_review", "Submit the current General draft revision when the workspace's publication permission requires staff review.", revision, false);
  tool("publish_product", "Publish one complete General listing using the workspace's publication permission and catalogue visibility settings.", revision, false, "publish_approved_product");
  tool("set_store_pickup", "Update the merchant's pickup setting for a market.", {
    ...operation, market_id: id, enabled: z.boolean(),
  }, false);
  tool("set_delivery_area", "Update the merchant's delivery charge for a city and department.", {
    ...operation, market_id: id, currency, department: z.string().trim().min(1).max(100),
    city: z.string().trim().min(1).max(100), fee_minor: z.number().int().min(0).max(100_000_000), enabled: z.boolean(),
  }, false);
  tool("update_published_inventory", "Set available inventory for a published SKU in the authorized store.", {
    ...operation, product_id: id, sku_id: id, stock: inventory,
  }, false);
  tool("set_merchant_discount", "Set a merchant-funded, time-limited discount in minor units or an integer percent.", {
    ...operation, product_id: id, kind: z.enum(["fixed", "percent"]), value: retail,
    starts_at: z.iso.datetime({ offset: true }), ends_at: z.iso.datetime({ offset: true }), reason: z.string().trim().min(3).max(500),
  }, false);
}
