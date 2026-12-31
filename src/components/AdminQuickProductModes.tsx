'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Copy,
  Upload,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Image as ImageIcon,
  Layers,
  FileSpreadsheet,
  X,
  ClipboardPaste,
} from 'lucide-react';
import { CURRENCY_RATE, MARKUP_RATE } from '../constants';
import { Product } from '../types';
import {
  BUILT_IN_PRODUCT_TEMPLATES,
  CsvParsedRow,
  LastProductDefaults,
  ProductTemplatePreset,
  downloadSampleProductsCsv,
  parseProductsCsvText,
  splitImageUrls,
  validateCsvRow,
  writeLastProductDefaults,
} from '../lib/adminProductSpeed';

interface BatchImageItem {
  id: string;
  previewUrl: string;
  url?: string;
  file?: File;
  uploading?: boolean;
  isBlob?: boolean;
}

interface BatchRow {
  id: string;
  name: string;
  price: string;
  oldPrice: string;
  category: string;
  sizes: string;
  tags: string;
  images: BatchImageItem[];
  isOriginal: boolean;
  isCheapPrice: boolean;
  status: 'idle' | 'saving' | 'saved' | 'error';
  errorMsg?: string;
}

function makeEmptyBatchRow(defaults?: LastProductDefaults | null): BatchRow {
  return {
    id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    price: '',
    oldPrice: '',
    category: defaults?.category || 'Kiyim',
    sizes: defaults?.sizes || 'S, M, L, XL',
    tags: defaults?.tags?.join(', ') || '',
    images: [],
    isOriginal: Boolean(defaults?.isOriginal),
    isCheapPrice: Boolean(defaults?.isCheapPrice),
    status: 'idle',
  };
}

