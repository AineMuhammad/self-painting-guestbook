import { NextResponse } from "next/server";
import { getArtworkSnapshot } from "@/lib/artworkCache";

export async function GET() {
  const { svg, contributorCount } = await getArtworkSnapshot();

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "X-Contributor-Count": String(contributorCount),
      // Served from the DB-backed cache, which is only regenerated on write,
      // so a short public cache is safe and keeps the homepage fast.
      "Cache-Control": "public, max-age=30, stale-while-revalidate=300",
    },
  });
}
