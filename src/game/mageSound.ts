import { soundManager } from './soundManager';

export type MageSoundKey =
  | 'mage_basic_attack'
  | 'mage_skill_lv1_arcane_bolt'
  | 'mage_skill_lv10_chain_spark'
  | 'mage_skill_lv15_abyssal_lance'
  | 'mage_skill_lv20_tempest_ring'
  | 'mage_skill_lv25_violet_nova'
  | 'mage_skill_lv30_storm_vortex'
  | 'mage_skill_lv35_thunder_cataclysm'
  | 'mage_skill_lv40_sovereign_aegis_burst'
  | 'mage_skill_lv50_astral_apocalypse'
  | 'mage_transform_enter'
  | 'mage_orb_pulse';

const COOLDOWN_MS: Record<MageSoundKey, number> = {
  mage_basic_attack: 95,
  mage_skill_lv1_arcane_bolt: 110,
  mage_skill_lv10_chain_spark: 120,
  mage_skill_lv15_abyssal_lance: 130,
  mage_skill_lv20_tempest_ring: 130,
  mage_skill_lv25_violet_nova: 150,
  mage_skill_lv30_storm_vortex: 150,
  mage_skill_lv35_thunder_cataclysm: 170,
  mage_skill_lv40_sovereign_aegis_burst: 170,
  mage_skill_lv50_astral_apocalypse: 220,
  mage_transform_enter: 280,
  mage_orb_pulse: 140,
};

let audioCtx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let sfxMix = {
  muted: false,
  sfxMuted: false,
  masterVolume: 0.9,
  sfxVolume: 0.9,
};
let subscribed = false;
const lastPlayedAt = new Map<MageSoundKey, number>();

function ensureMixSubscription(): void {
  if (subscribed) return;
  subscribed = true;
  const syncFromSettings = () => {
    const cur = soundManager.getAudioSettings();
    sfxMix = {
      muted: Boolean(cur.muted),
      sfxMuted: Boolean(cur.sfxMuted),
      masterVolume: cur.masterVolume,
      sfxVolume: cur.sfxVolume,
    };
  };
  syncFromSettings();
  soundManager.subscribeAudioSettings((cur) => {
    sfxMix = {
      muted: Boolean(cur.muted),
      sfxMuted: Boolean(cur.sfxMuted),
      masterVolume: cur.masterVolume,
      sfxVolume: cur.sfxVolume,
    };
  });
}

function getEffectiveGain(): number {
  ensureMixSubscription();
  if (sfxMix.muted || sfxMix.sfxMuted) return 0;
  return Math.max(0, Math.min(1, sfxMix.masterVolume * sfxMix.sfxVolume));
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) {
    return noiseBuf;
  }
  const len = Math.floor(ctx.sampleRate * 0.9);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    ch[i] = Math.random() * 2 - 1;
  }
  noiseBuf = buf;
  return buf;
}

function scheduleTone(
  ctx: AudioContext,
  masterGain: number,
  opts: {
    delay?: number;
    duration: number;
    type: OscillatorType;
    f0: number;
    f1: number;
    peakGain: number;
    filterType?: BiquadFilterType;
    filterFreq0?: number;
    filterFreq1?: number;
    q?: number;
  },
): void {
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const t1 = t0 + Math.max(0.03, opts.duration);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(Math.max(24, opts.f0), t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(24, opts.f1), t1);

  const level = Math.max(0.0001, opts.peakGain * masterGain);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(level, t0 + Math.min(0.018, opts.duration * 0.22));
  gain.gain.exponentialRampToValueAtTime(0.0001, t1);

  if (opts.filterType) {
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.Q.value = opts.q ?? 2.4;
    filter.frequency.setValueAtTime(opts.filterFreq0 ?? 1400, t0);
    filter.frequency.exponentialRampToValueAtTime(opts.filterFreq1 ?? 600, t1);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t1 + 0.02);
}

function scheduleElectricNoise(
  ctx: AudioContext,
  masterGain: number,
  opts: {
    delay?: number;
    duration: number;
    bandFreq0: number;
    bandFreq1: number;
    q?: number;
    peakGain: number;
  },
): void {
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const t1 = t0 + Math.max(0.03, opts.duration);
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = opts.q ?? 4.2;
  filter.frequency.setValueAtTime(opts.bandFreq0, t0);
  filter.frequency.exponentialRampToValueAtTime(opts.bandFreq1, t1);

  const gain = ctx.createGain();
  const level = Math.max(0.0001, opts.peakGain * masterGain);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(level, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t1);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0);
  src.stop(t1 + 0.02);
}

