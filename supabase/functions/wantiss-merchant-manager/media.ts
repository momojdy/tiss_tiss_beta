import type { SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import type { McpServer } from "npm:@modelcontextprotocol/sdk@1.32.2/server/mcp.js";
import { z } from "npm:zod@4.3.6";
import { cleanSupplierPhoto, cleanJpeg, MAX_BYTES, readLimited, supplierImageUrl } from "../wantiss-general-media/image.ts";

const MAX_BASE64 = Math.ceil(MAX_BYTES * 4 / 3) + 4;
const bucket = "wantiss-general-draft-media";
const securitySchemes = [{ type: "oauth2", scopes: ["wantiss.catalogue.manage"] }];
const input = { business_id: z.uuid(), draft_id: z.uuid() };
const output = (data: unknown, isError = false) => ({
  isError,
  content: [{ type: "text" as const, text: JSON.stringify(data) }],
});

export function registerMediaTools(server: McpServer, db: SupabaseClient, access: string, resource: string) {
  async function context(business: string, draft: string) {
    const { data, error } = await db.rpc("wantiss_merchant_manager_tool", {
      p_access: access, p_resource: resource, p_operation: "media_actor",
      p_business: business, p_key: null, p: { draft_id: draft },
    });
    return error || !data?.actor ? null : { p_actor: data.actor, p_business_id: business, p_draft_id: draft };
  }

  server.registerTool("list_draft_photos", {
    description: "List a private draft's photos in current order and return short-lived links.",
    inputSchema: input, _meta: { securitySchemes },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  }, async ({ business_id, draft_id }: { business_id: string; draft_id: string }) => {
    const actor = await context(business_id, draft_id);
    if (!actor) return output({ error: "MANAGER_NOT_AUTHORIZED" }, true);
    const { data, error } = await db.rpc("wantiss_general_media_context", actor);
    if (error || !Array.isArray(data?.assets)) return output({ error: "MEDIA_UNAVAILABLE" }, true);

    const photos = await Promise.all(data.assets.map(async (image: { path: string; id: string; width: number; height: number }) => {
      const { data, error } = await db.storage.from(bucket).createSignedUrl(image.path, 300);
      return { id: image.id, width: image.width, height: image.height, url: error ? null : data.signedUrl };
    }));
    return output({ photos });
  });

  async function savePhoto(actor: { p_actor: string; p_business_id: string; p_draft_id: string }, key: string, raw: Uint8Array, sourceUrl: string | null = null) {
    const image = sourceUrl ? await cleanSupplierPhoto(raw) : await cleanJpeg(raw);
    const { data: asset, error } = await db.rpc("wantiss_general_media_admit", {
      ...actor, p_operation_key: key, p_source_url: sourceUrl, p_bytes: image.clean.length,
      p_sha256: image.sha256, p_width: image.width, p_height: image.height,
    });
    if (error || !asset) return output({ error: error?.message.match(/^GENERAL_[A-Z_]+$/)?.[0] ?? "MEDIA_NOT_ADMITTED" }, true);
    if (asset.state === "ready") return output({ id: asset.id, state: "ready", newly_uploaded: false });

    const uploaded = await db.storage.from(bucket).upload(asset.object_path, image.clean, {
      contentType: "image/jpeg", upsert: false,
    });
    const finished = await db.rpc("wantiss_general_media_finish", {
      ...actor, p_media_id: asset.id, p_success: !uploaded.error,
    });
    if (finished.error) return output({ error: "UPLOAD_RECONCILE" }, true);
    if (uploaded.error) return output({ error: "UPLOAD_FAILED" }, true);
    return output({ id: asset.id, state: "ready", newly_uploaded: true });
  }

  server.registerTool("upload_product_photo", {
    description: "Upload actual bytes of an authorized JPEG to the draft. The merchant must save rights confirmation first. Reuse the operation key on retry.",
    inputSchema: { ...input, operation_key: z.uuid(), jpeg_base64: z.string().min(8).max(MAX_BASE64) },
    _meta: { securitySchemes },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, async ({ business_id, draft_id, operation_key, jpeg_base64 }: {
    business_id: string; draft_id: string; operation_key: string; jpeg_base64: string;
  }) => {
    const actor = await context(business_id, draft_id);
    if (!actor) return output({ error: "MANAGER_NOT_AUTHORIZED" }, true);
    try {
      return await savePhoto(actor,operation_key,Uint8Array.from(atob(jpeg_base64),(value)=>value.charCodeAt(0)));
    } catch {
      return output({ error: "INVALID_JPEG" }, true);
    }
  });

  // Bytes supplied by the operator must be the actual image downloaded from the
  // selected saved source reference. The private facts, never a caller URL,
  // determine the provenance attached to the admitted JPEG.
  const sourcePhoto = {
    operation_key: z.uuid(),
    group: z.enum(["gallery", "description_images"]),
    index: z.number().int().min(0).max(199),
    jpeg_base64: z.string().min(8).max(MAX_BASE64).optional(),
  };
  type SourcePhoto = { operation_key: string; group: "gallery" | "description_images"; index: number; jpeg_base64?: string };

  server.registerTool("save_apify_product_photo", {
    description: "Save an authorized supplier JPEG from a recorded Apify gallery or description image. Fetches the recorded URL, or accepts actual JPEG bytes independently downloaded from that exact reference by the authorized merchant. Optional additional photos from the same draft are processed in order. No new Apify run.",
    inputSchema: {
      ...input, ...sourcePhoto, authorized_use: z.literal(true),
      additional: z.array(z.object(sourcePhoto).strict()).max(7).optional(),
    },
    _meta: { securitySchemes },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, async (args: SourcePhoto & { business_id: string; draft_id: string; additional?: SourcePhoto[] }) => {
    const actor = await context(args.business_id, args.draft_id);
    if (!actor) return output({ error: "MANAGER_NOT_AUTHORIZED" }, true);
    const { data: draft, error: draftError } = await db.rpc("wantiss_general_media_context", actor);
    if (draftError || !draft?.rights_confirmed || !["draft", "rejected"].includes(draft.status)) {
      return output({ error: "PHOTO_RIGHTS_CONFIRMATION_REQUIRED" }, true);
    }
    const { data: source, error } = await db.rpc("wantiss_merchant_manager_source_facts", {
      p_access: access, p_resource: resource, p_business: args.business_id, p_draft: args.draft_id,
    });
    if (error || !source?.facts) return output({ error: "SOURCE_PHOTO_NOT_AVAILABLE" }, true);
    const photos: SourcePhoto[] = [args, ...(args.additional ?? [])];
    if (new Set(photos.map(p => p.operation_key)).size !== photos.length ||
        new Set(photos.map(p => p.group + ":" + p.index)).size !== photos.length ||
        photos.reduce((n, p) => n + (p.jpeg_base64?.length ?? 0), 0) > 6 * 1024 * 1024) {
      return output({ error: "INVALID_SOURCE_PHOTO_BATCH" }, true);
    }
    const authorizedActor = actor;
    async function saveSourcePhoto(photo: SourcePhoto) {
      const urls = source.facts[photo.group];
      if (!Array.isArray(urls) || typeof urls[photo.index] !== "string") {
        return output({ error: "SOURCE_PHOTO_NOT_AVAILABLE" }, true);
      }
      try {
        const sourceUrl = urls[photo.index];
        const url = supplierImageUrl(sourceUrl);
        let raw: Uint8Array;
        if (photo.jpeg_base64 !== undefined) {
          try {
            raw = Uint8Array.from(atob(photo.jpeg_base64), value => value.charCodeAt(0));
            if (raw.length > MAX_BYTES || raw.length < 4 || raw[0] !== 255 || raw[1] !== 216 || raw[2] !== 255) {
              return output({ error: "INVALID_JPEG" }, true);
            }
          } catch {
            return output({ error: "INVALID_JPEG" }, true);
          }
        } else {
          const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(8000), headers: { Accept: "image/jpeg" } });
          if (!response.ok || Number(response.headers.get("content-length") || 0) > MAX_BYTES) {
            return output({ error: "SOURCE_PHOTO_NOT_AVAILABLE" }, true);
          }
          raw = await readLimited(response.body, MAX_BYTES);
          if (raw.length < 4 || (raw[0] !== 82 && (raw[0] !== 255 || raw[1] !== 216 || raw[2] !== 255))) {
            return output({ error: "SOURCE_PHOTO_REQUIRES_JPEG_CONVERSION" }, true);
          }
        }
        try {
          return await savePhoto(authorizedActor, photo.operation_key, raw, sourceUrl);
        } catch {
          return output({ error: "INVALID_JPEG" }, true);
        }
      } catch {
        return output({ error: "SOURCE_PHOTO_NOT_AVAILABLE" }, true);
      }
    }
    if (!args.additional?.length) return await saveSourcePhoto(args);
    const results = [];
    for (const photo of photos) {
      const result = await saveSourcePhoto(photo);
      results.push({ group: photo.group, index: photo.index, ...JSON.parse(result.content[0].text) });
    }
    return output(results);
  });

  return { context, savePhoto };
}
