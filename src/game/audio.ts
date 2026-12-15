import type { MapBiome } from './mapData';
import type { CharacterClass } from './mapData';
import type { MonsterKind } from './progression';
import {
  getMonsterDeathSfxKey,
  type PhaseSfxStep,
  type PlaySfxOptions,
  playPhaseSfx,
  playSfx,
  type SfxKey,
  soundManager,
} from './soundManager';

export {
  AUDIO_BASE_URL,
  AUDIO_LINKS,
  getMonsterDeathSfxKey,
  playBgm,
  playPhaseSfx,
  playSfx,
  soundManager,
  stopBgm,
  type AudioLinkLoadStatus,
  type AudioLoadSummary,
  type AudioMixSettings,
  type BgmKey,
  type PhaseSfxStep,
  type PlaySfxOptions,
  type SfxKey,
} from './soundManager';

export type LastChaosEnvType =
  | 'SEFX_STONEROOM'
  | 'SEFX_FOREST'
  | 'SEFX_CAVE'
  | 'SEFX_ARENA';

export type SoundEffectKind =
  | 'sword_slash'
  | 'punch_whoosh'
  | 'shield_bash'
  | 'bow_draw'
  | 'bow_release'
  | 'crystal_hit'
  | 'footstep'
  | 'monster_hit'
  | 'monster_slain'
  | 'player_hurt'
  | 'jump'
  | 'land'
  | 'slide'
  | 'plunge_slam'
  | 'transform'
  | 'player_death'
  | 'revive'
  | 'lightning_bolt'
  | 'shield_throw'
  | 'shield_catch'
  | 'magic_circle'
  | 'divine_impact'
  | 'cage_compress'
  | 'level_up'
  | 'boss_spawn';

export function biomeToSndEnvFx(biome: MapBiome): LastChaosEnvType {
  switch (biome) {
    case 'village':
      return 'SEFX_STONEROOM';
    case 'heaven_forest':
      return 'SEFX_FOREST';
    case 'demon_cave':
      return 'SEFX_CAVE';
    case 'ghost_wasteland':
      return 'SEFX_ARENA';
    case 'pharaoh_temple':
      return 'SEFX_STONEROOM';
    default:
      return 'SEFX_FOREST';
  }
}

export class SoundFX {
  private currentEnv: LastChaosEnvType = 'SEFX_STONEROOM';
  private _muted = soundManager.muted;
  private _sfxMuted = soundManager.sfxMuted;
  private _vocalMuted = soundManager.vocalMuted;
  private playerHpRatio = 1.0;

  constructor() {
    soundManager.subscribeAudioSettings((mix) => {
      this._muted = mix.muted;
      this._sfxMuted = mix.sfxMuted;
      this._vocalMuted = mix.vocalMuted;
    });
  }

  public get muted(): boolean {
    return this._muted;
  }

  public set muted(val: boolean) {
    this._muted = Boolean(val);
    soundManager.muted = this._muted;
  }

  public get sfxMuted(): boolean {
    return this._sfxMuted;
  }

  public set sfxMuted(val: boolean) {
    this._sfxMuted = Boolean(val);
    soundManager.sfxMuted = this._sfxMuted;
  }

  public get vocalMuted(): boolean {
    return this._vocalMuted;
  }

  public set vocalMuted(val: boolean) {
    this._vocalMuted = Boolean(val);
    soundManager.vocalMuted = this._vocalMuted;
  }

  public setPlayerHpRatio(ratio: number): void {
    if (typeof ratio === 'number' && Number.isFinite(ratio)) {
      this.playerHpRatio = Math.max(0, Math.min(1, ratio));
    }
  }

  public getPlayerHpRatio(): number {
    return this.playerHpRatio;
  }

  public isLowHp(hpRatio = this.playerHpRatio): boolean {
    return hpRatio > 0 && hpRatio < 0.3;
  }

  /**
   * Plays character battle cry ONLY when player HP is strictly below 30%.
   */
  public playCharacterVocal(
    characterClass: CharacterClass,
    intensity: 'short' | 'fierce',
    hpRatio = this.playerHpRatio,
    pan = 0,
    atten = 1,
  ): boolean {
    if (!this.isLowHp(hpRatio)) return false;
    if (this._muted || this._vocalMuted) return false;
    const key: SfxKey =
      characterClass === 'elf'
        ? intensity === 'fierce'
          ? 'female_vocal_fierce'
          : 'female_vocal_short'
        : intensity === 'fierce'
          ? 'skill_shout_fierce'
          : 'shout_rage_short';
    return soundManager.playVocalSfx(key, intensity, {
      volume: (intensity === 'fierce' ? 0.8 : 0.72) * atten,
      pan,
    });
  }

