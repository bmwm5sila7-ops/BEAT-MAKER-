import {
  createNoiseBuffer,
  createReverbImpulse,
  triggerDrumVoice,
  triggerSynthVoice,
} from './synthesis';
import type {
  BrowserCapabilities,
  ChannelId,
  DrumId,
  EffectsState,
  MixerChannelState,
  SynthSettings,
} from '../types/studio';

const ALL_CHANNELS: ChannelId[] = [
  'kick',
  'snare',
  'closedHat',
  'openHat',
  'clap',
  'tom',
  'rim',
  'perc',
  'synth',
];

export function detectBrowserCapabilities(): BrowserCapabilities {
  const AudioCtx =
    typeof window !== 'undefined'
      ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined;
  const OfflineCtx =
    typeof window !== 'undefined'
      ? window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext
      : undefined;

  let supportedMimeType: string | null = null;
  if (typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined') {
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ];
    for (const mime of candidates) {
      if (MediaRecorder.isTypeSupported?.(mime)) {
        supportedMimeType = mime;
        break;
      }
    }
  }

  let hasStorage = false;
  try {
    const key = '__beat_maker_test__';
    window.localStorage.setItem(key, '1');
    window.localStorage.removeItem(key);
    hasStorage = true;
  } catch {
    hasStorage = false;
  }

  return {
    audioContext: Boolean(AudioCtx),
    offlineAudioContext: Boolean(OfflineCtx),
    mediaRecorder: typeof MediaRecorder !== 'undefined',
    localStorage: hasStorage,
    supportedMimeType,
  };
}

