import { NextResponse } from "next/server";
import { updateProfessionalServices } from "@/modules/settings/settings-admin.service";

export const dynamic = "force-dynamic";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ professionalId: string }> }
) {
  const { professionalId } = await params;

  try {
    const payload = await request.json();
    await updateProfessionalServices(professionalId, payload);

    return NextResponse.json({ success: true, message: "Servicios actualizados." });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudieron actualizar los servicios."
      },
      { status: 400 }
    );
  }
}
