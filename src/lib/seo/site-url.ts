export const EXPECTED_SITE_URL = "https://www.janczak-synowie.pl";
export function siteUrl() {
  const url = new URL(process.env.NEXT_PUBLIC_SITE_URL || EXPECTED_SITE_URL);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("Niepoprawny NEXT_PUBLIC_SITE_URL");
  return url.origin;
}
export const productionIndexing = () =>
  process.env.VERCEL_ENV === "production" &&
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") === EXPECTED_SITE_URL;
