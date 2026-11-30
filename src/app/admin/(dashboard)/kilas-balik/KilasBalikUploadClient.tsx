"use client";

import { useState, useRef } from "react";
import axios from "axios";
import {
  Camera, UploadCloud, Trash2, CheckCircle2, X, AlertCircle, Image as ImageIcon, RefreshCw, Edit3, Save
} from "lucide-react";
import { compressImage } from "@/utils/imageCompression";

interface KilasBalikPhoto {
  id: string;
  title: string;
  imageUrl: string;
}

export default function KilasBalikUploadClient({ initialPhotos }: { initialPhotos: KilasBalikPhoto[] }) {
  const [photos, setPhotos] = useState<KilasBalikPhoto[]>(initialPhotos);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [albumTitle, setAlbumTitle] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string | null>(null);
  const [newTitleValue, setNewTitleValue] = useState<string>("");
  const [isProcessingGroup, setIsProcessingGroup] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files);
    setSelectedFiles((prev) => [...prev, ...files]);
    setPreviewUrls((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
    setSuccessMessage(null);
    setErrorMessage(null);
  };

  const handleRemoveSelected = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleClearSelected = () => {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    setSelectedFiles([]);
    setPreviewUrls([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setErrorMessage("Silakan pilih minimal 1 foto kilas balik terlebih dahulu.");
      return;
    }

    setIsUploading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setUploadProgress({ current: 0, total: selectedFiles.length });

    try {
      const itemsToSave: { title: string; category: string; imageUrl: string }[] = [];
      const titleText = albumTitle.trim() || "Album Kilas Balik";

      for (let i = 0; i < selectedFiles.length; i++) {
        setUploadProgress({ current: i + 1, total: selectedFiles.length });
        const compressed = await compressImage(selectedFiles[i]);
        const formData = new FormData();
        formData.append("file", compressed);

        const uploadRes = await axios.post("/api/upload", formData);
        const imageUrl = uploadRes.data?.data?.secure_url;
        if (imageUrl) {
          itemsToSave.push({
            title: titleText,
            category: "Kilas Balik",
            imageUrl,
          });
        }
      }

      if (itemsToSave.length > 0) {
        const saveRes = await axios.post("/api/admin/gallery", { items: itemsToSave });
        const created = saveRes.data?.data || [];
        setPhotos((prev) => [...created, ...prev]);
        setSuccessMessage(`Berhasil mengunggah ${itemsToSave.length} foto ke Album Kilas Balik!`);
        setAlbumTitle("");
        handleClearSelected();
      }
    } catch {
      setErrorMessage("Sebagian atau seluruh foto gagal diunggah. Silakan coba lagi.");
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const handleDeletePhoto = async (id: string) => {
    if (!confirm("Hapus foto ini dari Album Kilas Balik?")) return;
    try {
      await axios.delete(`/api/admin/gallery?id=${id}`);
      setPhotos((prev) => prev.filter((p) => p.id !== id));
    } catch {
      alert("Gagal menghapus foto.");
    }
  };

  const handleDeleteGroup = async (title: string, groupPhotos: KilasBalikPhoto[]) => {
    if (!confirm(`Hapus semua (${groupPhotos.length} foto) di album "${title}" sekaligus?`)) return;
    setIsProcessingGroup(title);
    try {
      await Promise.all(groupPhotos.map((p) => axios.delete(`/api/admin/gallery?id=${p.id}`)));
      const deletedIds = new Set(groupPhotos.map((p) => p.id));
      setPhotos((prev) => prev.filter((p) => !deletedIds.has(p.id)));
    } catch {
      alert("Sebagian foto gagal dihapus.");
    } finally {
      setIsProcessingGroup(null);
    }
  };

  const handleRenameGroup = async (oldTitle: string, groupPhotos: KilasBalikPhoto[]) => {
    const trimmed = newTitleValue.trim();
    if (!trimmed || trimmed === oldTitle) {
      setEditingTitle(null);
      return;
    }
    setIsProcessingGroup(oldTitle);
    try {
      await Promise.all(
        groupPhotos.map((p) => axios.put(`/api/admin/gallery`, { id: p.id, title: trimmed }))
      );
      const groupIds = new Set(groupPhotos.map((p) => p.id));
      setPhotos((prev) =>
        prev.map((p) => (groupIds.has(p.id) ? { ...p, title: trimmed } : p))
      );
      setEditingTitle(null);
    } catch {
      alert("Gagal mengubah judul album.");
    } finally {
      setIsProcessingGroup(null);
    }
  };

  const groupedPhotos = photos.reduce<Record<string, KilasBalikPhoto[]>>((acc, photo) => {
    const key = photo.title || "Album Kilas Balik";
    if (!acc[key]) acc[key] = [];
    acc[key].push(photo);
    return acc;
  }, {});

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Portal Banner */}
      <div className="bg-gradient-to-br from-emerald-800 via-emerald-900 to-teal-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-emerald-200 text-xs font-medium backdrop-blur-sm">
            📸 Portal Album Kilas Balik
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Assalamu&apos;alaikum, Pengurus Kilas Balik!
          </h2>
          <p className="text-emerald-100/90 text-sm leading-relaxed">
            Halaman ini dirancang khusus agar sangat mudah digunakan. Cukup pilih banyak foto kenangan sekaligus dari HP atau komputer, lalu tekan tombol simpan.
          </p>
        </div>
        <a
          href="/galeri"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-sm px-5 py-3 rounded-xl shadow-lg transition-all flex-shrink-0"
        >
          Lihat Halaman di Web
        </a>
      </div>

      {/* Upload Card */}
      <form onSubmit={handleUpload} className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 space-y-6">
        <div className="flex items-start gap-3">
          <span className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 font-bold text-sm flex items-center justify-center flex-shrink-0">
            1
          </span>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Langkah 1: Pilih Foto Kilas Balik</h3>
            <p className="text-sm text-gray-500">Bisa memilih 1 foto atau langsung banyak foto sekaligus dari galeri HP atau komputer.</p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Judul / Keterangan Momen (Opsional)</label>
          <input
            type="text"
            value={albumTitle}
            onChange={(e) => setAlbumTitle(e.target.value)}
            placeholder="Contoh: Kilas Balik Pembangunan Masjid 2020"
            className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
          />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-emerald-300 bg-emerald-50/40 hover:bg-emerald-50 rounded-2xl p-8 sm:p-10 text-center cursor-pointer transition-colors"
        >
          <div className="w-14 h-14 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto mb-3 shadow-md">
            <Camera className="w-7 h-7" />
          </div>
          <p className="font-bold text-gray-900">Sentuh di Sini untuk Memilih Foto</p>
          <p className="text-xs text-emerald-700 mt-1">Bisa pilih banyak foto sekaligus dari Galeri HP / Komputer</p>
        </div>

        {previewUrls.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-700">{previewUrls.length} foto siap diunggah</span>
              <button type="button" onClick={handleClearSelected} className="text-xs text-red-600 hover:underline">
                Hapus semua pilihan
              </button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {previewUrls.map((url, idx) => (
                <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 group">
                  <img src={url} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => handleRemoveSelected(idx)}
                    className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 text-emerald-700 text-sm">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isUploading || selectedFiles.length === 0}
          className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 text-white font-bold text-sm shadow-md transition-colors flex items-center justify-center gap-2"
        >
          {isUploading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Mengunggah {uploadProgress?.current}/{uploadProgress?.total} foto...
            </>
          ) : (
            <>
              <UploadCloud className="w-5 h-5" />
              Simpan &amp; Tayangkan Foto Kilas Balik
            </>
          )}
        </button>
      </form>

      {/* Existing Photos Grouped by Title */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 space-y-6">
        <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-emerald-600" />
          Album Kilas Balik ({photos.length} Foto)
        </h3>
        {photos.length === 0 ? (
          <p className="text-sm text-gray-500 italic">Belum ada foto di Album Kilas Balik.</p>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedPhotos).map(([title, groupPhotos]) => (
              <div key={title} className="border border-gray-200 rounded-2xl p-4 sm:p-5 space-y-4 bg-gray-50/50">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {editingTitle === title ? (
                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <input
                        type="text"
                        value={newTitleValue}
                        onChange={(e) => setNewTitleValue(e.target.value)}
                        className="flex-1 px-3 py-1.5 text-sm border border-emerald-400 rounded-lg outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameGroup(title, groupPhotos)}
                        disabled={isProcessingGroup === title}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                      >
                        <Save className="w-3.5 h-3.5" /> Simpan
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTitle(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-300"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div>
                      <h4 className="font-bold text-gray-900 text-base">{title}</h4>
                      <p className="text-xs text-gray-500">{groupPhotos.length} foto</p>
                    </div>
                  )}

                  {editingTitle !== title && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTitle(title);
                          setNewTitleValue(title);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-100"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit Judul
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteGroup(title, groupPhotos)}
                        disabled={isProcessingGroup === title}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Hapus Semua
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
                  {groupPhotos.map((photo) => (
                    <div key={photo.id} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 group bg-white">
                      <img src={photo.imageUrl} alt={photo.title} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(photo.id)}
                        className="absolute top-1 right-1 bg-red-600/90 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Hapus foto ini"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

