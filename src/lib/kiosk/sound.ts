import type { CardTone } from './messages';

// Short synthesized chimes, one per result, so the officer at the door hears
// the outcome without looking. No audio files. Browsers only allow sound after
// a key press or click, and a USB scanner's keystrokes count.

const NOTES: Record<CardTone, number[]> = {
  green: [784, 1175], // rising fifth: you're in
  blue: [659, 880, 1319], // three-note lift: first check-in
  yellow: [587, 587], // same note twice: already counted
  red: [233, 196], // falling, low: not saved
};

let ctx: AudioContext | null = null;

export function chime(tone: CardTone) {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    NOTES[tone].forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = tone === 'red' ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      const start = t0 + i * 0.085;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(tone === 'red' ? 0.22 : 0.16, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.26);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  } catch {
    // No audio (blocked, unsupported): the screen still shows the result.
  }
}
