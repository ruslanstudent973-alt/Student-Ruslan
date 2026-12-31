'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useMotionTemplate,
} from 'framer-motion';

export const APPLE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface IntroSplashOverlayProps {
  visible: boolean;
  reducedMotion: boolean;
  onRevealStart: () => void;
  onComplete: () => void;
}

/**
 * 1.5-second Apple/Stripe-inspired YuYu Shop brand intro curtain.
 * Crossfades directly into the hero at ~1.28s so there is zero awkward gap,
 * and allows instant skip via click or keyboard (Escape / Enter / Space).
 */
export const IntroSplashOverlay: React.FC<IntroSplashOverlayProps> = ({
  visible,
  reducedMotion,
  onRevealStart,
  onComplete,
}) => {
  const finishedRef = useRef(false);
  const revealFiredRef = useRef(false);

  const fireReveal = () => {
    if (revealFiredRef.current) return;
    revealFiredRef.current = true;
    onRevealStart();
  };

  const dismiss = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    fireReveal();
    onComplete();
  };

  useEffect(() => {
    if (!visible) return;
    finishedRef.current = false;
    revealFiredRef.current = false;

    const revealMs = reducedMotion ? 40 : 1220;
    const endMs = reducedMotion ? 180 : 1500;

    const revealTimer = window.setTimeout(fireReveal, revealMs);
    const endTimer = window.setTimeout(dismiss, endMs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(endTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [visible, reducedMotion]);

  if (!visible) return null;

  return (
    <motion.div
      key="yuyu-intro-splash"
      role="presentation"
      onClick={dismiss}
      initial={{ opacity: 1 }}
      exit={
        reducedMotion
          ? { opacity: 0, transition: { duration: 0.18 } }
          : {
              opacity: 0,
              scale: 1.035,
              filter: 'blur(8px)',
              transition: { duration: 0.42, ease: APPLE_EASE },
            }
      }
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-br from-[#F4F8FF] via-[#FFFFFF] to-[#E6F1FF] cursor-pointer select-none overflow-hidden"
    >
      {/* Soft breathing aurora behind emblem */}
      <motion.div
        aria-hidden="true"
        initial={reducedMotion ? { opacity: 0.6 } : { opacity: 0, scale: 0.72 }}
        animate={
          reducedMotion
            ? { opacity: 0.6 }
            : { opacity: [0, 0.9, 0.72], scale: [0.72, 1.08, 1.0] }
        }
        transition={{ duration: 1.2, ease: APPLE_EASE }}
        className="absolute w-[34rem] h-[34rem] rounded-full bg-[radial-gradient(circle,rgba(125,211,252,0.42)_0%,rgba(199,210,254,0.22)_45%,transparent_72%)] pointer-events-none"
      />

      {/* Concentric delicate rings expanding outward */}
      {!reducedMotion && (
        <>
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.55 }}
            animate={{ opacity: [0, 0.7, 0.2], scale: [0.55, 1.0, 1.28] }}
            transition={{ duration: 1.35, ease: APPLE_EASE }}
            className="absolute w-52 h-52 rounded-full border border-sky-300/60 pointer-events-none"
          />
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.45 }}
            animate={{ opacity: [0, 0.45, 0], scale: [0.45, 1.15, 1.55] }}
            transition={{ duration: 1.45, delay: 0.12, ease: APPLE_EASE }}
            className="absolute w-72 h-72 rounded-full border border-blue-200/55 pointer-events-none"
          />
        </>
      )}

      {/* Center Emblem + Brand Lockup */}
      <div className="relative z-10 flex flex-col items-center gap-5">
        <motion.div
          initial={
            reducedMotion
              ? { opacity: 1 }
              : { opacity: 0, scale: 0.62, rotate: -18 }
          }
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ duration: 0.68, ease: APPLE_EASE }}
          className="relative w-20 h-20 rounded-[1.75rem] bg-gradient-to-br from-white via-sky-50 to-sky-100/90 border border-white/95 shadow-[0_24px_56px_-14px_rgba(15,41,74,0.24),inset_0_2px_4px_rgba(255,255,255,1)] flex items-center justify-center overflow-hidden"
        >
          {/* Specular sheen sweep across emblem */}
          {!reducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ x: '-140%' }}
              animate={{ x: '220%' }}
              transition={{ duration: 0.85, delay: 0.32, ease: APPLE_EASE }}
              className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/90 to-transparent -skew-x-12 pointer-events-none"
            />
          )}
          <motion.span
            initial={reducedMotion ? undefined : { rotate: -45, scale: 0.7 }}
            animate={{ rotate: 12, scale: 1 }}
            transition={{ duration: 0.82, delay: 0.08, ease: APPLE_EASE }}
            className="w-11 h-11 rounded-full border-[2.5px] border-[#0F294A]/80 flex items-center justify-center bg-gradient-to-tr from-sky-200/80 via-white to-blue-100/80 shadow-inner"
          >
            <motion.span
              initial={reducedMotion ? undefined : { scale: 0, rotate: 0 }}
              animate={{ scale: 1, rotate: 45 }}
              transition={{
                type: 'spring',
                stiffness: 320,
                damping: 22,
                delay: 0.24,
              }}
              className="w-4 h-4 rounded-[4px] bg-[#0F294A]"
            />
          </motion.span>
        </motion.div>

        {/* Wordmark & Quiet Subtitle */}
        <div className="text-center space-y-1.5 overflow-hidden">
          <motion.h1
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.56, delay: 0.24, ease: APPLE_EASE }}
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900"
          >
            YuYu Shop
          </motion.h1>
          <motion.p
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.4, ease: APPLE_EASE }}
            className="text-xs sm:text-sm font-medium text-sky-700/90 tracking-tight"
          >
            Xitoydan to&apos;g&apos;ridan-to&apos;g&apos;ri va ishonchli xaridlar
          </motion.p>
        </div>

        {/* Hairline Progress Bar */}
        <div className="w-36 h-[2.5px] rounded-full bg-slate-200/80 overflow-hidden mt-1">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: reducedMotion ? 0.12 : 1.32,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{ transformOrigin: 'left center' }}
            className="h-full w-full rounded-full bg-gradient-to-r from-[#0F294A] via-[#0284C7] to-[#38BDF8]"
          />
        </div>
      </div>

      {/* Subtle Skip Hint */}
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.7 }}
        transition={{ duration: 0.4, delay: 0.65 }}
        className="absolute bottom-8 text-[11px] font-medium text-slate-400"
      >
        O&apos;tkazib yuborish uchun bosing
      </motion.span>
    </motion.div>
  );
};

