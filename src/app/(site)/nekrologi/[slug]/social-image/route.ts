import { connection } from "next/server";
import Image from "../opengraph-image";

type Props = { params: Promise<{ slug: string }> };

// Explicit route, independent of automatic metadata-file URL resolution.
// The existing renderer reads only published obituaries and rejects missing ones.
export async function GET(_request: Request, { params }: Props) {
  await connection();
  return Image({ params });
}