export const AdminBatchProductTable: React.FC<{
  initialDefaults: LastProductDefaults | null;
  customTemplates: ProductTemplatePreset[];
  uploadImage: (file: File) => Promise<string>;
  safeFetchJSON: (url: string, options?: RequestInit) => Promise<any>;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  playSound: () => void;
  onSavedProducts: (products: Product[]) => void;
}> = ({
  initialDefaults,
  customTemplates,
  uploadImage,
  safeFetchJSON,
  notify,
  playSound,
  onSavedProducts,
}) => {
  const [rows, setRows] = useState<BatchRow[]>(() => [
    makeEmptyBatchRow(initialDefaults),
    makeEmptyBatchRow(initialDefaults),
    makeEmptyBatchRow(initialDefaults),
  ]);
  const [activeRowId, setActiveRowId] = useState<string>(() => rows[0]?.id || '');
  const [dragRowId, setDragRowId] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);

  const [commonCategory, setCommonCategory] = useState(initialDefaults?.category || 'Kiyim');
  const [commonSizes, setCommonSizes] = useState(initialDefaults?.sizes || 'S, M, L, XL');
  const [commonTags, setCommonTags] = useState(initialDefaults?.tags?.join(', ') || '');

  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  useEffect(() => {
    return () => {
      rowsRef.current.forEach((row) => {
        row.images.forEach((img) => {
          if (img.isBlob) URL.revokeObjectURL(img.previewUrl);
        });
      });
    };
  }, []);

  const addFilesToRow = (rowId: string, files: File[]) => {
    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    const drafts: BatchImageItem[] = imageFiles.map((file, idx) => ({
      id: `bimg-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      previewUrl: URL.createObjectURL(file),
      file,
      isBlob: true,
      uploading: true,
    }));

    setRows((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              images: [...row.images, ...drafts].slice(0, 12),
              status: row.status === 'saved' ? 'saved' : 'idle',
              errorMsg: undefined,
            }
          : row
      )
    );

    drafts.forEach((draft) => {
      if (!draft.file) return;
      uploadImage(draft.file)
        .then((uploadedUrl) => {
          setRows((prev) =>
            prev.map((row) =>
              row.id === rowId
                ? {
                    ...row,
                    images: row.images.map((im) =>
                      im.id === draft.id ? { ...im, url: uploadedUrl, uploading: false } : im
                    ),
                  }
                : row
            )
          );
        })
        .catch(() => {
          setRows((prev) =>
            prev.map((row) =>
              row.id === rowId
                ? {
                    ...row,
                    images: row.images.map((im) =>
                      im.id === draft.id ? { ...im, uploading: false } : im
                    ),
                  }
                : row
            )
          );
        });
    });
  };

  // Global Ctrl+V clipboard image paste into currently active row (never blocks normal text paste)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = Array.from(e.clipboardData?.items || []);
      const imgFiles = items
        .filter((it) => it.type.startsWith('image/'))
        .map((it) => it.getAsFile())
        .filter((f): f is File => Boolean(f));
      if (imgFiles.length === 0) return;

      const targetRowId = activeRowId || rowsRef.current[0]?.id;
      if (!targetRowId) return;
      e.preventDefault();
      playSound();
      addFilesToRow(targetRowId, imgFiles);
      notify(`Rasm clipboard dan #${rowsRef.current.findIndex((r) => r.id === targetRowId) + 1}-qatorga qo'shildi`, 'success');
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRowId]);

  const updateRow = (rowId: string, patch: Partial<BatchRow>) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, ...patch, status: r.status === 'error' ? 'idle' : r.status, errorMsg: undefined } : r
      )
    );
  };

  const addRows = (count: number) => {
    playSound();
    const defaults: LastProductDefaults = {
      category: commonCategory,
      sizes: commonSizes,
      tags: commonTags
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
      isOriginal: false,
      isCheapPrice: false,
    };
    const next = Array.from({ length: count }, () => makeEmptyBatchRow(defaults));
    setRows((prev) => [...prev, ...next].slice(0, 50));
    if (next[0]) setActiveRowId(next[0].id);
  };

  const duplicateRow = (row: BatchRow) => {
    playSound();
    const clone: BatchRow = {
      ...row,
      id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: row.name ? `${row.name} (nusxa)` : '',
      images: row.images
        .filter((im) => im.url || !im.file)
        .map((im, i) => ({
          id: `clone-img-${Date.now()}-${i}`,
          previewUrl: im.url || im.previewUrl,
          url: im.url,
          uploading: false,
          isBlob: false,
        })),
      status: 'idle',
      errorMsg: undefined,
    };
    setRows((prev) => {
      const idx = prev.findIndex((r) => r.id === row.id);
      const copy = [...prev];
      copy.splice(idx + 1, 0, clone);
      return copy.slice(0, 50);
    });
    setActiveRowId(clone.id);
  };

  const removeRow = (rowId: string) => {
    playSound();
    setRows((prev) => {
      const target = prev.find((r) => r.id === rowId);
      target?.images.forEach((im) => {
        if (im.isBlob) URL.revokeObjectURL(im.previewUrl);
      });
      const remaining = prev.filter((r) => r.id !== rowId);
      return remaining.length > 0 ? remaining : [makeEmptyBatchRow(initialDefaults)];
    });
  };

  const applyTemplateAll = (tpl?: ProductTemplatePreset) => {
    playSound();
    const cat = tpl ? tpl.category : commonCategory;
    const sz = tpl ? tpl.sizes : commonSizes;
    const tg = tpl ? tpl.tags.join(', ') : commonTags;
    setCommonCategory(cat);
    setCommonSizes(sz);
    setCommonTags(tg);
    setRows((prev) =>
      prev.map((r) =>
        r.status === 'saved'
          ? r
          : {
              ...r,
              category: cat,
              sizes: sz,
              tags: tg,
              isOriginal: tpl?.isOriginal ?? r.isOriginal,
              isCheapPrice: tpl?.isCheapPrice ?? r.isCheapPrice,
            }
      )
    );
    notify(tpl ? `"${tpl.label}" shabloni barcha qatorlarga qo'llandi` : "Umumiy qiymatlar barcha qatorlarga qo'llandi", 'info');
  };

  const clearRowImages = (rowId: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        r.images.forEach((im) => {
          if (im.isBlob) URL.revokeObjectURL(im.previewUrl);
        });
        return { ...r, images: [] };
      })
    );
  };

  const handleSaveAll = async () => {
    if (savingAll) return;
    playSound();

    const candidateRows = rows.filter(
      (r) => r.status !== 'saved' && (r.name.trim() || r.price.trim() || r.images.length > 0)
    );

    if (candidateRows.length === 0) {
      notify("Saqlash uchun kamida bitta to'ldirilgan qator kiriting", 'error');
      return;
    }

    setSavingAll(true);
    setRows((prev) =>
      prev.map((r) =>
        candidateRows.some((c) => c.id === r.id) ? { ...r, status: 'saving', errorMsg: undefined } : r
      )
    );

    try {
      const preparedItems: Array<{ rowId: string; payload: any }> = [];
      const localErrors: Record<string, string> = {};

      for (const row of candidateRows) {
        if (row.name.trim().length < 2) {
          localErrors[row.id] = 'Nomi kamida 2 ta belgi';
          continue;
        }
        const priceNum = Number(row.price);
        if (!row.price || !Number.isFinite(priceNum) || priceNum <= 0) {
          localErrors[row.id] = "Narxi noto'g'ri";
          continue;
        }
        if (row.images.length === 0) {
          localErrors[row.id] = 'Rasm yuklanmagan';
          continue;
        }

        try {
          const uploadedUrls = await Promise.all(
            row.images.map(async (im) => {
              if (im.url) return im.url;
              if (im.file) return uploadImage(im.file);
              return im.previewUrl;
            })
          );

          const sizes = row.sizes
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const tags = row.tags
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter((s) => s.length >= 2);

          preparedItems.push({
            rowId: row.id,
            payload: {
              name: row.name.trim(),
              price: priceNum,
              pinduoduoPrice: priceNum,
              oldPrice: row.oldPrice ? Number(row.oldPrice) : undefined,
              category: row.category.trim() || 'Boshqa',
              sizes: sizes.length > 0 ? sizes : ['Standard'],
              tags,
              images: uploadedUrls,
              isOriginal: row.isOriginal,
              isCheapPrice: row.isCheapPrice,
            },
          });
        } catch {
          localErrors[row.id] = 'Rasm yuklashda xatolik';
        }
      }

      const savedIds = new Set<string>();
      const apiErrors: Record<string, string> = { ...localErrors };
      let createdProducts: Product[] = [];

      if (preparedItems.length > 0) {
        const res = await safeFetchJSON('/api/products/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: preparedItems.map((p) => p.payload) }),
        });

        createdProducts = Array.isArray(res?.products) ? res.products : [];
        const errIndexSet = new Map<number, string>();
        if (Array.isArray(res?.errors)) {
          res.errors.forEach((e: any) => {
            errIndexSet.set(Number(e.index), e.error || 'Saqlashda xatolik');
          });
        }

        preparedItems.forEach((item, idx) => {
          if (errIndexSet.has(idx)) {
            apiErrors[item.rowId] = errIndexSet.get(idx)!;
          } else {
            savedIds.add(item.rowId);
          }
        });
      }

      setRows((prev) =>
        prev.map((r) => {
          if (savedIds.has(r.id)) return { ...r, status: 'saved', errorMsg: undefined };
          if (apiErrors[r.id]) return { ...r, status: 'error', errorMsg: apiErrors[r.id] };
          return r;
        })
      );

      if (createdProducts.length > 0) {
        const last = createdProducts[createdProducts.length - 1];
        writeLastProductDefaults({
          category: last.category || commonCategory,
          sizes: (last.sizes || ['Standard']).join(', '),
          tags: Array.isArray(last.tags) ? last.tags : [],
          isOriginal: Boolean(last.isOriginal),
          isCheapPrice: Boolean(last.isCheapPrice),
        });
        onSavedProducts(createdProducts);
        notify(`${createdProducts.length} ta mahsulot muvaffaqiyatli saqlandi!`, 'success');
      }

      const failCount = Object.keys(apiErrors).length;
      if (failCount > 0) {
        notify(`${failCount} ta qatorda xatolik bor — belgilangan qatorlarni tekshiring`, 'error');
      }
    } catch (err: any) {
      setRows((prev) =>
        prev.map((r) =>
          r.status === 'saving'
            ? { ...r, status: 'error', errorMsg: err?.message || 'Server xatosi' }
            : r
        )
      );
      notify(err?.message || "Ommaviy saqlashda xatolik", 'error');
    } finally {
      setSavingAll(false);
    }
  };

  const allTemplates = [...BUILT_IN_PRODUCT_TEMPLATES, ...customTemplates];
  const readyCount = rows.filter(
    (r) => r.status !== 'saved' && (r.name.trim() || r.price.trim() || r.images.length > 0)
  ).length;

  return (
    <div className="space-y-5">
      {/* Common Template Toolbar */}
      <div className="yuyu-glass p-4 sm:p-5 rounded-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers size={16} className="text-[#0F294A] dark:text-blue-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Tezkor jadval — bir nechta mahsulotni birdan kiriting
            </h3>
          </div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <ClipboardPaste size={13} />
            <span>Tanlangan qatorga Ctrl+V bilan rasm joylash mumkin</span>
          </div>
        </div>

        {/* 1-click preset strip */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">Shablon:</span>
          {allTemplates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => applyTemplateAll(tpl)}
              className="px-2.5 py-1.5 rounded-lg yuyu-glass-subtle border border-slate-200/80 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0F294A] dark:hover:border-blue-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        {/* Shared values apply row */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1">
          <input
            value={commonCategory}
            onChange={(e) => setCommonCategory(e.target.value)}
            placeholder="Umumiy kategoriya"
            className="px-3.5 py-2 rounded-xl yuyu-glass-input text-xs outline-none focus:border-[#0F294A]"
          />
          <input
            value={commonSizes}
            onChange={(e) => setCommonSizes(e.target.value)}
            placeholder="Umumiy razmerlar (S, M, L)"
            className="px-3.5 py-2 rounded-xl yuyu-glass-input text-xs font-mono outline-none focus:border-[#0F294A]"
          />
          <input
            value={commonTags}
            onChange={(e) => setCommonTags(e.target.value)}
            placeholder="Umumiy teglar (vergul bilan)"
            className="px-3.5 py-2 rounded-xl yuyu-glass-input text-xs outline-none focus:border-[#0F294A]"
          />
          <button
            type="button"
            onClick={() => applyTemplateAll()}
            className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            Barchasiga qo&apos;llash
          </button>
        </div>
      </div>

      {/* Spreadsheet Grid */}
      <div className="yuyu-glass rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-700/80 bg-white/40 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                <th className="py-3 px-3 w-10 text-center">#</th>
                <th className="py-3 px-2 w-28">Rasmlar</th>
                <th className="py-3 px-2 min-w-[200px]">Mahsulot nomi</th>
                <th className="py-3 px-2 w-28 text-right">Narxi (¥)</th>
                <th className="py-3 px-2 w-28 text-right">So&apos;m (avto)</th>
                <th className="py-3 px-2 w-24 text-right">Eski ¥</th>
                <th className="py-3 px-2 w-36">Kategoriya</th>
                <th className="py-3 px-2 w-40">Razmerlar</th>
                <th className="py-3 px-3 w-36 text-right">Holat / Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
              {rows.map((row, idx) => {
                const isActive = activeRowId === row.id;
                const isDragging = dragRowId === row.id;
                const uzsPreview =
                  Number(row.price) > 0
                    ? Math.round(Number(row.price) * MARKUP_RATE * CURRENCY_RATE)
                    : 0;
                const isUploadingImg = row.images.some((im) => im.uploading);

                return (
                  <tr
                    key={row.id}
                    onClick={() => setActiveRowId(row.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragRowId(row.id);
                    }}
                    onDragLeave={() => setDragRowId(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragRowId(null);
                      setActiveRowId(row.id);
                      const files = Array.from(e.dataTransfer.files || []);
                      if (files.length > 0) addFilesToRow(row.id, files);
                    }}
                    className={`transition-colors ${
                      row.status === 'saved'
                        ? 'bg-emerald-50/45 dark:bg-emerald-950/20'
                        : row.status === 'error'
                        ? 'bg-red-50/45 dark:bg-red-950/20'
                        : isDragging
                        ? 'bg-sky-50/80 dark:bg-blue-950/35'
                        : isActive
                        ? 'bg-white/60 dark:bg-slate-800/45'
                        : 'hover:bg-white/35 dark:hover:bg-slate-800/25'
                    }`}
                  >
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-xs text-slate-500">
                      {idx + 1}
                    </td>

                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-1.5">
                        {row.images.length > 0 ? (
                          <div className="relative w-11 h-11 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white shrink-0">
                            <img
                              src={row.images[0].previewUrl}
                              alt={`Qator #${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            {isUploadingImg && (
                              <span className="absolute inset-0 bg-slate-900/55 flex items-center justify-center">
                                <Loader2 size={12} className="text-white animate-spin" />
                              </span>
                            )}
                            {row.images.length > 1 && (
                              <span className="absolute bottom-0 right-0 px-1 bg-slate-900/80 text-white text-[9px] font-mono tabular-nums rounded-tl-md">
                                {row.images.length}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                clearRowImages(row.id);
                              }}
                              aria-label="Rasmlarni tozalash"
                              className="absolute top-0 right-0 p-0.5 bg-red-600 text-white rounded-bl-md"
                            >
                              <X size={9} />
                            </button>
                          </div>
                        ) : null}

                        <label
                          onClick={(e) => e.stopPropagation()}
                          title="Rasm tanlang yoki sudrab tashlang"
                          className={`h-11 ${
                            row.images.length > 0 ? 'w-8' : 'w-full'
                          } rounded-xl border border-dashed border-slate-300 dark:border-slate-600 hover:border-[#0F294A] flex items-center justify-center gap-1 text-[10px] font-medium text-slate-500 cursor-pointer transition-colors`}
                        >
                          <ImageIcon size={14} />
                          {row.images.length === 0 && <span>+ Rasm</span>}
                          <input
                            type="file"
                            className="hidden"
                            accept="image/*"
                            multiple
                            disabled={row.status === 'saved' || savingAll}
                            onChange={(e) => {
                              const files = Array.from(e.target.files || []);
                              if (files.length > 0) addFilesToRow(row.id, files);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                    </td>

                    <td className="py-2.5 px-2">
                      <input
                        value={row.name}
                        disabled={row.status === 'saved' || savingAll}
                        onFocus={() => setActiveRowId(row.id)}
                        onChange={(e) => updateRow(row.id, { name: e.target.value })}
                        placeholder="Mahsulot nomi..."
                        className="w-full px-2.5 py-2 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-xs outline-none focus:border-[#0F294A] disabled:opacity-60"
                      />
                    </td>

                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        value={row.price}
                        disabled={row.status === 'saved' || savingAll}
                        onFocus={() => setActiveRowId(row.id)}
                        onChange={(e) => updateRow(row.id, { price: e.target.value })}
                        placeholder="89"
                        className="w-full px-2.5 py-2 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-xs font-mono tabular-nums text-right outline-none focus:border-[#0F294A] disabled:opacity-60"
                      />
                    </td>

                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs font-semibold text-[#0F294A] dark:text-blue-300">
                      {uzsPreview > 0 ? uzsPreview.toLocaleString() : '—'}
                    </td>

                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        value={row.oldPrice}
                        disabled={row.status === 'saved' || savingAll}
                        onFocus={() => setActiveRowId(row.id)}
                        onChange={(e) => updateRow(row.id, { oldPrice: e.target.value })}
                        placeholder="—"
                        className="w-full px-2.5 py-2 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-xs font-mono tabular-nums text-right outline-none focus:border-[#0F294A] disabled:opacity-60"
                      />
                    </td>

                    <td className="py-2.5 px-2">
                      <input
                        value={row.category}
                        disabled={row.status === 'saved' || savingAll}
                        onFocus={() => setActiveRowId(row.id)}
                        onChange={(e) => updateRow(row.id, { category: e.target.value })}
                        placeholder="Kiyim"
                        className="w-full px-2.5 py-2 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-xs outline-none focus:border-[#0F294A] disabled:opacity-60"
                      />
                    </td>

                    <td className="py-2.5 px-2">
                      <input
                        value={row.sizes}
                        disabled={row.status === 'saved' || savingAll}
                        onFocus={() => setActiveRowId(row.id)}
                        onChange={(e) => updateRow(row.id, { sizes: e.target.value })}
                        placeholder="S, M, L"
                        className="w-full px-2.5 py-2 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 text-xs font-mono outline-none focus:border-[#0F294A] disabled:opacity-60"
                      />
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {row.status === 'saved' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 whitespace-nowrap">
                            <CheckCircle2 size={13} />
                            <span>Saqlandi</span>
                          </span>
                        ) : row.status === 'saving' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 whitespace-nowrap">
                            <Loader2 size={13} className="animate-spin" />
                            <span>...</span>
                          </span>
                        ) : row.status === 'error' ? (
                          <span
                            title={row.errorMsg}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 max-w-[110px] truncate"
                          >
                            <AlertCircle size={13} className="shrink-0" />
                            <span className="truncate">{row.errorMsg || 'Xato'}</span>
                          </span>
                        ) : null}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            duplicateRow(row);
                          }}
                          title="Qatordan nusxa olish"
                          aria-label="Qatordan nusxa olish"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F294A] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeRow(row.id);
                          }}
                          title="Qatorni o'chirish"
                          aria-label="Qatorni o'chirish"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Bottom Action Bar */}
        <div className="p-4 border-t border-slate-200/75 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={savingAll || rows.length >= 50}
              onClick={() => addRows(1)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl yuyu-glass-subtle border border-slate-200/80 dark:border-slate-700 text-xs font-semibold hover:border-[#0F294A] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Plus size={14} />
              <span>1 qator</span>
            </button>
            <button
              type="button"
              disabled={savingAll || rows.length >= 50}
              onClick={() => addRows(5)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl yuyu-glass-subtle border border-slate-200/80 dark:border-slate-700 text-xs font-semibold hover:border-[#0F294A] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Plus size={14} />
              <span>5 qator</span>
            </button>
            <button
              type="button"
              disabled={savingAll || rows.length >= 50}
              onClick={() => addRows(10)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl yuyu-glass-subtle border border-slate-200/80 dark:border-slate-700 text-xs font-semibold hover:border-[#0F294A] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Plus size={14} />
              <span>10 qator</span>
            </button>
            <span className="text-[11px] font-mono tabular-nums text-slate-400 ml-1">
              {rows.length}/50 qator
            </span>
          </div>

          <button
            type="button"
            disabled={savingAll || readyCount === 0}
            onClick={handleSaveAll}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors disabled:opacity-55 cursor-pointer whitespace-nowrap"
          >
            {savingAll ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Saqlanmoqda...</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={16} />
                <span>Barchasini saqlash ({readyCount} ta)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export const AdminCsvImportPanel: React.FC<{
  safeFetchJSON: (url: string, options?: RequestInit) => Promise<any>;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  playSound: () => void;
  onSavedProducts: (products: Product[]) => void;
}> = ({ safeFetchJSON, notify, playSound, onSavedProducts }) => {
  const [rows, setRows] = useState<CsvParsedRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [importing, setImporting] = useState(false);

  const loadCsvFile = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv') && !file.type.includes('csv') && !file.type.includes('text')) {
      notify("Iltimos, .csv formatidagi fayl tanlang", 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const { rows: parsed, warning } = parseProductsCsvText(text);
      setRows(parsed);
      setFileName(file.name);
      if (warning) notify(warning, 'info');
      if (parsed.length > 0) {
        notify(`${parsed.length} ta qator o'qildi — tekshirib yuklang`, 'success');
      } else {
        notify("Faylda mahsulot qatorlari topilmadi", 'error');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const updateRow = (id: string, patch: Partial<CsvParsedRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    playSound();
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const validRows = rows.filter((r) => validateCsvRow(r).length === 0);

  const handleImportValid = async () => {
    if (importing || validRows.length === 0) return;
    playSound();
    setImporting(true);
    try {
      const items = validRows.map((r) => ({
        name: r.name.trim(),
        price: Number(r.price),
        pinduoduoPrice: Number(r.price),
        oldPrice: r.oldPrice ? Number(r.oldPrice) : undefined,
        vipPrice: r.vipPrice ? Math.round(Number(r.vipPrice)) : undefined,
        category: r.category.trim() || 'Boshqa',
        sizes: r.sizes
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        tags: r.tags
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter((s) => s.length >= 2),
        description: r.description.trim(),
        images: splitImageUrls(r.images),
        isOriginal: r.isOriginal,
        isCheapPrice: r.isCheapPrice,
        isVipOnly: r.isVipOnly,
      }));

      const res = await safeFetchJSON('/api/products/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });

      const created: Product[] = Array.isArray(res?.products) ? res.products : [];
      if (created.length > 0) {
        onSavedProducts(created);
        notify(`${created.length} ta mahsulot CSV dan katalogga yuklandi!`, 'success');
        const createdNames = new Set(created.map((p) => p.name));
        setRows((prev) => prev.filter((r) => !createdNames.has(r.name.trim())));
      }
      if (Array.isArray(res?.errors) && res.errors.length > 0) {
        notify(`${res.errors.length} ta qator saqlanmadi`, 'error');
      }
    } catch (err: any) {
      notify(err?.message || "CSV import qilishda xatolik", 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Upload Dropzone Card */}
      <div className="yuyu-glass p-5 sm:p-7 rounded-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Excel / CSV fayldan ommaviy yuklash
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Excel jadvalingizni CSV (UTF-8) qilib saqlang va shu yerga tashlang. Bir martada 50 tagacha tovar yuklanadi.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playSound();
              downloadSampleProductsCsv();
              notify("Namuna CSV fayl yuklab olindi", 'info');
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl yuyu-glass-subtle border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-[#0F294A] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download size={14} />
            <span>Namuna CSV yuklab olish</span>
          </button>
        </div>

        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) loadCsvFile(file);
          }}
          className={`flex flex-col items-center justify-center gap-2 p-8 rounded-2xl border-2 border-dashed cursor-pointer transition-colors ${
            isDragging
              ? 'border-[#0F294A] bg-sky-50/70 dark:bg-blue-950/30'
              : 'border-slate-300/80 dark:border-slate-700 hover:border-[#0F294A] hover:bg-white/50 dark:hover:bg-slate-800/40'
          }`}
        >
          <Upload size={26} className="text-slate-400" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {fileName ? `Yuklangan fayl: ${fileName}` : 'CSV faylni shu yerga tashlang yoki tanlang'}
          </p>
          <p className="text-[11px] text-slate-500">
            Ustunlar: name · price · oldPrice · category · sizes · tags · description · images (bir nechta URL ni | bilan ajrating)
          </p>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) loadCsvFile(file);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {/* Preview Table */}
      {rows.length > 0 && (
        <div className="yuyu-glass rounded-3xl overflow-hidden">
          <div className="p-4 border-b border-slate-200/75 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
              <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                {rows.length} ta qator
              </span>
              <span>·</span>
              <span className="text-emerald-600 font-semibold font-mono tabular-nums">
                {validRows.length} ta tayyor
              </span>
              {rows.length - validRows.length > 0 && (
                <>
                  <span>·</span>
                  <span className="text-red-600 font-semibold font-mono tabular-nums">
                    {rows.length - validRows.length} ta xato
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRows([]);
                  setFileName('');
                }}
                className="px-3 py-2 rounded-xl yuyu-glass-subtle text-xs font-semibold text-slate-600 hover:text-red-600 transition-colors cursor-pointer"
              >
                Tozalash
              </button>
              <button
                type="button"
                disabled={importing || validRows.length === 0}
                onClick={handleImportValid}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#0F294A] hover:bg-[#163A66] dark:bg-blue-600 text-white text-xs font-semibold transition-colors disabled:opacity-55 cursor-pointer whitespace-nowrap"
              >
                {importing ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Yuklanmoqda...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    <span>Yaroqli qatorlarni yuklash ({validRows.length} ta)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-700/80 bg-white/40 dark:bg-slate-900/40 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-3 w-12">#</th>
                  <th className="py-2.5 px-2 min-w-[180px]">Nomi</th>
                  <th className="py-2.5 px-2 w-24 text-right">Narxi ¥</th>
                  <th className="py-2.5 px-2 w-32">Kategoriya</th>
                  <th className="py-2.5 px-2 w-32">Razmerlar</th>
                  <th className="py-2.5 px-2 min-w-[200px]">Rasm URL</th>
                  <th className="py-2.5 px-3 w-40 text-right">Holat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
                {rows.map((row) => {
                  const issues = validateCsvRow(row);
                  const isOk = issues.length === 0;
                  return (
                    <tr
                      key={row.id}
                      className={
                        isOk
                          ? 'hover:bg-white/35 dark:hover:bg-slate-800/30'
                          : 'bg-red-50/50 dark:bg-red-950/20'
                      }
                    >
                      <td className="py-2 px-3 font-mono tabular-nums text-xs text-slate-500">
                        {row.rowNumber}
                      </td>
                      <td className="py-2 px-2">
                        <input
                          value={row.name}
                          onChange={(e) => updateRow(row.id, { name: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-[#0F294A]"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          value={row.price}
                          onChange={(e) => updateRow(row.id, { price: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-right outline-none focus:border-[#0F294A]"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          value={row.category}
                          onChange={(e) => updateRow(row.id, { category: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-[#0F294A]"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          value={row.sizes}
                          onChange={(e) => updateRow(row.id, { sizes: e.target.value })}
                          className="w-full px-2 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-none focus:border-[#0F294A]"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          value={row.images}
                          onChange={(e) => updateRow(row.id, { images: e.target.value })}
                          placeholder="https://..."
                          className="w-full px-2 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-xs font-mono outline-none focus:border-[#0F294A]"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center justify-end gap-2">
                          {isOk ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 whitespace-nowrap">
                              <CheckCircle2 size={12} />
                              <span>Tayyor</span>
                            </span>
                          ) : (
                            <span
                              title={issues.join(', ')}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 max-w-[120px] truncate"
                            >
                              <AlertCircle size={12} className="shrink-0" />
                              <span className="truncate">{issues[0]}</span>
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeRow(row.id)}
                            aria-label="Qatorni o'chirish"
                            className="p-1 rounded-lg text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
