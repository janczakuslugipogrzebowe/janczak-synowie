"use client";
import { publicImageUrl } from "@/lib/public-images";
import Image, { type ImageProps } from "next/image";
import { createContext, useContext, type ReactNode } from "react";
import { imageKey, type ImageSeo } from "@/lib/seo/registry-types";
const Overrides = createContext<Record<string, ImageSeo>>({});
export function SeoImageProvider({
  values,
  children,
}: {
  values: Record<string, ImageSeo>;
  children: ReactNode;
}) {
  return <Overrides.Provider value={values}>{children}</Overrides.Provider>;
}
export default function ManagedImage({ source, alt, src, ...props }: ImageProps & { source: string }) {
  const values = useContext(Overrides);
  const key = typeof src === "string" && source ? imageKey(source, src) : "";
  const value = key ? values[key] : undefined;
  return (
    <Image
      {...props}
      src={typeof src === "string" ? publicImageUrl(src) : src}
      alt={value ? (value.decorative ? "" : value.alt) : alt}
      data-seo-image={key || undefined}
      data-seo-decorative={value?.decorative ? "true" : undefined}
    />
  );
}
