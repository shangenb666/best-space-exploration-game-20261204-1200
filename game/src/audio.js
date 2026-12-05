// Generated WebAudio bleeps — no sound files, no network. The context is created on the
// first user gesture (browsers suspend it before that) and every sound is a short
// oscillator envelope, so nothing here can fail loudly: a missing AudioContext just means
// silence.

export function createAudio() {
  let ctx = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** Call from a user gesture (click, keypress) so the browser lets sound start. */
  function unlock() {
    const ac = ensure();
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  }

  function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null) {
    const ac = ensure();
    if (!ac || ac.state !== 'running') return;
    try {
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      amp.gain.setValueAtTime(gain, ac.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is decoration: a failure here never stops the game.
    }
  }

  return {
    unlock,
    shoot() { tone(720, 0.09, 'square', 0.05, 240); },
    hit() { tone(140, 0.16, 'sawtooth', 0.09, 70); },
    chart() { tone(520, 0.12, 'sine', 0.08); tone(780, 0.18, 'sine', 0.08); },
    coin() { tone(880, 0.1, 'sine', 0.07, 1320); },
    dock() { tone(330, 0.14, 'triangle', 0.08, 440); },
    jump() { tone(220, 0.4, 'sine', 0.08, 880); },
    click() { tone(660, 0.05, 'square', 0.04); },
    alarm() { tone(180, 0.3, 'sawtooth', 0.09, 120); },
    /** A soft tick while the mining laser works a rock. */
    mine() { tone(190, 0.07, 'triangle', 0.04, 150); },
    /** A rising blip as a scan progresses. */
    scan() { tone(440, 0.06, 'sine', 0.04, 520); },
  };
}
