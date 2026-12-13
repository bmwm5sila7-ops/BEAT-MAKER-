export interface PianoKeyDef {
  note: string;
  label: string;
  freq: number;
  isBlack: boolean;
  keyHint?: string;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function noteNameToFreq(noteName: string): number {
  const match = /^([A-G]#?)(\d)$/.exec(noteName.trim());
  if (!match) return 0;
  const [, pitch, octStr] = match;
  const octave = Number(octStr);
  const index = NOTE_NAMES.indexOf(pitch as (typeof NOTE_NAMES)[number]);
  if (index === -1) return 0;
  const midi = (octave + 1) * 12 + index;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const KEYBOARD_HINTS_2_OCTAVES = [
  'A', 'W', 'S', 'E', 'D', 'F', 'T', 'G', 'Y', 'H', 'U', 'J',
  'K', 'O', 'L', 'P', ';', "'", ']', 'Z', 'X', 'C', 'V', 'B',
  'N',
];

/**
 * Generates 2 full octaves + top tonic (25 keys total) starting at baseOctave (e.g., C3 -> C5).
 */
export function buildTwoOctaveKeyboard(baseOctave = 3): PianoKeyDef[] {
  const keys: PianoKeyDef[] = [];
  let idx = 0;

  for (let octOffset = 0; octOffset < 2; octOffset++) {
    const oct = baseOctave + octOffset;
    for (const pitch of NOTE_NAMES) {
      const note = `${pitch}${oct}`;
      keys.push({
        note,
        label: note,
        freq: noteNameToFreq(note),
        isBlack: pitch.includes('#'),
        keyHint: KEYBOARD_HINTS_2_OCTAVES[idx],
      });
      idx++;
    }
  }

  // Top tonic C(baseOctave + 2) for completing the second octave scale
  const topNote = `C${baseOctave + 2}`;
  keys.push({
    note: topNote,
    label: topNote,
    freq: noteNameToFreq(topNote),
    isBlack: false,
    keyHint: KEYBOARD_HINTS_2_OCTAVES[idx],
  });

  return keys;
}

export const SYNTH_STEP_NOTE_OPTIONS: string[] = [
  'C2', 'D2', 'E2', 'F2', 'G2', 'A2', 'B2',
  'C3', 'D3', 'D#3', 'E3', 'F3', 'G3', 'G#3', 'A3', 'A#3', 'B3',
  'C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'C5',
];
