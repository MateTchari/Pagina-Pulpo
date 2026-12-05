/** Keep the multipart upload below Vercel's default request size limit. */
export async function prepareImage(file: File): Promise<File> {
  if (!file.size || file.size > 5 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Elegí una imagen JPG, PNG o WebP de hasta 5 MB.");
  if (file.size <= 4 * 1024 * 1024) return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("No se pudo leer la imagen. Probá exportarla de nuevo como JPG.");
  }
  try {
    if (bitmap.width * bitmap.height > 25_000_000)
      throw new Error("La imagen supera los 25 megapíxeles. Reducí su resolución.");
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la fotografía.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    if (!blob || blob.size > 4 * 1024 * 1024)
      throw new Error("La imagen es demasiado grande para subirla. Reducí su resolución.");
    return new File([blob], "fotografia.webp", { type: blob.type });
  } finally {
    bitmap.close();
  }
}
