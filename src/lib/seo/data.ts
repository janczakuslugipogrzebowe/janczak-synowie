import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { cmsDb, hasAdminConfig } from "@/lib/firebase/admin";
import { DEFAULT_SEO, parseSeo, type SeoSettings } from "./schema";
const ref = (c: "cmsPublished" | "cmsDrafts") => cmsDb().collection(c).doc("seoSettings");
export async function getSeo(): Promise<SeoSettings> {
  "use cache";
  cacheTag("janczak-seo");
  cacheLife("days");
  if (!hasAdminConfig()) return DEFAULT_SEO;
  const doc = await ref("cmsPublished").get();
  return doc.exists ? parseSeo(doc.data()?.content) : DEFAULT_SEO;
}
export async function getAdminSeo() {
  const [p, d] = await Promise.all([ref("cmsPublished").get(), ref("cmsDrafts").get()]);
  return {
    published: p.exists ? parseSeo(p.data()?.content) : DEFAULT_SEO,
    draft: d.exists ? parseSeo(d.data()?.content) : null,
    revision: String(d.data()?.revision ?? "initial"),
  };
}
export async function saveSeo(content: SeoSettings, uid: string, publish: boolean, expected: string) {
  const revision = crypto.randomUUID();
  await cmsDb().runTransaction(async (tx) => {
    const draft = ref("cmsDrafts"),
      current = await tx.get(draft);
    if (String(current.data()?.revision ?? "initial") !== expected) throw new Error("CONFLICT");
    const entry = { content, revision, updatedBy: uid, updatedAt: new Date().toISOString() };
    tx.set(draft, entry);
    if (publish) tx.set(ref("cmsPublished"), entry);
  });
  return revision;
}
