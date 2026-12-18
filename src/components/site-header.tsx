"use client";

import { Suspense, useEffect, useState, useRef, Fragment } from "react";
import { SiteLogo } from "./site-logo";
import { DEFAULT_LOGO, type LogoSettings } from "@/lib/settings/schema";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { TbArrowUpRight, TbChevronDown, TbMenu2, TbPhoneCall, TbX } from "react-icons/tb";

const links = [
  { href: "/", label: "Strona główna" },
  { href: "/o-nas", label: "O nas" },
  { href: "/oferta", label: "Oferta" },
  { href: "/nekrologi", label: "Nekrologi" },
  { href: "/dokumenty", label: "Dokumenty" },
  { href: "/galeria", label: "Galeria" },
];
// Next.js 16 requires URL-dependent client hooks to render within Suspense
// when a route is prerendered with Cache Components enabled. Keep a complete
// responsive navbar visible while the pathname-dependent state resolves.
type OfferLink = { href: string; label: string; category?: string };
const navLink =
  "relative inline-flex items-center whitespace-nowrap py-3 text-[11px] font-semibold uppercase tracking-[.08em] transition-colors hover:text-champagne focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-champagne xl:text-xs 3xl:text-sm";
const navColor = (active: boolean) => (active ? "text-champagne" : "text-white/85");
export default function SiteHeader({
  offers = [],
  logo = DEFAULT_LOGO,
}: {
  offers?: OfferLink[];
  logo?: LogoSettings;
}) {
  return (
    <Suspense fallback={<SiteHeaderContent pathname="/" offers={offers} logo={logo} />}>
      <SiteHeaderWithPathname offers={offers} logo={logo} />
    </Suspense>
  );
}

function SiteHeaderWithPathname({ offers, logo }: { offers: OfferLink[]; logo: LogoSettings }) {
  const pathname = usePathname();
  // Remount on client-side navigation to close the mobile menu, including
  // back/forward navigation, without resetting state inside an effect.
  return <SiteHeaderContent key={pathname} pathname={pathname} offers={offers} logo={logo} />;
}

