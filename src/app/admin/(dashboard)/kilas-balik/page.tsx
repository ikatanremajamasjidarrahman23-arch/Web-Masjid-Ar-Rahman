import { prisma } from "@/lib/prisma";
import KilasBalikUploadClient from "./KilasBalikUploadClient";

export const dynamic = "force-dynamic";

export default async function AdminKilasBalikPage() {
  const photos = await prisma.gallery.findMany({
    where: { category: "Kilas Balik" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      imageUrl: true,
    },
  });

  return <KilasBalikUploadClient initialPhotos={photos} />;
}

