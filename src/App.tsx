import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Disc3,
  FolderKanban,
  Grid3X3,
  Home,
  Piano,
  Play,
  Sliders,
  Square,
  X,
} from 'lucide-react';
import { audioEngine, detectBrowserCapabilities } from './audio/audioEngine';
import { sequencer, type SequencerStatus } from './audio/sequencer';
import {
  createEmptyPattern,
  createInitialProject,
  RHYTHM_PRESETS,
  SYNTH_PRESETS,
} from './data/presets';
import {
  loadActiveProjectId,
  loadSavedProjects,
  parseImportedProjectJson,
  saveAllProjects,
} from './data/storage';
import { HomeView } from './components/HomeView';
import { DrumMachineView } from './components/DrumMachineView';
import { BeatSequencerView } from './components/BeatSequencerView';
import { VirtualPianoView } from './components/VirtualPianoView';
import { SynthMixerView } from './components/SynthMixerView';
import { AudioVisualizerView } from './components/AudioVisualizerView';
import { ProjectsView } from './components/ProjectsView';
import type {
  BeatProject,
  ChannelId,
  DrumId,
  EffectsState,
  PianoSequenceNote,
  StudioTab,
  SynthPresetId,
  SynthSettings,
} from './types/studio';

interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'error' | 'info';
}

const NAV_ITEMS: { id: StudioTab; label: string; shortLabel: string }[] = [
  { id: 'home', label: 'Bosh sahifa', shortLabel: 'Bosh' },
  { id: 'drums', label: 'Drum Machine', shortLabel: 'Drum' },
  { id: 'sequencer', label: 'Beat Sequencer', shortLabel: 'Ritm' },
  { id: 'piano', label: 'Virtual Piano', shortLabel: 'Piano' },
  { id: 'synthMixer', label: 'Synth & Mixer', shortLabel: 'Mixer' },
  { id: 'visualizer', label: 'Visualizer', shortLabel: 'Vizual' },
  { id: 'projects', label: 'Loyihalarim', shortLabel: 'Loyiha' },
];