  public playSfx(key: SfxKey, options?: PlaySfxOptions): boolean {
    if (this._muted) return false;
    return playSfx(key, options);
  }

  public playPhaseSfx(phases: {
    windup?: PhaseSfxStep;
    release?: PhaseSfxStep;
    impact?: PhaseSfxStep;
  }): () => void {
    if (this._muted) return () => {};
    return playPhaseSfx(phases);
  }

  public unlock(): Promise<boolean> {
    return soundManager.unlock();
  }

  public setEnvironment(biomeOrEnv: MapBiome | LastChaosEnvType): void {
    this.currentEnv =
      biomeOrEnv === 'SEFX_STONEROOM' ||
      biomeOrEnv === 'SEFX_FOREST' ||
      biomeOrEnv === 'SEFX_CAVE' ||
      biomeOrEnv === 'SEFX_ARENA'
        ? biomeOrEnv
        : biomeToSndEnvFx(biomeOrEnv);
  }

  public getEnvironment(): LastChaosEnvType {
    return this.currentEnv;
  }

  public async preloadExternalSounds(_manifest: Record<string, string>): Promise<void> {
    return soundManager.preloadAll();
  }

  public playExternalBuffer(_key: string, _volume = 0.75, _pitchRate = 1.0, _pan = 0): boolean {
    return false;
  }

  /**
   * 3D SoundObject-style playback with Hotspot / Falloff attenuation + stereo panning
   * relative to the listener's yaw, routed strictly through AUDIO_LINKS assets.
   */
  public play3D(
    effect: SoundEffectKind,
    listenerPos: { x: number; z: number },
    sourcePos: { x: number; z: number },
    listenerYaw: number,
    hotspotRadius = 6,
    falloffRadius = 38,
    comboStep = 1,
  ): void {
    const dx = sourcePos.x - listenerPos.x;
    const dz = sourcePos.z - listenerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist >= falloffRadius) return;

    const atten =
      dist <= hotspotRadius
        ? 1
        : Math.max(0.02, 1 - (dist - hotspotRadius) / Math.max(1, falloffRadius - hotspotRadius));
    const rightX = Math.cos(listenerYaw);
    const rightZ = -Math.sin(listenerYaw);
    const pan =
      dist > 0.25 ? Math.max(-0.92, Math.min(0.92, (dx * rightX + dz * rightZ) / Math.max(6, dist))) : 0;

