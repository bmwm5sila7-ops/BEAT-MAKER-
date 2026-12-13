import React from 'react';
import {
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Shuffle,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DRUM_INSTRUMENTS, RHYTHM_PRESETS } from '../data/presets';
import { SYNTH_STEP_NOTE_OPTIONS } from '../data/notes';
import type { SequencerStatus } from '../audio/sequencer';
import type { BeatProject, ChannelId, DrumId } from '../types/studio';

interface BeatSequencerViewProps {
  project: BeatProject;
  status: SequencerStatus;
  currentStep: number;
  selectedSynthNote: string;
  onSelectSynthNote: (note: string) => void;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onChangeBpm: (bpm: number) => void;
  onChangeSwing: (swing: number) => void;
  onChangeMasterVolume: (vol: number) => void;
  onToggleDrumStep: (drumId: DrumId, stepIdx: number) => void;
  onToggleSynthStep: (stepIdx: number) => void;
  onLoadPreset: (presetId: string) => void;
  onClearPattern: () => void;
  onRandomizeGroove: () => void;
  onToggleChannelMute: (channelId: ChannelId) => void;
  onTriggerDrum: (drumId: DrumId) => void;
  onSaveProject: () => void;
}

export const BeatSequencerView: React.FC<BeatSequencerViewProps> = ({
  project,
  status,
  currentStep,
  selectedSynthNote,
  onSelectSynthNote,
  onPlay,
  onPause,
  onStop,
  onChangeBpm,
  onChangeSwing,
  onChangeMasterVolume,
  onToggleDrumStep,
  onToggleSynthStep,
  onLoadPreset,
  onClearPattern,
  onRandomizeGroove,
  onToggleChannelMute,
  onTriggerDrum,
  onSaveProject,
}) => {
  return (
    <section className="rounded-2xl bg-[#0D101A] border border-white/8 p-4 sm:p-6">
      {/* Header & Transport Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-white/8">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
            16 Qadamli Beat Sequencer
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Web Audio API soati asosida aniq ritm ijrosi · Kataklarni bosib ritm yarating
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Play / Pause / Stop */}
          <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#070910] border border-white/10">
            <button
              type="button"
              onClick={onPlay}
              disabled={status === 'playing'}
              className={`min-h-[44px] px-4 rounded-lg inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                status === 'playing'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Play</span>
            </button>

            <button
              type="button"
              onClick={onPause}
              disabled={status !== 'playing'}
              className={`min-h-[44px] px-3.5 rounded-lg inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                status === 'paused'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-white/5 text-slate-200 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed'
              }`}
            >
              <Pause className="w-4 h-4" />
              <span>Pause</span>
            </button>

            <button
              type="button"
              onClick={onStop}
              className="min-h-[44px] px-3.5 rounded-lg inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap bg-white/5 text-slate-200 hover:bg-rose-500/20 hover:text-rose-200 transition-colors cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onSaveProject}
            className="min-h-[44px] px-4 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-slate-100 text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4 text-cyan-300" />
            <span>Saqlash</span>
          </button>
        </div>
      </div>

      {/* BPM, Swing, Master Volume & Presets Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 py-4 border-b border-white/8">
        {/* BPM */}
        <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Tezlik (BPM)</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-cyan-300">
              {project.bpm} BPM
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeBpm(Math.max(40, project.bpm - 1))}
              className="min-w-[36px] min-h-[36px] rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200 cursor-pointer"
              aria-label="BPM kamaytirish"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={40}
              max={200}
              step={1}
              value={project.bpm}
              onChange={(e) => onChangeBpm(Number(e.target.value))}
              className="studio-slider flex-1"
              aria-label="BPM tezligi"
            />
            <button
              type="button"
              onClick={() => onChangeBpm(Math.min(200, project.bpm + 1))}
              className="min-w-[36px] min-h-[36px] rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200 cursor-pointer"
              aria-label="BPM oshirish"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Swing */}
        <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Ritm tebranishi (Swing)</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-violet-300">
              {Math.round((project.swing / 0.4) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={0.4}
            step={0.02}
            value={project.swing}
            onChange={(e) => onChangeSwing(parseFloat(e.target.value))}
            className="studio-slider w-full mt-2"
            aria-label="Swing darajasi"
          />
        </div>

        {/* Master Volume */}
        <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-400">Master Ovoz</span>
            <span className="font-mono tabular-nums text-sm font-semibold text-blue-300">
              {Math.round(project.masterVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1.25}
            step={0.01}
            value={project.masterVolume}
            onChange={(e) => onChangeMasterVolume(parseFloat(e.target.value))}
            className="studio-slider w-full mt-2"
            aria-label="Master ovoz balandligi"
          />
        </div>

        {/* Ready Presets & Actions */}
        <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="preset-select" className="text-xs font-medium text-slate-400">
              Tayyor andoza
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onRandomizeGroove}
                title="Tasodifiy ritm yaratish"
                className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                <span>Generatsiya</span>
              </button>
              <button
                type="button"
                onClick={onClearPattern}
                title="Jadvalni tozalash"
                className="px-2 py-1 rounded-md bg-white/5 hover:bg-rose-500/20 text-[11px] text-slate-300 hover:text-rose-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Tozalash</span>
              </button>
            </div>
          </div>
          <select
            id="preset-select"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) {
                onLoadPreset(e.target.value);
                e.target.value = '';
              }
            }}
            className="w-full h-9 rounded-lg bg-[#121626] border border-white/10 px-2.5 text-xs text-slate-100 focus:outline-none focus:border-cyan-400 cursor-pointer"
          >
            <option value="" disabled>
              Ritm andozasini tanlang...
            </option>
            {RHYTHM_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name} ({preset.genre} · {preset.bpm} BPM)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 16-Step Matrix (horizontally scrollable on narrow screens) */}
      <div className="mt-5 overflow-x-auto studio-scroll pb-2">
        <div className="min-w-[820px]">
          {/* Step Numbers Header */}
          <div className="grid grid-cols-[175px_repeat(16,minmax(36px,1fr))] gap-1.5 mb-2 items-center">
            <div className="text-xs font-medium text-slate-400 px-2">Asbob / Qadam</div>
            {Array.from({ length: 16 }, (_, idx) => {
              const isCurrent = currentStep === idx;
              const isBeatStart = idx % 4 === 0;
              return (
                <div
                  key={idx}
                  className={`h-7 rounded-md flex items-center justify-center text-xs font-mono tabular-nums transition-colors ${
                    isCurrent
                      ? 'bg-cyan-400 text-[#07080D] font-bold shadow-sm shadow-cyan-400/40'
                      : isBeatStart
                        ? 'bg-white/8 text-slate-200 font-semibold'
                        : 'bg-white/3 text-slate-500'
                  }`}
                >
                  {idx + 1}
                </div>
              );
            })}
          </div>

          {/* 8 Drum Rows */}
          <div className="space-y-1.5">
            {DRUM_INSTRUMENTS.map((drum) => {
              const row = project.pattern[drum.id];
              const chState = project.mixer[drum.id];
              const isMuted = chState?.muted ?? false;

              return (
                <div
                  key={drum.id}
                  className="grid grid-cols-[175px_repeat(16,minmax(36px,1fr))] gap-1.5 items-center"
                >
                  {/* Instrument Label & Quick Mute/Preview */}
                  <div className="flex items-center justify-between gap-1.5 pr-2">
                    <button
                      type="button"
                      onClick={() => onTriggerDrum(drum.id)}
                      className="flex-1 min-h-[42px] px-2.5 rounded-lg bg-[#121626] hover:bg-[#191E33] border border-white/8 flex items-center gap-2 text-left transition-colors cursor-pointer"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: drum.accentHex }}
                      />
                      <span className="text-xs font-medium text-slate-100 truncate">
                        {drum.name}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleChannelMute(drum.id)}
                      title={isMuted ? 'Yoqish' : 'O‘chirish'}
                      className={`min-w-[34px] min-h-[42px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                        isMuted
                          ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                          : 'bg-white/4 border-white/8 text-slate-300 hover:text-cyan-300'
                      }`}
                    >
                      {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {/* 16 Step Buttons */}
                  {row.map((active, stepIdx) => {
                    const isCurrent = currentStep === stepIdx;
                    const groupShade = Math.floor(stepIdx / 4) % 2 === 1;

                    return (
                      <button
                        key={stepIdx}
                        type="button"
                        onClick={() => onToggleDrumStep(drum.id, stepIdx)}
                        aria-label={`${drum.name} qadam ${stepIdx + 1}`}
                        style={
                          active
                            ? {
                                backgroundColor: drum.accentHex,
                                boxShadow: isCurrent
                                  ? `0 0 16px ${drum.accentHex}`
                                  : `0 0 8px ${drum.accentHex}44`,
                              }
                            : undefined
                        }
                        className={`min-h-[42px] rounded-lg border transition-all duration-100 cursor-pointer ${
                          active
                            ? 'border-white/30'
                            : groupShade
                              ? 'bg-[#101422] border-white/8 hover:border-white/20'
                              : 'bg-[#0B0E18] border-white/6 hover:border-white/20'
                        } ${
                          isCurrent
                            ? 'ring-2 ring-cyan-300 ring-offset-1 ring-offset-[#0D101A]'
                            : ''
                        }`}
                      />
                    );
                  })}
                </div>
              );
            })}

            {/* Melodic Synth Step Row */}
            <div className="pt-2 mt-2 border-t border-white/8 grid grid-cols-[175px_repeat(16,minmax(36px,1fr))] gap-1.5 items-center">
              <div className="flex items-center justify-between gap-1.5 pr-2">
                <div className="flex-1 min-h-[42px] px-2.5 rounded-lg bg-[#121626] border border-cyan-500/25 flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-cyan-300 truncate">Synth Bas</span>
                  <select
                    value={selectedSynthNote}
                    onChange={(e) => onSelectSynthNote(e.target.value)}
                    aria-label="Synth qadam notasi"
                    className="bg-[#090C14] border border-white/10 rounded px-1 py-0.5 text-[11px] font-mono text-white cursor-pointer"
                  >
                    {SYNTH_STEP_NOTE_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleChannelMute('synth')}
                  title={project.mixer.synth?.muted ? 'Synth yoqish' : 'Synth o‘chirish'}
                  className={`min-w-[34px] min-h-[42px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                    project.mixer.synth?.muted
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      : 'bg-white/4 border-white/8 text-slate-300 hover:text-cyan-300'
                  }`}
                >
                  {project.mixer.synth?.muted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {project.synthSteps.map((noteVal, stepIdx) => {
                const isCurrent = currentStep === stepIdx;
                const active = Boolean(noteVal);

                return (
                  <button
                    key={stepIdx}
                    type="button"
                    onClick={() => onToggleSynthStep(stepIdx)}
                    aria-label={`Synth qadam ${stepIdx + 1}`}
                    className={`min-h-[42px] rounded-lg border text-[10px] font-mono font-semibold flex items-center justify-center transition-all cursor-pointer ${
                      active
                        ? 'bg-cyan-500/85 border-cyan-300 text-[#060911]'
                        : 'bg-[#0B0E18] border-white/8 text-slate-500 hover:border-cyan-400/40'
                    } ${
                      isCurrent
                        ? 'ring-2 ring-violet-400 ring-offset-1 ring-offset-[#0D101A]'
                        : ''
                    }`}
                  >
                    {noteVal ?? ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
