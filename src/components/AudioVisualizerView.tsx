import React, { useEffect, useRef, useState } from 'react';
import { Activity, BarChart3, Radio, Waves } from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import {
  createVisualizerBuffers,
  renderVisualizerFrame,
} from '../audio/visualizerRenderer';
import type { VisualizerMode } from '../types/studio';

interface AudioVisualizerViewProps {
  compact?: boolean;
  isPlaying: boolean;
  onUnlockAudio: () => Promise<void>;
}

const MODES: { id: VisualizerMode; label: string; icon: React.ReactNode }[] = [
  { id: 'all', label: 'To‘liq studiya', icon: <Radio className="w-4 h-4" /> },
  { id: 'bars', label: 'Chastota ustunlari', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'spectrum', label: 'Spektr analizatori', icon: <Activity className="w-4 h-4" /> },
  { id: 'waveform', label: 'To‘lqin shakli', icon: <Waves className="w-4 h-4" /> },
];

export const AudioVisualizerView: React.FC<AudioVisualizerViewProps> = ({
  compact = false,
  isPlaying,
  onUnlockAudio,
}) => {
  const [mode, setMode] = useState<VisualizerMode>('all');
  const [peakDb, setPeakDb] = useState<number>(-Infinity);
  const [isAudioReady, setIsAudioReady] = useState<boolean>(audioEngine.isInitialized());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buffersRef = useRef(createVisualizerBuffers(2048));
  const modeRef = useRef<VisualizerMode>(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(300, Math.floor(rect.width * dpr));
      canvas.height = Math.max(160, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    let rafId = 0;
    let frameCounter = 0;

    const loop = () => {
      const ctx = canvas.getContext('2d');
      const rect = container.getBoundingClientRect();
      if (ctx) {
        const analyser = audioEngine.getAnalyser();
        renderVisualizerFrame(
          ctx,
          rect.width,
          rect.height,
          analyser,
          buffersRef.current,
          modeRef.current
        );

        frameCounter++;
        if (frameCounter % 6 === 0) {
          setIsAudioReady(audioEngine.isInitialized());
          const meter = audioEngine.getMasterMeter();
          if (meter.peak > 0.0001) {
            setPeakDb(20 * Math.log10(meter.peak));
          } else {
            setPeakDb(-Infinity);
          }
        }
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <section className="rounded-2xl bg-[#0D101A] border border-white/8 p-4 sm:p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-white tracking-tight">
            Audio Visualizer
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Real vaqtda master audio signalining chastota va to‘lqin ko‘rsatkichi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#070910] border border-white/8">
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-violet-600 text-white shadow-sm shadow-violet-500/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                  }`}
                >
                  {m.icon}
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          <div className="px-3 py-2 rounded-xl bg-[#070910] border border-white/8 text-xs font-mono tabular-nums text-cyan-300 whitespace-nowrap">
            Peak: {Number.isFinite(peakDb) ? `${peakDb.toFixed(1)} dB` : '-∞ dB'}
          </div>
        </div>
      </div>

      <div
        ref={containerRef}
        className={`relative w-full overflow-hidden rounded-xl border border-white/10 bg-[#090B12] ${
          compact ? 'h-56 sm:h-64' : 'h-72 sm:h-96'
        }`}
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {!isAudioReady && !isPlaying && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#07080D]/60 backdrop-blur-[2px] p-4 text-center">
            <p className="text-sm text-slate-300 mb-3 max-w-md">
              Brauzer audio xavfsizligi sababli vizualizatorni ishga tushirish uchun avval
              tovushni yoqing yoki ritmni chaling.
            </p>
            <button
              type="button"
              onClick={() => void onUnlockAudio()}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-sm font-medium transition-transform active:scale-[0.98] cursor-pointer"
            >
              Audio tizimini faollashtirish
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>Chastota diapazoni: 20 Hz – 12 kHz</span>
        <span className="font-mono tabular-nums">FFT: 2048 namuna</span>
      </div>
    </section>
  );
};
