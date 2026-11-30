import { prisma } from "@/lib/prisma";
import MajelisUploadClient from "./MajelisUploadClient";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Portal Foto Majelis Ta'lim - Masjid Jami' Ar-Rahman",
  description: "Halaman khusus ibu-ibu pengurus Majelis Ta'lim untuk mengunggah dokumentasi foto kegiatan.",
};

export const dynamic = "force-dynamic";

export default async function MajelisAdminPage() {
  let majelis: any = null;
  let galleryPhotos: { id: string; title: string; imageUrl: string }[] = [];

  try {
    majelis = await prisma.ukm.findFirst({
      where: {
        OR: [
          { id: "cmt2ed0j80001kz04hyyhehkw" },
          { namaUkm: { contains: "Majelis", mode: "insensitive" } },
          { namaUkm: { contains: "Jumhuriyah", mode: "insensitive" } },
        ],
      },
    });

    // Ambil foto Majelis dari Gallery (grouped by title)
    galleryPhotos = await prisma.gallery.findMany({
      where: { category: "Majelis Ta'lim" },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, imageUrl: true },
    });
  } catch (error) {
    console.warn("Database not available during MajelisAdminPage load");
  }

  return (
    <MajelisUploadClient
      initialPhotos={galleryPhotos}
      majelisId={majelis?.id || "cmt2ed0j80001kz04hyyhehkw"}
      majelisName={majelis?.namaUkm || "Majelis Ta'lim Jumhuriyah"}
    />
  );
}
