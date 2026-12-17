export const instant = false;
import { Suspense } from "react";
import OfferServiceEditor from "@/components/admin/offer-service-editor";
import { getPublishedGalleryData } from "@/lib/gallery/data";
import { getPublishedSiteSettings } from "@/lib/settings/data";
import { getPublishedSubpageBlock } from "@/lib/subpages/data";
import { getPublishedDocumentsLibrary } from "@/lib/documents/data";
async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, g, d, bottom, settings] = await Promise.all([
    params,
    getPublishedGalleryData(),
    getPublishedDocumentsLibrary(),
    getPublishedSubpageBlock("oferta", "bottom"),
    getPublishedSiteSettings(),
  ]);
  return (
    <OfferServiceEditor
      serviceId={id}
      albums={g.albums
        .filter((a) => a.published)
        .map((a) => ({ id: a.id, title: a.title, slug: a.slug, coverUrl: a.coverUrl }))}
      documents={d.map((x) => ({ id: x.id, title: x.title, href: x.href }))}
      bottom={bottom}
      settings={settings}
    />
  );
}
export default function EditServicePage(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p>Wczytywanie…</p>}>
      <Editor {...props} />
    </Suspense>
  );
}
