import React, { useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileAudio,
  FileJson,
  FolderOpen,
  Mic,
  Plus,
  Save,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { audioEngine } from '../audio/audioEngine';
import { exportProjectToWav } from '../audio/wavExporter';
import type { BeatProject, BrowserCapabilities } from '../types/studio';

interface ProjectsViewProps {
  activeProject: BeatProject;
  projects: BeatProject[];
  capabilities: BrowserCapabilities;
  onRenameProject: (name: string) => void;
  onSaveProject: () => void;
  onCreateNewProject: () => void;
  onOpenProject: (id: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onImportProjectJson: (jsonText: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  activeProject,
  projects,
  capabilities,
  onRenameProject,
  onSaveProject,
  onCreateNewProject,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProjectJson,
  onNotify,
}) => {
  const [barsToExport, setBarsToExport] = useState<number>(2);
  const [isExportingWav, setIsExportingWav] = useState(false);
  const [exportedWavUrl, setExportedWavUrl] = useState<string | null>(null);
  const [exportedFileName, setExportedFileName] = useState<string>('');

  const [isRecordingLive, setIsRecordingLive] = useState(false);
  const [liveRecUrl, setLiveRecUrl] = useState<string | null>(null);
  const [liveRecExt, setLiveRecExt] = useState<string>('webm');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const safeFileSlug = (name: string) =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '_')
      .replace(/^_+|_+$/g, '') || 'beat_maker_project';

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return url;
  };

  const handleExportWav = async () => {
    setIsExportingWav(true);
    try {
      const { blob, durationSec, noteCount } = await exportProjectToWav(
        activeProject,
        barsToExport
      );
      const filename = `${safeFileSlug(activeProject.name)}.wav`;

      if (exportedWavUrl) {
        URL.revokeObjectURL(exportedWavUrl);
      }
      const url = triggerDownload(blob, filename);
      setExportedWavUrl(url);
      setExportedFileName(filename);

      onNotify(
        `WAV eksport muvaffaqiyatli yakunlandi (${durationSec.toFixed(1)}s, ${noteCount} ta tovush hodisasi).`,
        'success'
      );
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'WAV eksport qilishda kutilmagan xatolik yuz berdi.';
      onNotify(message, 'error');
    } finally {
      setIsExportingWav(false);
    }
  };

  const handleToggleLiveRecord = async () => {
    if (!isRecordingLive) {
      try {
        const { mimeType } = await audioEngine.startLiveRecording();
        setLiveRecExt(mimeType.includes('mp4') ? 'm4a' : 'webm');
        setIsRecordingLive(true);
        onNotify(
          'Jonli studiya yozuvi boshlandi. Endi ritm yoki pianoni chaling!',
          'info'
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Jonli yozuvni boshlab bo‘lmadi.';
        onNotify(msg, 'error');
      }
    } else {
      try {
        const blob = await audioEngine.stopLiveRecording();
        setIsRecordingLive(false);
        if (liveRecUrl) {
          URL.revokeObjectURL(liveRecUrl);
        }
        const filename = `${safeFileSlug(activeProject.name)}_jonli.${liveRecExt}`;
        const url = triggerDownload(blob, filename);
        setLiveRecUrl(url);
        onNotify('Jonli audio yozuv saqlandi va yuklab olindi.', 'success');
      } catch (err) {
        setIsRecordingLive(false);
        const msg =
          err instanceof Error ? err.message : 'Jonli yozuvni yakunlashda xatolik.';
        onNotify(msg, 'error');
      }
    }
  };

  const handleExportJson = () => {
    try {
      const json = JSON.stringify(activeProject, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const filename = `${safeFileSlug(activeProject.name)}.json`;
      const url = triggerDownload(blob, filename);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify(`Loyiha sozlamalari ${filename} sifatida eksport qilindi.`, 'success');
    } catch {
      onNotify('JSON fayl yaratishda xatolik yuz berdi.', 'error');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportProjectJson(reader.result);
      }
    };
    reader.onerror = () => {
      onNotify('Faylni o‘qishda xatolik yuz berdi.', 'error');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Active Project Name + Save / Export Bar */}
      <section className="rounded-2xl bg-[#0D101A] border border-white/8 p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 max-w-xl">
            <label
              htmlFor="project-name-input"
              className="block text-xs font-medium text-slate-400 mb-1.5"
            >
              Faol loyiha nomi
            </label>
            <input
              id="project-name-input"
              type="text"
              value={activeProject.name}
              onChange={(e) => onRenameProject(e.target.value)}
              placeholder="Loyiha nomini kiriting..."
              className="w-full h-11 rounded-xl bg-[#080A11] border border-white/12 px-3.5 text-sm font-medium text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onSaveProject}
              className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Saqlash</span>
            </button>

            <button
              type="button"
              onClick={onCreateNewProject}
              className="min-h-[44px] px-4 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-slate-100 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-cyan-300" />
              <span>Yangi loyiha</span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="min-h-[44px] px-4 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-slate-100 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <FileJson className="w-4 h-4 text-violet-300" />
              <span>JSON eksport</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-slate-100 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-emerald-300" />
              <span>JSON import</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>
      </section>

      {/* Audio Export: Offline WAV + Live MediaRecorder */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Offline WAV Renderer */}
        <div className="rounded-2xl bg-[#0D101A] border border-white/8 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <FileAudio className="w-5 h-5 text-cyan-300" />
              <h3 className="text-base sm:text-lg font-semibold text-white">
                WAV formatiga eksport (Offline Render)
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Yaratilgan 16 qadamli ritm, synth notalari, mikser ovozlari va reverb/delay
              effektlarini haqiqiy 16-bit PCM <span className="font-mono text-slate-200">.wav</span>{' '}
              fayliga render qiladi.
            </p>

            {!capabilities.offlineAudioContext && (
              <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                Ushbu brauzerda OfflineAudioContext mavjud emas. O‘ng tarafdagi Jonli Yozuv
                (MediaRecorder) usulidan foydalaning.
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400 mr-1">Takrorlash uzunligi:</span>
              {[1, 2, 4].map((bars) => (
                <button
                  key={bars}
                  type="button"
                  onClick={() => setBarsToExport(bars)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border cursor-pointer ${
                    barsToExport === bars
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-[#080A11] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  {bars} takt ({bars * 16} qadam)
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <button
              type="button"
              onClick={() => void handleExportWav()}
              disabled={isExportingWav}
              className="w-full min-h-[46px] px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>
                {isExportingWav ? 'Audio render qilinmoqda...' : 'WAV faylni yaratish va yuklab olish'}
              </span>
            </button>

            {exportedWavUrl && (
              <div className="rounded-xl bg-[#080A11] border border-white/10 p-3">
                <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                  <span className="truncate font-mono">{exportedFileName}</span>
                  <a
                    href={exportedWavUrl}
                    download={exportedFileName}
                    className="text-cyan-300 hover:underline shrink-0 ml-2"
                  >
                    Qayta yuklash
                  </a>
                </div>
                <audio controls src={exportedWavUrl} className="w-full h-9" />
              </div>
            )}
          </div>
        </div>

        {/* Live MediaRecorder Studio Capture */}
        <div className="rounded-2xl bg-[#0D101A] border border-white/8 p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <Mic className="w-5 h-5 text-violet-300" />
              <h3 className="text-base sm:text-lg font-semibold text-white">
                Jonli studiya yozuvi (MediaRecorder)
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              Drum Machine va Virtual Piano-da jonli ijro etgan musiqangizni real vaqtda yozib
              oling va audio fayl sifatida yuklab oling.
            </p>

            {!capabilities.mediaRecorder && (
              <div className="mt-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                Ushbu brauzer MediaRecorder oqimini qo‘llab-quvvatlamaydi. Alternativa sifatida
                Offline WAV eksport tugmasidan foydalaning.
              </div>
            )}
          </div>

          <div className="mt-5 space-y-3">
            <button
              type="button"
              onClick={() => void handleToggleLiveRecord()}
              disabled={!capabilities.mediaRecorder}
              className={`w-full min-h-[46px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 cursor-pointer ${
                isRecordingLive
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-white/8 hover:bg-white/14 border border-white/10 text-white'
              }`}
            >
              {isRecordingLive ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  <span>Yozishni to‘xtatish va yuklab olish</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-rose-400" />
                  <span>Jonli audio yozishni boshlash</span>
                </>
              )}
            </button>

            {liveRecUrl && (
              <div className="rounded-xl bg-[#080A11] border border-white/10 p-3">
                <div className="text-xs text-slate-300 mb-2 font-mono">
                  Jonli yozuv ({liveRecExt.toUpperCase()})
                </div>
                <audio controls src={liveRecUrl} className="w-full h-9" />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Saved Projects List */}
      <section className="rounded-2xl bg-[#0D101A] border border-white/8 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Saqlangan loyihalar</h3>
            <p className="text-xs text-slate-400">
              Lokal xotirada (localStorage) saqlangan barcha ritmlar va sozlamalar
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            Jami: {projects.length}
          </span>
        </div>

        <div className="divide-y divide-white/8 border border-white/8 rounded-xl bg-[#080A11]">
          {projects.map((proj) => {
            const isActive = proj.id === activeProject.id;
            const dateStr = new Date(proj.updatedAt).toLocaleString('uz-UZ', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={proj.id}
                className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isActive ? 'bg-violet-500/8' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white truncate">
                      {proj.name}
                    </span>
                    {isActive && (
                      <span className="text-[11px] font-mono text-cyan-300">· Faol</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-2 font-mono tabular-nums">
                    <span>{proj.bpm} BPM</span>
                    <span aria-hidden="true">·</span>
                    <span>{dateStr}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      className="min-h-[38px] px-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Ochish</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onDuplicateProject(proj.id)}
                    className="min-h-[38px] px-3 rounded-lg bg-white/6 hover:bg-white/12 border border-white/10 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Nusxalash</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    disabled={projects.length <= 1}
                    title={
                      projects.length <= 1
                        ? 'Oxirgi loyihani o‘chirib bo‘lmaydi'
                        : 'Loyihani o‘chirish'
                    }
                    className="min-h-[38px] px-3 rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 text-slate-300 hover:text-rose-200 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>O‘chirish</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
