import { NextResponse } from "next/server";
import { deleteBlockedTime } from "@/modules/settings/settings-admin.service";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ blockedTimeId: string }> }
) {
  const { blockedTimeId } = await params;

  try {
    await deleteBlockedTime(blockedTimeId);

    return NextResponse.json({ success: true, message: "Bloqueo eliminado." });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "No se pudo eliminar el bloqueo."
      },
      { status: 400 }
    );
  }
}
