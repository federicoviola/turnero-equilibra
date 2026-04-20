import { NextResponse } from "next/server";
import { updateProfessional } from "@/modules/settings/settings-admin.service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ professionalId: string }> }
) {
  const { professionalId } = await params;

  try {
    const payload = await request.json();
    await updateProfessional(professionalId, payload);

    return NextResponse.json({ success: true, message: "Profesional actualizado." });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo actualizar el profesional."
      },
      { status: 400 }
    );
  }
}
