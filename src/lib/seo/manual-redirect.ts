import "server-only";
import { getSeo } from "./data";
import { permanentRedirect } from "next/navigation";
export async function redirectMissing(path: string) {
  const rule = (await getSeo()).redirects?.find((r) => r.from === path);
  if (rule) permanentRedirect(rule.to);
}
