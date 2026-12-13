import type { VisualizerMode } from '../types/studio';

export interface VisualizerBuffers {
  freqData: Uint8Array<ArrayBuffer>;
  timeData: Uint8Array<ArrayBuffer>;
  peakCaps: Float32Array;
}

export function createVisualizerBuffers(fftSize = 2048): VisualizerBuffers {
  const binCount = fftSize / 2;
  return {
    freqData: new Uint8Array(new ArrayBuffer(binCount)),
    timeData: new Uint8Array(new ArrayBuffer(fftSize)),
    peakCaps: new Float32Array(64),
  };
}

function drawGrid(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;

  const rows = 4;
  for (let i = 1; i < rows; i++) {
    const y = Math.round((height / rows) * i) + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  const cols = 8;
  for (let i = 1; i < cols; i++) {
    const x = Math.round((width / cols) * i) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderVisualizerFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  analyser: AnalyserNode | null,
  buffers: VisualizerBuffers,
  mode: VisualizerMode
): void {
  // Deep dark studio canvas
  ctx.fillStyle = '#090B12';
  ctx.fillRect(0, 0, width, height);
  drawGrid(ctx, width, height);

  if (analyser) {
    analyser.getByteFrequencyData(buffers.freqData);
    analyser.getByteTimeDomainData(buffers.timeData);
  } else {
    buffers.freqData.fill(0);
    buffers.timeData.fill(128);
  }

  if (mode === 'all') {
    const topHeight = Math.floor(height * 0.56);
    const bottomHeight = height - topHeight - 12;

    // Top half: Frequency Bars + Spectrum Curve overlay
    drawFrequencyBars(ctx, 0, 0, width, topHeight, buffers);
    drawSpectrumCurve(ctx, 0, 0, width, topHeight, buffers, true);

    // Subtle divider
    ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.fillRect(0, topHeight + 5, width, 1);

    // Bottom half: Waveform Oscilloscope
    drawWaveform(ctx, 0, topHeight + 12, width, bottomHeight, buffers);
    return;
  }

  if (mode === 'bars') {
    drawFrequencyBars(ctx, 0, 0, width, height, buffers);
  } else if (mode === 'spectrum') {
    drawSpectrumCurve(ctx, 0, 0, width, height, buffers, false);
  } else if (mode === 'waveform') {
    drawWaveform(ctx, 0, 0, width, height, buffers);
  }
}

function drawFrequencyBars(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  width: number,
  height: number,
  buffers: VisualizerBuffers
): void {
  const barCount = Math.min(48, Math.max(24, Math.floor(width / 18)));
  const gap = 4;
  const totalGap = gap * (barCount - 1);
  const barWidth = Math.max(4, (width - 24 - totalGap) / barCount);
  const startX = x0 + 12;
  const usableBins = Math.floor(buffers.freqData.length * 0.55);

  for (let i = 0; i < barCount; i++) {
    // Logarithmic-like mapping so bass/mids/highs are balanced visually
    const t0 = Math.pow(i / barCount, 1.45);
    const t1 = Math.pow((i + 1) / barCount, 1.45);
    const binStart = Math.floor(t0 * usableBins);
    const binEnd = Math.max(binStart + 1, Math.floor(t1 * usableBins));

    let peak = 0;
    for (let b = binStart; b < binEnd; b++) {
      if (buffers.freqData[b] > peak) peak = buffers.freqData[b];
    }

    const norm = peak / 255;
    const barH = Math.max(2, norm * (height - 20));
    const bx = startX + i * (barWidth + gap);
    const by = y0 + height - barH - 6;

    const grad = ctx.createLinearGradient(bx, y0 + height, bx, y0 + 10);
    grad.addColorStop(0, '#3B82F6');
    grad.addColorStop(0.55, '#8B5CF6');
    grad.addColorStop(1, '#22D3EE');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bx, by, barWidth, barH, [3, 3, 1, 1]);
    ctx.fill();

    // Falling peak cap
    if (norm >= buffers.peakCaps[i]) {
      buffers.peakCaps[i] = norm;
    } else {
      buffers.peakCaps[i] = Math.max(0, buffers.peakCaps[i] - 0.014);
    }

    const capY = y0 + height - buffers.peakCaps[i] * (height - 20) - 9;
    ctx.fillStyle = buffers.peakCaps[i] > 0.02 ? '#67E8F9' : 'rgba(103, 232, 249, 0.2)';
    ctx.fillRect(bx, capY, barWidth, 2);
  }
}

function drawSpectrumCurve(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  width: number,
  height: number,
  buffers: VisualizerBuffers,
  overlayOnly: boolean
): void {
  const usableBins = Math.floor(buffers.freqData.length * 0.52);
  const points = 96;

  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const ratio = i / (points - 1);
    const binIndex = Math.min(
      usableBins - 1,
      Math.floor(Math.pow(ratio, 1.5) * usableBins)
    );
    const val = buffers.freqData[binIndex] / 255;
    const px = x0 + ratio * width;
    const py = y0 + height - 8 - val * (height - 22);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }

  ctx.strokeStyle = overlayOnly ? 'rgba(34, 211, 238, 0.85)' : '#22D3EE';
  ctx.lineWidth = overlayOnly ? 1.75 : 2.5;
  ctx.stroke();

  if (!overlayOnly) {
    ctx.lineTo(x0 + width, y0 + height);
    ctx.lineTo(x0, y0 + height);
    ctx.closePath();
    const fillGrad = ctx.createLinearGradient(0, y0, 0, y0 + height);
    fillGrad.addColorStop(0, 'rgba(139, 92, 246, 0.42)');
    fillGrad.addColorStop(0.65, 'rgba(59, 130, 246, 0.16)');
    fillGrad.addColorStop(1, 'rgba(9, 11, 18, 0.02)');
    ctx.fillStyle = fillGrad;
    ctx.fill();
  }
  ctx.restore();
}

function drawWaveform(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  width: number,
  height: number,
  buffers: VisualizerBuffers
): void {
  const midY = y0 + height / 2;

  // Center zero line
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, midY);
  ctx.lineTo(x0 + width, midY);
  ctx.stroke();

  const data = buffers.timeData;
  const sliceWidth = width / data.length;

  const lineGrad = ctx.createLinearGradient(x0, 0, x0 + width, 0);
  lineGrad.addColorStop(0, '#3B82F6');
  lineGrad.addColorStop(0.5, '#22D3EE');
  lineGrad.addColorStop(1, '#A855F7');

  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 2.2;
  ctx.beginPath();

  let x = x0;
  for (let i = 0; i < data.length; i++) {
    const v = (data[i] - 128) / 128;
    const y = midY + v * (height * 0.44);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    x += sliceWidth;
  }

  ctx.stroke();
  ctx.restore();
}
