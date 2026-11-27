import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import type { StudioSceneController } from './scene3d';

gsap.registerPlugin(ScrollTrigger);

export interface MotionController {
  scrollTo: (target: string | HTMLElement) => void;
  setPaused: (paused: boolean) => void;
  isPaused: () => boolean;
  setCraftPhase: (phaseIdx: number) => void;
  dispose: () => void;
}

export function initMotionEngine(
  scene3d: StudioSceneController,
  onPhaseChange?: (phaseIndex: number, progress: number) => void
): MotionController {
  const html = document.documentElement;
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  const desktopPinQuery = window.matchMedia('(min-width: 960px)');

  let paused = reducedQuery.matches;
  let disposed = false;
  let lenis: Lenis | null = null;
  let rafTickerCallback: ((time: number) => void) | null = null;

  const scrubFill = document.getElementById('scrubFill');
  const timeEl = document.getElementById('scrubTime');
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.nav-links a'));
  const navSections = navLinks
    .map((a) => {
      const href = a.getAttribute('href');
      return href && href.startsWith('#') ? document.querySelector<HTMLElement>(href) : null;
    })
    .filter((el): el is HTMLElement => Boolean(el));

  function formatTC(pct: number): string {
    const fps = 24;
    const totalFrames = Math.floor(pct * fps * 60);
    const totalSeconds = Math.floor(totalFrames / fps);
    const h = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
    const m = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
    const s = String(totalSeconds % 60).padStart(2, '0');
    const f = String(totalFrames % fps).padStart(2, '0');
    return `${h}:${m}:${s}:${f}`;
  }

  function updateScrollMetrics(scrollY: number): void {
    const maxScroll = Math.max(1, html.scrollHeight - window.innerHeight);
    const pct = Math.min(1, Math.max(0, scrollY / maxScroll));

    if (scrubFill) {
      scrubFill.style.transform = `scaleX(${pct.toFixed(4)})`;
    }
    if (timeEl) {
      timeEl.textContent = formatTC(pct);
    }
    scene3d.setScrollProgress(pct);

    const triggerY = scrollY + 180;
    let activeId = '';
    for (const sec of navSections) {
      if (sec.offsetTop <= triggerY) {
        activeId = sec.id;
      }
    }
    navLinks.forEach((link) => {
      const target = link.getAttribute('href')?.slice(1) || '';
      link.classList.toggle('active', target === activeId);
    });
  }

  // ===== 1. LENIS SMOOTH SCROLL =====
  function setupLenis(): void {
    if (lenis || paused) return;

    try {
      lenis = new Lenis({
        duration: 1.15,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      lenis.on('scroll', (e: { scroll: number }) => {
        ScrollTrigger.update();
        updateScrollMetrics(e.scroll);
      });

      rafTickerCallback = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(rafTickerCallback);
      gsap.ticker.lagSmoothing(0);
    } catch {
      lenis = null;
    }
  }

  function teardownLenis(): void {
    if (rafTickerCallback) {
      gsap.ticker.remove(rafTickerCallback);
      rafTickerCallback = null;
    }
    if (lenis) {
      lenis.destroy();
      lenis = null;
    }
  }

  const onNativeScroll = (): void => {
    if (!lenis) {
      updateScrollMetrics(window.scrollY || html.scrollTop || 0);
    }
  };
  window.addEventListener('scroll', onNativeScroll, { passive: true });
  setupLenis();
  updateScrollMetrics(window.scrollY || 0);

  // ===== 2. NON-BLOCKING HERO ENTRANCE (CONTENT ALWAYS VISIBLE) =====
  if (!paused) {
    gsap.from('.hero-meta-row, .hero-headline, .hero-kinetic-row, .hero-arabic, .hero-lead, .hero-actions', {
      y: 18,
      opacity: 0,
      duration: 0.65,
      stagger: 0.06,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });
    gsap.from('.hero-stage-stack', {
      y: 22,
      opacity: 0,
      duration: 0.75,
      delay: 0.12,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });
    gsap.from('.hero-proof-strip [data-stagger-item]', {
      y: 16,
      opacity: 0,
      duration: 0.55,
      stagger: 0.06,
      delay: 0.2,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });
  }

  // ===== 3. KINETIC HERO PHRASE CYCLER (Sarab-inspired, zero CLS) =====
  const cycleNode = document.getElementById('heroCyclePhrase');
  const phrases = [
    'Built for retention.',
    'Graded for atmosphere.',
    'Cut frame by frame.',
    'Engineered in Resolve & CapCut.',
  ];
  let phraseIdx = 0;
  let cycleTimer = 0;

  function reserveCycleHeight(): void {
    if (!cycleNode) return;
    let maxH = 0;
    const original = cycleNode.textContent;
    cycleNode.style.minHeight = '';
    for (const p of phrases) {
      cycleNode.textContent = p;
      maxH = Math.max(maxH, cycleNode.offsetHeight);
    }
    cycleNode.textContent = original;
    if (maxH > 0) {
      cycleNode.style.minHeight = `${maxH}px`;
    }
  }

  function stepPhrase(): void {
    if (disposed || !cycleNode || paused) return;
    gsap.to(cycleNode, {
      opacity: 0,
      y: -8,
      duration: 0.3,
      ease: 'power2.in',
      onComplete: () => {
        if (disposed || !cycleNode) return;
        phraseIdx = (phraseIdx + 1) % phrases.length;
        cycleNode.textContent = phrases[phraseIdx];
        gsap.fromTo(
          cycleNode,
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.45, ease: 'power3.out' }
        );
      },
    });
    cycleTimer = window.setTimeout(stepPhrase, 3400);
  }

  if (cycleNode) {
    reserveCycleHeight();
    window.addEventListener('resize', reserveCycleHeight, { passive: true });
    if (!paused) {
      cycleTimer = window.setTimeout(stepPhrase, 2800);
    }
  }

  // ===== 4. COALESCED POINTER SYSTEM: 3D TILT, MAGNETIC CTAS, RIM GLOW, CURSOR =====
  const washLayer = document.getElementById('ambientWash');
  const tiltNodes = Array.from(document.querySelectorAll<HTMLElement>('[data-tilt]'));
  const magneticNodes = Array.from(document.querySelectorAll<HTMLElement>('[data-magnetic]'));
  const glowCards = Array.from(document.querySelectorAll<HTMLElement>('[data-glow-card]'));
  const cursorRing = document.getElementById('studioCursor');
  const cursorLabel = document.getElementById('studioCursorLabel');

  const visibleGlowCards = new Set<HTMLElement>();
  let glowObserver: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window && glowCards.length) {
    glowObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            visibleGlowCards.add(el);
          } else {
            visibleGlowCards.delete(el);
            el.style.setProperty('--glow-alpha', '0');
          }
        }
      },
      { rootMargin: '200px 0px' }
    );
    glowCards.forEach((c) => glowObserver?.observe(c));
  }

  let ptrClientX = window.innerWidth / 2;
  let ptrClientY = window.innerHeight / 2;
  let ptrFrame = 0;

  function applyPointerFrame(): void {
    ptrFrame = 0;
    if (disposed || paused || !finePointerQuery.matches) return;

    const vw = window.innerWidth || 1440;
    const vh = window.innerHeight || 900;
    const nx = (ptrClientX / vw) * 2 - 1;
    const ny = -((ptrClientY / vh) * 2 - 1);
    scene3d.setPointer(nx, ny);

    if (washLayer) {
      washLayer.style.setProperty('--mx', `${((ptrClientX / vw) * 100).toFixed(2)}%`);
      washLayer.style.setProperty('--my', `${((ptrClientY / vh) * 100).toFixed(2)}%`);
    }

    if (cursorRing) {
      cursorRing.style.transform = `translate3d(${ptrClientX}px, ${ptrClientY}px, 0)`;
      cursorRing.style.opacity = '1';
    }

    // Proximity card perimeter glow (only on cards near viewport)
    visibleGlowCards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const cx = Math.max(rect.left, Math.min(ptrClientX, rect.right));
      const cy = Math.max(rect.top, Math.min(ptrClientY, rect.bottom));
      const dist = Math.hypot(ptrClientX - cx, ptrClientY - cy);
      if (dist < 220) {
        const alpha = (1 - dist / 220) * 0.65;
        card.style.setProperty('--glow-x', `${ptrClientX - rect.left}px`);
        card.style.setProperty('--glow-y', `${ptrClientY - rect.top}px`);
        card.style.setProperty('--glow-alpha', alpha.toFixed(3));
      } else {
        card.style.setProperty('--glow-alpha', '0');
      }
    });
  }

  const onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse' || paused) return;
    ptrClientX = e.clientX;
    ptrClientY = e.clientY;
    if (!ptrFrame) {
      ptrFrame = requestAnimationFrame(applyPointerFrame);
    }
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  // 3D Perspective Tilt Cards
  tiltNodes.forEach((node) => {
    const onMove = (e: PointerEvent) => {
      if (paused || e.pointerType !== 'mouse') return;
      const rect = node.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      const maxDeg = Number(node.dataset.tilt) || 7;
      node.style.transform = `perspective(1100px) rotateX(${(-py * maxDeg).toFixed(2)}deg) rotateY(${(
        px * maxDeg
      ).toFixed(2)}deg) translateZ(0)`;
    };
    const onLeave = () => {
      node.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg) translateZ(0)';
    };
    node.addEventListener('pointermove', onMove, { passive: true });
    node.addEventListener('pointerleave', onLeave, { passive: true });
  });

  // Magnetic Buttons
  magneticNodes.forEach((btn) => {
    const onMove = (e: PointerEvent) => {
      if (paused || e.pointerType !== 'mouse') return;
      const rect = btn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.22;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
      btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    };
    const onLeave = () => {
      btn.style.transform = 'translate3d(0, 0, 0)';
    };
    btn.addEventListener('pointermove', onMove, { passive: true });
    btn.addEventListener('pointerleave', onLeave, { passive: true });
  });

  // Cursor Contextual States
  if (cursorRing && cursorLabel && finePointerQuery.matches) {
    document.querySelectorAll<HTMLElement>('[data-cursor]').forEach((el) => {
      el.addEventListener('pointerenter', () => {
        if (paused) return;
        const label = el.dataset.cursor || '';
        cursorRing.classList.add('active');
        cursorLabel.textContent = label;
      });
      el.addEventListener('pointerleave', () => {
        cursorRing.classList.remove('active');
        cursorLabel.textContent = '';
      });
    });
  }

  // ===== 5. PINNED SCROLL-DRIVEN "RAW TO WOW" EDITING STAGE =====
  const craftStage = document.getElementById('craftStage');
  const craftPlayhead = document.getElementById('craftPlayhead');
  const craftSteps = Array.from(document.querySelectorAll<HTMLElement>('[data-craft-step]'));
  let craftScrollTrigger: ScrollTrigger | null = null;
  let activeCraftPhase = 0;

  function applyCraftPhase(phaseIdx: number, progress: number): void {
    activeCraftPhase = phaseIdx;
    craftSteps.forEach((el, idx) => {
      el.classList.toggle('is-active', idx === phaseIdx);
    });
    if (craftPlayhead) {
      craftPlayhead.style.left = `${(Math.min(1, Math.max(0, progress)) * 100).toFixed(1)}%`;
    }
    onPhaseChange?.(phaseIdx, progress);
  }

  function initCraftTrigger(): void {
    if (craftScrollTrigger) {
      craftScrollTrigger.kill();
      craftScrollTrigger = null;
    }
    if (!craftStage || paused || !desktopPinQuery.matches) {
      applyCraftPhase(activeCraftPhase, activeCraftPhase / 2);
      return;
    }

    craftScrollTrigger = ScrollTrigger.create({
      trigger: craftStage,
      start: 'top 76px',
      end: '+=1300',
      pin: true,
      scrub: 0.55,
      onUpdate: (self) => {
        const p = self.progress;
        const phase = p < 0.34 ? 0 : p < 0.68 ? 1 : 2;
        applyCraftPhase(phase, p);
      },
    });
  }

  initCraftTrigger();
  desktopPinQuery.addEventListener('change', initCraftTrigger);

  // ===== 6. SCROLLTRIGGER SHUTTER REVEALS, STAGGERED CARDS & COUNT-UP METRICS =====
  const ctx = gsap.context(() => {
    if (paused) return;

    // Shutter Clip-Path Reveals (immediateRender: false so elements never stay hidden)
    gsap.utils.toArray<HTMLElement>('[data-shutter]').forEach((el) => {
      gsap.fromTo(
        el,
        { clipPath: 'inset(8% 0 8% 0 round 8px)', opacity: 0.35 },
        {
          clipPath: 'inset(0% 0 0% 0 round 8px)',
          opacity: 1,
          duration: 0.85,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'clipPath,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
        }
      );
    });

    // Editorial Staggered Section Entrances (below hero proof strip)
    gsap.utils.toArray<HTMLElement>('[data-stagger-group]').forEach((group) => {
      if (group.classList.contains('hero-proof-strip')) return;
      const items = group.querySelectorAll('[data-stagger-item]');
      if (!items.length) return;
      gsap.fromTo(
        items,
        { y: 22, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          immediateRender: false,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: group,
            start: 'top 88%',
            once: true,
          },
        }
      );
    });

    // Bounded Count-Up Metrics
    document.querySelectorAll<HTMLElement>('[data-count]').forEach((numEl) => {
      const target = Number(numEl.dataset.count || '0');
      const suffix = numEl.dataset.suffix || '';
      const counter = { val: 0 };
      gsap.to(counter, {
        val: target,
        duration: 0.85,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: numEl,
          start: 'top 95%',
          once: true,
        },
        onUpdate: () => {
          numEl.textContent = `${Math.round(counter.val)}${suffix}`;
        },
        onComplete: () => {
          numEl.textContent = `${target}${suffix}`;
        },
      });
    });
  });

  const onWindowLoad = (): void => {
    ScrollTrigger.refresh();
  };
  window.addEventListener('load', onWindowLoad, { once: true });

  function setPausedState(nextPaused: boolean): void {
    paused = nextPaused;
    html.dataset.motionPaused = paused ? 'true' : 'false';
    scene3d.setPaused(paused);

    if (paused) {
      teardownLenis();
      clearTimeout(cycleTimer);
      if (cursorRing) cursorRing.style.opacity = '0';
    } else {
      setupLenis();
      cycleTimer = window.setTimeout(stepPhrase, 2400);
    }
    initCraftTrigger();
  }

  html.dataset.motionPaused = paused ? 'true' : 'false';

  return {
    scrollTo: (target: string | HTMLElement) => {
      if (lenis && !paused) {
        lenis.scrollTo(target, { offset: -64 });
      } else {
        const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
        el?.scrollIntoView({ behavior: paused ? 'auto' : 'smooth' });
      }
    },
    setPaused: setPausedState,
    isPaused: () => paused,
    setCraftPhase: (phaseIdx: number) => {
      applyCraftPhase(phaseIdx, phaseIdx / 2);
    },
    dispose: () => {
      disposed = true;
      clearTimeout(cycleTimer);
      cancelAnimationFrame(ptrFrame);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', reserveCycleHeight);
      window.removeEventListener('load', onWindowLoad);
      desktopPinQuery.removeEventListener('change', initCraftTrigger);
      glowObserver?.disconnect();
      craftScrollTrigger?.kill();
      teardownLenis();
      ctx.revert();
    },
  };
}