export function playMageSound(key: MageSoundKey, volumeScale = 1.0): boolean {
  const effective = getEffectiveGain() * Math.max(0, Math.min(1.5, volumeScale));
  if (effective <= 0.002) return false;

  const now = performance.now();
  const prev = lastPlayedAt.get(key) ?? 0;
  if (now - prev < COOLDOWN_MS[key]) return false;
  lastPlayedAt.set(key, now);

  const ctx = getAudioContext();
  if (!ctx) return false;

  const pitchJitter = 0.96 + Math.random() * 0.08;

  switch (key) {
    case 'mage_basic_attack':
      scheduleTone(ctx, effective, {
        duration: 0.14,
        type: 'triangle',
        f0: 760 * pitchJitter,
        f1: 310,
        peakGain: 0.22,
        filterType: 'bandpass',
        filterFreq0: 1900,
        filterFreq1: 720,
      });
      scheduleElectricNoise(ctx, effective, {
        duration: 0.11,
        bandFreq0: 3600,
        bandFreq1: 1650,
        q: 5.5,
        peakGain: 0.14,
      });
      return true;

    case 'mage_orb_pulse':
      scheduleTone(ctx, effective, {
        duration: 0.18,
        type: 'sine',
        f0: 520 * pitchJitter,
        f1: 980,
        peakGain: 0.16,
      });
      scheduleElectricNoise(ctx, effective, {
        delay: 0.02,
        duration: 0.1,
        bandFreq0: 2800,
        bandFreq1: 4200,
        q: 6,
        peakGain: 0.09,
      });
      return true;

    case 'mage_skill_lv1_arcane_bolt':
      scheduleTone(ctx, effective, {
        duration: 0.22,
        type: 'sawtooth',
        f0: 880 * pitchJitter,
        f1: 240,
        peakGain: 0.22,
        filterType: 'lowpass',
        filterFreq0: 3200,
        filterFreq1: 680,
      });
      scheduleElectricNoise(ctx, effective, {
        duration: 0.16,
        bandFreq0: 4200,
        bandFreq1: 1800,
        q: 4.5,
        peakGain: 0.18,
      });
      return true;

    case 'mage_skill_lv10_chain_spark':
      for (let i = 0; i < 3; i++) {
        scheduleTone(ctx, effective, {
          delay: i * 0.075,
          duration: 0.13,
          type: 'square',
          f0: (1080 + i * 160) * pitchJitter,
          f1: 440,
          peakGain: 0.15,
          filterType: 'bandpass',
          filterFreq0: 2400,
          filterFreq1: 1100,
        });
        scheduleElectricNoise(ctx, effective, {
          delay: i * 0.075,
          duration: 0.1,
          bandFreq0: 4600,
          bandFreq1: 2200,
          q: 5,
          peakGain: 0.15,
        });
      }
      return true;

    case 'mage_skill_lv15_abyssal_lance':
      scheduleTone(ctx, effective, {
        duration: 0.28,
        type: 'sawtooth',
        f0: 190 * pitchJitter,
        f1: 620,
        peakGain: 0.22,
        filterType: 'bandpass',
        filterFreq0: 800,
        filterFreq1: 2600,
      });
      scheduleTone(ctx, effective, {
        delay: 0.09,
        duration: 0.22,
        type: 'triangle',
        f0: 1220,
        f1: 210,
        peakGain: 0.24,
      });
      scheduleElectricNoise(ctx, effective, {
        delay: 0.07,
        duration: 0.2,
        bandFreq0: 3800,
        bandFreq1: 950,
        q: 3.5,
        peakGain: 0.2,
      });
      return true;

    case 'mage_skill_lv20_tempest_ring':
      scheduleTone(ctx, effective, {
        duration: 0.34,
        type: 'triangle',
        f0: 340 * pitchJitter,
        f1: 860,
        peakGain: 0.22,
      });
      scheduleTone(ctx, effective, {
        delay: 0.14,
        duration: 0.26,
        type: 'sine',
        f0: 180,
        f1: 62,
        peakGain: 0.28,
      });
      scheduleElectricNoise(ctx, effective, {
        delay: 0.08,
        duration: 0.26,
        bandFreq0: 2200,
        bandFreq1: 4400,
        q: 4.5,
        peakGain: 0.18,
      });
      return true;

    case 'mage_skill_lv25_violet_nova':
      scheduleTone(ctx, effective, {
        duration: 0.22,
        type: 'sine',
        f0: 420 * pitchJitter,
        f1: 1120,
        peakGain: 0.18,
      });
      scheduleTone(ctx, effective, {
        delay: 0.16,
        duration: 0.34,
        type: 'sawtooth',
        f0: 240,
        f1: 48,
        peakGain: 0.3,
        filterType: 'lowpass',
        filterFreq0: 1900,
        filterFreq1: 260,
      });
      scheduleElectricNoise(ctx, effective, {
        delay: 0.15,
        duration: 0.28,
        bandFreq0: 3500,
        bandFreq1: 900,
        q: 3,
        peakGain: 0.22,
      });
      return true;

    case 'mage_skill_lv30_storm_vortex':
      scheduleTone(ctx, effective, {
        duration: 0.55,
        type: 'sawtooth',
        f0: 145 * pitchJitter,
        f1: 310,
        peakGain: 0.2,
        filterType: 'bandpass',
        filterFreq0: 480,
        filterFreq1: 1800,
        q: 2.8,
      });
      for (let i = 0; i < 4; i++) {
        scheduleElectricNoise(ctx, effective, {
          delay: i * 0.11,
          duration: 0.14,
          bandFreq0: 2400 + i * 400,
          bandFreq1: 1200,
          q: 4.2,
          peakGain: 0.16,
        });
      }
      return true;

    case 'mage_skill_lv35_thunder_cataclysm':
      scheduleTone(ctx, effective, {
        duration: 0.42,
        type: 'sawtooth',
        f0: 320 * pitchJitter,
        f1: 44,
        peakGain: 0.32,
        filterType: 'lowpass',
        filterFreq0: 2600,
        filterFreq1: 240,
      });
      scheduleElectricNoise(ctx, effective, {
        duration: 0.34,
        bandFreq0: 4800,
        bandFreq1: 750,
        q: 2.8,
        peakGain: 0.26,
      });
      scheduleTone(ctx, effective, {
        delay: 0.16,
        duration: 0.28,
        type: 'square',
        f0: 960,
        f1: 180,
        peakGain: 0.15,
        filterType: 'bandpass',
        filterFreq0: 2200,
        filterFreq1: 800,
      });
      return true;

    case 'mage_skill_lv40_sovereign_aegis_burst':
      scheduleTone(ctx, effective, {
        duration: 0.32,
        type: 'triangle',
        f0: 390 * pitchJitter,
        f1: 1040,
        peakGain: 0.22,
      });
      scheduleTone(ctx, effective, {
        delay: 0.14,
        duration: 0.36,
        type: 'sawtooth',
        f0: 290,
        f1: 58,
        peakGain: 0.28,
        filterType: 'lowpass',
        filterFreq0: 2200,
        filterFreq1: 320,
      });
      scheduleElectricNoise(ctx, effective, {
        delay: 0.12,
        duration: 0.3,
        bandFreq0: 4100,
        bandFreq1: 1200,
        q: 4,
        peakGain: 0.21,
      });
      return true;

    case 'mage_skill_lv50_astral_apocalypse':
      scheduleTone(ctx, effective, {
        duration: 0.38,
        type: 'triangle',
        f0: 260 * pitchJitter,
        f1: 1320,
        peakGain: 0.22,
      });
      scheduleTone(ctx, effective, {
        delay: 0.24,
        duration: 0.52,
        type: 'sawtooth',
        f0: 220,
        f1: 38,
        peakGain: 0.34,
        filterType: 'lowpass',
        filterFreq0: 2800,
        filterFreq1: 220,
      });
      scheduleElectricNoise(ctx, effective, {
        delay: 0.22,
        duration: 0.44,
        bandFreq0: 4600,
        bandFreq1: 680,
        q: 2.6,
        peakGain: 0.28,
      });
      return true;

    case 'mage_transform_enter':
      scheduleTone(ctx, effective, {
        duration: 0.52,
        type: 'triangle',
        f0: 240,
        f1: 960,
        peakGain: 0.24,
      });
      scheduleTone(ctx, effective, {
        delay: 0.1,
        duration: 0.45,
        type: 'sine',
        f0: 480,
        f1: 1440,
        peakGain: 0.2,
      });
      scheduleElectricNoise(ctx, effective, {
        delay: 0.08,
        duration: 0.42,
        bandFreq0: 2400,
        bandFreq1: 4800,
        q: 4.5,
        peakGain: 0.2,
      });
      return true;
  }
}

