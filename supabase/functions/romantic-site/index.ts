import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const enc = new TextEncoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));

async function hashPassword(password: string, salt: Uint8Array) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" }, key, 256);
  return b64(new Uint8Array(bits));
}
function equal(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}


// publishing.sql adds the visitor-password columns. Until it has been run,
// PostgREST rejects any query that names them, which used to surface in the
// browser only as "Edge Function returned a non-2xx status code".
const missingPasswordColumns = (error: { code?: string; message?: string } | null) =>
  !!error && (error.code === "PGRST204" || (error.message || "").includes("visitor_password"));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, service, { auth: { persistSession: false } });

  try {
    const body = await req.json();
    if (body.action === "publish" || body.action === "unpublish") {
      const authHeader = req.headers.get("Authorization") || "";
      const token = authHeader.replace(/^Bearer\s+/i, "");
      if (!token) return json({ error: "Sign in required" }, 401);
      const userClient = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
      const { data: userData, error: authError } = await userClient.auth.getUser(token);
      if (authError || !userData.user) return json({ error: "Invalid session" }, 401);

      if (typeof body.siteId !== "string" || !body.siteId) {
        return json({ error: "Missing website ID. Please reopen the draft and try again." }, 400);
      }
      // Prefer the service-role client, but if it cannot read the table
      // (for example a stale/wrong SUPABASE_SERVICE_ROLE_KEY secret), fall
      // back to the signed-in owner's client: RLS already restricts it to
      // their own rows, and the password hash is still computed here.
      let db = admin;
      let { data: site, error: siteError } = await db.from("romantic_sites")
        .select("id,owner_id").eq("id", body.siteId).maybeSingle();
      if (siteError) {
        console.error("Publish site lookup failed with service role:", siteError.message, siteError.code);
        db = userClient;
        ({ data: site, error: siteError } = await db.from("romantic_sites")
          .select("id,owner_id").eq("id", body.siteId).maybeSingle());
      }
      if (siteError) {
        console.error("Publish site lookup failed:", siteError.message, siteError.code);
        return json({ error: `Could not verify this website in the database (${siteError.code || "DB"}: ${siteError.message}).` }, 500);
      }
      if (!site) return json({ error: "This draft was not found. Go back to My websites and reopen it." }, 404);
      if (site.owner_id !== userData.user.id) return json({ error: "You do not own this website." }, 403);

      if (body.action === "unpublish") {
        const { error } = await db.from("romantic_sites").update({ is_published: false }).eq("id", site.id);
        if (error) throw error;
        return json({ published: false });
      }

      const password = typeof body.password === "string" ? body.password : "";
      if (password && password.length < 4) return json({ error: "Password must be at least 4 characters" }, 400);
      let passwordFields: Record<string, string | null> = { visitor_password_salt: null, visitor_password_hash: null };
      if (password) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        passwordFields = { visitor_password_salt: b64(salt), visitor_password_hash: await hashPassword(password, salt) };
      }
      const { error } = await db.from("romantic_sites")
        .update({ is_published: true, ...passwordFields, updated_at: new Date().toISOString() })
        .eq("id", site.id);
      if (error && missingPasswordColumns(error)) {
        if (password) {
          return json({ error: "Visitor password setup is incomplete. Run supabase/publishing.sql in the Supabase SQL Editor, then publish again." }, 500);
        }
        // No visitor password requested, so publishing can still succeed
        // before publishing.sql has been run.
        const { error: retryError } = await db.from("romantic_sites")
          .update({ is_published: true, updated_at: new Date().toISOString() })
          .eq("id", site.id);
        if (retryError) throw retryError;
        return json({ published: true });
      }
      if (error) throw error;
      const { data: check } = await db.from("romantic_sites")
        .select("is_published").eq("id", site.id).maybeSingle();
      if (!check?.is_published) {
        return json({ error: "Publish did not save in the database. Please try again." }, 500);
      }
      return json({ published: true });
    }

    if (body.action === "get") {
      const slug = String(body.slug || "").slice(0, 100);
      if (!slug) return json({ error: "Website not found" }, 404);
      let { data: site, error } = await admin.from("romantic_sites")
        .select("id,title,slug,content,is_published,visitor_password_salt,visitor_password_hash")
        .eq("slug", slug).eq("is_published", true).maybeSingle();
      if (error && missingPasswordColumns(error)) {
        ({ data: site, error } = await admin.from("romantic_sites")
          .select("id,title,slug,content,is_published")
          .eq("slug", slug).eq("is_published", true).maybeSingle());
      }
      if (error) {
        console.error("Public site lookup failed:", error.message, error.code);
        return json({ error: `Could not open this website (${error.code || "DB"}: ${error.message}).` }, 500);
      }
      if (!site) return json({ error: "Website not found" }, 404);
      if (site.visitor_password_hash) {
        const password = typeof body.password === "string" ? body.password : "";
        if (!password) return json({ passwordRequired: true });
        const expected = await hashPassword(password, unb64(site.visitor_password_salt));
        if (!equal(expected, site.visitor_password_hash)) return json({ passwordRequired: true, invalidPassword: true });
      }
      const content = structuredClone(site.content || {});
      const paths = [...(content.photos || []).map((p: {path?: string}) => p.path).filter(Boolean), content.musicPath].filter(Boolean);
      const signed = new Map<string, string>();
      for (const path of paths) {
        const { data } = await admin.storage.from("romantic-media").createSignedUrl(path, 60 * 60 * 24);
        if (data?.signedUrl) signed.set(path, data.signedUrl);
      }
      content.photos = (content.photos || []).map((p: {path?: string}) => ({ ...p, url: p.path ? signed.get(p.path) || "" : "" }));
      content.musicUrl = content.musicPath ? signed.get(content.musicPath) || "" : "";
      return json({ site: { title: site.title, slug: site.slug, content } });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : "Unexpected server error" }, 500);
  }
});
