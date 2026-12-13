import {
  createNoiseBuffer,
  createReverbImpulse,
  triggerDrumVoice,
  triggerSynthVoice,
} from './synthesis';
import type { BeatProject, ChannelId, DrumId } from '../types/studio';
import { noteNameToFreq } from '../data/notes';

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

const ALL_CHANNELS: ChannelId[] = [...DRUM_IDS, 'synth'];

/**
 * Encodes an AudioBuffer into a standard 16-bit PCM RIFF/WAV Blob.
 */
export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const totalSize = 44 + dataSize;

  const arrayBuffer = new ArrayBuffer(totalSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // Bits per sample
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      let sample = channels[ch][i];
      // Soft clip protection to keep exported WAV clean
      sample = Math.max(-1, Math.min(1, sample));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

/**
 * Renders the user's real BeatProject (16-step beat pattern, synth steps, piano sequence,
 * mixer levels, mute/solo states, reverb/delay effects, and master volume) offline into a WAV file.
 */
export async function exportProjectToWav(
  project: BeatProject,
  bars = 2
): Promise<{ blob: Blob; durationSec: number; noteCount: number }> {
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  if (!OfflineCtx) {
    throw new Error(
      "Brauzeringiz OfflineAudioContext bilan WAV fayl render qilishni qo'llab-quvvatlamaydi. Jonli yozuv tugmasi orqali audio yozib oling."
    );
  }

  const hasDrumNotes = DRUM_IDS.some((id) => project.pattern[id]?.some(Boolean));
  const hasSynthSteps = project.synthSteps.some(Boolean);
  const hasPianoSeq = project.pianoSequence.length > 0;

  if (!hasDrumNotes && !hasSynthSteps && !hasPianoSeq) {
    throw new Error(
      "Eksport qilish uchun kamida bitta ritm qadami yoki nota qo'shing (hozir loyiha bo'sh)."
    );
  }

  const sampleRate = 44100;
  const secondsPerBeat = 60 / Math.max(40, Math.min(200, project.bpm));
  const stepDuration = secondsPerBeat / 4; // 16th note
  const barDuration = stepDuration * 16;
  const tailSeconds = 1.6; // Room for reverb & delay tails
  const totalDuration = barDuration * bars + tailSeconds;
  const totalFrames = Math.ceil(totalDuration * sampleRate);

  const offlineCtx = new OfflineCtx(2, totalFrames, sampleRate);
  const noiseBuffer = createNoiseBuffer(offlineCtx, 1.5);

  // Build offline mixer + FX graph identical to live studio
  const preFxBus = offlineCtx.createGain();
  const dryGain = offlineCtx.createGain();
  dryGain.gain.value = 1;

  const reverbNode = offlineCtx.createConvolver();
  reverbNode.buffer = createReverbImpulse(offlineCtx, 1.85, 2.5);
  const reverbGain = offlineCtx.createGain();
  reverbGain.gain.value = project.effects.reverbMix;

  const delayNode = offlineCtx.createDelay(1.5);
  delayNode.delayTime.value = project.effects.delayTime;
  const delayFeedback = offlineCtx.createGain();
  delayFeedback.gain.value = project.effects.delayFeedback;
  const delayWetGain = offlineCtx.createGain();
  delayWetGain.gain.value = project.effects.delayMix;

  const masterGain = offlineCtx.createGain();
  masterGain.gain.value = project.masterVolume;

  preFxBus.connect(dryGain);
  dryGain.connect(masterGain);

  preFxBus.connect(reverbNode);
  reverbNode.connect(reverbGain);
  reverbGain.connect(masterGain);

  preFxBus.connect(delayNode);
  delayNode.connect(delayFeedback);
  delayFeedback.connect(delayNode);
  delayNode.connect(delayWetGain);
  delayWetGain.connect(masterGain);

  masterGain.connect(offlineCtx.destination);

  const anySolo = ALL_CHANNELS.some((ch) => project.mixer[ch]?.solo);
  const channelNodes: Record<ChannelId, GainNode> = {} as Record<ChannelId, GainNode>;

  for (const ch of ALL_CHANNELS) {
    const chGain = offlineCtx.createGain();
    const state = project.mixer[ch];
    const isAudible = state
      ? anySolo
        ? state.solo && !state.muted
        : !state.muted
      : true;
    chGain.gain.value = isAudible && state ? state.volume : 0;
    chGain.connect(preFxBus);
    channelNodes[ch] = chGain;
  }

  let scheduledCount = 0;

  // Schedule all bars of the 16-step beat sequencer
  for (let bar = 0; bar < bars; bar++) {
    for (let step = 0; step < 16; step++) {
      const isOddStep = step % 2 === 1;
      const swingOffset = isOddStep ? stepDuration * project.swing : 0;
      const eventTime = bar * barDuration + step * stepDuration + swingOffset + 0.02;

      for (const drumId of DRUM_IDS) {
        if (project.pattern[drumId]?.[step]) {
          triggerDrumVoice(
            offlineCtx,
            channelNodes[drumId],
            noiseBuffer,
            drumId,
            eventTime,
            1
          );
          scheduledCount++;
        }
      }

      const synthNoteName = project.synthSteps[step];
      if (synthNoteName) {
        const freq = noteNameToFreq(synthNoteName);
        if (freq > 0) {
          triggerSynthVoice(
            offlineCtx,
            channelNodes.synth,
            freq,
            project.synthSettings,
            eventTime,
            Math.max(0.12, stepDuration * 0.9)
          );
          scheduledCount++;
        }
      }
    }
  }

  // Schedule any recorded Piano melody notes within the rendered window
  for (const pNote of project.pianoSequence) {
    const eventTime = pNote.offsetSec + 0.02;
    if (eventTime < barDuration * bars) {
      triggerSynthVoice(
        offlineCtx,
        channelNodes.synth,
        pNote.freq,
        project.synthSettings,
        eventTime,
        pNote.durationSec
      );
      scheduledCount++;
    }
  }

  const renderedBuffer = await offlineCtx.startRendering();
  const blob = audioBufferToWavBlob(renderedBuffer);

  return {
    blob,
    durationSec: barDuration * bars,
    noteCount: scheduledCount,
  };
}
