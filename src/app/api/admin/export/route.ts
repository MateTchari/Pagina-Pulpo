import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireAdmin, sameOrigin, AppError } from "@/lib/security";
import { createExcelExport } from "@/lib/excel-export";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  try {
    await requireAdmin();
    sameOrigin(request);
    if (Number(request.headers.get("content-length") || 0) > 20000)
      throw new AppError("Solicitud demasiado grande.", 413);
    const buffer = await createExcelExport(await request.json());
    const day = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Argentina/Buenos_Aires",
    }).format(new Date());
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="santos-exportacion-${day}.xlsx"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof AppError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    if (error instanceof ZodError)
      return NextResponse.json(
        { error: error.issues.map((i) => i.message).join(" ") },
        { status: 400 },
      );
    if (error instanceof SyntaxError)
      return NextResponse.json(
        { error: "Solicitud inválida." },
        { status: 400 },
      );
    console.error(
      "Excel export failed",
      error instanceof Error ? error.name : "unknown",
    );
    return NextResponse.json(
      { error: "No se pudo exportar. Acotá los filtros e intentá otra vez." },
      { status: 500 },
    );
  }
}