export function playMageSkillSoundById(skillId: string | null | undefined, slot?: number): boolean {
  switch (skillId) {
    case 'mage_orb_1':
      return playMageSound('mage_skill_lv1_arcane_bolt');
    case 'mage_orb_2':
      return playMageSound('mage_skill_lv10_chain_spark');
    case 'mage_orb_3':
      return playMageSound('mage_skill_lv15_abyssal_lance');
    case 'mage_orb_4':
      return playMageSound('mage_skill_lv20_tempest_ring');
    case 'mage_orb_5':
      return playMageSound('mage_skill_lv25_violet_nova');
    case 'mage_orb_6':
      return playMageSound('mage_skill_lv30_storm_vortex');
    case 'mage_orb_7':
      return playMageSound('mage_skill_lv35_thunder_cataclysm');
    case 'mage_orb_8':
      return playMageSound('mage_skill_lv40_sovereign_aegis_burst');
    case 'mage_orb_9':
      return playMageSound('mage_skill_lv50_astral_apocalypse');
    case 'mage_seraph_1':
      return playMageSound('mage_skill_lv20_tempest_ring', 1.1);
    case 'mage_seraph_2':
      return playMageSound('mage_skill_lv30_storm_vortex', 1.1);
    case 'mage_seraph_3':
      return playMageSound('mage_skill_lv35_thunder_cataclysm', 1.15);
    case 'mage_seraph_4':
      return playMageSound('mage_skill_lv50_astral_apocalypse', 1.2);
    default:
      if (slot === 1) return playMageSound('mage_skill_lv1_arcane_bolt');
      if (slot === 2) return playMageSound('mage_skill_lv10_chain_spark');
      if (slot === 3) return playMageSound('mage_skill_lv25_violet_nova');
      return playMageSound('mage_skill_lv50_astral_apocalypse');
  }
}
