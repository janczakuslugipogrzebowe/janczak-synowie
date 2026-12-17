import "server-only";
import { normalizePublicImages } from "../public-images";
import { createHash } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { cmsDb, hasAdminConfig } from "@/lib/firebase/admin";
import { parsePageSeo, emptySeo, type PageSeo } from "./schema";
import {
  DEFAULT_SERVICE_CATALOG,
  fromLegacyOffer,
  parseServiceCatalog,
  publicServices,
} from "@/lib/offer/service-catalog";
import { parseOfferSection } from "@/lib/offer/schema";
import type { ImageSeo, SeoRecord } from "./registry-types";
const collection = (type: "pages" | "images") =>
  cmsDb().collection(type === "pages" ? "seoPageRecords" : "seoImageRecords");
const ref = (type: "pages" | "images", key: string) =>
  collection(type).doc(createHash("sha256").update(key).digest("hex"));
export const emptyRecord = <T>(): SeoRecord<T> => ({ published: null, draft: null, revision: "initial" });
export async function getPageOverride(key: string): Promise<PageSeo | undefined> {
  "use cache";
  cacheLife("days");
  cacheTag("janczak-seo");
  if (!hasAdminConfig()) return undefined;
  const data = (await ref("pages", key).get()).data();
  return data?.published ? parsePageSeo(data.published) : undefined;
}
export async function getPublishedImageOverrides(): Promise<Record<string, ImageSeo>> {
  "use cache";
  cacheLife("days");
  cacheTag("janczak-seo");
  if (!hasAdminConfig()) return {};
  const docs = await collection("images").get();
  return Object.fromEntries(
    docs.docs.flatMap((d) => {
      const r = d.data();
      return r.published ? [[String(r.key), r.published as ImageSeo]] : [];
    }),
  );
}
export async function getAdminRecords<T>(type: "pages" | "images"): Promise<Record<string, SeoRecord<T>>> {
  const docs = await collection(type).get();
  return Object.fromEntries(
    docs.docs.map((d) => {
      const r = d.data();
      return [
        String(r.key),
        {
          published: normalizePublicImages(r.published ?? null) as T | null,
          draft: normalizePublicImages(r.draft ?? null) as T | null,
          revision: String(r.revision ?? "initial"),
        },
      ];
    }),
  );
}
export async function saveRecord(
  type: "pages" | "images",
  key: string,
  value: PageSeo | ImageSeo | null,
  revision: string,
  publish: boolean,
  uid: string,
) {
  const target = ref(type, key),
    next = crypto.randomUUID();
  return cmsDb().runTransaction(async (tx) => {
    const old = (await tx.get(target)).data();
    if (String(old?.revision ?? "initial") !== revision) throw new Error("CONFLICT");
    // Index consent is shared with the source record. A later source-side noindex remains a hard gate.
    if (publish && type === "pages" && value && "index" in value && key.startsWith("obituary:")) {
      const id = key.slice("obituary:".length),
        live = cmsDb().collection("obituaries").doc(id),
        draft = cmsDb().collection("obituaryDrafts").doc(id);
      const [l, d] = await Promise.all([tx.get(live), tx.get(draft)]);
      if (l.data()?.status !== "published") throw new Error("Nekrolog nie jest już opublikowany.");
      if (l.data()?.seoIndex !== value.index) {
        tx.update(live, { seoIndex: value.index });
        if (d.exists) tx.update(draft, { "content.seoIndex": value.index });
      }
    }
    if (publish && type === "pages" && value && "index" in value && key.startsWith("service:")) {
      const id = key.slice("service:".length),
        live = cmsDb().collection("cmsPublished").doc("offerServicesCatalog"),
        draft = cmsDb().collection("cmsDrafts").doc("offerServicesCatalog");
      const [l, d, oldLive, oldDraft] = await Promise.all([
        tx.get(live),
        tx.get(draft),
        tx.get(cmsDb().collection("cmsPublished").doc("subpage-oferta-catalog")),
        tx.get(cmsDb().collection("cmsDrafts").doc("subpage-oferta-catalog")),
      ]);
      const current = l.exists
        ? parseServiceCatalog(l.data()?.content)
        : oldLive.exists
          ? fromLegacyOffer(parseOfferSection("catalog", oldLive.data()?.content))
          : DEFAULT_SERVICE_CATALOG;
      const item = publicServices(current).find((x) => x.id === id);
      if (!item) throw new Error("Usługa nie jest już opublikowana.");
      if ((item.seo?.index === true) !== value.index) {
        const apply = (cat: typeof current) => ({
          ...cat,
          items: cat.items.map((x) =>
            x.id === id ? { ...x, seo: { ...emptySeo(), ...x.seo, index: value.index } } : x,
          ),
        });
        const nextLive = parseServiceCatalog(apply(current));
        const currentDraft = d.exists
          ? parseServiceCatalog(d.data()?.content)
          : oldDraft.exists
            ? fromLegacyOffer(parseOfferSection("catalog", oldDraft.data()?.content))
            : current;
        const entry = {
          updatedBy: uid,
          updatedAt: new Date().toISOString(),
          revision: crypto.randomUUID(),
          schemaVersion: 3,
        };
        tx.set(live, { ...entry, content: nextLive });
        tx.set(draft, { ...entry, content: parseServiceCatalog(apply(currentDraft)) });
      }
    }
    const result = { published: publish ? value : (old?.published ?? null), draft: value, revision: next };
    tx.set(target, { ...result, key, updatedBy: uid, updatedAt: new Date().toISOString() });
    return result;
  });
}
