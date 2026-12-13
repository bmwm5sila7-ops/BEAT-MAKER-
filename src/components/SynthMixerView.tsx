import React, { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, Sliders, Volume2 } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { DRUM_INSTRUMENTS } from '../data/presets';
import type {
  BeatProject,
  ChannelId,
  EffectsState,
  SynthSettings,
  WaveformType,
} from '../types/studio';

interface SynthMixerViewProps {
  project: BeatProject;
  onUpdateSynth: (partial: Partial<SynthSettings>) => void;
  onChangeChannelVolume: (channelId: ChannelId, volume: number) => void;
  onToggleChannelMute: (channelId: ChannelId) => void;
  onToggleChannelSolo: (channelId: ChannelId) => void;
  onChangeMasterVolume: (vol: number) => void;
  onUpdateEffects: (partial: Partial<EffectsState>) => void;
}

const WAVEFORMS: { id: WaveformType; label: string }[] = [
  { id: 'sine', label: 'Sine' },
  { id: 'square', label: 'Square' },
  { id: 'sawtooth', label: 'Sawtooth' },
  { id: 'triangle', label: 'Triangle' },
];

const WaveformIcon: React.FC<{ type: WaveformType }> = ({ type }) => {
  if (type === 'sine') {
    return (
      <svg viewBox="0 0 32 16" className="w-7 h-4 stroke-current fill-none" strokeWidth="2">
        <path d="M2 8 C6 1, 12 1, 16 8 C20 15, 26 15, 30 8" />
      </svg>
    );
  }
  if (type === 'square') {
    return (
      <svg viewBox="0 0 32 16" className="w-7 h-4 stroke-current fill-none" strokeWidth="2">
        <path d="M2 12 L2 4 L16 4 L16 12 L30 12 L30 4" />
      </svg>
    );
  }
  if (type === 'sawtooth') {
    return (
      <svg viewBox="0 0 32 16" className="w-7 h-4 stroke-current fill-none" strokeWidth="2">
        <path d="M2 13 L16 3 L16 13 L30 3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 16" className="w-7 h-4 stroke-current fill-none" strokeWidth="2">
      <path d="M2 8 L9 2 L23 14 L30 8" />
    </svg>
  );
};

export const SynthMixerView: React.FC<SynthMixerViewProps> = ({
  project,
  onUpdateSynth,
  onChangeChannelVolume,
  onToggleChannelMute,
  onToggleChannelSolo,
  onChangeMasterVolume,
  onUpdateEffects,
}) => {
  const [channelLevels, setChannelLevels] = useState<Partial<Record<ChannelId, number>>>({});
  const [masterPeak, setMasterPeak] = useState(0);
  const [clipLatched, setClipLatched] = useState(false);

  const allChannels: { id: ChannelId; name: string; accent: string }[] = [
    ...DRUM_INSTRUMENTS.map((d) => ({ id: d.id as ChannelId, name: d.name, accent: d.accentHex })),
    { id: 'synth', name: 'Synthesizer', accent: '#22D3EE' },
  ];

  // Poll real-time Web Audio channel and master peak levels
  useEffect(() => {
    let rafId = 0;
    let tick = 0;
    const updateMeters = () => {
      tick++;
      if (tick % 3 === 0) {
        const levels: Partial<Record<ChannelId, number>> = {};
        for (const ch of allChannels) {
          levels[ch.id] = audioEngine.getChannelLevel(ch.id);
        }
        setChannelLevels(levels);

        const m = audioEngine.getMasterMeter();
        setMasterPeak(m.peak);
        if (m.clipping) {
          setClipLatched(true);
        }
      }
      rafId = window.requestAnimationFrame(updateMeters);
    };
    rafId = window.requestAnimationFrame(updateMeters);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const auditionSynth = () => {
    const freq = Math.max(110, Math.min(880, project.synthSettings.frequency * 0.12 + 130));
    void audioEngine.startSynthNote(
      'synth_audition',
      freq,
      project.synthSettings,
      Math.max(0.25, project.synthSettings.noteDuration)
    );
  };

  const masterDb =
    masterPeak > 0.0001 ? `${(20 * Math.log10(masterPeak)).toFixed(1)} dB` : '-∞ dB';

  return (
    <div className="space-y-6">
      {/* Synthesizer Panel */}
      <section className="rounded-2xl bg-[#0D101A] border border-white/8 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/8">
          <div>
            <h2 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
              Synthesizer
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              To‘lqin shakli, filtr chastotasi, attack/release va gain sozlamalari
            </p>
          </div>

          <button
            type="button"
            onClick={auditionSynth}
            className="min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>Tovushni sinash</span>
          </button>
        </div>

        {/* Waveforms */}
        <div className="mt-4">
          <div className="text-xs font-medium text-slate-400 mb-2">To‘lqin shakli (Waveform)</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {WAVEFORMS.map((wf) => {
              const active = project.synthSettings.waveform === wf.id;
              return (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => onUpdateSynth({ waveform: wf.id })}
                  className={`min-h-[48px] px-3 py-2.5 rounded-xl border flex items-center justify-center gap-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-violet-600/25 border-violet-400 text-cyan-200'
                      : 'bg-[#080A11] border-white/8 text-slate-300 hover:border-white/20'
                  }`}
                >
                  <WaveformIcon type={wf.id} />
                  <span>{wf.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Synth Parameters: Frequency, Attack, Release, Gain */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400">Frequency (Filtr)</span>
              <span className="font-mono tabular-nums text-xs font-semibold text-cyan-300">
                {Math.round(project.synthSettings.frequency)} Hz
              </span>
            </div>
            <input
              type="range"
              min={150}
              max={10000}
              step={10}
              value={project.synthSettings.frequency}
              onChange={(e) => onUpdateSynth({ frequency: Number(e.target.value) })}
              className="studio-slider w-full"
              aria-label="Frequency"
            />
          </div>

          <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400">Attack</span>
              <span className="font-mono tabular-nums text-xs font-semibold text-violet-300">
                {Math.round(project.synthSettings.attack * 1000)} ms
              </span>
            </div>
            <input
              type="range"
              min={0.005}
              max={0.8}
              step={0.005}
              value={project.synthSettings.attack}
              onChange={(e) => onUpdateSynth({ attack: parseFloat(e.target.value) })}
              className="studio-slider w-full"
              aria-label="Attack"
            />
          </div>

          <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400">Release</span>
              <span className="font-mono tabular-nums text-xs font-semibold text-blue-300">
                {project.synthSettings.release.toFixed(2)} s
              </span>
            </div>
            <input
              type="range"
              min={0.04}
              max={2.0}
              step={0.02}
              value={project.synthSettings.release}
              onChange={(e) => onUpdateSynth({ release: parseFloat(e.target.value) })}
              className="studio-slider w-full"
              aria-label="Release"
            />
          </div>

          <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400">Gain</span>
              <span className="font-mono tabular-nums text-xs font-semibold text-emerald-300">
                {Math.round(project.synthSettings.gain * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.01}
              value={project.synthSettings.gain}
              onChange={(e) => onUpdateSynth({ gain: parseFloat(e.target.value) })}
              className="studio-slider w-full"
              aria-label="Synth Gain"
            />
          </div>
        </div>
      </section>

      {/* Mixer & Effects Rack */}
      <section className="rounded-2xl bg-[#0D101A] border border-white/8 p-4 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/8">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-cyan-300" />
            <div>
              <h2 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
                Mixer va Audio Effektlar
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                Har bir kanal uchun ovoz, Mute/Solo, Reverb, Delay va Master nazorati
              </p>
            </div>
          </div>

          {/* Master Clipping Indicator & Peak dB */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3 py-2 rounded-xl bg-[#080A11] border border-white/10 text-xs font-mono tabular-nums text-slate-200">
              Master Peak: <span className="text-cyan-300">{masterDb}</span>
            </div>

            <button
              type="button"
              onClick={() => setClipLatched(false)}
              title="Clipping indikatorini tozalash"
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-mono font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                clipLatched
                  ? 'bg-rose-600/25 border-rose-500 text-rose-200 shadow-[0_0_14px_rgba(244,63,94,0.4)]'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              }`}
            >
              {clipLatched ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span>CLIPPING! (Tozalash)</span>
                  <RotateCcw className="w-3.5 h-3.5" />
                </>
              ) : (
                <span>SIGNAL: NORMAL (0 dBFS ostida)</span>
              )}
            </button>
          </div>
        </div>

        {/* Reverb & Delay Effects Strip */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-white/8">
          <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-300">Reverb (Akustik aks-sado)</span>
              <span className="font-mono tabular-nums text-xs text-violet-300">
                {Math.round(project.effects.reverbMix * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={project.effects.reverbMix}
              onChange={(e) => onUpdateEffects({ reverbMix: parseFloat(e.target.value) })}
              className="studio-slider w-full"
              aria-label="Reverb darajasi"
            />
          </div>

          <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-300">Delay (Kechikish effekti)</span>
              <span className="font-mono tabular-nums text-xs text-cyan-300">
                {Math.round(project.effects.delayMix * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={project.effects.delayMix}
              onChange={(e) => onUpdateEffects({ delayMix: parseFloat(e.target.value) })}
              className="studio-slider w-full"
              aria-label="Delay darajasi"
            />
          </div>

          <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-300">Delay vaqti</span>
              <span className="font-mono tabular-nums text-xs text-blue-300">
                {Math.round(project.effects.delayTime * 1000)} ms
              </span>
            </div>
            <input
              type="range"
              min={0.08}
              max={0.65}
              step={0.01}
              value={project.effects.delayTime}
              onChange={(e) => onUpdateEffects({ delayTime: parseFloat(e.target.value) })}
              className="studio-slider w-full"
              aria-label="Delay vaqti"
            />
          </div>

          <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-300">Delay Feedback</span>
              <span className="font-mono tabular-nums text-xs text-purple-300">
                {Math.round(project.effects.delayFeedback * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.72}
              step={0.01}
              value={project.effects.delayFeedback}
              onChange={(e) => onUpdateEffects({ delayFeedback: parseFloat(e.target.value) })}
              className="studio-slider w-full"
              aria-label="Delay feedback"
            />
          </div>
        </div>

        {/* Channel Strips Grid */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-10 gap-3">
          {allChannels.map((ch) => {
            const state = project.mixer[ch.id];
            const level = Math.min(1, channelLevels[ch.id] ?? 0);

            return (
              <div
                key={ch.id}
                className="rounded-xl bg-[#080A11] border border-white/8 p-3 flex flex-col justify-between gap-3"
              >
                <div className="text-center">
                  <div
                    className="w-2.5 h-2.5 rounded-full mx-auto mb-1.5"
                    style={{ backgroundColor: ch.accent }}
                  />
                  <div className="text-xs font-semibold text-white truncate">{ch.name}</div>
                </div>

                {/* Live Meter Bar */}
                <div className="h-20 w-3 mx-auto rounded-full bg-[#141827] overflow-hidden flex flex-col justify-end border border-white/5">
                  <div
                    className="w-full rounded-full transition-[height] duration-75"
                    style={{
                      height: `${Math.round(level * 100)}%`,
                      background:
                        level > 0.9
                          ? '#F43F5E'
                          : `linear-gradient(to top, ${ch.accent}, #22D3EE)`,
                    }}
                  />
                </div>

                <div>
                  <div className="text-center font-mono tabular-nums text-[11px] text-slate-300 mb-1.5">
                    {Math.round(state.volume * 100)}%
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.25}
                    step={0.01}
                    value={state.volume}
                    onChange={(e) =>
                      onChangeChannelVolume(ch.id, parseFloat(e.target.value))
                    }
                    className="studio-slider w-full"
                    aria-label={`${ch.name} kanal ovozi`}
                  />
                </div>

                {/* Mute & Solo Buttons */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleChannelMute(ch.id)}
                    className={`min-h-[36px] rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
                      state.muted
                        ? 'bg-rose-500/25 border-rose-500 text-rose-200'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                    }`}
                    aria-label={`${ch.name} Mute`}
                  >
                    M
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleChannelSolo(ch.id)}
                    className={`min-h-[36px] rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
                      state.solo
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                    }`}
                    aria-label={`${ch.name} Solo`}
                  >
                    S
                  </button>
                </div>
              </div>
            );
          })}

          {/* Master Channel Strip */}
          <div className="rounded-xl bg-[#121628] border border-cyan-400/35 p-3 flex flex-col justify-between gap-3">
            <div className="text-center">
              <div className="w-2.5 h-2.5 rounded-full mx-auto mb-1.5 bg-cyan-400" />
              <div className="text-xs font-bold text-cyan-300">MASTER</div>
            </div>

            <div className="h-20 w-4 mx-auto rounded-full bg-[#070910] overflow-hidden flex flex-col justify-end border border-white/10">
              <div
                className="w-full rounded-full transition-[height] duration-75"
                style={{
                  height: `${Math.min(100, Math.round(masterPeak * 100))}%`,
                  background:
                    masterPeak >= 0.985
                      ? '#F43F5E'
                      : 'linear-gradient(to top, #3B82F6, #8B5CF6, #22D3EE)',
                }}
              />
            </div>

            <div>
              <div className="text-center font-mono tabular-nums text-[11px] font-semibold text-cyan-200 mb-1.5">
                {Math.round(project.masterVolume * 100)}%
              </div>
              <input
                type="range"
                min={0}
                max={1.25}
                step={0.01}
                value={project.masterVolume}
                onChange={(e) => onChangeMasterVolume(parseFloat(e.target.value))}
                className="studio-slider w-full"
                aria-label="Master ovoz"
              />
            </div>

            <div className="min-h-[36px] rounded-lg bg-[#080A11] border border-white/10 flex items-center justify-center text-[10px] font-mono text-slate-400">
              OUT L/R
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
