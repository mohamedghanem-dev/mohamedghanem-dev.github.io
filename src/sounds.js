// Tiny synthesized sounds — no audio files needed.
let ctx;
function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  return ctx;
}

function tone({ freq, duration, delay = 0, type = "sine", gain = 0.15 }) {
  const audioCtx = getCtx();
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const start = audioCtx.currentTime + delay;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playSend() {
  try {
    tone({ freq: 720, duration: 0.09, type: "sine" });
    tone({ freq: 980, duration: 0.09, delay: 0.05, type: "sine" });
  } catch {
    /* ignore autoplay restrictions */
  }
}

export function playReceive() {
  try {
    tone({ freq: 560, duration: 0.11, type: "sine" });
    tone({ freq: 440, duration: 0.14, delay: 0.06, type: "sine" });
  } catch {
    /* ignore */
  }
}
