import { initStudioScene, type StudioSceneController } from './scene3d';
import { initMotionEngine, type MotionController } from './motion';

interface ClipDetail {
  track: string;
  title: string;
  desc: string;
  meta: string;
  playheadPct: number;
}

interface ServiceDetail {
  index: string;
  title: string;
  subtitle: string;
  desc: string;
  tools: string;
}

const CLIP_DETAILS: Record<string, ClipDetail> = {
  resolve: {
    track: 'Track V2 · Software',
    title: 'DaVinci Resolve',
    desc: 'Primary finishing environment for node-based color grading, precision timeline cutting, Fusion motion graphics, and Fairlight audio mastering across short and long-form deliverables.',
    meta: '4K Master · 9:16 & 16:9 Pipelines',
    playheadPct: 12,
  },
  capcut: {
    track: 'Track V2 · Software',
    title: 'CapCut',
    desc: 'High-velocity social editing environment for kinetic typography, rhythmic hook overlays, and rapid short-form turnaround engineered for Reels and TikTok retention.',
    meta: 'Fast Turnaround · Social Vertical Cuts',
    playheadPct: 32,
  },
  color: {
    track: 'Track V1 · Post-Production',
    title: 'Color Correction & Grading',
    desc: 'Exposure balancing, skin-tone isolation, contrast shaping, and cinematic look development matched to brand mood and narrative atmosphere.',
    meta: 'Node Trees · Film Emulation & Match',
    playheadPct: 22,
  },
  motion: {
    track: 'Track V1 · Post-Production',
    title: 'Motion Graphics',
    desc: 'Clean kinetic callouts, lower thirds, spatial transitions, and graphic overlays that clarify ideas without cluttering the frame.',
    meta: 'Typography · Keyframed Graphics',
    playheadPct: 44,
  },
  pacing: {
    track: 'Track V1 · Post-Production',
    title: 'High-Retention Pacing',
    desc: 'Frame-accurate J-cuts, L-cuts, pattern interrupts, and rhythmic flow engineered to hold viewer attention past the critical opening seconds.',
    meta: 'Hooks · Story Arc · Retention',
    playheadPct: 64,
  },
  multistyle: {
    track: 'Track V1 · Post-Production',
    title: 'Multi-Style Editing',
    desc: 'Seamless style adaptation across talking-head authority, fast-cut documentaries, commercial brand reels, and creator storytelling.',
    meta: 'Commercial · Creator · Editorial',
    playheadPct: 84,
  },
  mixing: {
    track: 'Track A1 · Audio',
    title: 'Audio Mixing',
    desc: 'Dialogue cleanup, EQ clarity, dynamic compression, and loudness balancing so voice, score, and effects translate cleanly on any speaker.',
    meta: 'Voice Clarity · Loudness Balance',
    playheadPct: 28,
  },
  sfx: {
    track: 'Track A1 · Audio',
    title: 'Sound Design',
    desc: 'Layered risers, foley accents, room tone, and beat-synced transitions that give visual cuts tactile weight and emotional momentum.',
    meta: 'Foley · Transitions · Atmosphere',
    playheadPct: 58,
  },
  algo: {
    track: 'Track FX · Strategy',
    title: 'Algorithm Optimization',
    desc: 'Structuring hook density, visual resets, and narrative payoff loops aligned with watch-time and completion dynamics on social platforms.',
    meta: 'Instagram Reels · TikTok · YouTube',
    playheadPct: 18,
  },
  thumb: {
    track: 'Track FX · Strategy',
    title: 'Thumbnail Ideation',
    desc: 'High-contrast framing concepts and visual-title pairings crafted to earn attention before the first frame begins playing.',
    meta: 'Visual Hierarchy · Click Framing',
    playheadPct: 40,
  },
  flow: {
    track: 'Track FX · Strategy',
    title: 'Content Flow Mapping',
    desc: 'Breaking raw scripts and multi-camera footage into structured story beats: hook, tension, value delivery, and closing call.',
    meta: 'Systems-First Narrative Mapping',
    playheadPct: 66,
  },
  brand: {
    track: 'Track FX · Strategy',
    title: 'Brand Alignment',
    desc: 'Tailoring typography, color palette, pacing tempo, and visual language to fit each creator or studio’s distinct voice.',
    meta: '2A Creative Studio Standard',
    playheadPct: 90,
  },
};