class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private channelGains: Partial<Record<ChannelId, GainNode>> = {};
  private channelAnalysers: Partial<Record<ChannelId, AnalyserNode>> = {};
  private channelMetersBuffer = new Float32Array(128);

  private preFxBus: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWetGain: GainNode | null = null;

  private masterGain: GainNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private masterTimeBuffer: Float32Array<ArrayBuffer> = new Float32Array(new ArrayBuffer(1024 * 4));

  private activeVoices = new Map<string, { stop: (releaseAt?: number) => void }>();

  private currentMixer: Record<ChannelId, MixerChannelState> | null = null;
  private currentMasterVolume = 0.88;
  private currentEffects: EffectsState = {
    reverbMix: 0.22,
    delayMix: 0.14,
    delayTime: 0.28,
    delayFeedback: 0.32,
  };

  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: BlobPart[] = [];

  public isInitialized(): boolean {
    return this.ctx !== null;
  }

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.masterAnalyser;
  }

  public async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        throw new Error("Brauzeringiz Web Audio API texnologiyasini qo'llab-quvvatlamaydi.");
      }

      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.noiseBuffer = createNoiseBuffer(this.ctx, 1.5);
      this.buildGraph(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    return this.ctx;
  }

  private buildGraph(ctx: AudioContext): void {
    this.preFxBus = ctx.createGain();
    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 1;

    // Reverb send
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = createReverbImpulse(ctx, 1.85, 2.5);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = this.currentEffects.reverbMix;

    // Delay send
    this.delayNode = ctx.createDelay(1.5);
    this.delayNode.delayTime.value = this.currentEffects.delayTime;
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = this.currentEffects.delayFeedback;
    this.delayWetGain = ctx.createGain();
    this.delayWetGain.gain.value = this.currentEffects.delayMix;

    // Master section
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.currentMasterVolume;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 2048;
    this.masterAnalyser.smoothingTimeConstant = 0.8;
    this.masterTimeBuffer = new Float32Array(new ArrayBuffer(this.masterAnalyser.fftSize * 4));

    // Channels
    for (const ch of ALL_CHANNELS) {
      const gain = ctx.createGain();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      gain.connect(analyser);
      analyser.connect(this.preFxBus);
      this.channelGains[ch] = gain;
      this.channelAnalysers[ch] = analyser;
    }

    // Dry route
    this.preFxBus.connect(this.dryGain);
    this.dryGain.connect(this.masterGain);

    // Reverb route
    this.preFxBus.connect(this.reverbNode);
    this.reverbNode.connect(this.reverbGain);
    this.reverbGain.connect(this.masterGain);

    // Delay route
    this.preFxBus.connect(this.delayNode);
    this.delayNode.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    this.delayNode.connect(this.delayWetGain);
    this.delayWetGain.connect(this.masterGain);

    // Master output & media stream capture
    this.masterGain.connect(this.masterAnalyser);
    this.masterAnalyser.connect(ctx.destination);

    if (typeof ctx.createMediaStreamDestination === 'function') {
      this.mediaDest = ctx.createMediaStreamDestination();
      this.masterAnalyser.connect(this.mediaDest);
    }

    if (this.currentMixer) {
      this.applyMixer(this.currentMixer, this.currentMasterVolume);
    }
    this.applyEffects(this.currentEffects);
  }

  public applyMixer(mixer: Record<ChannelId, MixerChannelState>, masterVolume: number): void {
    this.currentMixer = mixer;
    this.currentMasterVolume = masterVolume;

    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const anySolo = ALL_CHANNELS.some((ch) => mixer[ch]?.solo);

    for (const ch of ALL_CHANNELS) {
      const node = this.channelGains[ch];
      const state = mixer[ch];
      if (!node || !state) continue;

      const isAudible = anySolo ? state.solo && !state.muted : !state.muted;
      const targetGain = isAudible ? Math.max(0, Math.min(1.5, state.volume)) : 0;
      node.gain.setTargetAtTime(targetGain, t, 0.015);
    }

    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1.5, masterVolume)), t, 0.015);
    }
  }

  public applyEffects(effects: EffectsState): void {
    this.currentEffects = effects;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    if (this.reverbGain) {
      this.reverbGain.gain.setTargetAtTime(Math.max(0, Math.min(1, effects.reverbMix)), t, 0.02);
    }
    if (this.delayWetGain) {
      this.delayWetGain.gain.setTargetAtTime(Math.max(0, Math.min(1, effects.delayMix)), t, 0.02);
    }
    if (this.delayNode) {
      this.delayNode.delayTime.setTargetAtTime(
        Math.max(0.05, Math.min(1.0, effects.delayTime)),
        t,
        0.02
      );
    }
    if (this.delayFeedback) {
      this.delayFeedback.gain.setTargetAtTime(
        Math.max(0, Math.min(0.75, effects.delayFeedback)),
        t,
        0.02
      );
    }
  }

  public async playDrum(drumId: DrumId, time?: number, velocity = 1): Promise<void> {
    const ctx = await this.ensureContext();
    if (!this.noiseBuffer) return;
    const dest = this.channelGains[drumId] ?? this.preFxBus;
    if (!dest) return;

    triggerDrumVoice(ctx, dest, this.noiseBuffer, drumId, time ?? ctx.currentTime, velocity);
  }

  public scheduleDrumAt(drumId: DrumId, time: number, velocity = 1): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const dest = this.channelGains[drumId] ?? this.preFxBus;
    if (!dest) return;
    triggerDrumVoice(this.ctx, dest, this.noiseBuffer, drumId, time, velocity);
  }

  public scheduleSynthNoteAt(
    freq: number,
    settings: SynthSettings,
    time: number,
    durationSec?: number
  ): void {
    if (!this.ctx) return;
    const dest = this.channelGains.synth ?? this.preFxBus;
    if (!dest) return;
    triggerSynthVoice(this.ctx, dest, freq, settings, time, durationSec ?? settings.noteDuration);
  }

  public async startSynthNote(
    voiceKey: string,
    freq: number,
    settings: SynthSettings,
    autoDurationSec?: number
  ): Promise<void> {
    const ctx = await this.ensureContext();
    const dest = this.channelGains.synth ?? this.preFxBus;
    if (!dest) return;

    // Stop any previous note on same key
    const existing = this.activeVoices.get(voiceKey);
    if (existing) {
      existing.stop(ctx.currentTime);
      this.activeVoices.delete(voiceKey);
    }

    const voice = triggerSynthVoice(ctx, dest, freq, settings, ctx.currentTime, autoDurationSec);
    if (autoDurationSec === undefined) {
      this.activeVoices.set(voiceKey, voice);
    }
  }

  public stopSynthNote(voiceKey: string): void {
    const voice = this.activeVoices.get(voiceKey);
    if (voice) {
      voice.stop(this.ctx?.currentTime);
      this.activeVoices.delete(voiceKey);
    }
  }

  public stopAllSynthNotes(): void {
    for (const [, voice] of this.activeVoices) {
      voice.stop(this.ctx?.currentTime);
    }
    this.activeVoices.clear();
  }

  /**
   * Returns real-time master peak amplitude (0..1+) and clipping boolean.
   */
  public getMasterMeter(): { peak: number; rms: number; clipping: boolean } {
    if (!this.masterAnalyser) {
      return { peak: 0, rms: 0, clipping: false };
    }
    this.masterAnalyser.getFloatTimeDomainData(this.masterTimeBuffer);
    let maxVal = 0;
    let sumSq = 0;
    const len = this.masterTimeBuffer.length;
    for (let i = 0; i < len; i++) {
      const abs = Math.abs(this.masterTimeBuffer[i]);
      if (abs > maxVal) maxVal = abs;
      sumSq += abs * abs;
    }
    const rms = Math.sqrt(sumSq / len);
    return {
      peak: maxVal,
      rms,
      clipping: maxVal >= 0.985,
    };
  }

  /**
   * Returns peak level (0..1) for an individual mixer channel.
   */
  public getChannelLevel(channelId: ChannelId): number {
    const analyser = this.channelAnalysers[channelId];
    if (!analyser) return 0;
    analyser.getFloatTimeDomainData(this.channelMetersBuffer);
    let maxVal = 0;
    for (let i = 0; i < this.channelMetersBuffer.length; i++) {
      const abs = Math.abs(this.channelMetersBuffer[i]);
      if (abs > maxVal) maxVal = abs;
    }
    return Math.min(1, maxVal);
  }

  /**
   * Starts live studio recording using MediaRecorder on the master Web Audio stream.
   */
  public async startLiveRecording(): Promise<{ mimeType: string }> {
    await this.ensureContext();
    const caps = detectBrowserCapabilities();
    if (!caps.mediaRecorder || !this.mediaDest) {
      throw new Error(
        "Ushbu brauzer jonli MediaRecorder yozuvini qo'llab-quvvatlamaydi. Loyihani WAV formatida eksport qilish uchun Offline WAV tugmasidan foydalaning."
      );
    }

    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      throw new Error('Jonli audio yozish allaqachon davom etmoqda.');
    }

    this.recordedChunks = [];
    const options: MediaRecorderOptions = caps.supportedMimeType
      ? { mimeType: caps.supportedMimeType }
      : {};
    const recorder = new MediaRecorder(this.mediaDest.stream, options);
    this.mediaRecorder = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.recordedChunks.push(ev.data);
      }
    };

    recorder.start(150);
    return { mimeType: recorder.mimeType || caps.supportedMimeType || 'audio/webm' };
  }

  public stopLiveRecording(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const recorder = this.mediaRecorder;
      if (!recorder || recorder.state === 'inactive') {
        reject(new Error('Faol yozuv topilmadi.'));
        return;
      }

      recorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, {
          type: recorder.mimeType || 'audio/webm',
        });
        this.recordedChunks = [];
        this.mediaRecorder = null;
        resolve(blob);
      };

      recorder.onerror = () => {
        this.recordedChunks = [];
        this.mediaRecorder = null;
        reject(new Error('Audio yozuvni yakunlashda xatolik yuz berdi.'));
      };

      recorder.stop();
    });
  }
}

export const audioEngine = new StudioAudioEngine();