export default function App() {
  const capabilities = useMemo(() => detectBrowserCapabilities(), []);

  const [projects, setProjects] = useState<BeatProject[]>(() => loadSavedProjects());
  const [activeId, setActiveId] = useState<string>(() =>
    loadActiveProjectId(loadSavedProjects())
  );
  const [activeTab, setActiveTab] = useState<StudioTab>('home');

  const [seqStatus, setSeqStatus] = useState<SequencerStatus>('stopped');
  const [currentStep, setCurrentStep] = useState<number>(-1);
  const [drumFlashes, setDrumFlashes] = useState<Partial<Record<DrumId, number>>>({});
  const [selectedSynthNote, setSelectedSynthNote] = useState<string>('C3');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeId) ?? projects[0],
    [projects, activeId]
  );

  const activeProjectRef = useRef<BeatProject>(activeProject);
  activeProjectRef.current = activeProject;

  const notify = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      setToast({ id: Date.now(), text, type });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Warn once if Web Audio API or localStorage is unavailable
  useEffect(() => {
    if (!capabilities.audioContext) {
      notify(
        'Brauzeringiz Web Audio API ni qo‘llab-quvvatlamaydi. Tovush chiqishi cheklangan bo‘lishi mumkin.',
        'error'
      );
    } else if (!capabilities.localStorage) {
      notify(
        'Lokal xotira (localStorage) cheklangan. Loyihalarni saqlash uchun JSON eksportdan foydalaning.',
        'info'
      );
    }
  }, [capabilities, notify]);

  // Sync mixer and effects into audio engine whenever active project updates
  useEffect(() => {
    if (!activeProject) return;
    audioEngine.applyMixer(activeProject.mixer, activeProject.masterVolume);
    audioEngine.applyEffects(activeProject.effects);
  }, [activeProject]);

  // Persist projects cleanly to localStorage
  useEffect(() => {
    if (projects.length > 0 && activeProject) {
      saveAllProjects(projects, activeProject.id);
    }
  }, [projects, activeProject]);

  // Bind Web Audio lookahead sequencer
  useEffect(() => {
    sequencer.bind({
      getProject: () => activeProjectRef.current,
      onStep: (step, triggeredDrums) => {
        setCurrentStep(step);
        if (triggeredDrums.length > 0) {
          const now = Date.now();
          setDrumFlashes((prev) => {
            const next = { ...prev };
            for (const d of triggeredDrums) next[d] = now;
            return next;
          });
        }
      },
      onStatus: (status) => setSeqStatus(status),
    });

    return () => {
      sequencer.stop();
      audioEngine.stopAllSynthNotes();
    };
  }, []);

  const updateActiveProject = useCallback(
    (updater: (prev: BeatProject) => BeatProject) => {
      setProjects((prevList) =>
        prevList.map((p) => {
          if (p.id !== activeProjectRef.current.id) return p;
          return {
            ...updater(p),
            updatedAt: new Date().toISOString(),
          };
        })
      );
    },
    []
  );

  const handleUnlockAudio = async () => {
    try {
      await audioEngine.ensureContext();
      audioEngine.applyMixer(activeProject.mixer, activeProject.masterVolume);
      audioEngine.applyEffects(activeProject.effects);
      notify('Audio tizimi faollashtirildi.', 'success');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Audio tizimini ishga tushirib bo‘lmadi.',
        'error'
      );
    }
  };

  const handlePlay = async () => {
    try {
      await audioEngine.ensureContext();
      audioEngine.applyMixer(activeProject.mixer, activeProject.masterVolume);
      audioEngine.applyEffects(activeProject.effects);
      await sequencer.play();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Ritmni ijro etishda xatolik yuz berdi.',
        'error'
      );
    }
  };

  const handlePause = () => {
    sequencer.pause();
  };

  const handleStop = () => {
    sequencer.stop();
  };

  const handleTriggerDrum = (drumId: DrumId) => {
    void audioEngine.playDrum(drumId).catch((err) => {
      notify(err instanceof Error ? err.message : 'Tovush chiqarishda xatolik.', 'error');
    });
  };

  const handleChangeChannelVolume = (channelId: ChannelId, volume: number) => {
    updateActiveProject((p) => ({
      ...p,
      mixer: {
        ...p.mixer,
        [channelId]: {
          ...p.mixer[channelId],
          volume,
        },
      },
    }));
  };

  const handleToggleChannelMute = (channelId: ChannelId) => {
    updateActiveProject((p) => ({
      ...p,
      mixer: {
        ...p.mixer,
        [channelId]: {
          ...p.mixer[channelId],
          muted: !p.mixer[channelId].muted,
        },
      },
    }));
  };

  const handleToggleChannelSolo = (channelId: ChannelId) => {
    updateActiveProject((p) => ({
      ...p,
      mixer: {
        ...p.mixer,
        [channelId]: {
          ...p.mixer[channelId],
          solo: !p.mixer[channelId].solo,
        },
      },
    }));
  };

  const handleToggleDrumStep = (drumId: DrumId, stepIdx: number) => {
    updateActiveProject((p) => {
      const nextRow = [...p.pattern[drumId]];
      nextRow[stepIdx] = !nextRow[stepIdx];
      return {
        ...p,
        pattern: {
          ...p.pattern,
          [drumId]: nextRow,
        },
      };
    });
  };

  const handleToggleSynthStep = (stepIdx: number) => {
    updateActiveProject((p) => {
      const nextSteps = [...p.synthSteps];
      nextSteps[stepIdx] = nextSteps[stepIdx] ? null : selectedSynthNote;
      return {
        ...p,
        synthSteps: nextSteps,
      };
    });
  };

  const handleLoadPreset = (presetId: string) => {
    const preset = RHYTHM_PRESETS.find((r) => r.id === presetId);
    if (!preset) return;
    updateActiveProject((p) => ({
      ...p,
      bpm: preset.bpm,
      swing: preset.swing,
      pattern: {
        kick: [...preset.pattern.kick],
        snare: [...preset.pattern.snare],
        closedHat: [...preset.pattern.closedHat],
        openHat: [...preset.pattern.openHat],
        clap: [...preset.pattern.clap],
        tom: [...preset.pattern.tom],
        rim: [...preset.pattern.rim],
        perc: [...preset.pattern.perc],
      },
      synthSteps: [...preset.synthSteps],
    }));
    notify(`“${preset.name}” ritm andozasi yuklandi.`, 'success');
  };

  const handleClearPattern = () => {
    updateActiveProject((p) => ({
      ...p,
      pattern: createEmptyPattern(),
      synthSteps: Array(16).fill(null),
    }));
    notify('Ritm jadvali tozalandi.', 'info');
  };

  const handleRandomizeGroove = () => {
    const nextPattern = createEmptyPattern();
    for (let s = 0; s < 16; s++) {
      nextPattern.kick[s] = s === 0 || s === 8 || (s % 4 === 2 && Math.random() > 0.55);
      nextPattern.snare[s] = s === 4 || s === 12;
      nextPattern.closedHat[s] = s % 2 === 0 || Math.random() > 0.6;
      nextPattern.openHat[s] = s === 14 && Math.random() > 0.35;
      nextPattern.clap[s] = s === 4 || s === 12 ? Math.random() > 0.3 : false;
      nextPattern.tom[s] = s > 10 && Math.random() > 0.78;
      nextPattern.rim[s] = Math.random() > 0.84;
      nextPattern.perc[s] = Math.random() > 0.82;
    }
    updateActiveProject((p) => ({
      ...p,
      pattern: nextPattern,
    }));
    notify('Yangi tasodifiy ritm yaratildi.', 'success');
  };

  const handleUpdateSynth = (partial: Partial<SynthSettings>) => {
    updateActiveProject((p) => ({
      ...p,
      synthSettings: {
        ...p.synthSettings,
        ...partial,
      },
    }));
  };

  const handleSelectSynthPreset = (presetId: SynthPresetId) => {
    const preset = SYNTH_PRESETS[presetId];
    if (!preset) return;
    handleUpdateSynth(preset.settings);
  };

  const handleUpdatePianoSequence = (seq: PianoSequenceNote[]) => {
    updateActiveProject((p) => ({
      ...p,
      pianoSequence: seq,
    }));
  };

  const handleUpdateEffects = (partial: Partial<EffectsState>) => {
    updateActiveProject((p) => ({
      ...p,
      effects: {
        ...p.effects,
        ...partial,
      },
    }));
  };

  const handleSaveNow = () => {
    const ok = saveAllProjects(projects, activeProject.id);
    if (ok) {
      notify(`“${activeProject.name}” loyihasi saqlandi.`, 'success');
    } else {
      notify('Lokal xotiraga saqlash imkoni bo‘lmadi.', 'error');
    }
  };

  const handleCreateNewProject = () => {
    const num = projects.length + 1;
    const fresh = createInitialProject(`Yangi Ritm #${num}`);
    fresh.pattern = createEmptyPattern();
    fresh.synthSteps = Array(16).fill(null);
    setProjects((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    notify(`“${fresh.name}” yaratildi.`, 'success');
  };

  const handleOpenProject = (id: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    sequencer.stop();
    setActiveId(id);
    notify(`“${target.name}” loyihasi ochildi.`, 'info');
  };

  const handleDuplicateProject = (id: string) => {
    const source = projects.find((p) => p.id === id);
    if (!source) return;
    const copy: BeatProject = {
      ...JSON.parse(JSON.stringify(source)),
      id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${source.name} (Nusxa)`,
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => [copy, ...prev]);
    setActiveId(copy.id);
    notify(`“${copy.name}” nusxasi yaratildi.`, 'success');
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) {
      notify('Kamida bitta loyiha qolishi shart.', 'error');
      return;
    }
    const target = projects.find((p) => p.id === id);
    const remaining = projects.filter((p) => p.id !== id);
    setProjects(remaining);
    if (activeId === id && remaining[0]) {
      sequencer.stop();
      setActiveId(remaining[0].id);
    }
    notify(`“${target?.name ?? 'Loyiha'}” o‘chirildi.`, 'info');
  };

  const handleImportJson = (jsonText: string) => {
    try {
      const imported = parseImportedProjectJson(jsonText);
      setProjects((prev) => [imported, ...prev]);
      setActiveId(imported.id);
      notify(`“${imported.name}” muvaffaqiyatli import qilindi.`, 'success');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'JSON loyihani yuklab bo‘lmadi.',
        'error'
      );
    }
  };

  const mobileTabIcon = (id: StudioTab) => {
    switch (id) {
      case 'home':
        return <Home className="w-4 h-4" />;
      case 'drums':
        return <Disc3 className="w-4 h-4" />;
      case 'sequencer':
        return <Grid3X3 className="w-4 h-4" />;
      case 'piano':
        return <Piano className="w-4 h-4" />;
      case 'synthMixer':
        return <Sliders className="w-4 h-4" />;
      case 'visualizer':
        return <Activity className="w-4 h-4" />;
      case 'projects':
        return <FolderKanban className="w-4 h-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#07080D] text-slate-100 flex flex-col pb-20 lg:pb-8">
      {/* Top Bar Contract: 3 zones (Brand wordmark — Nav links — 1 primary CTA) */}
      <header className="sticky top-0 z-40 bg-[#07080D]/90 backdrop-blur-md border-b border-white/8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('home');
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            BEAT <span className="text-cyan-400">MAKER</span>
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-400">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-white border-cyan-400'
                      : 'text-slate-400 border-transparent hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            {seqStatus === 'playing' ? (
              <button
                type="button"
                onClick={handleStop}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>To‘xtatish</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handlePlay()}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Ritmni chalish</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Studio Workspace Context Strip (non-sticky, below header) */}
      <div className="border-b border-white/6 bg-[#0A0C14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-slate-400 shrink-0">Loyiha:</span>
            <span className="font-semibold text-white truncate max-w-[180px] sm:max-w-xs">
              {activeProject.name}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono tabular-nums text-cyan-300 shrink-0">
              {activeProject.bpm} BPM
            </span>
            {seqStatus === 'playing' && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="font-mono tabular-nums text-emerald-300 shrink-0">
                  Qadam {currentStep + 1}/16
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveNow}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
            >
              Tez saqlash
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('projects')}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 transition-colors cursor-pointer"
            >
              WAV eksport
            </button>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 mt-4">
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm ${
              toast.type === 'error'
                ? 'bg-rose-950/70 border-rose-500/40 text-rose-100'
                : toast.type === 'success'
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-100'
                  : 'bg-[#121628] border-cyan-500/35 text-slate-100'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-cyan-300 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Xabarni yopish"
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Studio Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-6 space-y-6">
        {activeTab === 'home' && (
          <HomeView
            project={activeProject}
            status={seqStatus}
            capabilities={capabilities}
            savedCount={projects.length}
            onNavigate={setActiveTab}
            onPlay={() => void handlePlay()}
            onStop={handleStop}
            onUnlockAudio={handleUnlockAudio}
          />
        )}

        {activeTab === 'drums' && (
          <DrumMachineView
            mixer={activeProject.mixer}
            activeFlashes={drumFlashes}
            onTriggerDrum={handleTriggerDrum}
            onChangeChannelVolume={handleChangeChannelVolume}
            onToggleChannelMute={handleToggleChannelMute}
          />
        )}

        {activeTab === 'sequencer' && (
          <BeatSequencerView
            project={activeProject}
            status={seqStatus}
            currentStep={currentStep}
            selectedSynthNote={selectedSynthNote}
            onSelectSynthNote={setSelectedSynthNote}
            onPlay={() => void handlePlay()}
            onPause={handlePause}
            onStop={handleStop}
            onChangeBpm={(bpm) => updateActiveProject((p) => ({ ...p, bpm }))}
            onChangeSwing={(swing) => updateActiveProject((p) => ({ ...p, swing }))}
            onChangeMasterVolume={(masterVolume) =>
              updateActiveProject((p) => ({ ...p, masterVolume }))
            }
            onToggleDrumStep={handleToggleDrumStep}
            onToggleSynthStep={handleToggleSynthStep}
            onLoadPreset={handleLoadPreset}
            onClearPattern={handleClearPattern}
            onRandomizeGroove={handleRandomizeGroove}
            onToggleChannelMute={handleToggleChannelMute}
            onTriggerDrum={handleTriggerDrum}
            onSaveProject={handleSaveNow}
          />
        )}

        {activeTab === 'piano' && (
          <VirtualPianoView
            synthSettings={activeProject.synthSettings}
            pianoSequence={activeProject.pianoSequence}
            onUpdateSynth={handleUpdateSynth}
            onSelectPreset={handleSelectSynthPreset}
            onUpdateSequence={handleUpdatePianoSequence}
          />
        )}

        {activeTab === 'synthMixer' && (
          <SynthMixerView
            project={activeProject}
            onUpdateSynth={handleUpdateSynth}
            onChangeChannelVolume={handleChangeChannelVolume}
            onToggleChannelMute={handleToggleChannelMute}
            onToggleChannelSolo={handleToggleChannelSolo}
            onChangeMasterVolume={(masterVolume) =>
              updateActiveProject((p) => ({ ...p, masterVolume }))
            }
            onUpdateEffects={handleUpdateEffects}
          />
        )}

        {activeTab === 'visualizer' && (
          <AudioVisualizerView
            isPlaying={seqStatus === 'playing'}
            onUnlockAudio={handleUnlockAudio}
          />
        )}

        {activeTab === 'projects' && (
          <ProjectsView
            activeProject={activeProject}
            projects={projects}
            capabilities={capabilities}
            onRenameProject={(name) => updateActiveProject((p) => ({ ...p, name }))}
            onSaveProject={handleSaveNow}
            onCreateNewProject={handleCreateNewProject}
            onOpenProject={handleOpenProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onImportProjectJson={handleImportJson}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (compact height <= 15% mobile viewport) */}
      <nav
        aria-label="Mobil studiya menyusi"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0A0C14]/95 backdrop-blur-md border-t border-white/10 px-1 py-1"
      >
        <div className="grid grid-cols-7 gap-0.5 max-w-xl mx-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[46px] rounded-lg flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-cyan-300 bg-violet-600/20' : 'text-slate-400'
                }`}
              >
                {mobileTabIcon(item.id)}
                <span className="truncate max-w-full px-0.5">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
