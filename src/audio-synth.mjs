/** Zero-asset Web Audio API ambient soundscape & chime synthesizer (100% procedural MIT DSP). */

export function createAudioEngine() {
  let ctx = null;
  let activeNodes = [];
  let masterGain = null;
  let currentMode = 'off';
  let volume = 0.25;

  const ensureCtx = () => {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return ctx;
  };

  const stopAmbient = () => {
    for (const n of activeNodes) {
      try { n.stop?.(); } catch {}
      try { n.disconnect?.(); } catch {}
    }
    activeNodes = [];
    masterGain = null;
    currentMode = 'off';
  };

  const startAmbient = (mode) => {
    stopAmbient();
    if (!mode || mode === 'off') return;
    const ac = ensureCtx();
    if (!ac) return;
    currentMode = mode;

    const gain = ac.createGain();
    gain.gain.value = volume;
    gain.connect(ac.destination);
    masterGain = gain;
    activeNodes.push(gain);

    if (mode === 'brown' || mode === 'rain' || mode === 'pink') {
      const length = ac.sampleRate * 3;
      const buffer = ac.createBuffer(1, length, ac.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        if (mode === 'pink') {
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.96300 * b1 + white * 0.2965164;
          b2 = 0.57000 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
        } else {
          last = (last + 0.02 * white) / 1.02;
          data[i] = mode === 'brown' ? last * 3.0 : (white * 0.25 + last * 1.4);
        }
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ac.createBiquadFilter();
      filter.type = mode === 'brown' ? 'lowpass' : mode === 'pink' ? 'lowpass' : 'bandpass';
      filter.frequency.value = mode === 'brown' ? 320 : mode === 'pink' ? 1600 : 1200;
      filter.Q.value = mode === 'brown' ? 0.7 : 0.45;

      src.connect(filter);
      filter.connect(gain);
      src.start();
      activeNodes.push(src, filter);
    } else if (mode === 'drone') {
      for (const freq of [174, 261.63, 348]) {
        const osc = ac.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ac.createGain();
        g.gain.value = 0.08;
        osc.connect(g);
        g.connect(gain);
        osc.start();
        activeNodes.push(osc, g);
      }
    }
  };

  const setVolume = (v) => {
    volume = Math.max(0, Math.min(1, Number(v) || 0));
    if (masterGain) masterGain.gain.value = volume;
  };

  const playChime = (kind = 'bell') => {
    const ac = ensureCtx();
    if (!ac) return;
    const notes = kind === 'turn' ? [523.25, 659.25] : [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ac.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.05, volume * 0.6), start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.8);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(start + 0.85);
    });
  };

  return {
    startAmbient,
    stopAmbient,
    setVolume,
    playChime,
    getMode: () => currentMode,
    dispose: () => {
      stopAmbient();
      try { ctx?.close?.(); } catch {}
      ctx = null;
    },
  };
}
