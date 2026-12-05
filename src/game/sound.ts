/**
 * Clean Web Audio API synthesized tabletop sound effects.
 * Zero external dependencies or audio files that could fail to load.
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freqStart: number,
  freqEnd: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const soundFx = {
  playCard(enabled: boolean) {
    if (!enabled) return;
    playTone(320, 140, 0.09, 'triangle', 0.12);
    playTone(760, 420, 0.045, 'sine', 0.05, 0.01);
  },

  drawCard(enabled: boolean) {
    if (!enabled) return;
    playTone(210, 480, 0.08, 'sine', 0.07);
  },

  actionSkip(enabled: boolean) {
    if (!enabled) return;
    playTone(460, 260, 0.12, 'sawtooth', 0.06);
    playTone(260, 180, 0.14, 'triangle', 0.07, 0.09);
  },

  actionReverse(enabled: boolean) {
    if (!enabled) return;
    playTone(280, 620, 0.12, 'triangle', 0.08);
    playTone(620, 310, 0.12, 'triangle', 0.08, 0.11);
  },

  flipSide(enabled: boolean, toDark: boolean) {
    if (!enabled) return;
    if (toDark) {
      playTone(540, 220, 0.22, 'triangle', 0.11, 0);
      playTone(360, 140, 0.28, 'sawtooth', 0.06, 0.12);
    } else {
      playTone(260, 620, 0.2, 'triangle', 0.11, 0);
      playTone(440, 880, 0.24, 'sine', 0.08, 0.12);
    }
  },

  actionDraw(enabled: boolean) {
    if (!enabled) return;
    playTone(240, 200, 0.1, 'triangle', 0.09, 0);
    playTone(200, 150, 0.14, 'triangle', 0.1, 0.09);
  },

  wildSelect(enabled: boolean) {
    if (!enabled) return;
    playTone(440, 554, 0.12, 'sine', 0.08, 0);
    playTone(554, 659, 0.15, 'sine', 0.08, 0.08);
  },

  unoCall(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 523.25, 0.11, 'triangle', 0.11, 0);
    playTone(659.25, 659.25, 0.11, 'triangle', 0.11, 0.09);
    playTone(783.99, 1046.5, 0.24, 'triangle', 0.12, 0.18);
  },

  penalty(enabled: boolean) {
    if (!enabled) return;
    playTone(190, 120, 0.22, 'sawtooth', 0.07, 0);
    playTone(150, 95, 0.25, 'sawtooth', 0.07, 0.14);
  },

  roundWin(enabled: boolean) {
    if (!enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      playTone(freq, freq * 1.01, 0.24, 'triangle', 0.1, i * 0.09);
    });
  },

  click(enabled: boolean) {
    if (!enabled) return;
    playTone(520, 380, 0.04, 'sine', 0.04);
  },
};
