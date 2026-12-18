"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { validLogoUrl, type LogoSettings } from "@/lib/settings/schema";

export function SiteLogo({ logo: l, preview }: { logo: LogoSettings; preview?: "mobile" | "desktop" }) {
  const [failed, setFailed] = useState("");
  const frame = useRef<HTMLSpanElement>(null),
    inner = useRef<HTMLSpanElement>(null);
  // Fit to the actual free space beside navigation, including after web fonts load.
  useLayoutEffect(() => {
    const box = frame.current,
      item = inner.current;
    if (!box || !item) return;
    function resize() {
      if (!box || !item) return;
      const scale = Math.min(
        1,
        box.clientWidth / Math.max(1, item.offsetWidth),
        box.clientHeight / Math.max(1, item.offsetHeight),
      );
      item.style.transform = "scale(" + scale + ")";
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(box);
    observer.observe(item);
    return () => observer.disconnect();
  }, []);
  const image = l.mode === "image" && validLogoUrl(l.url.trim()) && failed !== l.url;
  const font = l.font === "display" ? "font-display" : l.font === "sans" ? "font-sans" : "font-serif";
  return (
    <span className="block max-w-full">
      <span
        ref={frame}
        className={`flex w-fit max-w-full items-center overflow-hidden ${preview === "mobile" ? "h-[66px] text-[0.87rem]" : preview === "desktop" ? "h-[76px] text-base" : "h-[66px] text-[0.87rem] sm:text-base md:h-[76px] 3xl:text-[1.16rem]"}`}
      >
        <span ref={inner} className="flex w-max shrink-0 origin-left flex-col whitespace-nowrap">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- CMS URLs load directly without proxying arbitrary hosts.
            <img
              key={l.url}
              src={l.url.trim()}
              alt={l.alt}
              width={l.width}
              height={l.height}
              referrerPolicy="no-referrer"
              onError={() => setFailed(l.url)}
              style={{
                width: l.width,
                height: l.height,
                objectFit: l.contain ? "contain" : "fill",
                objectPosition: "left center",
              }}
            />
          ) : (
            <>
              <span
                className={font}
                style={{
                  fontSize: l.size / 16 + "em",
                  fontWeight: l.weight,
                  letterSpacing: l.spacing / 100 + "em",
                  lineHeight: 1,
                  color: l.color,
                  textTransform: l.uppercase ? "uppercase" : "none",
                }}
              >
                {l.title}
              </span>
              {l.subtitle.trim() && (
                <span
                  className="font-sans font-bold uppercase leading-tight tracking-[.32em]"
                  style={{ fontSize: l.subSize / 16 + "em", marginTop: l.gap, color: l.accent }}
                >
                  {l.subtitle}
                </span>
              )}
            </>
          )}
        </span>
      </span>
      {preview && l.mode === "image" && !image && (
        <span role="alert" className="block text-xs text-white">
          Widać logo tekstowe.{" "}
          {validLogoUrl(l.url.trim()) ? "Nie udało się wczytać grafiki." : "Podaj poprawny adres grafiki."}
        </span>
      )}
    </span>
  );
}
