import type { Project } from '../types';
import { midiToHz } from '../theory/music';
import { clamp } from '../util';
import type { WireEvent } from './events';
import { trackAudible, type MixGraph } from './graph';
import { secondsPerTick } from './timeline';

export type LiveVoice = { startTime: number; stop: (when: number) => void };

export type BassVoice = {
  osc: OscillatorNode;
  harm: OscillatorNode;
  gain: GainNode;
  freq: number;
  until: number;
  level: number;
};

function stopNode(node: AudioScheduledSourceNode, when: number): void {
  try {
    node.stop(when);
  } catch {
    /* already stopped */
  }
}

export function triggerWire(
  ctx: BaseAudioContext,
  graph: MixGraph,
  buffers: Map<string, AudioBuffer>,
  project: Project,
  ev: WireEvent,
  bass: Map<string, BassVoice>,
  endLimit?: number,
): LiveVoice | null {
  const time = ev.audioTime;
  if (endLimit !== undefined && time >= endLimit - 0.01) return null;
  const spt = secondsPerTick(project, project.bpm);
  const limit = endLimit ?? time + 30;

  if (ev.kind === 'metro' || ev.kind === 'sample') {
    const buffer = buffers.get(ev.sampleId ?? '');
    if (!buffer) return null;
    const chain = ev.kind === 'metro' ? null : graph.tracks.get(ev.trackId);
    if (ev.kind === 'sample' && !chain) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(clamp(ev.velocity, 0, 1), time);
    src.connect(gain);
    gain.connect(ev.kind === 'metro' ? graph.click : chain!.input);
    const dur = Math.min(buffer.duration, Math.max(0.02, limit - time));
    src.start(time);
    stopNode(src, time + dur);
    if (ev.kind === 'sample' && (ev.sampleId ?? '').includes('kick')) duck(graph, project, ev.trackId, time);
    return {
      startTime: time,
      stop: (when) => {
        gain.gain.cancelScheduledValues(when);
        gain.gain.setValueAtTime(0, when);
        stopNode(src, when);
      },
    };
  }

  if (ev.kind === 'audio') {
    const chain = graph.tracks.get(ev.trackId);
    const buffer = buffers.get(ev.sampleId ?? '');
    if (!chain || !buffer) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(chain.input);
    const want = (ev.durationTicks ?? 0) * spt;
    const dur = Math.min(buffer.duration, want > 0 ? want : buffer.duration, Math.max(0.02, limit - time));
    src.start(time, 0, dur);
    return { startTime: time, stop: (when) => stopNode(src, when) };
  }

  if (ev.kind === 'midi' && ev.pitch !== undefined) {
    const chain = graph.tracks.get(ev.trackId);
    if (!chain) return null;
    const freq = Math.max(20, midiToHz(ev.pitch));
    const dur = Math.max(0.05, (ev.durationTicks ?? project.ticksPerBeat) * spt);
    const vel = clamp(ev.velocity, 0.02, 1);
    if (ev.mono) return trigger808(ctx, chain.input, bass, ev.trackId, time, freq, dur, vel, limit);
    return triggerPoly(ctx, chain.input, time, freq, dur, vel * 0.46, limit);
  }
  return null;
}

function triggerPoly(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  freq: number,
  dur: number,
  vel: number,
  limit: number,
): LiveVoice {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(2800, freq * 5), time);
  filter.Q.setValueAtTime(0.6, time);
  const body = ctx.createOscillator();
  const air = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  const airGain = ctx.createGain();
  body.type = 'sine';
  air.type = 'triangle';
  body.frequency.setValueAtTime(freq, time);
  air.frequency.setValueAtTime(freq * 2.003, time);
  bodyGain.gain.setValueAtTime(0.78, time);
  airGain.gain.setValueAtTime(0.16, time);
  body.connect(bodyGain);
  air.connect(airGain);
  bodyGain.connect(filter);
  airGain.connect(filter);
  const gain = ctx.createGain();
  const peak = Math.max(0.0002, vel);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(peak, time + 0.018);
  const end = Math.min(limit - 0.02, time + dur + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, Math.max(time + 0.05, end));
  filter.connect(gain);
  gain.connect(dest);
  body.start(time);
  air.start(time);
  stopNode(body, end + 0.02);
  stopNode(air, end + 0.02);
  return {
    startTime: time,
    stop: (when) => {
      gain.gain.cancelScheduledValues(when);
      gain.gain.setValueAtTime(0, when);
      stopNode(body, when);
      stopNode(air, when);
    },
  };
}

