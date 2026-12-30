// Todo o som é sintetizado na hora: nenhuma gravação, nenhuma música de terceiros.
const Som = (() => {
  let c, m, mudo = false, ruidoBuf;
  function liga() {
    try {
      if (!c) {
        c = new (window.AudioContext || window.webkitAudioContext)();
        m = c.createGain(); m.gain.value = mudo ? 0 : .7; m.connect(c.destination);
        ruidoBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (c.state === 'suspended') c.resume().catch(() => {});
    } catch (e) { c = null; }
  }
  const hz = n => 440 * 2 ** ((n - 69) / 12); // nota MIDI
  function nota(f, d = .3, { t = 'triangle', v = .15, em = 0, fim } = {}) {
    if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), a = c.currentTime + em;
    o.type = t; o.frequency.setValueAtTime(f, a); if (fim) o.frequency.exponentialRampToValueAtTime(fim, a + d);
    g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + .012); g.gain.exponentialRampToValueAtTime(.0001, a + d);
    o.connect(g).connect(m); o.start(a); o.stop(a + d + .05);
  }
  function chiado(d = .1, { v = .1, f = 3000, em = 0, tipo = 'bandpass' } = {}) {
    if (!c) return;
    const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), a = c.currentTime + em;
    s.buffer = ruidoBuf; b.type = tipo; b.frequency.value = f; g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(.0001, a + d);
    s.connect(b).connect(g).connect(m); s.start(a, Math.random()); s.stop(a + d + .05);
  }
  // som contínuo com volume ajustável
  function continuo(tipo, f) {
    if (!c) return { vol() {}, para() {} };
    const g = c.createGain(); g.gain.value = 0; let s;
    if (tipo === 'chiado') { s = c.createBufferSource(); s.buffer = ruidoBuf; s.loop = true; const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; s.connect(b).connect(g); }
    else { s = c.createOscillator(); s.type = tipo; s.frequency.value = f; s.connect(g); }
    g.connect(m); s.start();
    return { vol(v) { g.gain.setTargetAtTime(v, c.currentTime, .05); }, para() { try { g.gain.setTargetAtTime(0, c.currentTime, .1); s.stop(c.currentTime + .5); } catch (e) {} } };
  }
  function seq(bpm, passo) { let i = 0; const f = () => { if (c && c.state === 'running') passo(i++); }; const h = setInterval(f, 15000 / bpm); return () => clearInterval(h); }

  // caixinha de música: tema original
  const AC = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 65]];
  const MEL = [79, 0, 0, 76, 0, 0, 74, 0, 76, 0, 0, 72, 0, 0, 0, 0, 77, 0, 0, 76, 0, 0, 72, 0, 74, 0, 0, 0, 71, 0, 0, 0];
  const tema = () => seq(66, i => {
    const a = AC[(i >> 3) % 4]; nota(hz(a[[0, 2, 1, 3, 2, 1, 3, 2][i % 8]]), 1.1, { t: 'sine', v: .06 });
    if (i % 8 === 0) nota(hz(a[0] - 12), 2.4, { v: .07 });
    const n = MEL[i % 32]; if (n && (i >> 5) % 2) { nota(hz(n), 1.8, { t: 'sine', v: .08 }); nota(hz(n + 12), .7, { t: 'sine', v: .018 }); }
  });
  const grilos = () => seq(120, i => { if (i % 6 < 3) nota(4200 + (i % 3) * 60, .05, { t: 'sine', v: .012 }); if (i % 23 === 0) nota(300, .25, { t: 'sine', v: .025, fim: 210 }); });

  // três músicas de rádio inventadas para o jogo
  const RADIO = [
    { bpm: 128, b: [45, 45, 52, 45, 41, 41, 48, 41], l: [69, 0, 72, 76, 0, 74, 72, 0, 69, 0, 67, 69, 0, 0, 0, 0], t: 'square' },
    { bpm: 96, b: [48, 55, 52, 55, 45, 52, 43, 50], l: [76, 0, 0, 79, 0, 76, 74, 0, 72, 0, 74, 0, 76, 0, 0, 0], t: 'triangle' },
    { bpm: 146, b: [40, 40, 40, 43, 45, 45, 47, 47], l: [64, 67, 71, 0, 71, 69, 67, 0, 64, 0, 67, 69, 71, 0, 74, 0], t: 'sawtooth' },
  ];
  const radio = k => { const r = RADIO[k % 3]; return seq(r.bpm, i => {
    if (i % 2 === 0) nota(hz(r.b[(i >> 1) % 8]), .22, { t: 'sawtooth', v: .06 });
    const n = r.l[(i >> 0) % 16]; if (n) nota(hz(n), .26, { t: r.t, v: .05 });
    if (i % 4 === 0) nota(130, .12, { t: 'sine', v: .22, fim: 45 }); if (i % 8 === 4) chiado(.16, { v: .13, f: 1800 }); if (i % 2) chiado(.03, { v: .035, f: 8000 });
  }); };
  const locutor = () => seq(105, i => { if (i % 9 < 7) { const f = 105 + Math.random() * 55; nota(f, .13, { t: 'sawtooth', v: .05, fim: f * .85 }); nota(f * 5.2, .1, { t: 'sine', v: .02 }); } });

  return {
    liga, nota, chiado, continuo, hz, tema, grilos, radio, locutor,
    alterna() { mudo = !mudo; liga(); if (c) m.gain.value = mudo ? 0 : .7; return !mudo; },
    clique() { nota(520, .06, { v: .06 }); },
    ganho() { [72, 76, 79, 84].forEach((n, i) => nota(hz(n), .5, { v: .11, em: i * .1 })); },
    perda() { nota(300, .35, { v: .1, fim: 160 }); },
    ficha() { [2100, 2700, 1900].forEach((f, i) => nota(f, .18, { t: 'sine', v: .1, em: i * .09 })); chiado(.12, { v: .12, f: 900, em: .33 }); nota(180, .1, { v: .12, em: .33 }); },
    tec() { chiado(.03, { v: .3, f: 2500 }); chiado(.04, { v: .25, f: 1200, em: .07 }); },
    chute() { nota(170, .14, { t: 'sine', v: .35, fim: 60 }); },
    buzina() { nota(400, .22, { t: 'square', v: .05 }); nota(505, .22, { t: 'square', v: .05 }); nota(400, .3, { t: 'square', v: .05, em: .3 }); nota(505, .3, { t: 'square', v: .05, em: .3 }); },
    chama() { nota(425, 1, { t: 'sine', v: .09 }); },
    ocupado(n = 5) { for (let i = 0; i < n; i++) nota(425, .24, { t: 'sine', v: .09, em: i * .5 }); },
  };
})();