const SERVICE_DETAILS: Record<string, ServiceDetail> = {
  editing: {
    index: '01',
    title: 'Professional Video Editing',
    subtitle: 'Structured assembly from raw ingest to final master',
    desc: 'Complete editorial assembly turning raw multi-camera shoots, voice-overs, and B-roll libraries into cohesive stories aligned with your brand direction.',
    tools: 'DaVinci Resolve · CapCut · Frame-Accurate Pacing',
  },
  youtube: {
    index: '02',
    title: 'YouTube Video Editing',
    subtitle: 'Long-form retention architecture & narrative flow',
    desc: 'Long-form storytelling built around strong cold opens, visual chapter resets, B-roll density, and clean audio mixing to sustain watch time.',
    tools: 'Content Flow Mapping · Thumbnail Ideation · Multi-Track Audio',
  },
  shortform: {
    index: '03',
    title: 'Short-Form Content',
    subtitle: 'Reels, TikTok & YouTube Shorts built to stop the scroll',
    desc: 'Vertical 9:16 cuts engineered with tight 3-second hooks, kinetic captions, rhythmic pattern interrupts, and crisp sound hits.',
    tools: 'Reels · TikTok · Shorts · High-Retention Hooks',
  },
  social: {
    index: '04',
    title: 'Social Media Videos',
    subtitle: 'Platform-native campaigns tailored per channel',
    desc: 'Consistent brand campaigns formatted for vertical and landscape feeds with typography and visual pacing matched to audience behavior.',
    tools: 'Instagram · TikTok · Brand Campaigns',
  },
  motion: {
    index: '05',
    title: 'Motion Graphics',
    subtitle: 'Kinetic typography, callouts & clean visual systems',
    desc: 'Custom animated titles, graphic explanations, and seamless transitions that reinforce the message and elevate production value.',
    tools: 'Fusion · Keyframed Typography · Visual Callouts',
  },
  cinematic: {
    index: '06',
    title: 'Cinematic Editing',
    subtitle: 'Atmospheric rhythm, score & emotional pacing',
    desc: 'Deliberate shot selection, motivated transitions, and music-driven cutting for showcase films, trailers, and director-style brand pieces.',
    tools: 'Narrative Pacing · Motivated Cuts · Score Sync',
  },
  grading: {
    index: '07',
    title: 'Color Grading',
    subtitle: 'Node-based look development & shot matching',
    desc: 'Balanced skin tones, contrast curves, and cohesive color palettes in DaVinci Resolve that give footage an unmistakable cinematic finish.',
    tools: 'DaVinci Resolve Color Page · Shot Matching',
  },
  sound: {
    index: '08',
    title: 'Sound Design',
    subtitle: 'Tactile foley, transitions & dialogue clarity',
    desc: 'Precision vocal leveling, ambient layering, risers, and impact cues mixed so the edit feels just as sharp as it looks.',
    tools: 'Fairlight Mixing · Foley · Vocal Clarity',
  },
  story: {
    index: '09',
    title: 'Visual Storytelling',
    subtitle: 'From raw concept to memorable visual narrative',
    desc: 'Breaking down ideas systematically—combining engineering clarity with creative direction so every frame earns its place.',
    tools: 'Story Architecture · Creative Collaboration',
  },
};

const CRAFT_PHASES = [
  {
    code: 'Phase 01 · 00:00:04:12',
    title: 'Raw Ingest & Narrative Structure',
    desc: 'Every edit begins with systems-level organization: selecting the strongest takes, trimming dead air, and locking the narrative arc before polish begins.',
    wipePct: 18,
    gradeLabel: 'LOG / RAW INGEST',
  },
  {
    code: 'Phase 02 · 00:00:18:06',
    title: 'Rhythmic Pacing & Motion Layering',
    desc: 'Invisible J-cuts and L-cuts, kinetic typography, and B-roll rhythm tighten the visual cadence so attention carries effortlessly across every transition.',
    wipePct: 52,
    gradeLabel: 'PACE + MOTION PASS',
  },
  {
    code: 'Phase 03 · 00:00:42:19',
    title: 'DaVinci Color Grade & Sound Mix',
    desc: 'Node-based crimson-gold contrast grading and multi-track sound design lock the emotional tone—transforming raw footage into a finished studio master.',
    wipePct: 86,
    gradeLabel: 'FINAL STUDIO GRADE',
  },
];

