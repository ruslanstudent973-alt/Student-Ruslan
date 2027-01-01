import React, { useMemo, useRef, useState } from 'react';
import { Star, Camera, ThumbsUp, ShieldCheck, X, Loader2, Image as ImageIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Product, Review, User } from '../types';
import { SafeImage } from './YuyuPrimitives';

export const PhotoReviewsSection: React.FC<{
  product: Product;
  currentUser: User | null;
  onReviewAdded: (productId: string, review: Review, newRating?: number) => void;
  onRequireAuth: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ product, currentUser, onReviewAdded, onRequireAuth, notify }) => {
  const [filterWithPhotos, setFilterWithPhotos] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [helpfulOverrides, setHelpfulOverrides] = useState<Record<string, string[]>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const allReviews: Review[] = Array.isArray(product.reviews) ? product.reviews : [];
  const photosCount = useMemo(
    () => allReviews.filter((r) => Array.isArray(r.images) && r.images.length > 0).length,
    [allReviews]
  );
  const displayedReviews = useMemo(
    () =>
      filterWithPhotos
        ? allReviews.filter((r) => Array.isArray(r.images) && r.images.length > 0)
        : allReviews,
    [allReviews, filterWithPhotos]
  );

  const handleUploadPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const remaining = 4 - images.length;
    if (remaining <= 0) {
      notify("Ko'pi bilan 4 ta rasm yuklash mumkin", 'info');
      return;
    }
    const selected = Array.from(files).slice(0, remaining);
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of selected) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/reviews/upload', {
          method: 'POST',
          headers: { 'x-user-id': currentUser.telegramId },
          body: fd,
        });
        const data = await res.json();
        if (!res.ok || !data?.url) throw new Error(data?.error || 'Rasm yuklanmadi');
        uploadedUrls.push(data.url);
      }
      setImages((prev) => [...prev, ...uploadedUrls].slice(0, 4));
      notify(`${uploadedUrls.length} ta rasm yuklandi`, 'success');
    } catch (e: any) {
      notify(e?.message || 'Rasm yuklashda xatolik', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (!comment.trim() && images.length === 0) {
      notify('Sharh matni yoki rasm kiriting', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(product.id)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.telegramId,
          username: currentUser.username,
          userAvatar: currentUser.avatar || '',
          rating,
          comment: comment.trim(),
          images,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.review) throw new Error(data?.error || 'Sharh yuborilmadi');
      onReviewAdded(product.id, data.review, data.rating);
      setComment('');
      setImages([]);
      setRating(5);
      notify('Sharhingiz uchun rahmat!', 'success');
    } catch (err: any) {
      notify(err?.message || 'Xatolik', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleHelpful = async (reviewId: string) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(product.id)}/reviews/helpful`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.telegramId,
        },
        body: JSON.stringify({ reviewId, userId: currentUser.telegramId }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.helpfulUserIds)) {
        setHelpfulOverrides((prev) => ({ ...prev, [reviewId]: data.helpfulUserIds }));
      }
    } catch {}
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg md:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Mijoz sharhlari ({allReviews.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            O'rtacha baho: {(product.rating || 5).toFixed(1)} / 5
          </p>
        </div>

        <button
          type="button"
          onClick={() => setFilterWithPhotos((v) => !v)}
          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border transition-colors ${
            filterWithPhotos
              ? 'bg-[#0F294A] dark:bg-blue-600 text-white border-transparent'
              : 'yuyu-glass-subtle text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
          }`}
        >
          <ImageIcon size={14} />
          <span>Faqat rasmli ({photosCount})</span>
        </button>
      </div>

      {/* Add review form */}
      <form onSubmit={handleSubmit} className="yuyu-glass rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-900 dark:text-white">
            Sharh qoldirish
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1 transition-transform hover:scale-110"
                aria-label={`${star} yulduz`}
              >
                <Star
                  size={20}
                  className={
                    star <= rating
                      ? 'text-amber-500 fill-amber-500'
                      : 'text-slate-300 dark:text-slate-600'
                  }
                />
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Mahsulot sifati, o'lchami va yetib kelishi haqida fikringizni yozing..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:border-blue-500"
        />

        {images.length > 0 && (
          <div className="flex items-center gap-2.5 flex-wrap">
            {images.map((url, idx) => (
              <div
                key={idx}
                className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white"
              >
                <SafeImage src={url} alt="" optimizeWidth={160} optimizeQuality={70} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  className="absolute top-0.5 right-0.5 bg-slate-900/75 text-white rounded-full p-0.5"
                  aria-label="Rasmni o'chirish"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handleUploadPhotos(e.target.files)}
            />
            <button
              type="button"
              disabled={uploading || images.length >= 4}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl yuyu-glass-subtle text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
            >
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
              <span>Rasm qo'shish ({images.length}/4)</span>
            </button>
          </div>
          <button
            type="submit"
            disabled={submitting || uploading}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-5 rounded-xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            <span>Yuborish</span>
          </button>
        </div>
      </form>

      {/* Reviews list */}
      {displayedReviews.length === 0 ? (
        <div className="yuyu-glass rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {filterWithPhotos
            ? "Hozircha rasmli sharhlar yo'q."
            : "Birinchi bo'lib sharh qoldiring!"}
        </div>
      ) : (
        <div className="space-y-3">
          {displayedReviews.map((r) => {
            const helpfulIds = helpfulOverrides[r.id] ?? (Array.isArray(r.helpfulUserIds) ? r.helpfulUserIds : []);
            const likedByMe = currentUser ? helpfulIds.includes(currentUser.telegramId) : false;

            return (
              <div key={r.id} className="yuyu-glass rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-slate-900 dark:text-white">
                        {r.username}
                      </span>
                      {r.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          <ShieldCheck size={13} />
                          <span>Tasdiqlangan xaridor</span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            size={12}
                            className={
                              s <= (r.rating || 5)
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-slate-300 dark:text-slate-600'
                            }
                          />
                        ))}
                      </div>
                      <span className="text-[11px] text-slate-400 tabular-nums">{r.date}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleHelpful(r.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      likedByMe
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-400 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white'
                    }`}
                  >
                    <ThumbsUp size={12} />
                    <span className="tabular-nums">{helpfulIds.length || ''} Foydali</span>
                  </button>
                </div>

                {r.comment && (
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {r.comment}
                  </p>
                )}

                {Array.isArray(r.images) && r.images.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    {r.images.map((img, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setLightboxUrl(img)}
                        className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-700/70 bg-white hover:opacity-90 transition-opacity"
                      >
                        <SafeImage src={img} alt="Sharh rasmi" optimizeWidth={200} optimizeQuality={72} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Photo Lightbox */}
      <AnimatePresence>
        {lightboxUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setLightboxUrl(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 text-white hover:bg-white/25"
              aria-label="Yopish"
            >
              <X size={20} />
            </button>
            <motion.img
              initial={{ scale: 0.94 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.94 }}
              src={lightboxUrl}
              alt="Sharh rasmi"
              className="max-w-full max-h-[85vh] rounded-2xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
