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
// Keep merchant payloads bounded without dropping source SKUs from larger listings.
const MAX_MERCHANT_VARIANTS = 250;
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
  variants: z.array(variant).max(MAX_MERCHANT_VARIANTS),
  source,
};
const fields = z.object(productFields).partial();
const extras = z.array(id).max(250).optional().describe("Additional listed market IDs, excluding the primary. Omit to keep them, send [] to clear.");
const create = fields.extend({ additional_market_ids: extras, title: productFields.title, operation_key: id }).strict();
const update = fields.extend({ additional_market_ids: extras, draft_id: id, revision: z.number().int().min(1), operation_key: id }).strict();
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
const cataloguePhoto = z.string().min(8).max(524288);
const catalogueDetails = {
  jpeg_base64: cataloguePhoto.optional(), title: productFields.title.optional(),
  gallery_jpegs: z.array(cataloguePhoto).min(1).max(8).optional(),
};
const catalogueItem = z.object({ draft_id: id, operation_key: id, revision: revision.revision, ...catalogueDetails }).strict();
const catalogueBatch = z.object({
  authorized_use: z.literal(true), ...catalogueDetails, market_id: id,
  additional: z.array(catalogueItem).max(9).optional(),
}).strict();
const scope = "wantiss.catalogue.manage";
const securitySchemes = [{ type: "oauth2", scopes: [scope] }];

const ok = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data) }] });
const failed = (code: string) => ({ isError: true, ...ok({ error: code }) });
const resultData = (result: { content: { text: string }[] }) => JSON.parse(result.content[0].text);
const readableErrors = /^(MANAGER_NOT_AUTHORIZED|MANAGER_IDEMPOTENCY_CONFLICT|INVALID_SUPPLIER_REFERENCE|SUPPLIER_DUPLICATE|GENERAL_[A-Z_]+)$/;

