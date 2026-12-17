import { Suspense } from "react";
import { notFound } from "next/navigation";
import { redirectMissing } from "@/lib/seo/manual-redirect";

export const metadata = {
  title: "Strona niedostępna",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ legacy: string[] }> };

async function Resolve({ params }: Props): Promise<never> {
  const { legacy } = await params;
  await redirectMissing(`/${legacy.join("/")}`);
  return notFound();
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={null}>
      <Resolve {...props} />
    </Suspense>
  );
}