function trigger808(
  ctx: BaseAudioContext,
  dest: AudioNode,
  bass: Map<string, BassVoice>,
  trackId: string,
  time: number,
  freq: number,
  dur: number,
  vel: number,
  limit: number,
): LiveVoice {
  const prev = bass.get(trackId);
  let startFreq = freq;
  if (prev && prev.until > time - 0.03) {
    startFreq = Math.max(20, prev.freq);
    prev.gain.gain.cancelScheduledValues(time);
    prev.gain.gain.setValueAtTime(Math.max(0.0002, prev.level), time);
    prev.gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.03);
    stopNode(prev.osc, time + 0.04);
    stopNode(prev.harm, time + 0.04);
  }
  const osc = ctx.createOscillator();
  const harm = ctx.createOscillator();
  const harmGain = ctx.createGain();
  const gain = ctx.createGain();
  osc.type = 'sine';
  harm.type = 'sine';
  harmGain.gain.setValueAtTime(0.28, time);
  osc.frequency.setValueAtTime(startFreq, time);
  harm.frequency.setValueAtTime(startFreq * 2, time);
  if (Math.abs(startFreq - freq) > 0.5) {
    osc.frequency.exponentialRampToValueAtTime(freq, time + 0.045);
    harm.frequency.exponentialRampToValueAtTime(freq * 2, time + 0.045);
  }
  const dropAt = Math.min(limit - 0.05, time + Math.max(0.28, dur));
  const landed = Math.max(time + 0.08, dropAt);
  osc.frequency.exponentialRampToValueAtTime(Math.max(22, freq * 0.62), landed);
  harm.frequency.exponentialRampToValueAtTime(Math.max(44, freq * 1.24), landed);
  const peak = Math.max(0.0002, vel * 0.82);
  const release = Math.min(limit - 0.02, time + Math.max(0.28, dur + 0.12));
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(peak, time + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, Math.max(time + 0.05, release));
  osc.connect(gain);
  harm.connect(harmGain);
  harmGain.connect(gain);
  gain.connect(dest);
  osc.start(time);
  harm.start(time);
  stopNode(osc, release + 0.03);
  stopNode(harm, release + 0.03);
  bass.set(trackId, { osc, harm, gain, freq, until: release, level: peak });
  return {
    startTime: time,
    stop: (when) => {
      gain.gain.cancelScheduledValues(when);
      gain.gain.setValueAtTime(0, when);
      stopNode(osc, when);
      stopNode(harm, when);
      if (bass.get(trackId)?.osc === osc) bass.delete(trackId);
    },
  };
}

function duck(graph: MixGraph, project: Project, sourceId: string, time: number): void {
  const source = project.tracks.find((t) => t.id === sourceId);
  if (!source || !trackAudible(source, project.tracks)) return;
  for (const track of project.tracks) {
    for (const fx of track.effects) {
      if (fx.type !== 'sidechain' || fx.sourceTrackId !== sourceId) continue;
      const gain = graph.tracks.get(track.id)?.sidechain.gain;
      if (!gain) continue;
      const depth = 1 - clamp(fx.amount, 0, 1) * 0.88;
      gain.cancelScheduledValues(time);
      gain.setValueAtTime(1, time);
      gain.linearRampToValueAtTime(depth, time + 0.008);
      gain.linearRampToValueAtTime(1, time + 0.18);
    }
  }
}