async function preparationKey(operationKey: string) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`pilot-catalogue:${operationKey}`)));
  digest[6] = (digest[6] & 15) | 64;
  digest[8] = (digest[8] & 63) | 128;
  const hex = Array.from(digest.slice(0, 16), (x) => x.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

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

  const media = registerMediaTools(server, db, access, resource);

  async function appendPilotGallery(businessId: string, item: z.infer<typeof catalogueItem>, marketId: string) {
    const actor = await media.context(businessId, item.draft_id);
    if (!actor || !item.gallery_jpegs) return { error: "MANAGER_NOT_AUTHORIZED" };
    const photos: string[] = [];
    const failedPositions: number[] = [];
    const save = async (photo: string, index: number) => {
      try {
        const key = await preparationKey(`${item.operation_key}:gallery:${index}`);
        const raw = Uint8Array.from(atob(photo), (value) => value.charCodeAt(0));
        const saved = resultData(await media.savePhoto(actor, key, raw));
        return typeof saved.id === "string" ? saved.id : null;
      } catch { return null; }
    };
    for (let start = 0; start < item.gallery_jpegs.length; start += 2) {
      const batch = item.gallery_jpegs.slice(start, start + 2);
      const saved = await Promise.all(batch.map((photo, index) => save(photo, start + index)));
      saved.forEach((photo, index) => {
        if (photo) photos.push(photo);
        else failedPositions.push(start + index);
      });
    }
    if (!photos.length) return { error: "MEDIA_NOT_ADMITTED", failed_positions: failedPositions };
    const { data, error } = await db.rpc("wantiss_merchant_manager_append_pilot_photos", {
      p_access: access, p_resource: resource, p_business: businessId, p_draft: item.draft_id,
      p_market: marketId, p_photo_ids: photos,
    });
    if (error) return { error: readableErrors.test(error.message) ? error.message : "OPERATION_REJECTED" };
    return { ...data, failed_positions: failedPositions };
  }

  async function preparePilotListing(business_id: string, item: z.infer<typeof catalogueItem>, marketId: string) {
    const { draft_id, operation_key, jpeg_base64, revision, title } = item;
    const args = { business_id, draft_id };
    let draft = resultData(await call("get_product_draft", args));
    if (draft.error) return draft;
    const moving = draft.market_id !== marketId;
    if (!moving && (!draft.merchant_direct_publication || !draft.publication_enabled)) return { error: "GENERAL_PUBLICATION_DISABLED" };
    if (item.gallery_jpegs) {
      return !moving && draft.status === "published"
        ? await appendPilotGallery(business_id, item, marketId)
        : { error: "GENERAL_PUBLICATION_DISABLED" };
    }
    if (!moving && draft.status === "published" && draft.product_id) return { product_id: draft.product_id };
    if (draft.revision !== revision) return { error: "GENERAL_REVISION_CONFLICT" };
    const { data, error } = await db.rpc("wantiss_merchant_manager_prepare_pilot_market", {
      p_access: access, p_resource: resource, p_business: business_id, p_draft: draft_id, p_revision: revision, p_market: marketId,
    });
    if (error || !Number.isSafeInteger(data)) {
      return { error: error && readableErrors.test(error.message) ? error.message : "GENERAL_PUBLICATION_DISABLED" };
    }
    if (data !== revision) {
      draft = resultData(await call("get_product_draft", args));
      if (draft.error) return draft;
      if (draft.revision !== data) return { error: "GENERAL_REVISION_CONFLICT" };
    }
    if (draft.status !== "draft") return { error: "GENERAL_REVISION_CONFLICT" };
    const variants = (draft.sku_rows ?? []) as z.infer<typeof variant>[];
    if (variants.some((sku) => sku.price_minor == null)) return { error: "GENERAL_PRODUCT_INCOMPLETE" };
    const actor = await media.context(business_id, draft_id);
    if (!actor) return { error: "MANAGER_NOT_AUTHORIZED" };
    const { data: mediaState, error: mediaError } = await db.rpc("wantiss_general_media_context", actor);
    if (mediaError || !Array.isArray(mediaState?.assets)) return { error: "MEDIA_UNAVAILABLE" };
    let bytes: Uint8Array | undefined;
    if (mediaState.assets.length === 0) {
      if (!jpeg_base64) return { error: "PHOTO_REQUIRED" };
      try {
        bytes = Uint8Array.from(atob(jpeg_base64), (value) => value.charCodeAt(0));
        if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) return { error: "INVALID_JPEG" };
      } catch { return { error: "INVALID_JPEG" }; }
    }

    let nextRevision = draft.revision;
    if (moving || (title && title !== draft.title) || !draft.rights_confirmed || (variants.length ? variants.some((sku) => sku.stock == null) : draft.stock == null)) {
      const prepared = resultData(await call("update_product_draft", {
        ...args, operation_key: await preparationKey(operation_key), revision: nextRevision,
        ...(moving ? { market_id: marketId } : {}),
        ...(title ? { title } : {}),
        rights_confirmed: true, stock: variants.length ? draft.stock : draft.stock ?? 0,
        variants: variants.map((sku) => ({ ...sku, stock: sku.stock ?? 0 })),
      }));
      if (prepared.error) return prepared;
      nextRevision = prepared.revision;
    }
    if (bytes) {
      let photo;
      try { photo = resultData(await media.savePhoto(actor, operation_key, bytes)); }
      catch { return { error: "INVALID_OR_UNAVAILABLE_PHOTO" }; }
      if (photo.error) return photo;
      if (photo.newly_uploaded) nextRevision++;
    }
    const current = resultData(await call("get_product_draft", args));
    if (current.error) return current;
    if (current.revision !== nextRevision || current.market_id !== marketId) return { error: "GENERAL_REVISION_CONFLICT" };
    return resultData(await call("publish_approved_product", { ...args, operation_key, revision: current.revision }));
  }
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
    ...revision, photo_ids: z.array(id).max(48),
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
  server.registerTool("publish_product", {
    description: "Publish a complete General listing or append authorized gallery JPEGs to an existing private pilot product. Batches return up to ten individual results.",
    inputSchema: { ...revision, catalogue_batch: catalogueBatch.optional() },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { securitySchemes },
  }, async ({ business_id, draft_id, operation_key, revision, catalogue_batch }: {
    business_id: string; draft_id: string; operation_key: string; revision: number;
    catalogue_batch?: z.infer<typeof catalogueBatch>;
  }) => {
    if (!catalogue_batch) return await call("publish_approved_product", { business_id, draft_id, operation_key, revision });
    const items = [{
      draft_id, operation_key, revision, jpeg_base64: catalogue_batch.jpeg_base64,
      title: catalogue_batch.title, gallery_jpegs: catalogue_batch.gallery_jpegs,
    }, ...(catalogue_batch.additional ?? [])];
    if (new Set(items.map((item) => item.draft_id)).size !== items.length ||
      new Set(items.map((item) => item.operation_key)).size !== items.length) return failed("INVALID_DRAFT");
    const results = [];
    for (let start = 0; start < items.length; start += 3) {
      const group = items.slice(start, start + 3);
      const batch = await Promise.allSettled(group.map((item) => preparePilotListing(business_id, item, catalogue_batch.market_id)));
      results.push(...batch.map((result, index) => ({
        draft_id: group[index].draft_id,
        ...(result.status === "fulfilled" ? result.value : { error: "OPERATION_REJECTED" }),
      })));
    }
    return ok(results);
  });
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
