// Synthesized sound via WebAudio: no audio files, nothing fetched, and the game
// plays fine with sound off or unavailable. The context is created on the first
// user gesture; every call is guarded, so a missing AudioContext never breaks play.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted || !ensure()) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const t0 = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone(880, 0.09, 'square', 0.16, 440);
    },
    pop() {
      tone(220, 0.16, 'triangle', 0.3, 60);
      tone(660, 0.1, 'sine', 0.18, 990, 0.02);
    },
    chime() {
      tone(1046, 0.18, 'sine', 0.22);
      tone(1568, 0.24, 'sine', 0.18, null, 0.07);
    },
    hit() {
      tone(140, 0.3, 'sawtooth', 0.32, 50);
    },
    waveClear() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'sine', 0.22, null, i * 0.09));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.24, null, i * 0.16));
    },
  };
}
