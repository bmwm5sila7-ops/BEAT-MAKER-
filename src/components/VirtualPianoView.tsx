import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Circle, Play, Sparkles, Square, Trash2 } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { buildTwoOctaveKeyboard, type PianoKeyDef } from '../data/notes';
import { SYNTH_PRESETS } from '../data/presets';
import type { PianoSequenceNote, SynthPresetId, SynthSettings } from '../types/studio';

interface VirtualPianoViewProps {
  synthSettings: SynthSettings;
  pianoSequence: PianoSequenceNote[];
  onUpdateSynth: (partial: Partial<SynthSettings>) => void;
  onSelectPreset: (presetId: SynthPresetId) => void;
  onUpdateSequence: (seq: PianoSequenceNote[]) => void;
}

export const VirtualPianoView: React.FC<VirtualPianoViewProps> = ({
  synthSettings,
  pianoSequence,
  onUpdateSynth,
  onSelectPreset,
  onUpdateSequence,
}) => {
  const keys = useMemo(
    () => buildTwoOctaveKeyboard(synthSettings.octave),
    [synthSettings.octave]
  );

  const whiteKeys = useMemo(() => keys.filter((k) => !k.isBlack), [keys]);
  const [pressedNotes, setPressedNotes] = useState<Set<string>>(new Set());
  const [isRecording, setIsRecording] = useState(false);
  const [isPlayingSeq, setIsPlayingSeq] = useState(false);
  const [activeSeqIndex, setActiveSeqIndex] = useState<number>(-1);

  const recordStartRef = useRef<number>(0);
  const seqTimersRef = useRef<number[]>([]);
  const settingsRef = useRef(synthSettings);
  settingsRef.current = synthSettings;

  const isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;

  const seqRef = useRef(pianoSequence);
  seqRef.current = pianoSequence;

  const pressKey = async (keyDef: PianoKeyDef, autoTimed = false) => {
    setPressedNotes((prev) => {
      const next = new Set(prev);
      next.add(keyDef.note);
      return next;
    });

    if (autoTimed) {
      await audioEngine.startSynthNote(
        `piano_${keyDef.note}`,
        keyDef.freq,
        settingsRef.current,
        settingsRef.current.noteDuration
      );
    } else {
      await audioEngine.startSynthNote(`piano_${keyDef.note}`, keyDef.freq, settingsRef.current);
    }

    if (isRecordingRef.current) {
      const now = performance.now();
      if (recordStartRef.current === 0) {
        recordStartRef.current = now;
      }
      const offsetSec = Number(((now - recordStartRef.current) / 1000).toFixed(3));
      const newNote: PianoSequenceNote = {
        id: `pn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        note: keyDef.note,
        freq: keyDef.freq,
        offsetSec,
        durationSec: settingsRef.current.noteDuration,
      };
      onUpdateSequence([...seqRef.current, newNote]);
    }
  };

  const releaseKey = (note: string) => {
    setPressedNotes((prev) => {
      if (!prev.has(note)) return prev;
      const next = new Set(prev);
      next.delete(note);
      return next;
    });
    audioEngine.stopSynthNote(`piano_${note}`);
  };

  // Computer keyboard mapping
  useEffect(() => {
    const map = new Map<string, PianoKeyDef>();
    keys.forEach((k) => {
      if (k.keyHint) map.set(k.keyHint.toLowerCase(), k);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.repeat) return;
      const keyDef = map.get(e.key.toLowerCase());
      if (keyDef) {
        void pressKey(keyDef, false);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const keyDef = map.get(e.key.toLowerCase());
      if (keyDef) {
        releaseKey(keyDef.note);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [keys]);

  const stopSequentialPlayback = () => {
    seqTimersRef.current.forEach((id) => window.clearTimeout(id));
    seqTimersRef.current = [];
    setIsPlayingSeq(false);
    setActiveSeqIndex(-1);
    setPressedNotes(new Set());
  };

  useEffect(() => {
    return () => stopSequentialPlayback();
  }, []);

  const toggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
    } else {
      recordStartRef.current = 0;
      onUpdateSequence([]);
      setIsRecording(true);
    }
  };

  const loadSampleMelody = () => {
    stopSequentialPlayback();
    const step = 0.28;
    const baseKeys = ['C', 'E', 'G', 'B', 'C', 'G', 'E', 'D'];
    const octs = [0, 0, 0, 0, 1, 0, 0, 0];
    const generated: PianoSequenceNote[] = baseKeys
      .map((pitch, idx) => {
        const targetNote = `${pitch}${synthSettings.octave + octs[idx]}`;
        const found = keys.find((k) => k.note === targetNote);
        if (!found) return null;
        return {
          id: `sample_${idx}_${Date.now()}`,
          note: found.note,
          freq: found.freq,
          offsetSec: Number((idx * step).toFixed(3)),
          durationSec: Math.min(0.45, synthSettings.noteDuration),
        };
      })
      .filter((x): x is PianoSequenceNote => x !== null);
    onUpdateSequence(generated);
  };

  const playSequentialNotes = async () => {
    if (pianoSequence.length === 0) return;
    stopSequentialPlayback();
    const ctx = await audioEngine.ensureContext();
    setIsPlayingSeq(true);

    const sorted = [...pianoSequence].sort((a, b) => a.offsetSec - b.offsetSec);
    const startAt = ctx.currentTime + 0.05;

    sorted.forEach((item, idx) => {
      audioEngine.scheduleSynthNoteAt(
        item.freq,
        settingsRef.current,
        startAt + item.offsetSec,
        item.durationSec || settingsRef.current.noteDuration
      );

      const tStart = window.setTimeout(() => {
        setActiveSeqIndex(idx);
        setPressedNotes((prev) => new Set(prev).add(item.note));
      }, item.offsetSec * 1000 + 30);

      const tEnd = window.setTimeout(() => {
        setPressedNotes((prev) => {
          const next = new Set(prev);
          next.delete(item.note);
          return next;
        });
      }, (item.offsetSec + Math.min(0.35, item.durationSec)) * 1000 + 30);

      seqTimersRef.current.push(tStart, tEnd);
    });

    const last = sorted[sorted.length - 1];
    const totalMs = (last.offsetSec + last.durationSec) * 1000 + 120;
    const finishTimer = window.setTimeout(() => {
      stopSequentialPlayback();
    }, totalMs);
    seqTimersRef.current.push(finishTimer);
  };

  // Compute black key left percentage relative to white keys
  const whiteCount = whiteKeys.length;
  const blackKeyPositions = useMemo(() => {
    const positions: { key: PianoKeyDef; leftPercent: number }[] = [];
    let whiteIdx = 0;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (!k.isBlack) {
        whiteIdx++;
      } else {
        const leftPercent = ((whiteIdx - 0.34) / whiteCount) * 100;
        positions.push({ key: k, leftPercent });
      }
    }
    return positions;
  }, [keys, whiteCount]);

  return (
    <section className="rounded-2xl bg-[#0D101A] border border-white/8 p-4 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/8">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
            Virtual Piano (2 Oktava)
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Sichqoncha, sensorli ekran yoki klaviatura (<span className="font-mono text-cyan-300">A–K</span>) bilan chaling
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Octave Selector */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#070910] border border-white/10">
            {[2, 3, 4].map((oct) => (
              <button
                key={oct}
                type="button"
                onClick={() => onUpdateSynth({ octave: oct })}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
                  synthSettings.octave === oct
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                C{oct}–C{oct + 2}
              </button>
            ))}
          </div>

          {/* Synth Sound Selector */}
          <select
            value={synthSettings.presetId}
            onChange={(e) => onSelectPreset(e.target.value as SynthPresetId)}
            aria-label="Sintezator tovushi"
            className="h-10 rounded-xl bg-[#070910] border border-white/10 px-3 text-xs font-medium text-slate-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
          >
            {Object.entries(SYNTH_PRESETS).map(([id, preset]) => (
              <option key={id} value={id}>
                {preset.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Piano Controls: Note Duration & Volume */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-b border-white/8">
        <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Nota davomiyligi</span>
            <span className="font-mono tabular-nums text-xs font-semibold text-cyan-300">
              {synthSettings.noteDuration.toFixed(2)} s
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.8}
            step={0.05}
            value={synthSettings.noteDuration}
            onChange={(e) => onUpdateSynth({ noteDuration: parseFloat(e.target.value) })}
            className="studio-slider w-full"
            aria-label="Nota davomiyligi"
          />
        </div>

        <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Piano / Synth ovoz balandligi</span>
            <span className="font-mono tabular-nums text-xs font-semibold text-violet-300">
              {Math.round(synthSettings.gain * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.01}
            value={synthSettings.gain}
            onChange={(e) => onUpdateSynth({ gain: parseFloat(e.target.value) })}
            className="studio-slider w-full"
            aria-label="Sintezator ovoz balandligi"
          />
        </div>
      </div>

      {/* 2-Octave Keyboard Surface */}
      <div className="mt-5 overflow-x-auto studio-scroll pb-2">
        <div className="relative min-w-[660px] h-56 sm:h-64 select-none rounded-xl bg-[#070910] p-2 border border-white/10">
          {/* White Keys */}
          <div
            className="grid gap-1 h-full"
            style={{ gridTemplateColumns: `repeat(${whiteKeys.length}, minmax(0, 1fr))` }}
          >
            {whiteKeys.map((wk) => {
              const isDown = pressedNotes.has(wk.note);
              return (
                <button
                  key={wk.note}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    void pressKey(wk, false);
                  }}
                  onPointerUp={() => releaseKey(wk.note)}
                  onPointerLeave={() => releaseKey(wk.note)}
                  onPointerCancel={() => releaseKey(wk.note)}
                  style={{ touchAction: 'none' }}
                  className={`relative h-full rounded-b-lg border flex flex-col justify-end items-center pb-2.5 transition-all duration-75 cursor-pointer ${
                    isDown
                      ? 'bg-gradient-to-b from-cyan-100 to-cyan-300 border-cyan-400 translate-y-[2px] shadow-[0_0_18px_rgba(34,211,238,0.45)]'
                      : 'bg-gradient-to-b from-slate-100 to-slate-200 hover:from-white hover:to-slate-100 border-slate-300'
                  }`}
                >
                  <span className="text-[11px] font-mono font-semibold text-slate-800">
                    {wk.note}
                  </span>
                  {wk.keyHint && (
                    <span className="mt-0.5 text-[10px] font-mono text-slate-500">
                      {wk.keyHint}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Black Keys Overlay */}
          <div className="pointer-events-none absolute inset-x-2 top-2 h-[60%]">
            {blackKeyPositions.map(({ key: bk, leftPercent }) => {
              const isDown = pressedNotes.has(bk.note);
              return (
                <button
                  key={bk.note}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    void pressKey(bk, false);
                  }}
                  onPointerUp={() => releaseKey(bk.note)}
                  onPointerLeave={() => releaseKey(bk.note)}
                  onPointerCancel={() => releaseKey(bk.note)}
                  style={{
                    left: `${leftPercent}%`,
                    width: `${(0.66 / whiteCount) * 100}%`,
                    touchAction: 'none',
                  }}
                  className={`pointer-events-auto absolute top-0 h-full rounded-b-lg border flex flex-col justify-end items-center pb-2 transition-all duration-75 cursor-pointer ${
                    isDown
                      ? 'bg-gradient-to-b from-violet-500 to-violet-700 border-cyan-300 translate-y-[2px] shadow-[0_0_16px_rgba(139,92,246,0.7)]'
                      : 'bg-gradient-to-b from-[#1A1E2E] to-[#0A0C14] hover:from-[#242A40] border-slate-700 shadow-lg'
                  }`}
                >
                  <span className="text-[9px] font-mono text-slate-300">{bk.note}</span>
                  {bk.keyHint && (
                    <span className="text-[9px] font-mono text-cyan-300/80">
                      {bk.keyHint}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sequential Note Playback & Recording Strip */}
      <div className="mt-5 rounded-xl bg-[#080A11] border border-white/8 p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Notalarni ketma-ket chalish (Melodiya ketma-ketligi)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Klavishlarni yozib oling yoki tayyor arpejjioni yuklab, ketma-ket ijro eting
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleRecording}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                isRecording
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                  : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Circle
                className={`w-3.5 h-3.5 ${
                  isRecording ? 'fill-rose-400 text-rose-400' : 'text-rose-400'
                }`}
              />
              <span>{isRecording ? 'Yozishni tugatish' : 'Yozib olish'}</span>
            </button>

            <button
              type="button"
              onClick={loadSampleMelody}
              className="min-h-[40px] px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-violet-300" />
              <span>Namuna kuy</span>
            </button>

            {isPlayingSeq ? (
              <button
                type="button"
                onClick={stopSequentialPlayback}
                className="min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>To‘xtatish</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void playSequentialNotes()}
                disabled={pianoSequence.length === 0}
                className="min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Ketma-ket ijro ({pianoSequence.length})</span>
              </button>
            )}

            {pianoSequence.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  stopSequentialPlayback();
                  onUpdateSequence([]);
                }}
                aria-label="Melodiyani tozalash"
                className="min-h-[40px] min-w-[40px] rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 text-slate-300 hover:text-rose-200 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Recorded Notes Sequence Strip */}
        {pianoSequence.length === 0 ? (
          <div className="mt-3 text-xs text-slate-500 py-2">
            {isRecording
              ? 'Yozish faol: piano klavishlarini bosing...'
              : 'Hozircha ketma-ket notalar yo‘q. “Yozib olish” yoki “Namuna kuy” tugmasini bosing.'}
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {pianoSequence.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  const found = keys.find((k) => k.note === item.note);
                  if (found) void pressKey(found, true);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                  activeSeqIndex === idx
                    ? 'bg-cyan-400 text-[#07080D] border-cyan-300 font-bold'
                    : 'bg-[#121626] text-slate-200 border-white/10 hover:border-cyan-400/50'
                }`}
              >
                {item.note}{' '}
                <span className="text-[10px] opacity-70">{item.offsetSec.toFixed(1)}s</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
