import { audioEngine } from './audioEngine';
import { noteNameToFreq } from '../data/notes';
import type { BeatProject, DrumId } from '../types/studio';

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

export type SequencerStatus = 'stopped' | 'playing' | 'paused';

interface ScheduledVisualStep {
  step: number;
  time: number;
  triggeredDrums: DrumId[];
}

/**
 * High-precision Web Audio API lookahead clock sequencer.
 * Schedules audio events onto AudioContext.currentTime 120ms ahead so rhythm stays rock-solid.
 */
class WebAudioSequencer {
  private status: SequencerStatus = 'stopped';
  private currentStep = 0;
  private nextNoteTime = 0;
  private timerId: number | null = null;
  private rafId: number | null = null;
  private visualQueue: ScheduledVisualStep[] = [];
  private lastDrawnStep = -1;

  private projectGetter: (() => BeatProject) | null = null;
  private onStepChange: ((step: number, triggeredDrums: DrumId[]) => void) | null = null;
  private onStatusChange: ((status: SequencerStatus) => void) | null = null;

  private readonly lookaheadMs = 25;
  private readonly scheduleAheadSec = 0.12;

  public bind(options: {
    getProject: () => BeatProject;
    onStep: (step: number, triggeredDrums: DrumId[]) => void;
    onStatus: (status: SequencerStatus) => void;
  }): void {
    this.projectGetter = options.getProject;
    this.onStepChange = options.onStep;
    this.onStatusChange = options.onStatus;
  }

  public getStatus(): SequencerStatus {
    return this.status;
  }

  public getCurrentStep(): number {
    return this.currentStep;
  }

  public async play(): Promise<void> {
    if (this.status === 'playing') return;
    const ctx = await audioEngine.ensureContext();

    this.status = 'playing';
    this.nextNoteTime = ctx.currentTime + 0.04;
    this.onStatusChange?.(this.status);

    this.timerId = window.setInterval(() => this.scheduler(), this.lookaheadMs);
    this.startVisualLoop();
  }

  public pause(): void {
    if (this.status !== 'playing') return;
    this.clearTimers();
    this.status = 'paused';
    this.onStatusChange?.(this.status);
  }

  public stop(): void {
    this.clearTimers();
    this.status = 'stopped';
    this.currentStep = 0;
    this.lastDrawnStep = -1;
    this.visualQueue = [];
    this.onStatusChange?.(this.status);
    this.onStepChange?.(-1, []);
  }

  private clearTimers(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private scheduler(): void {
    const ctx = audioEngine.getContext();
    const project = this.projectGetter?.();
    if (!ctx || !project || this.status !== 'playing') return;

    while (this.nextNoteTime < ctx.currentTime + this.scheduleAheadSec) {
      this.scheduleStep(this.currentStep, this.nextNoteTime, project);
      this.advanceStep(project);
    }
  }

  private scheduleStep(step: number, time: number, project: BeatProject): void {
    const secondsPerBeat = 60 / Math.max(40, Math.min(200, project.bpm));
    const stepDur = secondsPerBeat / 4;
    const isOdd = step % 2 === 1;
    const swingOffset = isOdd ? stepDur * (project.swing || 0) : 0;
    const exactTime = time + swingOffset;

    const triggeredDrums: DrumId[] = [];

    for (const drumId of DRUM_IDS) {
      if (project.pattern[drumId]?.[step]) {
        audioEngine.scheduleDrumAt(drumId, exactTime, 1);
        triggeredDrums.push(drumId);
      }
    }

    const synthNote = project.synthSteps[step];
    if (synthNote) {
      const freq = noteNameToFreq(synthNote);
      if (freq > 0) {
        audioEngine.scheduleSynthNoteAt(
          freq,
          project.synthSettings,
          exactTime,
          Math.max(0.1, stepDur * 0.9)
        );
      }
    }

    this.visualQueue.push({
      step,
      time: exactTime,
      triggeredDrums,
    });
  }

  private advanceStep(project: BeatProject): void {
    const secondsPerBeat = 60 / Math.max(40, Math.min(200, project.bpm));
    const stepDuration = secondsPerBeat / 4;
    this.nextNoteTime += stepDuration;
    this.currentStep = (this.currentStep + 1) % 16;
  }

  private startVisualLoop(): void {
    const tick = () => {
      if (this.status !== 'playing') return;
      const ctx = audioEngine.getContext();
      if (ctx) {
        const currentTime = ctx.currentTime;
        let latest: ScheduledVisualStep | null = null;
        while (this.visualQueue.length > 0 && this.visualQueue[0].time <= currentTime) {
          latest = this.visualQueue.shift() ?? null;
        }
        if (latest && latest.step !== this.lastDrawnStep) {
          this.lastDrawnStep = latest.step;
          this.onStepChange?.(latest.step, latest.triggeredDrums);
        }
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }
}

export const sequencer = new WebAudioSequencer();
