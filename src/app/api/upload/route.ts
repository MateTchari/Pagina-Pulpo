import { NextResponse } from "next/server";
import sharp from "sharp";
import { db } from "@/lib/db";
import { requireAdmin, sameOrigin, AppError } from "@/lib/security";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    await requireAdmin();
    if (Number(request.headers.get("content-length") || 0) > 6 * 1024 * 1024)
      throw new AppError("Máximo 5 MB.", 413);
    const file = (await request.formData()).get("file");
    if (
      !(file instanceof File) ||
      file.size > 5 * 1024 * 1024 ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    )
      throw new AppError("Elegí una imagen JPG, PNG o WebP de hasta 5 MB.");
    const buffer = Buffer.from(await file.arrayBuffer());
    let output: Buffer;
    try {
      const image = sharp(buffer, { limitInputPixels: 25000000 });
      const metadata = await image.metadata();
      if (!["jpeg", "png", "webp"].includes(metadata.format ?? ""))
        throw new AppError("Formato no permitido.");
      output = await image
        .rotate()
        .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError("No se pudo leer la imagen. Probá exportarla de nuevo como JPG, PNG o WebP de hasta 25 megapíxeles.");
    }
    if (output.length > 2 * 1024 * 1024)
      throw new AppError("La imagen optimizada es demasiado grande. Probá una foto de menor resolución.", 413);
    const name = `${crypto.randomUUID()}.webp`;
    await db.mediaAsset.create({ data: { name, data: new Uint8Array(output) } });
    return NextResponse.json({ url: `/api/media/${name}` });
  } catch (e) {
    if (!(e instanceof AppError)) console.error("No se pudo almacenar la fotografía", e);
    return NextResponse.json(
      {
        error:
          e instanceof AppError ? e.message : "No se pudo guardar la fotografía. Intentá de nuevo en unos instantes.",
      },
      { status: e instanceof AppError ? e.status : 500 },
    );
  }
}