function SiteHeaderContent({
  pathname,
  offers,
  logo,
}: {
  pathname: string;
  offers: OfferLink[];
  logo: LogoSettings;
}) {
  const onHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [opened, setOpened] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);
  const [mobileOfferOpen, setMobileOfferOpen] = useState(pathname.startsWith("/oferta/"));
  const offerRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (offerRef.current?.contains(document.activeElement)) toggleRef.current?.focus();
      setOfferOpen(false);
      setOpened(false);
    };
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !offerRef.current?.contains(e.target)) setOfferOpen(false);
    };
    window.addEventListener("keydown", close);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);
  const reduced = useReducedMotion();
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 35);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  const solid = scrolled || !onHome || opened;
  const surface = solid ? "bg-[#111c17]/95 backdrop-blur-xl" : "bg-[#0c1511]/35 backdrop-blur-md";
  const groups = Array.from(new Set(offers.map((o) => o.category || "Zakres usług"))).map((category) => ({
    category,
    items: offers.filter((o) => (o.category || "Zakres usług") === category),
  }));
  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-500 ${solid ? "border-white/10 shadow-[0_12px_50px_rgba(0,0,0,.16)]" : "border-white/15"}`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 -z-10 transition-[background-color,backdrop-filter] duration-500 ${surface}`}
        />
        <div className="mx-auto flex h-[78px] w-[min(90%,1680px)] items-center justify-between gap-6 md:h-[88px] 3xl:w-[min(88%,2200px)] 4xl:w-[min(85%,3000px)]">
          <Link
            href="/"
            className="block min-w-0 max-w-[320px] overflow-hidden"
            aria-label={`${logo.mode === "image" ? logo.alt : logo.title} – strona główna`}
          >
            <SiteLogo logo={logo} />
          </Link>
          <nav
            aria-label="Nawigacja główna"
            className="hidden h-full items-center gap-[clamp(.7rem,1.25vw,2.4rem)] xl:flex"
          >
            {links.map((link) => {
              const active =
                pathname === link.href || (link.href === "/oferta" && pathname.startsWith("/oferta/"));
              if (link.href !== "/oferta" || !offers.length)
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`${navLink} ${navColor(active)}`}
                  >
                    {link.label}
                    {active && <span className="absolute inset-x-0 bottom-1 h-px bg-champagne" />}
                  </Link>
                );
              return (
                <div
                  key={link.href}
                  ref={offerRef}
                  className="relative flex h-full items-center"
                  onMouseEnter={() => setOfferOpen(true)}
                  onMouseLeave={() => setOfferOpen(false)}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) setOfferOpen(false);
                  }}
                >
                  <div className="relative flex items-center">
                    <Link
                      href={link.href}
                      aria-current={pathname === link.href ? "page" : undefined}
                      onClick={() => setOfferOpen(false)}
                      className={`${navLink} ${navColor(active)}`}
                    >
                      {link.label}
                    </Link>
                    <button
                      ref={toggleRef}
                      type="button"
                      className={`inline-flex h-10 w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm transition-colors hover:text-champagne focus-visible:outline-2 focus-visible:outline-champagne ${navColor(active || offerOpen)}`}
                      aria-label={offerOpen ? "Zwiń ofertę" : "Rozwiń ofertę"}
                      aria-expanded={offerOpen}
                      aria-controls="offer-menu"
                      onClick={() => setOfferOpen((v) => !v)}
                    >
                      <TbChevronDown
                        aria-hidden="true"
                        className={`size-[15px] shrink-0 transition-transform duration-200 motion-reduce:transition-none 3xl:size-[18px] ${offerOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                    {active && (
                      <span className="pointer-events-none absolute inset-x-0 bottom-1 h-px bg-champagne" />
                    )}
                  </div>
                  <div
                    id="offer-menu"
                    inert={!offerOpen}
                    className={`absolute left-1/2 top-full w-[min(650px,80vw)] -translate-x-1/2 overflow-hidden rounded-b-2xl border-x border-b border-white/15 shadow-[0_24px_65px_rgba(0,0,0,.18)] transition-[opacity,visibility] duration-200 motion-reduce:transition-none ${surface} ${offerOpen ? "visible opacity-100" : "invisible pointer-events-none opacity-0"}`}
                  >
                    <div className="max-h-[calc(100dvh-88px)] overflow-y-auto overscroll-contain px-7 py-6">
                      <Link
                        href="/oferta"
                        onClick={() => setOfferOpen(false)}
                        className="group flex items-center justify-between border-b border-champagne/25 pb-4 text-sm font-bold text-champagne hover:text-white"
                      >
                        Poznaj pełną ofertę{" "}
                        <TbArrowUpRight className="size-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </Link>
                      <div className="mt-5 grid grid-cols-2 gap-x-7 gap-y-6">
                        {groups.map((g) => (
                          <div key={g.category} className="min-w-0">
                            <p className="mb-2 text-[10px] font-bold uppercase tracking-[.16em] text-champagne">
                              {g.category}
                            </p>
                            <div className="space-y-0.5">
                              {g.items.map((o) => (
                                <Link
                                  key={o.href}
                                  href={o.href}
                                  aria-current={pathname === o.href ? "page" : undefined}
                                  onClick={() => setOfferOpen(false)}
                                  className={`group flex min-h-10 items-center justify-between gap-3 rounded-md px-2 py-2 text-sm leading-snug transition-colors hover:bg-white/10 hover:text-champagne ${pathname === o.href ? "text-champagne" : "text-white/90"}`}
                                >
                                  <span>{o.label}</span>
                                  <TbArrowUpRight
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-champagne opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                                  />
                                </Link>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </nav>
          <Link
            href="/kontakt"
            className="group hidden shrink-0 items-center gap-3 rounded-full border border-champagne/55 px-5 py-3 text-xs font-bold tracking-wide text-champagne transition-colors hover:border-champagne hover:bg-champagne hover:text-forest-deep xl:inline-flex 3xl:px-7 3xl:py-4 3xl:text-sm"
          >
            <TbPhoneCall aria-hidden="true" className="size-[19px]" /> Kontakt{" "}
            <TbArrowUpRight
              aria-hidden="true"
              className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>
          <button
            type="button"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-white/30 text-ivory xl:hidden"
            aria-label={opened ? "Zamknij menu" : "Otwórz menu"}
            aria-expanded={opened}
            aria-controls="mobile-menu"
            onClick={() => {
              setOpened((v) => !v);
              setOfferOpen(false);
            }}
          >
            {opened ? <TbX size={25} /> : <TbMenu2 size={25} />}
          </button>
        </div>
        <AnimatePresence initial={false}>
          {opened && (
            <motion.nav
              id="mobile-menu"
              aria-label="Nawigacja mobilna"
              initial={reduced ? false : { height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={reduced ? undefined : { height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden border-t border-white/10 bg-[#111c17] xl:hidden"
            >
              <div className="mx-auto flex max-h-[calc(100dvh-88px)] w-[90%] flex-col gap-1 overflow-y-auto py-5">
                {[...links, { href: "/kontakt", label: "Kontakt" }].map((link) => {
                  const active =
                    pathname === link.href || (link.href === "/oferta" && pathname.startsWith("/oferta/"));
                  const cls = `rounded-lg px-4 py-3 text-sm font-semibold ${active ? "bg-white/10 text-champagne" : "text-white/85 hover:bg-white/5"}`;
                  if (link.href !== "/oferta" || !offers.length)
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        aria-current={pathname === link.href ? "page" : undefined}
                        onClick={() => setOpened(false)}
                        className={cls}
                      >
                        {link.label}
                      </Link>
                    );
                  return (
                    <Fragment key={link.href}>
                      <div
                        className={`flex items-center justify-between ${active ? "rounded-lg bg-white/10" : ""}`}
                      >
                        <Link
                          href="/oferta"
                          aria-current={pathname === "/oferta" ? "page" : undefined}
                          onClick={() => setOpened(false)}
                          className={`flex-1 ${cls}`}
                        >
                          Oferta
                        </Link>
                        <button
                          type="button"
                          className="mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-champagne hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-champagne"
                          aria-label={mobileOfferOpen ? "Zwiń usługi" : "Rozwiń usługi"}
                          aria-expanded={mobileOfferOpen}
                          aria-controls="mobile-offer-menu"
                          onClick={() => setMobileOfferOpen((v) => !v)}
                        >
                          <TbChevronDown
                            className={`size-5 transition-transform motion-reduce:transition-none ${mobileOfferOpen ? "rotate-180" : ""}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                      <div
                        id="mobile-offer-menu"
                        hidden={!mobileOfferOpen}
                        className="ml-4 border-l border-champagne/30 pl-4"
                      >
                        {groups.map((g) => (
                          <div key={g.category} className="pb-4 pt-2">
                            <p className="px-3 text-[10px] font-bold uppercase tracking-[.15em] text-champagne">
                              {g.category}
                            </p>
                            {g.items.map((o) => (
                              <Link
                                key={o.href}
                                href={o.href}
                                aria-current={pathname === o.href ? "page" : undefined}
                                onClick={() => setOpened(false)}
                                className={`block rounded-md px-3 py-3 text-sm leading-snug hover:bg-white/10 ${pathname === o.href ? "text-champagne" : "text-white/85"}`}
                              >
                                {o.label}
                              </Link>
                            ))}
                          </div>
                        ))}
                      </div>
                    </Fragment>
                  );
                })}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      {!onHome && <div aria-hidden="true" className="h-[78px] bg-forest-deep md:h-[88px]" />}
    </>
  );
}
