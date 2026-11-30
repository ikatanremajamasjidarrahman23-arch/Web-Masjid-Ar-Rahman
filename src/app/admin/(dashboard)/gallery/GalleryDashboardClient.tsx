"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Image as ImageIcon,
  ExternalLink,
  FolderOpen,
  UploadCloud,
  Pencil,
  Check,
  X,
  Calendar,
} from "lucide-react";
import axios from "axios";
import { compressImage } from "@/utils/imageCompression";

type Gallery = {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  imagePosition?: string;
  linkGdrive?: string | null;
  createdAt: string | Date;
};

type GalleryGroup = {
  title: string;
  category: string;
  linkGdrive?: string | null;
  latestDate: string | Date;
  photos: Gallery[];
};

export default function GalleryDashboardClient({
  initialGalleries,
}: {
  initialGalleries: Gallery[];
}) {
  const [galleries, setGalleries] = useState<Gallery[]>(initialGalleries);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);

  // Edit group title state
  const [editingGroup, setEditingGroup] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [savingGroup, setSavingGroup] = useState(false);

  // Form State (inline form ala portal PHBI)
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Kegiatan Masjid");
  const [imagePosition, setImagePosition] = useState("center");
  const [linkGdrive, setLinkGdrive] = useState("");
  const [files, setFiles] = useState<File[]>([]);

  const router = useRouter();

  // Kelompokkan foto berdasarkan judul kegiatan
  const groupedGalleries = useMemo<GalleryGroup[]>(() => {
    const map = new Map<string, GalleryGroup>();

    galleries.forEach((item) => {
      const key = item.title?.trim() || "Dokumentasi Kegiatan";
      if (!map.has(key)) {
        map.set(key, {
          title: key,
          category: item.category,
          linkGdrive: item.linkGdrive,
          latestDate: item.createdAt,
          photos: [],
        });
      }
      const group = map.get(key)!;
      group.photos.push(item);
      if (!group.linkGdrive && item.linkGdrive) {
        group.linkGdrive = item.linkGdrive;
      }
      if (new Date(item.createdAt) > new Date(group.latestDate)) {
        group.latestDate = item.createdAt;
      }
    });

    return Array.from(map.values()).sort(
      (a, b) =>
        new Date(b.latestDate).getTime() - new Date(a.latestDate).getTime()
    );
  }, [galleries]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) return alert("Pilih minimal 1 foto!");

    setLoading(true);
    setUploadProgress({ current: 0, total: files.length });

    try {
      const uploadedItems = [];

      for (let i = 0; i < files.length; i++) {
        const currentFile = files[i];
        setUploadProgress({ current: i + 1, total: files.length });

        const compressedFile = await compressImage(currentFile);
        const fileData = new FormData();
        fileData.append("file", compressedFile);

        const uploadRes = await axios.post("/api/upload", fileData);
        if (!uploadRes.data.success) {
          throw new Error(`Gagal upload foto ke-${i + 1}`);
        }

        const secureUrl =
          uploadRes.data.data?.secure_url || uploadRes.data.url;
        uploadedItems.push({
          title: title.trim() || "Dokumentasi Kegiatan",
          category,
          imageUrl: secureUrl,
          imagePosition,
          linkGdrive: linkGdrive.trim() || null,
        });
      }

      const res = await axios.post("/api/admin/gallery", {
        items: uploadedItems,
      });

      if (Array.isArray(res.data?.data)) {
        setGalleries((prev) => [...res.data.data, ...prev]);
      }

      setTitle("");
      setCategory("Kegiatan Masjid");
      setImagePosition("center");
      setLinkGdrive("");
      setFiles([]);
      setUploadProgress(null);
      router.refresh();
    } catch (error: any) {
      alert(
        "Gagal menambahkan foto dokumentasi: " +
          (error.response?.data?.error || error.message)
      );
    } finally {
      setLoading(false);
      setUploadProgress(null);
    }
  };

  const handleDeletePhoto = async (id: string) => {
    if (!confirm("Hapus foto ini?")) return;
    try {
      await axios.delete(`/api/admin/gallery?id=${id}`);
      setGalleries((prev) => prev.filter((item) => item.id !== id));
      router.refresh();
    } catch {
      alert("Gagal menghapus foto.");
    }
  };

  const handleDeleteGroup = async (group: GalleryGroup) => {
    if (
      !confirm(
        `Hapus seluruh ${group.photos.length} foto dalam kegiatan "${group.title}"?`
      )
    )
      return;

    setSavingGroup(true);
    try {
      await Promise.all(
        group.photos.map((photo) =>
          axios.delete(`/api/admin/gallery?id=${photo.id}`)
        )
      );
      const deletedIds = new Set(group.photos.map((p) => p.id));
      setGalleries((prev) => prev.filter((item) => !deletedIds.has(item.id)));
      router.refresh();
    } catch {
      alert("Gagal menghapus sebagian atau seluruh foto.");
    } finally {
      setSavingGroup(false);
    }
  };

  const handleSaveGroupTitle = async (group: GalleryGroup) => {
    const trimmed = newTitle.trim();
    if (!trimmed || trimmed === group.title) {
      setEditingGroup(null);
      return;
    }

    setSavingGroup(true);
    try {
      await Promise.all(
        group.photos.map((photo) =>
          axios.put("/api/admin/gallery", {
            id: photo.id,
            title: trimmed,
          })
        )
      );
      const updatedIds = new Set(group.photos.map((p) => p.id));
      setGalleries((prev) =>
        prev.map((item) =>
          updatedIds.has(item.id) ? { ...item, title: trimmed } : item
        )
      );
      setEditingGroup(null);
      router.refresh();
    } catch {
      alert("Gagal memperbarui judul kegiatan.");
    } finally {
      setSavingGroup(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Dokumentasi Kegiatan
        </h1>
        <p className="text-sm text-gray-500">
          Kelola dokumentasi kegiatan masjid dan unggah banyak foto sekaligus
          secara rapi.
        </p>
      </div>

      {/* Portal Banner ala PHBI */}
      <div className="bg-emerald-900 text-white rounded-3xl p-6 sm:p-8 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-800/90 text-emerald-100 border border-emerald-700">
            📸 Portal Dokumentasi Kegiatan
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Kelola Dokumentasi Masjid
          </h2>
          <p className="text-sm text-emerald-100/90 max-w-2xl">
            Unggah banyak foto kegiatan sekaligus. Semua foto akan dikelompokkan
            rapi berdasarkan judul kegiatan dan langsung tayang di halaman
            Dokumentasi Kegiatan.
          </p>
        </div>

        <Link
          href="/galeri"
          target="_blank"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm rounded-xl shadow-sm transition-colors shrink-0"
        >
          <span>Lihat Halaman di Web</span>
          <ExternalLink className="w-4 h-4" />
        </Link>
      </div>

      {/* Form Inline Tambah Dokumentasi Baru ala PHBI */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-6">
        <h3 className="text-base font-bold text-gray-900 flex items-center gap-2 mb-5">
          <Plus className="w-4 h-4 text-emerald-700" />
          <span>Tambah Dokumentasi Kegiatan Baru</span>
        </h3>

        <form onSubmit={handleCreate} className="space-y-4">
          {/* Judul Kegiatan */}
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              Judul Kegiatan / Acara *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Kerja Bakti Persiapan Ramadhan 1447 H"
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
            />
          </div>

          {/* Kategori & Posisi Potongan */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Kategori Kegiatan *
              </label>
              <select
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-600 outline-none bg-white"
              >
                <option value="Kegiatan Masjid">Kegiatan Masjid</option>
                <option value="PHBI">PHBI (Peringatan Hari Besar Islam)</option>
                <option value="Kajian & Edukasi">Kajian &amp; Edukasi</option>
                <option value="Ibadah">Ibadah</option>
                <option value="Kegiatan Sosial">Kegiatan Sosial</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Link Album Eksternal / Google Drive (Opsional)
              </label>
              <input
                type="url"
                value={linkGdrive}
                onChange={(e) => setLinkGdrive(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
              />
            </div>
          </div>

          {/* Fokus Potongan & File Upload */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Fokus Potongan Foto
              </label>
              <select
                value={imagePosition}
                onChange={(e) => setImagePosition(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-emerald-600 outline-none bg-white"
              >
                <option value="center">Tengah (Rekomendasi)</option>
                <option value="top">Atas (Fokus Wajah)</option>
                <option value="bottom">Bawah</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                Upload Foto Dokumentasi (Bisa Banyak Sekaligus) *
              </label>
              <div className="border border-gray-300 rounded-xl px-3.5 py-2 bg-white flex items-center justify-between gap-3">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  required
                  onChange={(e) => {
                    if (e.target.files) {
                      setFiles(Array.from(e.target.files));
                    }
                  }}
                  className="w-full text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100 cursor-pointer"
                />
                {files.length > 0 && (
                  <span className="text-xs font-bold text-emerald-700 shrink-0">
                    {files.length} foto
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Progress Indicator */}
          {loading && uploadProgress && (
            <div className="bg-emerald-50 p-3.5 rounded-xl border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin shrink-0" />
              <span>
                Mengompres &amp; mengunggah foto ke-{uploadProgress.current}{" "}
                dari {uploadProgress.total}...
              </span>
            </div>
          )}

          {/* Submit Button Full Width */}
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>
              {loading
                ? "Sedang Mengunggah..."
                : `Simpan Dokumentasi ${
                    files.length > 1 ? `(${files.length} Foto)` : ""
                  }`}
            </span>
          </button>
        </form>
      </div>

      {/* Daftar Grup Kegiatan */}
      {groupedGalleries.length === 0 ? (
        <div className="bg-white p-14 rounded-2xl border border-gray-100 text-center">
          <ImageIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <h3 className="font-bold text-gray-800 mb-1">
            Belum Ada Dokumentasi Kegiatan
          </h3>
          <p className="text-sm text-gray-500">
            Gunakan form di atas untuk mengunggah dokumentasi kegiatan pertama.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedGalleries.map((group) => {
            const isEditing = editingGroup === group.title;

            return (
              <div
                key={group.title}
                className="bg-white rounded-2xl border border-gray-100 shadow-xs overflow-hidden"
              >
                {/* Group Header */}
                <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50/50">
                  <div className="space-y-1 flex-1">
                    {isEditing ? (
                      <div className="flex items-center gap-2 max-w-md">
                        <input
                          type="text"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          className="flex-1 px-3 py-1.5 border border-emerald-300 rounded-lg text-sm font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
                          autoFocus
                        />
                        <button
                          onClick={() => handleSaveGroupTitle(group)}
                          disabled={savingGroup}
                          className="p-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                          title="Simpan judul"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingGroup(null)}
                          disabled={savingGroup}
                          className="p-1.5 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 cursor-pointer"
                          title="Batal"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg font-bold text-gray-900">
                          {group.title}
                        </h2>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                          {group.photos.length} Foto
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600">
                          {group.category}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(group.latestDate).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                      {group.linkGdrive && (
                        <a
                          href={group.linkGdrive}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 font-semibold hover:underline flex items-center gap-1"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>Link Google Drive</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Group Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setEditingGroup(group.title);
                        setNewTitle(group.title);
                      }}
                      disabled={savingGroup}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Judul</span>
                    </button>
                    <button
                      onClick={() => handleDeleteGroup(group)}
                      disabled={savingGroup}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Semua</span>
                    </button>
                  </div>
                </div>

                {/* Grid Foto 6 Kolom */}
                <div className="p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {group.photos.map((photo) => (
                    <div
                      key={photo.id}
                      className="relative aspect-square rounded-xl overflow-hidden bg-gray-100 group border border-gray-100"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={photo.imageUrl}
                        alt={photo.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        style={{
                          objectPosition: photo.imagePosition || "center",
                        }}
                      />
                      <button
                        onClick={() => handleDeletePhoto(photo.id)}
                        className="absolute top-1.5 right-1.5 p-1.5 bg-red-600/90 hover:bg-red-700 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity shadow cursor-pointer"
                        title="Hapus foto ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
