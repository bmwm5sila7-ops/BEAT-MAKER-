import type {
  BeatProject,
  ChannelId,
  DrumId,
  DrumMeta,
  MixerChannelState,
  SynthPresetId,
  SynthSettings,
} from '../types/studio';

export const DRUM_INSTRUMENTS: DrumMeta[] = [
  {
    id: 'kick',
    name: 'Kick',
    shortName: 'KCK',
    keyHint: '1',
    accentHex: '#8B5CF6',
    description: 'Chuqur sub-bass zarba',
  },
  {
    id: 'snare',
    name: 'Snare',
    shortName: 'SNR',
    keyHint: '2',
    accentHex: '#3B82F6',
    description: 'Keskin baraban zarbasi',
  },
  {
    id: 'closedHat',
    name: 'Closed Hi-Hat',
    shortName: 'CHH',
    keyHint: '3',
    accentHex: '#22D3EE',
    description: 'Qisqa metallik takt',
  },
  {
    id: 'openHat',
    name: 'Open Hi-Hat',
    shortName: 'OHH',
    keyHint: '4',
    accentHex: '#06B6D4',
    description: 'Ochiq cho‘ziluvchi hi-hat',
  },
  {
    id: 'clap',
    name: 'Clap',
    shortName: 'CLP',
    keyHint: '5',
    accentHex: '#A855F7',
    description: 'Qatlamli studiya qarsak',
  },
  {
    id: 'tom',
    name: 'Tom',
    shortName: 'TOM',
    keyHint: '6',
    accentHex: '#6366F1',
    description: 'Ohangdor past tom',
  },
  {
    id: 'rim',
    name: 'Rim',
    shortName: 'RIM',
    keyHint: '7',
    accentHex: '#38BDF8',
    description: 'Yog‘ochsimon rimshot',
  },
  {
    id: 'perc',
    name: 'Percussion',
    shortName: 'PRC',
    keyHint: '8',
    accentHex: '#C084FC',
    description: 'FM perkussiya tovushi',
  },
];

export const SYNTH_PRESETS: Record<
  SynthPresetId,
  { name: string; description: string; settings: Partial<SynthSettings> }
> = {
  neonLead: {
    name: 'Neon Lead',
    description: 'Yorqin sawtooth yetakchi tovush',
    settings: {
      presetId: 'neonLead',
      waveform: 'sawtooth',
      frequency: 2800,
      attack: 0.015,
      release: 0.28,
      gain: 0.72,
    },
  },
  warmPad: {
    name: 'Warm Pad',
    description: 'Yumshoq atmosferik akkordlar uchun',
    settings: {
      presetId: 'warmPad',
      waveform: 'triangle',
      frequency: 1650,
      attack: 0.22,
      release: 0.95,
      gain: 0.65,
    },
  },
  subBass: {
    name: 'Sub Bass',
    description: 'Kuchli past chastotali bas',
    settings: {
      presetId: 'subBass',
      waveform: 'sine',
      frequency: 620,
      attack: 0.01,
      release: 0.22,
      gain: 0.85,
    },
  },
  pluckKeys: {
    name: 'Pluck Synth',
    description: 'Tezkor ritmik klavish tovushi',
    settings: {
      presetId: 'pluckKeys',
      waveform: 'square',
      frequency: 2400,
      attack: 0.008,
      release: 0.18,
      gain: 0.68,
    },
  },
  crystalBell: {
    name: 'Crystal Bell',
    description: 'Tiniq qo‘ng‘iroqsimon sintez',
    settings: {
      presetId: 'crystalBell',
      waveform: 'triangle',
      frequency: 4200,
      attack: 0.01,
      release: 0.75,
      gain: 0.64,
    },
  },
};

export function createEmptyPattern(): Record<DrumId, boolean[]> {
  return {
    kick: Array(16).fill(false),
    snare: Array(16).fill(false),
    closedHat: Array(16).fill(false),
    openHat: Array(16).fill(false),
    clap: Array(16).fill(false),
    tom: Array(16).fill(false),
    rim: Array(16).fill(false),
    perc: Array(16).fill(false),
  };
}

export function createDefaultMixer(): Record<ChannelId, MixerChannelState> {
  return {
    kick: { volume: 0.95, muted: false, solo: false },
    snare: { volume: 0.85, muted: false, solo: false },
    closedHat: { volume: 0.68, muted: false, solo: false },
    openHat: { volume: 0.62, muted: false, solo: false },
    clap: { volume: 0.78, muted: false, solo: false },
    tom: { volume: 0.76, muted: false, solo: false },
    rim: { volume: 0.72, muted: false, solo: false },
    perc: { volume: 0.7, muted: false, solo: false },
    synth: { volume: 0.78, muted: false, solo: false },
  };
}

export interface RhythmPreset {
  id: string;
  name: string;
  genre: string;
  bpm: number;
  swing: number;
  pattern: Record<DrumId, boolean[]>;
  synthSteps: (string | null)[];
}

const b = (bits: string): boolean[] =>
  bits
    .replace(/\s+/g, '')
    .split('')
    .map((c) => c === '1');

