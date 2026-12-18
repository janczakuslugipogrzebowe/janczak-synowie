import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import SeoEditor from "@/components/admin/seo-editor";
import { getAdminUid } from "@/lib/admin/session";
import { getPageRegistry, getImageRegistry } from "@/lib/seo/registry";
import { getAdminRecords } from "@/lib/seo/records";
import { siteUrl, productionIndexing } from "@/lib/seo/site-url";
import { getPublishedSiteSettings } from "@/lib/settings/data";
import type { PageSeo } from "@/lib/seo/schema";
import type { ImageSeo } from "@/lib/seo/registry-types";

async function Content() {
  // The admin registry includes uncached Firestore reads and private drafts.
  // Defer all reads to request time, inside the Suspense boundary below.
  await connection();
  if (!(await getAdminUid())) redirect("/admin/login");

  const [pages, images, pageRecords, imageRecords, company] = await Promise.all([
    getPageRegistry(),
    getImageRegistry(),
    getAdminRecords<PageSeo>("pages"),
    getAdminRecords<ImageSeo>("images"),
    getPublishedSiteSettings(),
  ]);
  return (
    <SeoEditor
      domain={siteUrl()}
      production={productionIndexing()}
      pages={pages}
      images={images}
      initialPages={Object.fromEntries(
        pages.filter((p) => pageRecords[p.id]).map((p) => [p.id, pageRecords[p.id]]),
      )}
      initialImages={Object.fromEntries(
        images.filter((i) => imageRecords[i.key]).map((i) => [i.key, imageRecords[i.key]]),
      )}
      company={company}
      gscConfigured={Boolean(process.env.GSC_CLIENT_ID?.trim() && process.env.GSC_CLIENT_SECRET?.trim())}
      psiConfigured={Boolean(process.env.GOOGLE_PAGESPEED_API_KEY)}
    />
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="py-16 text-sm text-[#67766a]">Wczytywanie rejestru SEO…</p>}>
      <Content />
    </Suspense>
  );
}
