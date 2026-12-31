import { BRAND } from "@/lib/brand";
import { markSvg } from "@/lib/mark";

export function GET() {
  return new Response(markSvg(BRAND), {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" },
  });
}
