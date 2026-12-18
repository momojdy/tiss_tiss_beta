import { registerMediaTools } from "./media.ts";
import jpeg from "npm:jpeg-js@0.4.4";

function assert(ok: unknown, message: string) {
  if (!ok) throw new Error(message);
}
const jpg = jpeg.encode({ width: 64, height: 64, data: new Uint8Array(64 * 64 * 4).fill(255) }, 85).data;
const bytes = btoa(String.fromCharCode(...jpg));
const source = "https://img.alicdn.com/bao/uploaded/source.jpg";
const other = "https://img.alicdn.com/bao/uploaded/other.jpg";
const key = "8e2b8a37-b05d-4725-bb39-aa2773c3410f";
const args = { business_id: key, draft_id: key, operation_key: key, group: "gallery", index: 0, jpeg_base64: bytes, authorized_use: true };
function setup(options: { allowed?: boolean; rights?: boolean; status?: string; gallery?: string[] } = {}) {
  const handlers = new Map<string, (args: Record<string, unknown>) => Promise<{ content: { text: string }[]; isError?: boolean }>>();
  const admissions: Record<string, unknown>[] = [];
  const server = { registerTool: (name: string, _config: unknown, handler: typeof handlers extends Map<string, infer H> ? H : never) => handlers.set(name, handler) };
  const db = {
    rpc: (name: string, input: Record<string, unknown>) => {
      if (name === "wantiss_merchant_manager_tool") return { data: options.allowed === false ? null : { actor: key } };
      if (name === "wantiss_general_media_context") return { data: { rights_confirmed: options.rights !== false, status: options.status ?? "draft" } };
      if (name === "wantiss_merchant_manager_source_facts") return { data: { facts: { gallery: options.gallery ?? [source, other] } } };
      if (name === "wantiss_general_media_admit") { admissions.push(input); return { data: { id: key, state: "ready" } }; }
      throw new Error("Unexpected RPC: " + name);
    },
  };
  registerMediaTools(server as never, db as never, "access", "resource");
  const save = async (payload: Record<string, unknown>) => JSON.parse((await handlers.get("save_apify_product_photo")!(payload)).content[0].text);
  return { save, admissions };
}

Deno.test("operator-supplied actual JPEG attaches stored source URL and verifies bytes", async () => {
  const { save, admissions } = setup();
  const result = await save(args);
  assert(result.state === "ready", "expected media admission");
  assert(admissions.length === 1 && admissions[0].p_source_url === source, "wrong provenance");
  assert(admissions[0].p_width === 64 && admissions[0].p_height === 64, "wrong image geometry");
  assert(typeof admissions[0].p_sha256 === "string", "missing content hash");
});
Deno.test("source upload preserves authorization, rights, status and source validation", async () => {
  for (const options of [{ allowed: false }, { rights: false }, { status: "published" }, { gallery: ["https://evil.example/source.jpg"] }]) {
    const { save, admissions } = setup(options);
    assert((await save(args)).error, "expected rejection");
    assert(admissions.length === 0, "unexpected media admission");
  }
  for (const payload of [{ ...args, index: 8 }, { ...args, jpeg_base64: btoa("not a JPEG") }, { ...args, jpeg_base64: btoa("\xff\xd8\xff\x00") }]) {
    const { save, admissions } = setup();
    assert((await save(payload)).error, "expected rejection");
    assert(admissions.length === 0, "unexpected media admission");
  }
});
Deno.test("batch source import preserves explicit positions and rejects duplicate operation keys", async () => {
  const { save, admissions } = setup();
  const additional = { operation_key: "6f6e559d-f5ca-47fc-a053-74f6cacc751c", group: "gallery", index: 1, jpeg_base64: bytes };
  const result = await save({ ...args, additional: [additional] });
  assert(result.length === 2 && result.every((x: { state: string }) => x.state === "ready"), "incomplete batch");
  assert(admissions.map(x => x.p_source_url).join(",") === [source, other].join(","), "wrong provenance order");
  const check = setup();
  assert((await check.save({ ...args, additional: [{ ...additional, operation_key: key }] })).error, "duplicate key accepted");
  assert(check.admissions.length === 0, "admission happened before validation");
});
