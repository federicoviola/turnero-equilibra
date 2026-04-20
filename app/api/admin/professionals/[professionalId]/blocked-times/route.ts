import { NextResponse } from "next/server";
import { createBlockedTime } from "@/modules/settings/settings-admin.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ professionalId: string }> }
) {
  const { professionalId } = await params;

  try {
    const payload = await request.json();
    await createBlockedTime(professionalId, payload);

    return NextResponse.json({ success: true, message: "Bloqueo agregado." });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo crear el bloqueo."
      },
      { status: 400 }
    );
  }
}
