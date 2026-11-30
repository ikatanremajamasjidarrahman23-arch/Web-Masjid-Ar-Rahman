"use client";

import { useState, useRef } from "react";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import {
  Calendar, Trash2, Plus, Upload, Loader2, Video, Edit, X, Save,
  PlayCircle, Image as ImageIcon, RefreshCw, CheckCircle2, AlertCircle, Edit3
} from "lucide-react";
import { createPhbiEvent, deletePhbiEvent, addPhbiMedia, deletePhbiMedia, updatePhbiEvent } from "@/app/actions/phbi";
import axios from "axios";
import { compressImage } from "@/utils/imageCompression";
import { useRouter } from "next/navigation";

export default function PhbiClientManager({ initialEvents }: { initialEvents: any[] }) {
  const router = useRouter();
  const [isUploading, setIsUploading] = useState<{ [key: string]: boolean }>({});
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: { current: number; total: number } }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createFormRef = useRef<HTMLFormElement>(null);
  const fileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  const handleUploadPhoto = async (eventId: string, files: FileList) => {
    const filesToUpload = Array.from(files);
    if (filesToUpload.length === 0) return;

    setIsUploading((prev) => ({ ...prev, [eventId]: true }));
    setUploadProgress((prev) => ({ ...prev, [eventId]: { current: 0, total: filesToUpload.length } }));

    try {
      for (let i = 0; i < filesToUpload.length; i++) {
        setUploadProgress((prev) => ({ ...prev, [eventId]: { current: i + 1, total: filesToUpload.length } }));
        const compressedFile = await compressImage(filesToUpload[i]);
        const formData = new FormData();
        formData.append("file", compressedFile);
        const res = await axios.post("/api/upload", formData);
        const imageUrl = res.data?.data?.secure_url || res.data?.url;
        if (imageUrl) {
          const mediaData = new FormData();
          mediaData.append("phbiEventId", eventId);
          mediaData.append("type", "IMAGE");
          mediaData.append("url", imageUrl);
          await addPhbiMedia(mediaData);
        }
      }
      setSuccessMsg(`${filesToUpload.length} foto berhasil diunggah.`);
      router.refresh();
    } catch {
      setErrorMsg("Sebagian atau seluruh foto gagal diunggah.");
    } finally {
      setIsUploading((prev) => ({ ...prev, [eventId]: false }));
      setUploadProgress((prev) => { const n = { ...prev }; delete n[eventId]; return n; });
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    const formData = new FormData(e.currentTarget);
    const fileInput = e.currentTarget.elements.namedItem("photos") as HTMLInputElement;
    const files = fileInput.files;

    try {
      const submitData = new FormData();
      submitData.append("title", formData.get("title") as string);
      submitData.append("description", formData.get("description") as string);
      submitData.append("date", formData.get("date") as string);
      submitData.append("linkMore", formData.get("linkMore") as string);

      const result = await createPhbiEvent(submitData);
      if (result.success && result.id && files && files.length > 0) {
        await handleUploadPhoto(result.id, files);
      } else {
        setSuccessMsg("Acara PHBI berhasil disimpan.");
      }
      createFormRef.current?.reset();
      router.refresh();
    } catch {
      setErrorMsg("Terjadi kesalahan saat menyimpan acara.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddVideo = async (eventId: string) => {
    const url = prompt("Masukkan ID Video YouTube (Contoh: dQw4w9WgXcQ)");
    if (!url) return;
    const mediaData = new FormData();
    mediaData.append("phbiEventId", eventId);
    mediaData.append("type", "VIDEO");
    mediaData.append("url", url);
    await addPhbiMedia(mediaData);
    router.refresh();
  };

  return (
    <div className="space-y-8">
      {/* Portal Banner */}
      <div className="bg-gradient-to-br from-emerald-800 via-emerald-900 to-teal-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-emerald-200 text-xs font-medium">
            📸 Portal Dokumentasi Pengurus PHBI
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Assalamu&apos;alaikum, Pengurus PHBI!
          </h2>
          <p className="text-emerald-100/90 text-sm leading-relaxed">
            Buat acara PHBI baru, lalu unggah banyak foto dokumentasi sekaligus. Semua foto akan langsung tayang di halaman Galeri & PHBI.
          </p>
        </div>
        <a href="/galeri" target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 text-emerald-950 font-bold text-sm px-5 py-3 rounded-xl shadow-lg transition-all flex-shrink-0">
          Lihat Halaman di Web
        </a>
      </div>

      {/* Alert messages */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <span className="text-sm font-medium flex-1">{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 text-xs font-bold">✕</button>
        </div>
      )}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
          <span className="text-sm font-medium flex-1">{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="text-rose-600 text-xs font-bold">✕</button>
        </div>
      )}

      {/* Form Tambah Event */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
        <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Plus className="w-5 h-5 text-primary-600" /> Tambah Acara PHBI Baru
        </h3>
        <form ref={createFormRef} onSubmit={handleCreateSubmit} className="grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Nama Acara</label>
            <input required type="text" name="title" className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" placeholder="Contoh: Peringatan Isra Mi'raj 1448H" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Deskripsi Singkat <span className="text-gray-400 font-normal">(Opsional)</span></label>
            <textarea name="description" rows={2} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" placeholder="Deskripsi kegiatan..."></textarea>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tanggal Acara</label>
            <input required type="date" name="date" className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Link Album Eksternal (Opsional)</label>
            <input type="url" name="linkMore" className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" placeholder="https://drive.google.com/..." />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Upload Foto Dokumentasi (Bisa Banyak Sekaligus)</label>
            <input type="file" name="photos" multiple accept="image/*" className="w-full px-3 py-2 border rounded-lg file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100" />
          </div>
          <div className="md:col-span-2">
            <button type="submit" disabled={isSubmitting} className="w-full bg-primary-600 hover:bg-primary-700 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2">
              {isSubmitting ? <><Loader2 className="w-5 h-5 animate-spin" /> Menyimpan...</> : "Simpan Acara"}
            </button>
          </div>
        </form>
      </div>

      {/* Daftar Event */}
      <div className="space-y-4">
        <h3 className="text-xl font-bold text-gray-900">Daftar Acara & Dokumentasi</h3>
        {initialEvents.length === 0 ? (
          <p className="text-gray-500 italic">Belum ada acara PHBI yang ditambahkan.</p>
        ) : (
          initialEvents.map((event) => {
            const isEditing = editingId === event.id;
            const uploading = isUploading[event.id];
            const progress = uploadProgress[event.id];
            return (
              <div key={event.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                {isEditing ? (
                  <form action={async (formData) => {
                    await updatePhbiEvent(formData);
                    setEditingId(null);
                    router.refresh();
                  }} className="p-6 border-b border-gray-100 grid md:grid-cols-2 gap-4 bg-gray-50/50">
                    <input type="hidden" name="id" value={event.id} />
                    <div className="md:col-span-2 flex justify-between items-center">
                      <h4 className="font-bold text-gray-900">Edit Acara</h4>
                      <button type="button" onClick={() => setEditingId(null)} className="text-gray-500 hover:text-gray-700"><X className="w-5 h-5" /></button>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs text-gray-500 mb-1">Nama Acara</label>
                      <input required type="text" name="title" defaultValue={event.title} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs text-gray-500 mb-1">Deskripsi</label>
                      <textarea name="description" defaultValue={event.description} rows={2} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none"></textarea>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Tanggal</label>
                      <input required type="date" name="date" defaultValue={format(new Date(event.date), "yyyy-MM-dd")} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Link Album</label>
                      <input type="url" name="linkMore" defaultValue={event.linkMore || ""} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-primary-500 outline-none" />
                    </div>
                    <div className="md:col-span-2 flex justify-end gap-2">
                      <button type="button" onClick={() => setEditingId(null)} className="px-4 py-2 text-gray-600 bg-gray-200 hover:bg-gray-300 rounded-lg text-sm font-medium">Batal</button>
                      <button type="submit" className="flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-primary-700">
                        <Save className="w-4 h-4" /> Simpan
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row justify-between md:items-start gap-4">
                    <div>
                      <h4 className="text-xl font-bold text-gray-900">{event.title}</h4>
                      {event.description && <p className="text-gray-600 text-sm mt-1">{event.description}</p>}
                      <div className="flex flex-wrap items-center gap-3 mt-2">
                        <div className="flex items-center gap-1.5 text-primary-600 text-sm font-medium">
                          <Calendar className="w-4 h-4" />
                          {format(new Date(event.date), "dd MMMM yyyy", { locale: id })}
                        </div>
                        {event.linkMore && (
                          <a href={event.linkMore} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">🔗 Link Album</a>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setEditingId(event.id)} className="flex items-center gap-2 bg-gray-50 text-gray-700 hover:bg-gray-100 px-3 py-2 rounded-lg text-sm font-medium transition-colors">
                        <Edit className="w-4 h-4" /> Edit
                      </button>
                      <label className="cursor-pointer flex items-center gap-2 bg-blue-50 text-blue-600 hover:bg-blue-100 px-3 py-2 rounded-lg text-sm font-medium transition-colors">
                        {uploading ? <><Loader2 className="w-4 h-4 animate-spin" />{progress ? `${progress.current}/${progress.total}` : "..."}</> : <><Upload className="w-4 h-4" /> Upload Foto</>}
                        <input type="file" multiple accept="image/*" className="hidden"
                          ref={(el) => { fileInputRefs.current[event.id] = el; }}
                          onChange={(e) => { if (e.target.files?.length) { handleUploadPhoto(event.id, e.target.files); e.target.value = ""; } }}
                          disabled={uploading} />
                      </label>
                      <button onClick={() => handleAddVideo(event.id)} className="flex items-center gap-2 bg-red-50 text-red-600 hover:bg-red-100 px-3 py-2 rounded-lg text-sm font-medium transition-colors">
                        <Video className="w-4 h-4" /> + YouTube
                      </button>
                      <button onClick={async () => { if (confirm(`Hapus acara "${event.title}" dan semua medianya?`)) { await deletePhbiEvent(event.id); router.refresh(); } }}
                        className="flex items-center gap-2 bg-gray-50 text-gray-600 hover:bg-red-50 hover:text-red-600 px-3 py-2 rounded-lg text-sm font-medium transition-colors">
                        <Trash2 className="w-4 h-4" /> Hapus Acara
                      </button>
                    </div>
                  </div>
                )}

                {/* Media grid */}
                <div className="p-6 bg-gray-50/50">
                  {event.media.length === 0 ? (
                    <p className="text-sm text-gray-500 italic text-center py-4">Belum ada foto/video. Klik &quot;Upload Foto&quot; di atas untuk menambahkan.</p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                      {event.media.map((item: any) => (
                        <div key={item.id} className="relative group aspect-square rounded-xl overflow-hidden bg-gray-200 shadow-sm">
                          {item.type === "IMAGE" ? (
                            <img src={item.url} alt="Media" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-gray-800 text-white p-2 text-center">
                              <PlayCircle className="w-8 h-8 text-red-500 mb-2" />
                              <span className="text-xs break-all line-clamp-2">{item.url}</span>
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button onClick={async () => { await deletePhbiMedia(item.id); router.refresh(); }}
                              className="bg-red-600 text-white p-2 rounded-full hover:scale-110 transition-transform">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
