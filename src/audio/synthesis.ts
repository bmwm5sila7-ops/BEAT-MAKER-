import type { DrumId, SynthSettings } from '../types/studio';

/**
 * Generates a white-noise AudioBuffer once per context for snare, hats, clap, and percussion.
 */
export function createNoiseBuffer(ctx: BaseAudioContext, durationSec = 1.5): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Generates a smooth algorithmic stereo Impulse Response for the ConvolverNode Reverb.
 */
export function createReverbImpulse(
  ctx: BaseAudioContext,
  durationSec = 1.8,
  decay = 2.6
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const channelData = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      const progress = i / length;
      const env = Math.pow(1 - progress, decay);
      channelData[i] = (Math.random() * 2 - 1) * env * 0.55;
    }
  }
  return impulse;
}

/**
 * Synthesizes any of the 8 Drum Machine voices cleanly using Web Audio API primitives.
 * Works identically on real-time AudioContext and OfflineAudioContext.
 */
export function triggerDrumVoice(
  ctx: BaseAudioContext,
  destination: AudioNode,
  noiseBuffer: AudioBuffer,
  drumId: DrumId,
  time: number,
  velocity = 1
): void {
  const safeTime = Math.max(time, ctx.currentTime);

  switch (drumId) {
    case 'kick': {
      const osc = ctx.createOscillator();
      const clickOsc = ctx.createOscillator();
      const gain = ctx.createGain();
      const clickGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(155, safeTime);
      osc.frequency.exponentialRampToValueAtTime(48, safeTime + 0.085);
      osc.frequency.exponentialRampToValueAtTime(34, safeTime + 0.34);

      gain.gain.setValueAtTime(0.001, safeTime);
      gain.gain.linearRampToValueAtTime(0.95 * velocity, safeTime + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, safeTime + 0.38);

      clickOsc.type = 'triangle';
      clickOsc.frequency.setValueAtTime(320, safeTime);
      clickOsc.frequency.exponentialRampToValueAtTime(80, safeTime + 0.025);
      clickGain.gain.setValueAtTime(0.32 * velocity, safeTime);
      clickGain.gain.exponentialRampToValueAtTime(0.001, safeTime + 0.028);

      osc.connect(gain);
      clickOsc.connect(clickGain);
      gain.connect(destination);
      clickGain.connect(destination);

      osc.start(safeTime);
      osc.stop(safeTime + 0.4);
      clickOsc.start(safeTime);
      clickOsc.stop(safeTime + 0.035);
      break;
    }

    case 'snare': {
      // Snare noise wires
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'highpass';
      noiseFilter.frequency.setValueAtTime(1200, safeTime);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.75 * velocity, safeTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, safeTime + 0.21);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(destination);

      // Snare tonal shell
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, safeTime);
      osc.frequency.exponentialRampToValueAtTime(115, safeTime + 0.09);

      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.55 * velocity, safeTime);
      oscGain.gain.exponentialRampToValueAtTime(0.001, safeTime + 0.12);

      osc.connect(oscGain);
      oscGain.connect(destination);

      noise.start(safeTime);
      noise.stop(safeTime + 0.23);
      osc.start(safeTime);
      osc.stop(safeTime + 0.14);
      break;
    }

    case 'closedHat': {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(9200, safeTime);
      bandpass.Q.setValueAtTime(1.4, safeTime);

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(6500, safeTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.45 * velocity, safeTime);
      gain.gain.exponentialRampToValueAtTime(0.001, safeTime + 0.055);

      noise.connect(bandpass);
      bandpass.connect(highpass);
      highpass.connect(gain);
      gain.connect(destination);

      noise.start(safeTime);
      noise.stop(safeTime + 0.07);
      break;
    }

    case 'openHat': {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;

      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.setValueAtTime(5800, safeTime);

      const peak = ctx.createBiquadFilter();
      peak.type = 'peaking';
      peak.frequency.setValueAtTime(10200, safeTime);
      peak.gain.setValueAtTime(4, safeTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.42 * velocity, safeTime);
      gain.gain.exponentialRampToValueAtTime(0.001, safeTime + 0.38);

      noise.connect(highpass);
      highpass.connect(peak);
      peak.connect(gain);
      gain.connect(destination);

      noise.start(safeTime);
      noise.stop(safeTime + 0.42);
      break;
    }

    case 'clap': {
      // Layered multi-burst transient + tail
      const offsets = [0, 0.011, 0.022, 0.034];
      offsets.forEach((offset, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1650, safeTime + offset);
        filter.Q.setValueAtTime(1.8, safeTime + offset);

        const g = ctx.createGain();
        const isLast = idx === offsets.length - 1;
        g.gain.setValueAtTime((isLast ? 0.68 : 0.48) * velocity, safeTime + offset);
        g.gain.exponentialRampToValueAtTime(0.001, safeTime + offset + (isLast ? 0.22 : 0.028));

        src.connect(filter);
        filter.connect(g);
        g.connect(destination);

        src.start(safeTime + offset);
        src.stop(safeTime + offset + (isLast ? 0.24 : 0.035));
      });
      break;
    }

    case 'tom': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(185, safeTime);
      osc.frequency.exponentialRampToValueAtTime(86, safeTime + 0.18);

      gain.gain.setValueAtTime(0.72 * velocity, safeTime);
      gain.gain.exponentialRampToValueAtTime(0.001, safeTime + 0.26);

      osc.connect(gain);
      gain.connect(destination);

      osc.start(safeTime);
      osc.stop(safeTime + 0.28);
      break;
    }

    case 'rim': {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(490, safeTime);
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(1680, safeTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, safeTime);
      filter.Q.setValueAtTime(2.5, safeTime);

      gain.gain.setValueAtTime(0.55 * velocity, safeTime);
      gain.gain.exponentialRampToValueAtTime(0.001, safeTime + 0.048);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(destination);

      osc1.start(safeTime);
      osc2.start(safeTime);
      osc1.stop(safeTime + 0.055);
      osc2.stop(safeTime + 0.055);
      break;
    }

    case 'perc': {
      // Metallic FM woodblock/cowbell percussion
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const outGain = ctx.createGain();

      carrier.type = 'triangle';
      carrier.frequency.setValueAtTime(640, safeTime);
      carrier.frequency.exponentialRampToValueAtTime(410, safeTime + 0.12);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(920, safeTime);
      modGain.gain.setValueAtTime(220, safeTime);
      modGain.gain.exponentialRampToValueAtTime(1, safeTime + 0.09);

      outGain.gain.setValueAtTime(0.52 * velocity, safeTime);
      outGain.gain.exponentialRampToValueAtTime(0.001, safeTime + 0.16);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(outGain);
      outGain.connect(destination);

      mod.start(safeTime);
      carrier.start(safeTime);
      mod.stop(safeTime + 0.18);
      carrier.stop(safeTime + 0.18);
      break;
    }
  }
}