function bootstrap(): void {
  const noopScene: StudioSceneController = {
    setScrollProgress: () => {},
    setPointer: () => {},
    setPaused: () => {},
    dispose: () => {},
  };

  const canvasHost = document.getElementById('webglStage');
  let scene3d: StudioSceneController = noopScene;
  if (canvasHost) {
    try {
      scene3d = initStudioScene(canvasHost);
    } catch {
      scene3d = noopScene;
    }
  }

  // Craft Monitor DOM refs
  const wipeClip = document.getElementById('gradeWipeAfter');
  const wipeHandle = document.getElementById('gradeWipeHandle');
  const wipeRange = document.getElementById('gradeWipeRange') as HTMLInputElement | null;
  const craftCode = document.getElementById('craftMonitorCode');
  const craftTitle = document.getElementById('craftMonitorTitle');
  const craftDesc = document.getElementById('craftMonitorDesc');
  const craftBadge = document.getElementById('craftMonitorBadge');
  let manualWipeOverride = false;

  function setGradeWipe(pct: number): void {
    const clamped = Math.max(4, Math.min(96, pct));
    if (wipeClip) {
      wipeClip.style.clipPath = `inset(0 ${(100 - clamped).toFixed(1)}% 0 0)`;
    }
    if (wipeHandle) {
      wipeHandle.style.left = `${clamped.toFixed(1)}%`;
    }
    if (wipeRange) {
      wipeRange.value = String(Math.round(clamped));
    }
  }

  const noopMotion: MotionController = {
    scrollTo: (target: string | HTMLElement) => {
      const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
      el?.scrollIntoView({ behavior: 'smooth' });
    },
    setPaused: () => {},
    isPaused: () => false,
    setCraftPhase: (phaseIdx: number) => {
      const phase = CRAFT_PHASES[phaseIdx] || CRAFT_PHASES[0];
      if (craftCode) craftCode.textContent = phase.code;
      if (craftTitle) craftTitle.textContent = phase.title;
      if (craftDesc) craftDesc.textContent = phase.desc;
      if (craftBadge) craftBadge.textContent = phase.gradeLabel;
      if (!manualWipeOverride) setGradeWipe(phase.wipePct);
    },
    dispose: () => {},
  };

  let motion: MotionController = noopMotion;
  try {
    motion = initMotionEngine(scene3d, (phaseIdx) => {
      const phase = CRAFT_PHASES[phaseIdx] || CRAFT_PHASES[0];
      if (craftCode) craftCode.textContent = phase.code;
      if (craftTitle) craftTitle.textContent = phase.title;
      if (craftDesc) craftDesc.textContent = phase.desc;
      if (craftBadge) craftBadge.textContent = phase.gradeLabel;
      if (!manualWipeOverride) {
        setGradeWipe(phase.wipePct);
      }
    });
  } catch {
    motion = noopMotion;
  }

  // Manual Before/After Grade Wipe Slider
  if (wipeRange) {
    wipeRange.addEventListener('input', () => {
      manualWipeOverride = true;
      setGradeWipe(Number(wipeRange.value));
    });
  }
  setGradeWipe(58);

  // Interactive Craft Phase Buttons (for direct click / mobile flow)
  document.querySelectorAll<HTMLElement>('[data-craft-step]').forEach((stepEl, idx) => {
    stepEl.addEventListener('click', () => {
      manualWipeOverride = false;
      motion.setCraftPhase(idx);
    });
  });

  // Smooth Anchor Navigation
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      const target = document.querySelector<HTMLElement>(href);
      if (target) {
        e.preventDefault();
        motion.scrollTo(target);
      }
    });
  });

  // Mobile Menu Drawer
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', () => {
      const open = mobileDrawer.classList.toggle('open');
      mobileMenuBtn.setAttribute('aria-expanded', String(open));
    });
    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileDrawer.classList.remove('open');
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  // Accessible Motion Toggle (Sarab-inspired shared motion control)
  const motionToggleBtn = document.getElementById('motionToggleBtn');
  if (motionToggleBtn) {
    const syncMotionLabel = () => {
      const isPaused = motion.isPaused();
      motionToggleBtn.textContent = isPaused ? 'Motion: Paused' : 'Motion: Active';
      motionToggleBtn.setAttribute('aria-pressed', String(isPaused));
    };
    syncMotionLabel();
    motionToggleBtn.addEventListener('click', () => {
      motion.setPaused(!motion.isPaused());
      syncMotionLabel();
    });
  }

  // Bilingual Studio Identity Switcher
  const langButtons = document.querySelectorAll<HTMLButtonElement>('[data-lang]');
  const manifestoEn = document.getElementById('manifestoEn');
  const manifestoAr = document.getElementById('manifestoAr');

  langButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      langButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.lang;
      if (!manifestoEn || !manifestoAr) return;
      if (mode === 'bilingual') {
        manifestoEn.style.display = 'block';
        manifestoAr.style.display = 'block';
        manifestoAr.classList.remove('solo');
      } else if (mode === 'en') {
        manifestoEn.style.display = 'block';
        manifestoAr.style.display = 'none';
      } else {
        manifestoEn.style.display = 'none';
        manifestoAr.style.display = 'block';
        manifestoAr.classList.add('solo');
      }
    });
  });

  // Services Interactive Selector
  const serviceButtons = document.querySelectorAll<HTMLButtonElement>('[data-service]');
  const svcIndex = document.getElementById('svcDetailIndex');
  const svcTitle = document.getElementById('svcDetailTitle');
  const svcSub = document.getElementById('svcDetailSubtitle');
  const svcDesc = document.getElementById('svcDetailDesc');
  const svcTools = document.getElementById('svcDetailTools');

  serviceButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      serviceButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const key = btn.dataset.service || 'editing';
      const data = SERVICE_DETAILS[key];
      if (data) {
        if (svcIndex) svcIndex.textContent = `Service ${data.index}`;
        if (svcTitle) svcTitle.textContent = data.title;
        if (svcSub) svcSub.textContent = data.subtitle;
        if (svcDesc) svcDesc.textContent = data.desc;
        if (svcTools) svcTools.textContent = data.tools;
      }
    });
  });

  // Reel Filter Controls
  const filterButtons = document.querySelectorAll<HTMLButtonElement>('[data-filter]');
  const reelCards = document.querySelectorAll<HTMLElement>('.reel-piece');

  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.dataset.filter || 'all';
      reelCards.forEach((card) => {
        const match = filter === 'all' || card.dataset.category === filter;
        card.classList.toggle('is-filtered-out', !match);
      });
    });
  });

  // Cinema Screening Room Lightbox Modal
  const cinemaModal = document.getElementById('cinemaModal');
  const modalIframe = document.getElementById('modalIframe') as HTMLIFrameElement | null;
  const modalTitle = document.getElementById('modalTitle');
  const modalNotes = document.getElementById('modalNotes');
  const modalClose = document.getElementById('modalClose');

  function openCinema(btn: HTMLElement): void {
    if (!cinemaModal || !modalIframe) return;
    if (modalTitle) modalTitle.textContent = btn.dataset.title || 'Project Preview';
    if (modalNotes) modalNotes.textContent = btn.dataset.notes || '';
    modalIframe.src = btn.dataset.video || '';
    cinemaModal.classList.add('open');
  }

  function closeCinema(): void {
    if (!cinemaModal || !modalIframe) return;
    cinemaModal.classList.remove('open');
    modalIframe.src = '';
  }

  document.querySelectorAll<HTMLElement>('[data-video]').forEach((btn) => {
    btn.addEventListener('click', () => openCinema(btn));
  });

  modalClose?.addEventListener('click', closeCinema);
  cinemaModal?.addEventListener('click', (e) => {
    if (e.target === cinemaModal) closeCinema();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && cinemaModal?.classList.contains('open')) {
      closeCinema();
    }
  });

  // Interactive NLE Timeline Inspector
  const clipButtons = document.querySelectorAll<HTMLButtonElement>('.clip-btn');
  const inspTrack = document.getElementById('inspTrack');
  const inspTitle = document.getElementById('inspTitle');
  const inspDesc = document.getElementById('inspDesc');
  const inspMeta = document.getElementById('inspMeta');
  const timelinePlayhead = document.getElementById('timelinePlayhead');

  clipButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      clipButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const data = CLIP_DETAILS[btn.dataset.clip || 'resolve'];
      if (data) {
        if (inspTrack) inspTrack.textContent = data.track;
        if (inspTitle) inspTitle.textContent = data.title;
        if (inspDesc) inspDesc.textContent = data.desc;
        if (inspMeta) inspMeta.textContent = data.meta;
        if (timelinePlayhead) timelinePlayhead.style.left = `${data.playheadPct}%`;
      }
    });
  });

  // Copy Email & Quick Project Brief Composer
  const copyEmailBtn = document.getElementById('copyEmailBtn');
  const copyEmailLabel = document.getElementById('copyEmailLabel');

  copyEmailBtn?.addEventListener('click', async () => {
    if (!copyEmailLabel) return;
    try {
      await navigator.clipboard.writeText('adlabdo888@gmail.com');
      copyEmailLabel.textContent = 'Copied to clipboard';
      window.setTimeout(() => {
        copyEmailLabel.textContent = 'Copy Email';
      }, 2200);
    } catch {
      copyEmailLabel.textContent = 'adlabdo888@gmail.com';
    }
  });

  const briefForm = document.getElementById('briefForm') as HTMLFormElement | null;
  const formStatus = document.getElementById('formStatus');

  briefForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameInput = document.getElementById('clientName') as HTMLInputElement | null;
    const formatInput = document.getElementById('projectFormat') as HTMLSelectElement | null;
    const notesInput = document.getElementById('projectNotes') as HTMLTextAreaElement | null;

    const name = nameInput?.value.trim() || '';
    const format = formatInput?.value || 'Video Edit';
    const notes = notesInput?.value.trim() || '';

    const subject = encodeURIComponent(`2A Creative Studio Brief — ${format} (${name})`);
    const body = encodeURIComponent(`Client: ${name}\nFormat: ${format}\n\nProject Notes:\n${notes}`);
    if (formStatus) {
      formStatus.textContent = 'Opening your email client with the prepared brief...';
    }
    window.location.href = `mailto:adlabdo888@gmail.com?subject=${subject}&body=${body}`;
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
