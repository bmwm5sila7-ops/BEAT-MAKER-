import { createInitialProject } from './presets';
import type { BeatProject, DrumId } from '../types/studio';

const STORAGE_KEY_PROJECTS = 'beat_maker_projects_v1';
const STORAGE_KEY_ACTIVE_ID = 'beat_maker_active_project_id_v1';

const DRUM_IDS: DrumId[] = [
  'kick',
  'snare',
  'closedHat',
  'openHat',
  'clap',
  'tom',
  'rim',
  'perc',
];

export function loadSavedProjects(): BeatProject[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PROJECTS);
    if (!raw) {
      const initial = createInitialProject('Neon Ritm #1');
      saveAllProjects([initial], initial.id);
      return [initial];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const initial = createInitialProject('Neon Ritm #1');
      return [initial];
    }
    return parsed.map((item) => normalizeProject(item));
  } catch {
    return [createInitialProject('Neon Ritm #1')];
  }
}

export function loadActiveProjectId(projects: BeatProject[]): string {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_ACTIVE_ID);
    if (saved && projects.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return projects[0]?.id ?? '';
}

export function saveAllProjects(projects: BeatProject[], activeId: string): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(projects));
    window.localStorage.setItem(STORAGE_KEY_ACTIVE_ID, activeId);
    return true;
  } catch {
    return false;
  }
}

export function normalizeProject(raw: unknown): BeatProject {
  const base = createInitialProject('Import Loyiha');
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<BeatProject>;

  const pattern = { ...base.pattern };
  if (obj.pattern && typeof obj.pattern === 'object') {
    for (const id of DRUM_IDS) {
      const row = obj.pattern[id];
      if (Array.isArray(row) && row.length === 16) {
        pattern[id] = row.map(Boolean);
      }
    }
  }

  const synthSteps =
    Array.isArray(obj.synthSteps) && obj.synthSteps.length === 16
      ? obj.synthSteps.map((n) => (typeof n === 'string' ? n : null))
      : base.synthSteps;

  return {
    ...base,
    ...obj,
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : base.id,
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : base.name,
    bpm:
      typeof obj.bpm === 'number' && !Number.isNaN(obj.bpm)
        ? Math.max(40, Math.min(200, Math.round(obj.bpm)))
        : base.bpm,
    swing:
      typeof obj.swing === 'number' && !Number.isNaN(obj.swing)
        ? Math.max(0, Math.min(0.4, obj.swing))
        : base.swing,
    pattern,
    synthSteps,
    synthSettings: {
      ...base.synthSettings,
      ...(obj.synthSettings || {}),
    },
    mixer: {
      ...base.mixer,
      ...(obj.mixer || {}),
    },
    masterVolume:
      typeof obj.masterVolume === 'number'
        ? Math.max(0, Math.min(1.25, obj.masterVolume))
        : base.masterVolume,
    effects: {
      ...base.effects,
      ...(obj.effects || {}),
    },
    pianoSequence: Array.isArray(obj.pianoSequence) ? obj.pianoSequence : [],
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : new Date().toISOString(),
  };
}

export function parseImportedProjectJson(jsonText: string): BeatProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("JSON fayl formati noto'g'ri. Iltimos, yaroqli loyiha faylini tanlang.");
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error("Loyiha ma'lumotlari noto'g'ri tuzilgan.");
  }
  const normalized = normalizeProject(parsed);
  return {
    ...normalized,
    id: `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: `${normalized.name} (Import)`,
    updatedAt: new Date().toISOString(),
  };
}
