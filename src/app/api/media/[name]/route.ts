import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
export const runtime = "nodejs";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ name: string }> },
) {
  const { name } = await ctx.params;
  if (!/^[a-f0-9-]{36}\.webp$/.test(name))
    return new Response(null, { status: 404 });
  try {
    const asset = await db.mediaAsset.findUnique({ where: { name } });
    // Keep existing photos readable on installations with a persistent disk.
    const data = asset?.data ?? await readFile(path.join(process.cwd(), "uploads", name));
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      return new Response(null, { status: 404 });
    console.error("No se pudo leer la fotografía", error);
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
