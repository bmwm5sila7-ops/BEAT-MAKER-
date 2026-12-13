export type DrumId =
  | 'kick'
  | 'snare'
  | 'closedHat'
  | 'openHat'
  | 'clap'
  | 'tom'
  | 'rim'
  | 'perc';

export type ChannelId = DrumId | 'synth';

export type WaveformType = 'sine' | 'square' | 'sawtooth' | 'triangle';

export type SynthPresetId =
  | 'neonLead'
  | 'warmPad'
  | 'subBass'
  | 'pluckKeys'
  | 'crystalBell';

export type VisualizerMode = 'all' | 'spectrum' | 'waveform' | 'bars';

export type StudioTab =
  | 'home'
  | 'drums'
  | 'sequencer'
  | 'piano'
  | 'synthMixer'
  | 'visualizer'
  | 'projects';

export interface DrumMeta {
  id: DrumId;
  name: string;
  shortName: string;
  keyHint: string;
  accentHex: string;
  description: string;
}

export interface SynthSettings {
  presetId: SynthPresetId;
  waveform: WaveformType;
  frequency: number; // Base / filter resonance reference frequency (Hz)
  attack: number; // seconds (0.005 - 1.0)
  release: number; // seconds (0.05 - 2.5)
  gain: number; // 0 - 1
  noteDuration: number; // seconds (0.1 - 2.0)
  octave: number; // 2 - 5
}

export interface MixerChannelState {
  volume: number; // 0 - 1.25
  muted: boolean;
  solo: boolean;
}

export interface EffectsState {
  reverbMix: number; // 0 - 1
  delayMix: number; // 0 - 1
  delayTime: number; // 0.08 - 0.65 seconds
  delayFeedback: number; // 0 - 0.72
}

export interface PianoSequenceNote {
  id: string;
  note: string;
  freq: number;
  offsetSec: number;
  durationSec: number;
}

export interface BeatProject {
  id: string;
  name: string;
  bpm: number;
  swing: number; // 0 - 0.4
  pattern: Record<DrumId, boolean[]>;
  synthSteps: (string | null)[]; // Optional 16-step synth note triggers (e.g., 'C3', 'G3')
  synthSettings: SynthSettings;
  mixer: Record<ChannelId, MixerChannelState>;
  masterVolume: number; // 0 - 1.25
  effects: EffectsState;
  pianoSequence: PianoSequenceNote[];
  updatedAt: string;
}

export interface BrowserCapabilities {
  audioContext: boolean;
  offlineAudioContext: boolean;
  mediaRecorder: boolean;
  localStorage: boolean;
  supportedMimeType: string | null;
}
