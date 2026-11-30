"use client";

import { useState, useRef } from "react";
import axios from "axios";
import {
  Camera, UploadCloud, Trash2, ExternalLink, CheckCircle2,
  X, AlertCircle, Image as ImageIcon, RefreshCw, Heart, Edit3, Save
} from "lucide-react";
import { compressImage } from "@/utils/imageCompression";

interface GalleryPhoto {
  id: string;
  title: string;
  imageUrl: string;
}

interface MajelisUploadClientProps {
  initialPhotos: GalleryPhoto[];
  majelisId: string;
  majelisName: string;
}

export default function MajelisUploadClient({
  initialPhotos = [],
  majelisId,
  majelisName,
}: MajelisUploadClientProps) {
  const [photos, setPhotos] = useState<GalleryPhoto[]>(initialPhotos);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [activityTitle, setActivityTitle] = useState("");
  const [activityDesc, setActivityDesc] = useState("");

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
      setErrorMessage("Silakan pilih minimal 1 foto kegiatan terlebih dahulu.");
      return;
    }
    setIsUploading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setUploadProgress({ current: 0, total: selectedFiles.length });

    const uploadedUrls: string[] = [];
    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        setUploadProgress({ current: i + 1, total: selectedFiles.length });
        const compressed = await compressImage(selectedFiles[i], 1.2);
        const formData = new FormData();
        formData.append("file", compressed);
        const uploadRes = await axios.post("/api/upload", formData);
        if (uploadRes.data?.url) uploadedUrls.push(uploadRes.data.url);
        else if (uploadRes.data?.data?.secure_url) uploadedUrls.push(uploadRes.data.data.secure_url);
      }

      if (uploadedUrls.length === 0) throw new Error("Gagal mengunggah foto ke server.");

      const photoTitle = activityTitle.trim() || `Kegiatan ${majelisName}`;
      const saveRes = await axios.post("/api/admin/majelis", {
        images: uploadedUrls,
        title: photoTitle,
        description: activityDesc.trim() || undefined,
      });

      // Fetch updated gallery photos from DB via GET
      const getRes = await axios.get("/api/admin/majelis/gallery");
      if (getRes.data?.photos) {
        setPhotos(getRes.data.photos);
      } else {
        // Optimistic update
        const newPhotos: GalleryPhoto[] = uploadedUrls.map((url, i) => ({
          id: `temp-${Date.now()}-${i}`,
          title: photoTitle,
          imageUrl: url,
        }));
        setPhotos((prev) => [...newPhotos, ...prev]);
      }

      setSuccessMessage(`Alhamdulillah! ${uploadedUrls.length} foto kegiatan berhasil diunggah.`);
      handleClearSelected();
      setActivityTitle("");
      setActivityDesc("");
    } catch (err: any) {
      setErrorMessage(err.response?.data?.error || err.message || "Terjadi kendala saat mengunggah foto.");
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const handleDeletePhoto = async (id: string) => {
    if (!confirm("Hapus foto ini dari website?")) return;
    try {
      await axios.delete(`/api/admin/gallery?id=${id}`);
      setPhotos((prev) => prev.filter((p) => p.id !== id));
      setSuccessMessage("Foto berhasil dihapus.");
    } catch {
      alert("Gagal menghapus foto.");
    }
  };

  const handleDeleteGroup = async (title: string, groupPhotos: GalleryPhoto[]) => {
    if (!confirm(`Hapus semua ${groupPhotos.length} foto di album "${title}"?`)) return;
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

  const handleRenameGroup = async (oldTitle: string, groupPhotos: GalleryPhoto[]) => {
    const trimmed = newTitleValue.trim();
    if (!trimmed || trimmed === oldTitle) { setEditingTitle(null); return; }
    setIsProcessingGroup(oldTitle);
    try {
      await Promise.all(groupPhotos.map((p) => axios.put("/api/admin/gallery", { id: p.id, title: trimmed })));
      const groupIds = new Set(groupPhotos.map((p) => p.id));
      setPhotos((prev) => prev.map((p) => (groupIds.has(p.id) ? { ...p, title: trimmed } : p)));
      setEditingTitle(null);
    } catch {
      alert("Gagal mengubah judul album.");
    } finally {
      setIsProcessingGroup(null);
    }
  };

  const groupedPhotos = photos.reduce<Record<string, GalleryPhoto[]>>((acc, photo) => {
    const key = photo.title || `Kegiatan ${majelisName}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(photo);
    return acc;
  }, {});

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 p-6 sm:p-8 text-white shadow-xl">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/20 backdrop-blur-md text-emerald-100 text-xs font-semibold">
              <Heart className="w-3.5 h-3.5 fill-current text-rose-300" />
              <span>Portal Dokumentasi Ibu-Ibu Majelis Ta&apos;lim</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Assalamu&apos;alaikum, Ibu Pengurus! 🌸
            </h1>
            <p className="text-emerald-100/90 text-sm max-w-2xl leading-relaxed">
              Halaman ini dirancang khusus agar sangat mudah digunakan. Cukup pilih foto kegiatan dari HP atau komputer, lalu tekan tombol simpan. Foto akan otomatis tayang di halaman website <b>{majelisName}</b>.
            </p>
          </div>
          <a
            href={`/ukm/${majelisId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm shadow-md transition-all self-start md:self-auto"
          >
            <span>Lihat Halaman di Web</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Alert messages */}
      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-3 shadow-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <span className="text-sm font-medium flex-1">{successMessage}</span>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-600 hover:text-emerald-800 text-xs font-bold">✕</button>
        </div>
      )}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3 shadow-sm">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
          <span className="text-sm font-medium flex-1">{errorMessage}</span>
          <button onClick={() => setErrorMessage(null)} className="text-rose-600 hover:text-rose-800 text-xs font-bold">✕</button>
        </div>
      )}

      {/* Upload form */}
      <form onSubmit={handleUpload} className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 space-y-6">
        {/* Step 1 */}
        <div className="flex items-start gap-3 border-b border-gray-100 pb-5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold flex-shrink-0">1</div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">Langkah 1: Pilih Foto Kegiatan</h2>
            <p className="text-xs text-gray-500">Bisa memilih 1 foto atau langsung banyak foto sekaligus dari galeri HP atau kamera.</p>
          </div>
        </div>

        <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handleFileChange} className="hidden" disabled={isUploading} />
        <label
          onClick={() => fileInputRef.current?.click()}
          className={`group flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-3xl transition-all cursor-pointer text-center ${isUploading ? "border-gray-200 bg-gray-50 opacity-60" : "border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 hover:border-emerald-500"}`}
        >
          <div className="w-16 h-16 rounded-full bg-emerald-600 text-white flex items-center justify-center mb-4 shadow-lg group-hover:scale-105 transition-transform">
            <Camera className="w-8 h-8" />
          </div>
          <span className="text-base font-bold text-gray-900 mb-1">Sentuh di Sini untuk Memilih Foto</span>
          <span className="text-xs text-emerald-700 font-medium">Bisa ambil langsung dari Kamera HP atau pilih foto dari Galeri HP / Komputer</span>
        </label>

        {previewUrls.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-gray-700">{previewUrls.length} foto siap diunggah</span>
              <button type="button" onClick={handleClearSelected} disabled={isUploading} className="text-xs font-semibold text-rose-600 hover:underline">Batal Semua</button>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {previewUrls.map((url, idx) => (
                <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden border border-gray-200 group">
                  <img src={url} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                  {!isUploading && (
                    <button type="button" onClick={() => handleRemoveSelected(idx)}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 hover:bg-rose-600 text-white flex items-center justify-center transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Judul & Deskripsi */}
        <div className="border-t border-gray-100 pt-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold flex-shrink-0">2</div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Langkah 2: Nama Acara & Keterangan <span className="text-xs font-normal text-gray-500">(Boleh dikosongkan)</span></h2>
              <p className="text-xs text-gray-500">Contoh: <em>Kajian Rutin Selasa Pagi</em> atau <em>Peringatan Maulid Nabi</em>.</p>
            </div>
          </div>
          <input
            type="text"
            value={activityTitle}
            onChange={(e) => setActivityTitle(e.target.value)}
            placeholder="Nama acara / kegiatan (opsional)..."
            disabled={isUploading}
            className="w-full px-4 py-3 rounded-2xl border border-gray-300 focus:ring-2 focus:ring-emerald-500 outline-none text-sm bg-gray-50/50"
          />
          <textarea
            value={activityDesc}
            onChange={(e) => setActivityDesc(e.target.value)}
            placeholder="Deskripsi singkat kegiatan (opsional)..."
            rows={2}
            disabled={isUploading}
            className="w-full px-4 py-3 rounded-2xl border border-gray-300 focus:ring-2 focus:ring-emerald-500 outline-none text-sm bg-gray-50/50 resize-none"
          />
        </div>

        {/* Step 3: Save */}
        <div className="border-t border-gray-100 pt-5">
          <button
            type="submit"
            disabled={isUploading || selectedFiles.length === 0}
            className={`w-full py-4 rounded-2xl font-extrabold text-base flex items-center justify-center gap-3 transition-all shadow-lg ${
              isUploading || selectedFiles.length === 0
                ? "bg-gray-200 text-gray-400 cursor-not-allowed shadow-none"
                : "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-emerald-600/30"
            }`}
          >
            {isUploading ? (
              <><RefreshCw className="w-5 h-5 animate-spin" /><span>Mengunggah {uploadProgress?.current} dari {uploadProgress?.total} Foto... Mohon Tunggu</span></>
            ) : (
              <><UploadCloud className="w-6 h-6" /><span>Unggah &amp; Simpan {selectedFiles.length > 0 ? `${selectedFiles.length} Foto` : "Foto"} ke Website</span></>
            )}
          </button>
        </div>
      </form>

      {/* Grouped Photos CRUD */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <ImageIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-gray-900">Foto Kegiatan di Website</h2>
            <p className="text-xs text-gray-500">Total {photos.length} foto — dikelompokkan per judul kegiatan.</p>
          </div>
        </div>

        {photos.length === 0 ? (
          <div className="text-center py-12 rounded-2xl bg-gray-50 border border-gray-100">
            <ImageIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-600 font-semibold text-sm">Belum ada foto kegiatan.</p>
          </div>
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
                      <button type="button" onClick={() => handleRenameGroup(title, groupPhotos)}
                        disabled={isProcessingGroup === title}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
                        <Save className="w-3.5 h-3.5" /> Simpan
                      </button>
                      <button type="button" onClick={() => setEditingTitle(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-300">
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div>
                      <h4 className="font-bold text-gray-900">{title}</h4>
                      <p className="text-xs text-gray-500">{groupPhotos.length} foto</p>
                    </div>
                  )}
                  {editingTitle !== title && (
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => { setEditingTitle(title); setNewTitleValue(title); }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-100">
                        <Edit3 className="w-3.5 h-3.5" /> Edit Judul
                      </button>
                      <button type="button" onClick={() => handleDeleteGroup(title, groupPhotos)}
                        disabled={isProcessingGroup === title}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-100">
                        <Trash2 className="w-3.5 h-3.5" /> Hapus Semua
                      </button>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {groupPhotos.map((photo) => (
                    <div key={photo.id} className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 group bg-white">
                      <img src={photo.imageUrl} alt={photo.title} className="w-full h-full object-cover" />
                      <button type="button" onClick={() => handleDeletePhoto(photo.id)}
                        className="absolute top-1 right-1 bg-red-600/90 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity">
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
