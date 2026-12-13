import React from 'react';
import {
  Activity,
  Disc3,
  FolderKanban,
  Grid3X3,
  Piano,
  Play,
  Sliders,
  Square,
} from 'lucide-react';
import { AudioVisualizerView } from './AudioVisualizerView';
import type { SequencerStatus } from '../audio/sequencer';
import type { BeatProject, BrowserCapabilities, StudioTab } from '../types/studio';

interface HomeViewProps {
  project: BeatProject;
  status: SequencerStatus;
  capabilities: BrowserCapabilities;
  savedCount: number;
  onNavigate: (tab: StudioTab) => void;
  onPlay: () => void;
  onStop: () => void;
  onUnlockAudio: () => Promise<void>;
}

export const HomeView: React.FC<HomeViewProps> = ({
  project,
  status,
  capabilities,
  savedCount,
  onNavigate,
  onPlay,
  onStop,
  onUnlockAudio,
}) => {
  const activeStepCount = Object.values(project.pattern).reduce(
    (sum, row) => sum + row.filter(Boolean).length,
    0
  );

  const quickTools: {
    tab: StudioTab;
    title: string;
    desc: string;
    icon: React.ReactNode;
    accent: string;
  }[] = [
    {
      tab: 'drums',
      title: 'Drum Machine',
      desc: '8 ta sintezlangan ritm padi va alohida ovoz boshqaruvi',
      icon: <Disc3 className="w-5 h-5" />,
      accent: 'text-violet-300',
    },
    {
      tab: 'sequencer',
      title: 'Beat Sequencer',
      desc: '16 qadamli ritm jadvali, tayyor andozalar va 40–200 BPM',
      icon: <Grid3X3 className="w-5 h-5" />,
      accent: 'text-cyan-300',
    },
    {
      tab: 'piano',
      title: 'Virtual Piano',
      desc: '2 oktavali klaviatura va notalarni ketma-ket chalish',
      icon: <Piano className="w-5 h-5" />,
      accent: 'text-blue-300',
    },
    {
      tab: 'synthMixer',
      title: 'Synthesizer & Mixer',
      desc: '4 to‘lqin shakli, Mute/Solo, Reverb/Delay va Clipping nazorati',
      icon: <Sliders className="w-5 h-5" />,
      accent: 'text-purple-300',
    },
    {
      tab: 'visualizer',
      title: 'Audio Visualizer',
      desc: 'Spektr analizatori, to‘lqin shakli va chastota ustunlari',
      icon: <Activity className="w-5 h-5" />,
      accent: 'text-emerald-300',
    },
    {
      tab: 'projects',
      title: 'Loyihalarim & WAV',
      desc: 'Saqlash, JSON eksport/import va WAV audio fayl yuklab olish',
      icon: <FolderKanban className="w-5 h-5" />,
      accent: 'text-amber-300',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Studio Banner */}
      <section className="rounded-2xl bg-[#0D101A] border border-white/10 p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-2">
              <span>Brauzer Audio Studiyasi</span>
              <span aria-hidden="true">·</span>
              <span>Server talab qilmaydi</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-cyan-300">{project.bpm} BPM</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
              O‘z musiqangiz va ritmlaringizni to‘g‘ridan-to‘g‘ri brauzerda yarating
            </h1>

            <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
              Drum Machine padlari, 16 qadamli Web Audio sekvenser, 2 oktavali virtual piano,
              reverb/delay mikseri va real WAV eksport bitta studiyada jamlangan.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {status === 'playing' ? (
                <button
                  type="button"
                  onClick={onStop}
                  className="min-h-[46px] px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" />
                  <span>Ritmni to‘xtatish</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPlay}
                  className="min-h-[46px] px-5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-violet-600/25 transition-transform active:scale-[0.98] cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Joriy ritmni chalish</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigate('sequencer')}
                className="min-h-[46px] px-5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-slate-100 text-sm font-medium transition-colors cursor-pointer"
              >
                Beat Sequencer-ga o‘tish
              </button>
            </div>
          </div>

          {/* Active Project Summary Grid */}
          <div className="grid grid-cols-2 gap-3 shrink-0 lg:w-72">
            <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
              <div className="text-xs text-slate-400">Faol loyiha</div>
              <div className="text-sm font-semibold text-white mt-1 truncate">
                {project.name}
              </div>
            </div>
            <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
              <div className="text-xs text-slate-400">Faol qadamlar</div>
              <div className="text-lg font-mono font-bold tabular-nums text-cyan-300 mt-0.5">
                {activeStepCount}
              </div>
            </div>
            <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
              <div className="text-xs text-slate-400">Saqlangan loyihalar</div>
              <div className="text-lg font-mono font-bold tabular-nums text-violet-300 mt-0.5">
                {savedCount}
              </div>
            </div>
            <div className="rounded-xl bg-[#080A11] border border-white/8 p-3.5">
              <div className="text-xs text-slate-400">Brauzer audiosi</div>
              <div
                className={`text-xs font-semibold mt-1.5 ${
                  capabilities.audioContext ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {capabilities.audioContext ? 'Tayyor (Web Audio)' : 'Qo‘llab-quvvatlanmaydi'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Modules Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {quickTools.map((tool) => (
          <button
            key={tool.tab}
            type="button"
            onClick={() => onNavigate(tool.tab)}
            className="text-left rounded-2xl bg-[#0D101A] hover:bg-[#121626] border border-white/8 hover:border-violet-500/40 p-5 transition-all cursor-pointer group"
          >
            <div className={`mb-3 ${tool.accent}`}>{tool.icon}</div>
            <h3 className="text-base font-semibold text-white group-hover:text-cyan-200 transition-colors">
              {tool.title}
            </h3>
            <p className="text-xs sm:text-sm text-slate-400 mt-1.5 leading-relaxed">
              {tool.desc}
            </p>
          </button>
        ))}
      </section>

      {/* Live Compact Visualizer */}
      <AudioVisualizerView
        compact
        isPlaying={status === 'playing'}
        onUnlockAudio={onUnlockAudio}
      />
    </div>
  );
};