/**
 * Triggers a synthesizer note with ADSR-style envelope, dual-oscillator richness, and lowpass filter.
 */
export function triggerSynthVoice(
  ctx: BaseAudioContext,
  destination: AudioNode,
  noteFreq: number,
  settings: SynthSettings,
  startTime: number,
  durationSec?: number
): { stop: (releaseAt?: number) => void } {
  const t = Math.max(startTime, ctx.currentTime);
  const dur = Math.max(0.04, durationSec ?? settings.noteDuration);
  const attack = Math.max(0.005, Math.min(1.0, settings.attack));
  const release = Math.max(0.03, Math.min(2.5, settings.release));
  const peakGain = Math.max(0.01, Math.min(1.0, settings.gain)) * 0.45;

  const oscMain = ctx.createOscillator();
  const oscSub = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  const subGain = ctx.createGain();

  oscMain.type = settings.waveform;
  oscMain.frequency.setValueAtTime(noteFreq, t);

  // Subtle detuned/harmonic second oscillator for studio depth
  if (settings.presetId === 'subBass') {
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(noteFreq * 0.5, t);
    subGain.gain.setValueAtTime(0.55, t);
  } else if (settings.presetId === 'crystalBell') {
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(noteFreq * 2.0, t);
    subGain.gain.setValueAtTime(0.28, t);
  } else {
    oscSub.type = settings.waveform;
    oscSub.frequency.setValueAtTime(noteFreq * 1.004, t);
    subGain.gain.setValueAtTime(0.32, t);
  }

  // Filter controlled by settings.frequency (Hz cutoff)
  filter.type = 'lowpass';
  const cutoff = Math.max(120, Math.min(14000, settings.frequency));
  filter.frequency.setValueAtTime(cutoff, t);
  filter.Q.setValueAtTime(settings.presetId === 'pluckKeys' ? 3.5 : 1.4, t);

  if (settings.presetId === 'pluckKeys') {
    filter.frequency.setValueAtTime(Math.min(14000, cutoff * 1.9), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoff * 0.5), t + Math.min(dur, 0.25));
  }

  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(peakGain, t + attack);
  const sustainLevel = settings.presetId === 'warmPad' ? peakGain * 0.8 : peakGain * 0.62;
  amp.gain.linearRampToValueAtTime(sustainLevel, t + attack + Math.min(0.12, dur * 0.4));

  oscMain.connect(filter);
  oscSub.connect(subGain);
  subGain.connect(filter);
  filter.connect(amp);
  amp.connect(destination);

  oscMain.start(t);
  oscSub.start(t);

  let stopped = false;
  const scheduleStop = (releaseAt: number) => {
    if (stopped) return;
    stopped = true;
    const relTime = Math.max(releaseAt, ctx.currentTime);
    try {
      amp.gain.cancelScheduledValues(relTime);
      amp.gain.setValueAtTime(Math.max(0.0001, amp.gain.value || sustainLevel), relTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, relTime + release);
      oscMain.stop(relTime + release + 0.03);
      oscSub.stop(relTime + release + 0.03);
    } catch {
      // Ignore if context closed
    }
  };

  if (durationSec !== undefined) {
    scheduleStop(t + dur);
  }

  return {
    stop: (releaseAt?: number) => {
      scheduleStop(releaseAt ?? ctx.currentTime);
    },
  };
}