interface TiltGlassCardProps {
  children: React.ReactNode;
  reducedMotion: boolean;
  className?: string;
}

/**
 * Interactive Apple/Stripe-style spring 3D tilt container with cursor-tracking
 * radial specular glass sheen. Automatically flattens to 0° when focus is inside
 * a form input/select/textarea so typing stays crisp and effortless.
 */
export const TiltGlassCard: React.FC<TiltGlassCardProps> = ({
  children,
  reducedMotion,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isFocusedInside, setIsFocusedInside] = useState(false);

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const glareOpacity = useMotionValue(0);

  const smoothX = useSpring(mouseX, { stiffness: 180, damping: 24, mass: 0.6 });
  const smoothY = useSpring(mouseY, { stiffness: 180, damping: 24, mass: 0.6 });
  const smoothGlare = useSpring(glareOpacity, { stiffness: 190, damping: 26 });

  const rotateY = useTransform(smoothX, [0, 1], [-4.5, 4.5]);
  const rotateX = useTransform(smoothY, [0, 1], [4.5, -4.5]);
  const glareX = useTransform(smoothX, [0, 1], ['0%', '100%']);
  const glareY = useTransform(smoothY, [0, 1], ['0%', '100%']);
  const glareBg = useMotionTemplate`radial-gradient(380px circle at ${glareX} ${glareY}, rgba(255,255,255,0.48), rgba(186,230,253,0.16) 38%, transparent 72%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || isFocusedInside || e.pointerType === 'touch') return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const ny = Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1);
    mouseX.set(nx);
    mouseY.set(ny);
    glareOpacity.set(1);
  };

  const resetTilt = () => {
    mouseX.set(0.5);
    mouseY.set(0.5);
    glareOpacity.set(0);
  };

  const handleFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      setIsFocusedInside(true);
      resetTilt();
    }
  };

  const handleBlurCapture = () => {
    window.setTimeout(() => {
      const active = document.activeElement;
      if (
        !containerRef.current ||
        !active ||
        !containerRef.current.contains(active)
      ) {
        setIsFocusedInside(false);
      }
    }, 0);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      style={{ perspective: 1400 }}
      className={`relative ${className}`}
    >
      <motion.div
        style={
          reducedMotion
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
        }
        className="relative"
      >
        {children}

        {/* Subtle cursor-tracking specular glass sheen overlay */}
        {!reducedMotion && (
          <motion.div
            aria-hidden="true"
            style={{
              background: glareBg,
              opacity: smoothGlare,
            }}
            className="pointer-events-none absolute -inset-0.5 rounded-[2rem] z-20 mix-blend-overlay transition-opacity"
          />
        )}
      </motion.div>
    </div>
  );
};

interface CapabilityRevealCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  index: number;
  heroReady: boolean;
  reducedMotion: boolean;
}

/**
 * Staggered hero capability card with subtle lift, icon spring tilt,
 * and delicate glass highlight sweep on hover.
 */
export const CapabilityRevealCard: React.FC<CapabilityRevealCardProps> = ({
  icon,
  title,
  description,
  index,
  heroReady,
  reducedMotion,
}) => {
  return (
    <motion.div
      initial={
        reducedMotion ? { opacity: 1 } : { opacity: 0, y: 22, scale: 0.97 }
      }
      animate={
        heroReady
          ? { opacity: 1, y: 0, scale: 1 }
          : reducedMotion
            ? { opacity: 1 }
            : { opacity: 0, y: 22, scale: 0.97 }
      }
      transition={{
        duration: reducedMotion ? 0.01 : 0.62,
        delay: reducedMotion ? 0 : 0.28 + index * 0.085,
        ease: APPLE_EASE,
      }}
      whileHover={
        reducedMotion
          ? undefined
          : {
              y: -4,
              transition: { duration: 0.2, ease: APPLE_EASE },
            }
      }
      className="group relative rounded-2xl border border-white/90 bg-white/70 hover:bg-white/86 backdrop-blur-xl p-5 shadow-[0_18px_44px_-24px_rgba(15,41,74,0.14)] hover:shadow-[0_26px_54px_-22px_rgba(15,41,74,0.2)] transition-colors duration-200 overflow-hidden"
    >
      {/* Delicate top specular edge */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-80 group-hover:via-sky-200 transition-colors duration-300"
      />
      <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-100 text-[#0F294A] flex items-center justify-center mb-3.5 transition-transform duration-200 ease-out group-hover:scale-105 group-hover:-rotate-3 group-hover:bg-[#0F294A] group-hover:text-white group-hover:border-[#0F294A]">
        {icon}
      </div>
      <h2 className="font-display text-sm sm:text-[15px] font-bold text-slate-900">
        {title}
      </h2>
      <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed mt-1.5">
        {description}
      </p>
    </motion.div>
  );
};
