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
  // Recheck the source set before replacing any verified supplier matrix.
  // Older connected clients can silently truncate arrays; never persist a partial replacement.
  server.registerTool("update_product_draft", {
    description: "Apply supplied fields at the specified revision. Omitted fields keep their existing values. A verified supplier SKU replacement must contain every source SKU.",
    inputSchema: { ...business, ...update.shape }, _meta: { securitySchemes },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async (args: Record<string, unknown>) => {
    if (Array.isArray(args.variants)) {
      const current = resultData(await call("get_product_draft", { business_id: args.business_id, draft_id: args.draft_id }));
      if (current.error) return failed(current.error);
      const sourceRows = current.source_facts?.skus;
      if (Array.isArray(sourceRows) && sourceRows.length > 0) {
        const expected = sourceRows.map((row: { source_sku_id?: string }) => row.source_sku_id);
        const supplied = args.variants.map(row => row.source_sku_id);
        if (expected.some((value: unknown) => typeof value !== "string" || !value) ||
          new Set(expected).size !== expected.length ||
          supplied.length !== expected.length || new Set(supplied).size !== supplied.length ||
          expected.some(value => !supplied.includes(value))) return failed("GENERAL_INCOMPLETE_SOURCE_SKUS");
      }
    }
    return await call("update_product_draft", args);
  });

  server.registerTool("confirm_source_sku_retail_inventory", {
    description: "Confirm merchant-approved USD base prices and stock for every existing genuine SKU of one private CNY-source draft. Use the verified current exchange rate in millionths of USD per CNY, an explicit USD-cent markup and independently authorized stock per available source SKU. Source-sold-out rows get 0. Does not publish or create tiers. All source IDs, original merchant row IDs and revision are checked.",
    inputSchema: { ...revision, source_product_id: source.shape.product_id,
      expected_source_skus: z.number().int().min(1).max(MAX_MERCHANT_VARIANTS),
      usd_per_cny_millionths: z.number().int().min(1).max(1_000_000),
      markup_minor: z.number().int().min(0).max(100_000_000),
      stock_per_available_sku: inventory, confirmed: z.literal(true),
    }, _meta: { securitySchemes },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async (args: { business_id: string; draft_id: string; operation_key: string; revision: number; source_product_id: string; expected_source_skus: number; usd_per_cny_millionths: number; markup_minor: number; stock_per_available_sku: number; confirmed: true }) => {
    const current = resultData(await call("get_product_draft", { business_id: args.business_id, draft_id: args.draft_id }));
    if (current.error) return failed(current.error);
    if (current.status !== "draft" || current.supplier_reference?.product_id !== args.source_product_id ||
      current.source_facts?.currency !== "CNY" || current.currency !== "USD") return failed("GENERAL_INVALID_SOURCE_SKU");
    // Compute against the same immutable staged source. Canonical update checks the revision and permissions.
    const sourceRows = z.array(z.object({
      source_sku_id: z.string().min(1), price_cny: z.number().positive(), stock: z.number().int().nonnegative(),
    })).safeParse(current.source_facts?.skus);
    const draftRows = z.array(variant).safeParse(current.sku_rows);
    if (!sourceRows.success || !draftRows.success || sourceRows.data.length !== args.expected_source_skus ||
      draftRows.data.length !== args.expected_source_skus) return failed("GENERAL_INCOMPLETE_SOURCE_SKUS");
    const byId = new Map(sourceRows.data.map(row => [row.source_sku_id, row]));
    if (byId.size !== args.expected_source_skus || new Set(draftRows.data.map(row => row.source_sku_id)).size !== args.expected_source_skus) {
      return failed("GENERAL_INCOMPLETE_SOURCE_SKUS");
    }
    const variants = [];
    for (const row of draftRows.data) {
      const supplier = byId.get(row.source_sku_id ?? "");
      if (!supplier) return failed("GENERAL_INCOMPLETE_SOURCE_SKUS");
      const price = Math.round(supplier.price_cny * args.usd_per_cny_millionths / 10000) + args.markup_minor;
      if (!retail.safeParse(price).success) return failed("GENERAL_INVALID_SKU");
      variants.push({ ...row, price_minor: price, stock: supplier.stock > 0 ? args.stock_per_available_sku : 0 });
    }
    const total = variants.reduce((sum, row) => sum + row.stock, 0);
    const base = Math.min(...variants.map(row => row.price_minor));
    if (!inventory.safeParse(total).success) return failed("GENERAL_INVALID_SKU");
    const result = await call("update_product_draft", { business_id: args.business_id, draft_id: args.draft_id,
      revision: args.revision, operation_key: args.operation_key, retail_price_minor: base, stock: total, variants });
    const saved = resultData(result);
    if (saved.error) return result;
    const readback = resultData(await call("get_product_draft", { business_id: args.business_id, draft_id: args.draft_id }));
    if (!Array.isArray(readback.sku_rows) || readback.sku_rows.length !== variants.length || readback.stock !== total ||
      readback.price_minor !== base || !variants.every(row => readback.sku_rows.some((actual: typeof row) =>
        actual.id === row.id && actual.source_sku_id === row.source_sku_id && actual.price_minor === row.price_minor && actual.stock === row.stock))) {
      return failed("GENERAL_SOURCE_SKU_READBACK_MISMATCH");
    }
    return ok({ ...saved, confirmed_skus: variants.length, confirmed_stock: total, retail_price_minor: base });
  });

  const sourceQuantityPricingShape = { ...revision, source_product_id: source.shape.product_id,
      expected_source_skus: z.number().int().min(1).max(MAX_MERCHANT_VARIANTS),
      expected_source_tiers: z.number().int().min(1).max(16),
      usd_per_cny_millionths: z.number().int().min(1).max(1_000_000),
      markup_minor: z.number().int().min(0).max(100_000_000),
      quantity_price_scope: z.enum(["product","sku"]).optional(),
      confirmed_mixed_variants: z.literal(true).optional(),
      confirmed_single_variant: z.literal(true).optional(),
    };
  async function confirmSourceQuantityPricing(args: { business_id: string; draft_id: string; operation_key: string; revision: number; source_product_id: string; expected_source_skus: number; expected_source_tiers: number; usd_per_cny_millionths: number; markup_minor: number; quantity_price_scope?: 'product'|'sku'; confirmed_mixed_variants?: true; confirmed_single_variant?: true }) {
    const scope=args.quantity_price_scope??'product';
    if(scope==='product'?args.confirmed_mixed_variants!==true:args.confirmed_single_variant!==true)return failed('GENERAL_INVALID_QUANTITY_TIERS');
    const current = resultData(await call("get_product_draft", { business_id: args.business_id, draft_id: args.draft_id }));
    if (current.error) return failed(current.error);
    if (current.status !== "draft" || current.supplier_reference?.product_id !== args.source_product_id ||
      current.source_facts?.currency !== "CNY" || current.currency !== "USD") return failed("GENERAL_INVALID_QUANTITY_TIERS");
    const sourceTiers = z.array(z.object({ minQuantity: z.number().int().min(1).max(10000), maxQuantity: z.number().int().positive().nullable(), price: z.number().positive() })).safeParse(current.source_facts?.tiers);
    const sourceRows = z.array(z.object({source_sku_id:z.string().min(1),price_cny:z.number().positive()})).safeParse(current.source_facts?.skus);
    const draftRows = z.array(variant).safeParse(current.sku_rows);
    if (!sourceTiers.success || !sourceRows.success || !draftRows.success || sourceTiers.data.length !== args.expected_source_tiers ||
        sourceRows.data.length !== args.expected_source_skus || draftRows.data.length !== args.expected_source_skus) return failed("GENERAL_INVALID_QUANTITY_TIERS");
    const raw = sourceTiers.data;
    const base = raw[0].price;
    const expectedIds = new Set(sourceRows.data.map(row=>row.source_sku_id));
    if(expectedIds.size!==args.expected_source_skus || new Set(draftRows.data.map(row=>row.source_sku_id)).size!==args.expected_source_skus ||
       sourceRows.data.some(row=>row.price_cny!==base) || draftRows.data.some(row=>!row.source_sku_id||!expectedIds.has(row.source_sku_id))) return failed("GENERAL_QUANTITY_TIER_BASE_MISMATCH");
    if(raw.some((row,i)=>i===raw.length-1?row.maxQuantity!==null:row.maxQuantity!==raw[i+1].minQuantity-1||row.minQuantity>row.maxQuantity!||row.price<raw[i+1].price)) return failed("GENERAL_INVALID_QUANTITY_TIERS");
    const quantity_price_tiers = raw.map(row=>({minimum_quantity:row.minQuantity,unit_price_minor:Math.round(row.price*args.usd_per_cny_millionths/10000)+args.markup_minor}));
    if(quantity_price_tiers.some(row=>!retail.safeParse(row.unit_price_minor).success) ||
      current.price_minor!==quantity_price_tiers[0].unit_price_minor || draftRows.data.some(row=>row.price_minor!==quantity_price_tiers[0].unit_price_minor)) return failed("GENERAL_QUANTITY_TIER_BASE_MISMATCH");
    const result=await call("set_quantity_pricing",{business_id:args.business_id,draft_id:args.draft_id,operation_key:args.operation_key,revision:args.revision,quantity_price_scope:scope,quantity_minimum_order:quantity_price_tiers[0].minimum_quantity,quantity_price_tiers});
    if(resultData(result).error)return result;
    const saved=resultData(await call("get_product_draft",{business_id:args.business_id,draft_id:args.draft_id}));
    if(saved.quantity_price_scope!==scope||saved.quantity_minimum_order!==quantity_price_tiers[0].minimum_quantity||!Array.isArray(saved.quantity_price_tiers)||saved.quantity_price_tiers.length!==quantity_price_tiers.length ||
      quantity_price_tiers.some((row,i)=>saved.quantity_price_tiers[i]?.minimum_quantity!==row.minimum_quantity||saved.quantity_price_tiers[i]?.unit_price_minor!==row.unit_price_minor))return failed("GENERAL_QUANTITY_TIER_READBACK_MISMATCH");
    return ok({draft_id:args.draft_id,revision:saved.revision,quantity_price_scope:scope,quantity_minimum_order:saved.quantity_minimum_order,quantity_price_tiers});
  }
  server.registerTool("confirm_source_quantity_price_tiers", {
    description: "Save verified source quantity thresholds as customer-facing USD prices, after explicit confirmation of mixed-product or same-SKU qualification. No draft creation or publication.",
    inputSchema: sourceQuantityPricingShape, _meta: { securitySchemes },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, confirmSourceQuantityPricing);

  tool("set_product_quantity_pricing","Set a draft's minimum order, qualification scope (product-wide or same exact SKU), and optional approved retail price tiers. Does not alter stock, source facts, publication or checkout.",{
    ...revision,quantity_price_scope:z.enum(["product","sku"]),quantity_minimum_order:z.number().int().min(1).max(10000),quantity_price_tiers:z.array(z.object({minimum_quantity:z.number().int().min(1).max(10000),unit_price_minor:retail}).strict()).max(16),
  },false,"set_quantity_pricing");
  server.registerTool("select_product_selling_markets", {
    description: "Select explicitly authorized listed selling markets for the same existing draft or published listing; stock is shared. Does not publish or enable checkout. Do not send the primary market in additional_market_ids.",
    inputSchema: { ...revision, additional_market_ids: z.array(id).max(24) }, _meta: { securitySchemes },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async (args: { business_id: string; draft_id: string; operation_key: string; revision: number; additional_market_ids: string[] }) => {
    const before = resultData(await call("get_product_draft", { business_id: args.business_id, draft_id: args.draft_id }));
    if (before.error) return failed(before.error);
    const listed = Array.isArray(before.listing_markets) ? before.listing_markets : [];
    if (!before.market_id || !listed.some((row: { id: string; publication_enabled: boolean }) => row.id === before.market_id && row.publication_enabled) ||
      new Set(args.additional_market_ids).size !== args.additional_market_ids.length ||
      args.additional_market_ids.some(value => value === before.market_id || !listed.some((row: { id: string; publication_enabled: boolean }) => row.id === value && row.publication_enabled))) {
      return failed("GENERAL_INVALID_MARKET_SELECTION");
    }
    const result = await call("update_product_draft", args);
    const saved = resultData(result);
    if (saved.error) return result;
    const after = resultData(await call("get_product_draft", { business_id: args.business_id, draft_id: args.draft_id }));
    const selected = Array.isArray(after.listing_markets) ? after.listing_markets.filter((row: { selected: boolean }) => row.selected).map((row: { id: string }) => row.id) : [];
    if (after.market_id !== before.market_id || selected.length !== args.additional_market_ids.length + 1 ||
      !selected.includes(before.market_id) || args.additional_market_ids.some(value => !selected.includes(value))) return failed("GENERAL_MARKET_READBACK_MISMATCH");
    return ok({ ...saved, selected_market_ids: selected });
  });

  server.registerTool("order_source_draft_gallery", {
    description: "Order every existing ready photo exactly once, using recorded supplier cover, distinct appearance references, remaining gallery images, then description images; preserve any other ready assets. Does not add photos.",
    inputSchema: { ...revision, expected_ready_photos: z.number().int().min(1).max(48) }, _meta: { securitySchemes },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async (args: { business_id: string; draft_id: string; operation_key: string; revision: number; expected_ready_photos: number }) => {
    const current = resultData(await call("get_product_draft", { business_id: args.business_id, draft_id: args.draft_id }));
    if (current.error) return failed(current.error);
    const actor = await media.context(args.business_id, args.draft_id);
    if (!actor) return failed("MANAGER_NOT_AUTHORIZED");
    const context = await db.rpc("wantiss_general_media_context", actor);
    const assets = context.data?.assets;
    if (context.error || !Array.isArray(assets) || assets.length !== args.expected_ready_photos) return failed("GENERAL_INVALID_MEDIA_ORDER");
    const available = new Set<string>(assets.map((row: { id: string }) => row.id));
    const gallery = Array.isArray(current.source_facts?.gallery) ? current.source_facts.gallery : [];
    const description = Array.isArray(current.source_facts?.description_images) ? current.source_facts.description_images : [];
    const variantUrls = new Set((Array.isArray(current.source_facts?.skus) ? current.source_facts.skus : []).map((row: { image_url?: string }) => row.image_url));
    const urls = [gallery[0], ...gallery.filter((url: string) => variantUrls.has(url)), ...gallery, ...description];
    const ids: string[] = [];
    for (const url of urls) {
      const photo = current.stored_sources?.[url];
      if (typeof photo === "string" && available.has(photo) && !ids.includes(photo)) ids.push(photo);
    }
    for (const asset of assets) if (!ids.includes(asset.id)) ids.push(asset.id);
    if (available.size !== args.expected_ready_photos || ids.length !== available.size) return failed("GENERAL_INVALID_MEDIA_ORDER");
    const result = await call("order_product_photos", { business_id: args.business_id, draft_id: args.draft_id,
      revision: args.revision, operation_key: args.operation_key, photo_ids: ids });
    const saved = resultData(result);
    if (saved.error) return result;
    const after = resultData(await call("get_product_draft", { business_id: args.business_id, draft_id: args.draft_id }));
    if (JSON.stringify(after.photo_order) !== JSON.stringify(ids)) return failed("GENERAL_INVALID_MEDIA_ORDER");
    return ok({ ...saved, ordered_photos: ids.length });
  });

  server.registerTool("create_product_drafts", {
    title: "Create a batch of product drafts",
    description: "Process up to ten explicit private draft operations: create a manual draft, create an Apify draft via apify, or confirm source quantity pricing for an existing draft via confirm_quantity_pricing (same source, revision, FX, markup and scope checks as the individual tool). An explicitly confirmed non-product recorded description photo may be soft-removed via remove_source_description_photo; cover, gallery and SKU media are protected. Each operation has its own result. Reuse operation keys on retry.",
    inputSchema: { ...business, items: z.array(z.unknown()).min(1).max(10) },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { securitySchemes },
  }, async ({ business_id, items }: { business_id: string; items: unknown[] }) => {
    const results = [];
    for (const [index, item] of items.entries()) {
      if (item && typeof item === "object" && "remove_source_description_photo" in item) {
        const parsed = z.object({remove_source_description_photo:z.object({
          draft_id:id,operation_key:id,revision:revision.revision,media_id:id,
          confirmed_non_product_description_photo:z.literal(true),
        }).strict()}).strict().safeParse(item);
        if (!parsed.success) {
          results.push({index,error:"GENERAL_INVALID_MEDIA_ORDER",fields:parsed.error.issues.map(issue=>issue.path.join("."))});
          continue;
        }
        const args=parsed.data.remove_source_description_photo;
        const {data,error}=await db.rpc("wantiss_merchant_manager_remove_description_photo",{
          p_access:access,p_resource:resource,p_business:business_id,p_key:args.operation_key,
          p_draft:args.draft_id,p_revision:args.revision,p_media:args.media_id,
        });
        results.push({index,...(error?{error:readableErrors.test(error.message)?error.message:"OPERATION_REJECTED"}:data)});
        continue;
      }
      if (item && typeof item === "object" && "confirm_quantity_pricing" in item) {
        const parsed = z.object({confirm_quantity_pricing:z.object(sourceQuantityPricingShape).omit({business_id:true}).strict()}).strict().safeParse(item);
        if (!parsed.success) {
          results.push({index,error:"INVALID_QUANTITY_PRICING",fields:parsed.error.issues.map(issue=>issue.path.join("."))});
          continue;
        }
        const result = await confirmSourceQuantityPricing({business_id,...parsed.data.confirm_quantity_pricing});
        results.push({index,...resultData(result)});
        continue;
      }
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
