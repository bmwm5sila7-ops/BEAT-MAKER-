import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { DRUM_INSTRUMENTS } from '../data/presets';
import type { ChannelId, DrumId, MixerChannelState } from '../types/studio';

interface DrumMachineViewProps {
  mixer: Record<ChannelId, MixerChannelState>;
  activeFlashes: Partial<Record<DrumId, number>>;
  onTriggerDrum: (drumId: DrumId) => void;
  onChangeChannelVolume: (channelId: ChannelId, volume: number) => void;
  onToggleChannelMute: (channelId: ChannelId) => void;
}

export const DrumMachineView: React.FC<DrumMachineViewProps> = ({
  mixer,
  activeFlashes,
  onTriggerDrum,
  onChangeChannelVolume,
  onToggleChannelMute,
}) => {
  const [localHits, setLocalHits] = useState<Partial<Record<DrumId, number>>>({});

  const firePad = (drumId: DrumId) => {
    setLocalHits((prev) => ({ ...prev, [drumId]: Date.now() }));
    onTriggerDrum(drumId);
  };

  // Keyboard shortcuts 1-8 for quick triggering
  useEffect(() => {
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
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < DRUM_INSTRUMENTS.length) {
        firePad(DRUM_INSTRUMENTS[idx].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Clear local visual flashes smoothly
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setLocalHits((prev) => {
        let changed = false;
        const next: Partial<Record<DrumId, number>> = {};
        for (const [k, ts] of Object.entries(prev)) {
          if (ts && now - ts < 160) {
            next[k as DrumId] = ts;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 60);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="rounded-2xl bg-[#0D101A] border border-white/8 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
            Drum Machine
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Padlarni bosing yoki klaviaturadagi <span className="font-mono text-cyan-300">1–8</span> tugmalaridan foydalaning
          </p>
        </div>
        <div className="text-xs text-slate-400 font-mono">
          8 ta sintezlangan baraban kanali
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-4">
        {DRUM_INSTRUMENTS.map((drum) => {
          const chState = mixer[drum.id];
          const isMuted = chState?.muted ?? false;
          const volume = chState?.volume ?? 0.8;
          const seqFlash = activeFlashes[drum.id] ?? 0;
          const localFlash = localHits[drum.id] ?? 0;
          const isLit = Date.now() - Math.max(seqFlash, localFlash) < 150;

          return (
            <div
              key={drum.id}
              className={`flex flex-col rounded-xl border p-3 transition-colors ${
                isMuted
                  ? 'bg-[#090B12] border-white/5 opacity-70'
                  : 'bg-[#121626] border-white/10'
              }`}
            >
              {/* Tactile Pad Trigger Surface */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  firePad(drum.id);
                }}
                style={{
                  borderColor: isLit ? drum.accentHex : 'rgba(255,255,255,0.1)',
                  boxShadow: isLit
                    ? `0 0 22px ${drum.accentHex}55, inset 0 0 18px ${drum.accentHex}30`
                    : 'none',
                }}
                className={`relative w-full min-h-[104px] sm:min-h-[118px] rounded-xl border bg-[#0A0C15] p-3.5 flex flex-col justify-between text-left select-none touch-manipulation transition-transform duration-100 active:scale-[0.96] cursor-pointer ${
                  isLit ? 'scale-[0.98]' : ''
                }`}
              >
                <div className="flex items-center justify-between w-full gap-2">
                  <span
                    className="text-xs font-mono font-semibold tracking-wider"
                    style={{ color: drum.accentHex }}
                  >
                    {drum.shortName}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400 px-1.5 py-0.5 rounded bg-white/5 border border-white/8">
                    {drum.keyHint}
                  </span>
                </div>

                <div>
                  <div className="text-base font-semibold text-white leading-tight">
                    {drum.name}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                    {drum.description}
                  </div>
                </div>

                {/* LED trigger bar */}
                <div
                  className="h-1 w-full rounded-full transition-opacity duration-100"
                  style={{
                    backgroundColor: drum.accentHex,
                    opacity: isLit ? 1 : 0.22,
                  }}
                />
              </button>

              {/* Pad Controls: Enable/Mute + Volume */}
              <div className="mt-3 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onToggleChannelMute(drum.id)}
                  aria-label={isMuted ? `${drum.name} yoqish` : `${drum.name} o‘chirish`}
                  title={isMuted ? 'Tovushni yoqish' : 'Tovushni o‘chirish'}
                  className={`min-h-[40px] min-w-[40px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                    isMuted
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                      : 'bg-white/5 border-white/10 text-cyan-300 hover:bg-white/10'
                  }`}
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                    <span>Ovoz</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {Math.round(volume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.2}
                    step={0.01}
                    value={volume}
                    onChange={(e) =>
                      onChangeChannelVolume(drum.id, parseFloat(e.target.value))
                    }
                    className="studio-slider w-full"
                    aria-label={`${drum.name} ovoz balandligi`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