    switch (effect) {
      case 'sword_slash':
        this.playSwordSlash(comboStep, pan, atten);
        break;
      case 'punch_whoosh':
        this.playPunchWhoosh(comboStep, pan, atten);
        break;
      case 'shield_bash':
        this.playShieldBash(pan, atten);
        break;
      case 'bow_draw':
        this.playBowDraw(pan, atten);
        break;
      case 'bow_release':
        this.playBowRelease(pan, atten);
        break;
      case 'crystal_hit':
        this.playCrystalHit(pan, atten);
        break;
      case 'footstep':
        this.playFootstep(comboStep > 1, pan, atten);
        break;
      case 'monster_hit':
        this.playMonsterHit(pan, atten);
        break;
      case 'monster_slain':
        this.playMonsterSlain(pan, atten);
        break;
      case 'player_hurt':
        this.playPlayerHurt(pan, atten);
        break;
      case 'jump':
        this.playJump(pan, atten);
        break;
      case 'land':
        this.playLand(pan, atten);
        break;
      case 'slide':
        this.playSlide(pan, atten);
        break;
      case 'plunge_slam':
        this.playPlungeSlam(pan, atten);
        break;
      case 'transform':
        this.playTransform(comboStep > 0, pan, atten);
        break;
      case 'player_death':
        this.playPlayerDeath();
        break;
      case 'revive':
        this.playRevive();
        break;
      case 'lightning_bolt':
        this.playLightningBolt(1, pan, atten);
        break;
      case 'shield_throw':
        this.playShieldThrow(pan, atten);
        break;
      case 'shield_catch':
        this.playShieldCatch(pan, atten);
        break;
      case 'magic_circle':
        this.playMagicCircle(pan, atten);
        break;
      case 'divine_impact':
        this.playDivineImpact(pan, atten);
        break;
      case 'cage_compress':
        this.playCageCompress(pan, atten);
        break;
      case 'level_up':
        this.playLevelUp();
        break;
      case 'boss_spawn':
        this.playBossSpawn();
        break;
    }
  }

  public playPunchWhoosh(comboStep: number, pan = 0, atten = 1): void {
    this.playSfx('impact_snap_hit', {
      volume: 0.6 * atten,
      pan,
      offset: 0.02,
      duration: 0.19,
      playbackRate: 1.0 + Math.max(0, comboStep - 1) * 0.05,
    });
  }

  public playSwordSlash(comboStep: number, pan = 0, atten = 1): void {
    const sfxKey: SfxKey =
      comboStep >= 3
        ? 'dual_sword_crit_slash'
        : comboStep === 2
          ? 'slash_combo_double'
          : 'dual_sword_slash_fast';
    this.playSfx(sfxKey, { volume: (comboStep >= 3 ? 0.84 : 0.75) * atten, pan });
  }

  /**
   * Aligns dual-sword combo swing & optional low-HP vocal to the actual blade release frame.
   */
  public playSwordAttackSynced(
    comboStep: number,
    isHeavyCombo: boolean,
    hpRatio = this.playerHpRatio,
    pan = 0,
    atten = 1,
  ): () => void {
    if (this._muted || this._sfxMuted) return () => {};
    const swingDelayMs = isHeavyCombo ? 135 : comboStep === 2 ? 110 : 75;
    const timers: number[] = [];

    const swingTimer = window.setTimeout(() => {
      const swordKey: SfxKey = isHeavyCombo
        ? 'dual_sword_crit_slash'
        : comboStep === 2
          ? 'slash_combo_double'
          : 'dual_sword_slash_fast';
      this.playSfx(swordKey, { volume: (isHeavyCombo ? 0.86 : 0.78) * atten, pan });
    }, swingDelayMs);
    timers.push(swingTimer);

    if (isHeavyCombo) {
      const vocalTimer = window.setTimeout(() => {
        this.playCharacterVocal('knight', 'short', hpRatio, pan, atten);
      }, 95);
      timers.push(vocalTimer);
    }

    return () => {
      for (let i = 0; i < timers.length; i++) {
        window.clearTimeout(timers[i]);
      }
    };
  }

  /**
   * Aligns bare-hand punch whoosh/snap to the punch extension frame.
   */
  public playPunchAttackSynced(comboStep: number, pan = 0, atten = 1): () => void {
    if (this._muted || this._sfxMuted) return () => {};
    const timer = window.setTimeout(() => {
      this.playPunchWhoosh(comboStep, pan, atten);
    }, 75);
    return () => window.clearTimeout(timer);
  }

  /**
   * Synchronizes bow jump + mid-air hover 3-arrow volley draw cycles (0ms, 300ms, 540ms)
   * cleanly without clashing against the jump wind lift.
   */
  public playBowJumpVolleyStart(
    pan = 0,
    atten = 1,
    hpRatio = this.playerHpRatio,
  ): () => void {
    if (this._muted) return () => {};
    const timers: number[] = [];

    // Shot 1 immediate bowstring draw (0 -> 0.26s)
    this.playBowDraw(pan, atten);

    // Light mid-air hover breeze after initial jump launch clears
    timers.push(
      window.setTimeout(() => {
        this.playSfx('bow_wind_charge', {
          volume: 0.42 * atten,
          pan,
          offset: 0.14,
          duration: 0.28,
          playbackRate: 1.24,
          cooldownMs: 120,
        });
      }, 150),
    );

    // Shot 2 staggered bowstring draw (starts at t=0.30s -> shoots at t=0.50s)
    timers.push(
      window.setTimeout(() => {
        this.playSfx('bow_draw_single', {
          volume: 0.62 * atten,
          pan,
          playbackRate: 1.06,
          cooldownMs: 45,
        });
      }, 300),
    );

    // Shot 3 staggered bowstring draw (starts at t=0.54s -> shoots at t=0.74s)
    timers.push(
      window.setTimeout(() => {
        this.playSfx('bow_draw_single', {
          volume: 0.68 * atten,
          pan,
          playbackRate: 1.12,
          cooldownMs: 45,
        });
      }, 540),
    );

    this.playCharacterVocal('elf', 'short', hpRatio, pan, atten);

    return () => {
      for (let i = 0; i < timers.length; i++) {
        window.clearTimeout(timers[i]);
      }
    };
  }

  /**
   * Fires a distinct arrow release sound for each of the 3 mid-air volley shots (0.26s, 0.50s, 0.74s).
   */
  public playBowJumpVolleyShot(
    shotIndex: number,
    isDivine: boolean,
    pan = 0,
    atten = 1,
  ): void {
    if (this._muted) return;
    if (shotIndex === 0) {
      this.playSfx('bow_quick_release', {
        volume: 0.84 * atten,
        pan,
        playbackRate: 1.04,
        cooldownMs: 40,
      });
      return;
    }
    if (shotIndex === 1) {
      this.playSfx('bow_normal_shot', {
        volume: 0.86 * atten,
        pan,
        playbackRate: 1.08,
        cooldownMs: 40,
      });
      return;
    }
    // 3rd finisher shot carries heavy crit snap + staggered divine accent
    this.playSfx('bow_crit_shot', { volume: 0.9 * atten, pan, cooldownMs: 40 });
    if (isDivine) {
      this.playSfx('bow_heavy_crit', { volume: 0.54 * atten, pan, delayMs: 55, cooldownMs: 50 });
    }
  }

  public playShieldBash(pan = 0, atten = 1): void {
    this.playSfx('impact_snap_hit', { volume: 0.76 * atten, pan, offset: 0.02, duration: 0.22 });
  }

  public playBowDraw(pan = 0, atten = 1): void {
    this.playSfx('bow_draw_single', { volume: 0.72 * atten, pan });
  }

  public playBowRelease(pan = 0, atten = 1): void {
    if (!this.playSfx('bow_quick_release', { volume: 0.76 * atten, pan })) {
      this.playSfx('bow_normal_shot', { volume: 0.72 * atten, pan });
    }
  }

  public playCrystalHit(pan = 0, atten = 1): void {
    this.playSfx('bow_starlight_burst', {
      volume: 0.54 * atten,
      pan,
      offset: 0.03,
      duration: 0.3,
      playbackRate: 1.18,
      cooldownMs: 85,
    });
  }

  public playFootstep(
    isRun: boolean,
    pan = 0,
    atten = 1,
    surface: 'stone' | 'grass' = 'grass',
  ): void {
    const sfxKey: SfxKey = surface === 'stone' ? 'run_stone_floor' : 'run_grass_soft';
    this.playSfx(sfxKey, {
      volume: (isRun ? 0.44 : 0.28) * atten,
      pan,
      cooldownMs: isRun ? 150 : 260,
    });
  }

  public playMonsterHit(pan = 0, atten = 1, isHeavy = false): void {
    const key: SfxKey = isHeavy ? 'impact_snap_hit' : 'slash_thud_short_1';
    this.playSfx(key, { volume: 0.72 * atten, pan, cooldownMs: 80 });
  }

  public playMonsterSlain(pan = 0, atten = 1, kind?: MonsterKind, isBoss = false): void {
    const deathKey = getMonsterDeathSfxKey(kind, isBoss);
    this.playSfx(deathKey, { volume: (isBoss ? 0.92 : 0.8) * atten, pan });
  }

  public playPlayerHurt(pan = 0, atten = 1): void {
    this.playSfx('thud_heavy_pulse', { volume: 0.56 * atten, pan, cooldownMs: 140 });
  }

  public playJump(pan = 0, atten = 1): void {
    this.playSfx('bow_wind_charge', {
      volume: 0.36 * atten,
      pan,
      offset: 0.14,
      duration: 0.18,
      playbackRate: 1.38,
      cooldownMs: 180,
    });
  }

  public playLand(pan = 0, atten = 1): void {
    this.playSfx('thud_heavy_pulse', {
      volume: 0.32 * atten,
      pan,
      offset: 1.32,
      duration: 0.14,
      playbackRate: 1.12,
      cooldownMs: 140,
    });
  }

  public playSlide(pan = 0, atten = 1): void {
    this.playSfx('slide_dash_scuff', { volume: 0.72 * atten, pan });
  }

  public playPlungeSlam(pan = 0, atten = 1): void {
    this.playSfx('slam_heavy_echo', { volume: 0.86 * atten, pan });
  }

  public playTransform(toSeraphic: boolean, pan = 0, atten = 1): void {
    if (toSeraphic) {
      this.playSfx('bow_apocalypse_storm', {
        volume: 0.82 * atten,
        pan,
        offset: 0.04,
        duration: 0.95,
        cooldownMs: 250,
      });
    } else {
      this.playSfx('bow_wind_charge', {
        volume: 0.65 * atten,
        pan,
        offset: 0.06,
        duration: 0.42,
        cooldownMs: 200,
      });
    }
  }

  public playPlayerDeath(): void {
    this.playSfx('thud_heavy_pulse', { volume: 0.84, duration: 0.5, cooldownMs: 300 });
  }

  public playRevive(): void {
    this.playSfx('bow_starlight_burst', { volume: 0.78, duration: 0.72, cooldownMs: 250 });
  }

  public playLightningBolt(intensity = 1, pan = 0, atten = 1): void {
    const key: SfxKey = intensity >= 1.18 ? 'lightning_storm_heavy' : 'lightning_strike_bolt';
    this.playSfx(key, { volume: Math.min(0.92, 0.74 * intensity) * atten, pan });
  }

  public playShieldThrow(pan = 0, atten = 1): void {
    this.playSfx('dual_sword_slash_fast', {
      volume: 0.65 * atten,
      pan,
      playbackRate: 1.12,
      cooldownMs: 60,
    });
  }

  public playShieldCatch(pan = 0, atten = 1): void {
    this.playSfx('pickup_item_equip', { volume: 0.72 * atten, pan, cooldownMs: 90 });
  }

  public playMagicCircle(pan = 0, atten = 1): void {
    this.playSfx('bow_starlight_burst', {
      volume: 0.62 * atten,
      pan,
      duration: 0.52,
      cooldownMs: 110,
    });
  }

  public playDivineImpact(pan = 0, atten = 1): void {
    this.playSfx('lightning_storm_heavy', { volume: 0.86 * atten, pan });
  }

  public playCageCompress(pan = 0, atten = 1): void {
    this.playSfx('bow_lightning_charge', {
      volume: 0.72 * atten,
      pan,
      duration: 0.58,
      cooldownMs: 120,
    });
  }

  public playLevelUp(): void {
    this.playSfx('level_up_fanfare', { volume: 0.92 });
  }

  public playBossSpawn(): void {
    this.playSfx('monster_skill_roar', { volume: 0.88 });
  }

  public playDualSwordCombo(
    style: 'steel' | 'gold' | 'crimson' | 'valkyrie',
    beat = 'ds_impact',
    pan = 0,
    atten = 1,
    hpRatio = this.playerHpRatio,
  ): void {
    const heavyBeat =
      beat === 'ds_slam' ||
      beat === 'ds_judgement_finish' ||
      beat === 'ds_wave' ||
      style === 'crimson' ||
      style === 'valkyrie';
    const isFinisher = beat === 'ds_slam' || beat === 'ds_judgement_finish';
    const sfxKey: SfxKey =
      beat === 'ds_judgement_finish'
        ? 'dual_sword_crit_strike'
        : heavyBeat
          ? 'dual_sword_crit_slash'
          : beat === 'ds_flurry' || beat === 'ds_spin' || beat === 'ds_vortex'
            ? 'slash_combo_double'
            : beat === 'ds_thrust'
              ? 'slash_thud_short_1'
              : 'dual_sword_slash_fast';

    this.playSfx(sfxKey, { volume: (heavyBeat ? 0.88 : 0.78) * atten, pan });

    if (isFinisher) {
      this.playSfx('slam_heavy_echo', { volume: 0.74 * atten, pan, delayMs: 65 });
      this.playSfx('vfx_sprite_burst', { volume: 0.64 * atten, pan, delayMs: 130 });
    }
    if (beat === 'ds_judgement_cast' || beat === 'ds_charge') {
      this.playCharacterVocal('knight', 'fierce', hpRatio, pan, atten);
    }
  }

  public playBowSkillLayer(
    kind:
      | 'quick'
      | 'volley'
      | 'pierce'
      | 'tornado'
      | 'rain'
      | 'lightning_charge'
      | 'lightning'
      | 'starlight'
      | 'phoenix'
      | 'apocalypse',
    beatIndex = 0,
    pan = 0,
    atten = 1,
    hpRatio = this.playerHpRatio,
  ): void {
    if (kind === 'lightning_charge') {
      this.playPhaseSfx({
        windup: { key: 'bow_draw_single', delayMs: 0, options: { volume: 0.7 * atten, pan } },
        release: { key: 'bow_lightning_charge', delayMs: 75, options: { volume: 0.78 * atten, pan } },
      });
      return;
    }

    if (kind === 'quick') {
      this.playSfx('bow_quick_release', { volume: 0.84 * atten, pan, cooldownMs: 45 });
      if (beatIndex === 0) {
        this.playCharacterVocal('elf', 'short', hpRatio, pan, atten);
      }
    } else if (kind === 'volley') {
      if (beatIndex < 2) {
        this.playSfx('bow_quick_release', {
          volume: 0.82 * atten,
          pan,
          playbackRate: 1.0 + beatIndex * 0.06,
          cooldownMs: 45,
        });
      } else {
        this.playSfx('bow_volley_burst', { volume: 0.86 * atten, pan, cooldownMs: 55 });
      }
      if (beatIndex === 0) {
        this.playCharacterVocal('elf', 'short', hpRatio, pan, atten);
      }
    } else if (kind === 'pierce') {
      this.playPhaseSfx({
        release: { key: 'bow_crit_shot', delayMs: 0, options: { volume: 0.84 * atten, pan, cooldownMs: 45 } },
        impact: { key: 'bow_quick_release', delayMs: 65, options: { volume: 0.56 * atten, pan, playbackRate: 1.12 } },
      });
      if (beatIndex === 0) {
        this.playCharacterVocal('elf', 'short', hpRatio, pan, atten);
      }
    } else if (kind === 'tornado') {
      this.playPhaseSfx({
        release: { key: 'bow_wind_charge', delayMs: 0, options: { volume: 0.84 * atten, pan, cooldownMs: 60 } },
        impact: { key: 'vfx_sprite_burst', delayMs: 95, options: { volume: 0.66 * atten, pan } },
      });
      if (beatIndex === 0) {
        this.playCharacterVocal('elf', 'short', hpRatio, pan, atten);
      }
    } else if (kind === 'rain') {
      this.playPhaseSfx({
        release: { key: 'bow_volley_burst', delayMs: 0, options: { volume: 0.84 * atten, pan, cooldownMs: 55 } },
        impact: beatIndex === 0 ? { key: 'lightning_strike_bolt', delayMs: 95, options: { volume: 0.64 * atten, pan } } : undefined,
      });
      if (beatIndex === 0) {
        this.playCharacterVocal('elf', 'short', hpRatio, pan, atten);
      }
    } else if (kind === 'lightning') {
      this.playPhaseSfx({
        release: { key: 'bow_lightning_arrow', delayMs: 0, options: { volume: 0.86 * atten, pan } },
        impact: { key: 'lightning_storm_heavy', delayMs: 90, options: { volume: 0.8 * atten, pan } },
      });
      if (beatIndex === 0) {
        this.playCharacterVocal('elf', 'fierce', hpRatio, pan, atten);
      }
    } else if (kind === 'starlight') {
      this.playPhaseSfx({
        release: { key: 'bow_starlight_burst', delayMs: 0, options: { volume: 0.84 * atten, pan } },
        impact: { key: 'lightning_strike_bolt', delayMs: 110, options: { volume: 0.64 * atten, pan } },
      });
      if (beatIndex === 0) {
        this.playCharacterVocal('elf', 'fierce', hpRatio, pan, atten);
      }
    } else if (kind === 'phoenix') {
      this.playPhaseSfx({
        release: { key: 'bow_phoenix_strike', delayMs: 0, options: { volume: 0.88 * atten, pan } },
        impact: { key: 'vfx_sprite_burst', delayMs: 110, options: { volume: 0.74 * atten, pan } },
      });
      if (beatIndex === 0) {
        this.playCharacterVocal('elf', 'fierce', hpRatio, pan, atten);
      }
    } else if (kind === 'apocalypse') {
      this.playPhaseSfx({
        release: { key: 'bow_apocalypse_storm', delayMs: 0, options: { volume: 0.9 * atten, pan } },
        impact: { key: 'lightning_storm_heavy', delayMs: 135, options: { volume: 0.82 * atten, pan } },
      });
      if (beatIndex === 0) {
        this.playCharacterVocal('elf', 'fierce', hpRatio, pan, atten);
      }
    }
  }
}
