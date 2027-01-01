"use client";

import React from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F8FAFC] dark:bg-[#0B1120]">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl shadow-xl p-7 text-center space-y-5">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center text-amber-600 dark:text-amber-400">
          <AlertTriangle size={26} />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Sahifa yuklanishida xatolik yuz berdi
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            Vaqtinchalik texnik nosozlik. Qayta urinib ko&apos;ring yoki bosh sahifaga qayting.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#2563EB] hover:bg-blue-600 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw size={15} />
            <span>Qayta urinish</span>
          </button>
          <a
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold transition-colors"
          >
            <Home size={15} />
            <span>Bosh sahifa</span>
          </a>
        </div>
      </div>
    </div>
  );
}