export const RHYTHM_PRESETS: RhythmPreset[] = [
  {
    id: 'neon-trap',
    name: 'Tungi Trap 808',
    genre: 'Trap',
    bpm: 132,
    swing: 0.04,
    pattern: {
      kick: b('1000 0010 0010 0000'),
      snare: b('0000 0000 1000 0000'),
      closedHat: b('1111 1011 1110 1111'),
      openHat: b('0000 0000 0000 0010'),
      clap: b('0000 0000 1000 0000'),
      tom: b('0000 0000 0000 0100'),
      rim: b('0010 0000 0000 0001'),
      perc: b('0000 1000 0001 0000'),
    },
    synthSteps: [
      'C3', null, null, null, null, null, 'G3', null,
      'D#3', null, null, null, 'G3', null, 'A#3', null,
    ],
  },
  {
    id: 'boom-bap',
    name: 'Klassik Boom Bap',
    genre: 'Hip-Hop',
    bpm: 92,
    swing: 0.16,
    pattern: {
      kick: b('1001 0001 0010 0000'),
      snare: b('0000 1000 0000 1000'),
      closedHat: b('1010 1010 1010 1010'),
      openHat: b('0000 0000 0000 0010'),
      clap: b('0000 1000 0000 1000'),
      tom: b('0000 0000 0000 0001'),
      rim: b('0000 0010 0000 0100'),
      perc: b('0010 0000 0100 0000'),
    },
    synthSteps: [
      'A2', null, null, 'C3', null, null, 'E3', null,
      'G3', null, null, null, 'E3', null, 'D3', null,
    ],
  },
  {
    id: 'deep-house',
    name: 'Deep House Groove',
    genre: 'House',
    bpm: 122,
    swing: 0.08,
    pattern: {
      kick: b('1000 1000 1000 1000'),
      snare: b('0000 1000 0000 1000'),
      closedHat: b('0010 0010 0010 0010'),
      openHat: b('0000 0010 0000 0010'),
      clap: b('0000 1000 0000 1000'),
      tom: b('0001 0000 0000 0100'),
      rim: b('0000 0001 0010 0000'),
      perc: b('0100 0000 0100 0010'),
    },
    synthSteps: [
      'C3', null, null, 'D#3', null, null, 'G3', null,
      null, null, 'A#3', null, 'G3', null, 'F3', null,
    ],
  },
  {
    id: 'techno-pulse',
    name: 'Neon Techno Pulse',
    genre: 'Techno',
    bpm: 136,
    swing: 0,
    pattern: {
      kick: b('1000 1000 1000 1000'),
      snare: b('0000 0000 0000 0000'),
      closedHat: b('1111 1111 1111 1111'),
      openHat: b('0010 0010 0010 0010'),
      clap: b('0000 1000 0000 1000'),
      tom: b('0001 0000 0100 0010'),
      rim: b('0000 0010 0000 0010'),
      perc: b('1000 0100 0010 0001'),
    },
    synthSteps: [
      'C2', null, 'C3', null, 'C2', null, 'D#3', null,
      'C2', null, 'G2', null, 'C2', null, 'A#2', null,
    ],
  },
  {
    id: 'lofi-chill',
    name: 'Lo-Fi Kechasi',
    genre: 'Lo-Fi',
    bpm: 78,
    swing: 0.2,
    pattern: {
      kick: b('1000 0010 0010 0000'),
      snare: b('0000 1000 0000 1000'),
      closedHat: b('1010 1010 1011 1010'),
      openHat: b('0000 0000 0000 0000'),
      clap: b('0000 0000 0000 1000'),
      tom: b('0000 0000 0100 0000'),
      rim: b('0000 1001 0000 0000'),
      perc: b('0010 0000 0000 0100'),
    },
    synthSteps: [
      'F3', null, null, null, 'A3', null, null, null,
      'C4', null, null, null, 'E4', null, 'D4', null,
    ],
  },
];

export function createInitialProject(name = 'Neon Ritm #1'): BeatProject {
  const starter = RHYTHM_PRESETS[0];
  return {
    id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    bpm: starter.bpm,
    swing: starter.swing,
    pattern: {
      kick: [...starter.pattern.kick],
      snare: [...starter.pattern.snare],
      closedHat: [...starter.pattern.closedHat],
      openHat: [...starter.pattern.openHat],
      clap: [...starter.pattern.clap],
      tom: [...starter.pattern.tom],
      rim: [...starter.pattern.rim],
      perc: [...starter.pattern.perc],
    },
    synthSteps: [...starter.synthSteps],
    synthSettings: {
      presetId: 'neonLead',
      waveform: 'sawtooth',
      frequency: 2400,
      attack: 0.015,
      release: 0.28,
      gain: 0.72,
      noteDuration: 0.35,
      octave: 3,
    },
    mixer: createDefaultMixer(),
    masterVolume: 0.88,
    effects: {
      reverbMix: 0.22,
      delayMix: 0.14,
      delayTime: 0.28,
      delayFeedback: 0.32,
    },
    pianoSequence: [],
    updatedAt: new Date().toISOString(),
  };
}
