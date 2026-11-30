import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await verifyAdminSession();
    if (!session.valid) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const photos = await prisma.gallery.findMany({
      where: { category: "Majelis Ta'lim" },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, imageUrl: true },
    });

    return NextResponse.json({ success: true, photos });
  } catch (error) {
    return NextResponse.json({ error: "Gagal memuat foto Majelis." }, { status: 500 });
  }
}
