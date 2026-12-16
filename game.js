// =========================================================
// 1. PLANTILLA DE LOS 10 LUCHADORES
// =========================================================
const CHARACTERS = [
  {
    id: "foto1", idx: 1, name: "Luis", nickname: "El Geógrafo",
    image: "assets/foto1.png", accentColor: "#70e000",
    maxHp: 190, speed: 5.5, power: 1.08,
    specialName: "CABEZAZO METEORO", specialType: "meteor_headbutt"
  },
  {
    id: "foto2", idx: 2, name: "Sergio", nickname: "El Africano",
    image: "assets/foto2.png", accentColor: "#00b4d8",
    maxHp: 185, speed: 6.0, power: 1.0,
    specialName: "ARPÓN DE PESCA", specialType: "harpoon"
  },
  {
    id: "foto3", idx: 3, name: "Álvaro", nickname: "El Casado",
    image: "assets/foto3.png", accentColor: "#ffd166",
    maxHp: 185, speed: 5.7, power: 1.0,
    specialName: "ANILLO DE BODAS", specialType: "wedding_ring"
  },
  {
    id: "foto4", idx: 4, name: "Chino", nickname: "El Asiático",
    image: "assets/foto4.png", accentColor: "#e63946",
    maxHp: 210, speed: 5.3, power: 1.12,
    specialName: "ARIETE SAMURÁI", specialType: "battering_ram"
  },
  {
    id: "foto5", idx: 5, name: "Dani", nickname: "El Prisas",
    image: "assets/foto5.png", accentColor: "#2ec4b6",
    maxHp: 175, speed: 7.0, power: 0.96,
    specialName: "HUIR RÁPIDO", specialType: "speed_escape"
  },
  {
    id: "foto6", idx: 6, name: "Lucas", nickname: "El Amasador",
    image: "assets/foto6.png", accentColor: "#f4a261",
    maxHp: 215, speed: 5.1, power: 1.15,
    specialName: "BARRA DE PAN", specialType: "baguette_slam"
  },
  {
    id: "foto7", idx: 7, name: "Javier", nickname: "El Sereno",
    image: "assets/foto7.png", accentColor: "#90e0ef",
    maxHp: 190, speed: 5.4, power: 1.05,
    specialName: "GRITO DEVASTADOR", specialType: "sonic_scream"
  },
  {
    id: "foto8", idx: 8, name: "El Diego", nickname: "El Dibujos",
    image: "assets/foto8.png", accentColor: "#ff595e",
    maxHp: 175, speed: 6.2, power: 0.98,
    specialName: "LLUVIA DE DIBUJOS", specialType: "throw_drawings"
  },
  {
    id: "foto9", idx: 9, name: "El Diego", nickname: "El Rápido",
    image: "assets/foto9.png", accentColor: "#c9ada7",
    maxHp: 185, speed: 5.8, power: 0.97,
    specialName: "ABURRIR AL RIVAL", specialType: "bore_opponent"
  },
  {
    id: "foto10", idx: 10, name: "Jorge", nickname: "El Progre",
    image: "assets/foto10.png", accentColor: "#ffca3a",
    maxHp: 185, speed: 6.1, power: 1.0,
    specialName: "LLUVIA DE PLÁTANOS", specialType: "throw_bananas"
  }
];

const AI_DIFFICULTY = {
  easy:   { reaction: 24, blockChance: 0.14, maxBlocks: 1, cdMin: 46, cdMax: 74, spChance: 0.015, aggr: 0.38 },
  normal: { reaction: 14, blockChance: 0.26, maxBlocks: 2, cdMin: 28, cdMax: 48, spChance: 0.032, aggr: 0.56 },
  hard:   { reaction: 6,  blockChance: 0.46, maxBlocks: 3, cdMin: 14, cdMax: 28, spChance: 0.06,  aggr: 0.78 }
};

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// =========================================================
// 2. AUDIO MANAGER HÍBRIDO (MP3 REALES + SYNTH + NARRADOR)
// =========================================================
const AudioManager = (() => {
  let ctx = null;
  let noiseBuf = null;
  let muted = false;
  let unlocked = false;
  let currentMode = null; // "menu" | "fight"
  let bgmTimer = null;
  let bgmStep = 0;

  const sfxBuffers = {};
  const bgmElements = {};
  const bgmAvailable = {};
  const BGM_VOL = 0.34;
  const DUCK_LEVEL = 0.12 / 0.34; // la música baja al 12% mientras habla el narrador
  let bgmDuck = 1;
  let duckAnim = null, duckTimer = null, duckUntil = 0;
  let crowdAudio = null, crowdAvailable = false, crowdFade = null, crowdStopTimer = null;
  const SFX_NAMES = [
    "punch", "kick", "heavy", "block", "super_flash", "ko",
    "special_1", "special_2", "special_3", "special_4", "special_5",
    "special_6", "special_7", "special_8", "special_9", "special_10"
  ];

  function ensureCtx() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = ctx.sampleRate * 0.6;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      buildVoiceBus();
      VOICE_NAMES.forEach(decodeVoice);
    }
    if (ctx.state === "suspended") ctx.resume();
  }

  function preloadFiles() {
    // Cargar BGM reales si existen
    ["bgm_menu", "bgm_fight"].forEach((key) => {
      const audio = new Audio(`assets/audio/${key}.mp3`);
      audio.loop = true;
      audio.volume = BGM_VOL * bgmDuck;
      audio.addEventListener("canplaythrough", () => {
        bgmAvailable[key] = true;
        bgmElements[key] = audio;
        if (unlocked && !muted && ((key === "bgm_menu" && currentMode === "menu") || (key === "bgm_fight" && currentMode === "fight"))) {
          stopSynthBGM();
          audio.play().catch(() => {});
        }
      }, { once: true });
      audio.addEventListener("error", () => { bgmAvailable[key] = false; }, { once: true });
    });

    // Público real (vítores de estadio). Si no existe el MP3, el público queda desactivado.
    const crowd = new Audio("assets/audio/crowd.mp3");
    crowd.loop = true;
    crowd.volume = 0;
    crowd.addEventListener("canplaythrough", () => { crowdAvailable = true; crowdAudio = crowd; }, { once: true });
    crowd.addEventListener("error", () => { crowdAvailable = false; }, { once: true });

    // Cargar SFX reales si existen
    SFX_NAMES.forEach((name) => {
      fetch(`assets/audio/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((ab) => {
          ensureCtx();
          return ctx.decodeAudioData(ab);
        })
        .then((buf) => { sfxBuffers[name] = buf; })
        .catch(() => {});
    });
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    ensureCtx();
    preloadFiles();
    setBGM(currentMode || "menu");
  }

  function stopSynthBGM() {
    if (bgmTimer) { clearTimeout(bgmTimer); bgmTimer = null; }
  }

  function stopRealBGM() {
    Object.values(bgmElements).forEach((a) => { a.pause(); });
  }

  // Secuenciador arcade rock/synthwave como respaldo musical continuo
  function tickSynthBGM() {
    if (muted || !currentMode) return;
    const key = currentMode === "fight" ? "bgm_fight" : "bgm_menu";
    if (bgmAvailable[key]) return;

    ensureCtx();
    const now = ctx.currentTime;
    const lowHp = state && state.phase === "fight" && (state.p1.hp < state.p1.maxHp * 0.3 || state.p2.hp < state.p2.maxHp * 0.3);
    const bpm = currentMode === "fight" ? (lowHp ? 152 : 136) : 112;
    const stepMs = (60000 / bpm) / 2; // corcheas

    const s = bgmStep % 16;
    const bassMenu  = [110, 0, 110, 130.8, 146.8, 0, 130.8, 98, 110, 0, 110, 164.8, 146.8, 130.8, 110, 98];
    const bassFight = [82.4, 82.4, 98, 82.4, 110, 82.4, 123.5, 110, 82.4, 82.4, 146.8, 130.8, 110, 98, 92.5, 82.4];
    const leadFight = [329.6, 0, 392, 0, 440, 392, 329.6, 293.7, 329.6, 0, 493.9, 440, 392, 0, 329.6, 0];
    const leadMenu  = [220, 261.6, 329.6, 0, 293.7, 261.6, 220, 0, 220, 293.7, 329.6, 392, 329.6, 0, 261.6, 0];

    const bassFreq = (currentMode === "fight" ? bassFight : bassMenu)[s];
    const leadFreq = (currentMode === "fight" ? leadFight : leadMenu)[s];

    // Bombo en tiempos fuertes
    if (s % 4 === 0 || (currentMode === "fight" && s === 10)) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(125, now);
      o.frequency.exponentialRampToValueAtTime(36, now + 0.11);
      g.gain.setValueAtTime(0.22 * bgmDuck, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.13);
    }

    // Caja con ruido filtrado
    if (s === 4 || s === 12) {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1100;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11 * bgmDuck, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      n.connect(f); f.connect(g); g.connect(ctx.destination);
      n.start(now); n.stop(now + 0.1);
    }

    // Bajo pulsante
    if (bassFreq > 0) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = "sawtooth"; o.frequency.value = bassFreq;
      f.type = "lowpass"; f.frequency.value = 420;
      g.gain.setValueAtTime(0.11 * bgmDuck, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(f); f.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.19);
    }

    // Melodía arcade
    if (leadFreq > 0) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = currentMode === "fight" ? "square" : "triangle";
      o.frequency.value = leadFreq;
      g.gain.setValueAtTime(0.045 * bgmDuck, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.17);
    }

    bgmStep++;
    bgmTimer = setTimeout(tickSynthBGM, stepMs);
  }

  function setBGM(mode) {
    currentMode = mode;
    stopSynthBGM();
    stopRealBGM();
    if (!unlocked || muted || !mode) return;
    const key = mode === "fight" ? "bgm_fight" : "bgm_menu";
    if (bgmAvailable[key] && bgmElements[key]) {
      bgmElements[key].currentTime = 0;
      bgmElements[key].play().catch(() => {});
    } else {
      bgmStep = 0;
      tickSynthBGM();
    }
  }

  function toggleMute() {
    muted = !muted;
    document.querySelectorAll("#btn-mute-select, #btn-mute-fight").forEach((b) => {
      b.textContent = muted ? "🔇" : "🔊";
    });
    if (muted) { stopSynthBGM(); stopRealBGM(); stopVoices(); }
    else setBGM(currentMode || "menu");
  }

  function playNoiseHit(freq, q, dur, vol = 0.25) {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter(); flt.type = "bandpass"; flt.frequency.value = freq; flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt); flt.connect(g); g.connect(ctx.destination);
    src.start(now); src.stop(now + dur + 0.02);
  }

  function playSweep(f1, f2, dur, type = "sawtooth", vol = 0.22) {
    const now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, now);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(now); o.stop(now + dur + 0.02);
  }

  function playSFX(name) {
    if (muted) return;
    ensureCtx();

    // Si existe el MP3 real descargado, reproducirlo con baja latencia
    if (sfxBuffers[name]) {
      const src = ctx.createBufferSource();
      src.buffer = sfxBuffers[name];
      const gain = ctx.createGain();
      gain.gain.value = 0.85;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      return;
    }

    // Respaldo procedural multicapa (pegada + ruido filtrado)
    switch (name) {
      case "punch":
        playSweep(190, 52, 0.1, "triangle", 0.3);
        playNoiseHit(900, 1.2, 0.08, 0.24);
        break;
      case "kick":
        playSweep(150, 38, 0.16, "sawtooth", 0.3);
        playNoiseHit(600, 1.0, 0.13, 0.28);
        break;
      case "heavy":
        playSweep(130, 28, 0.24, "sawtooth", 0.38);
        playNoiseHit(450, 0.8, 0.2, 0.34);
        break;
      case "block":
        playSweep(850, 420, 0.08, "square", 0.16);
        playNoiseHit(2200, 3, 0.06, 0.18);
        break;
      case "dash":
        playNoiseHit(1600, 1.5, 0.12, 0.16);
        break;
      case "grab":
        playSweep(240, 80, 0.18, "square", 0.24);
        playNoiseHit(700, 1.2, 0.14, 0.25);
        break;
      case "super_flash":
        playSweep(160, 1280, 0.32, "sawtooth", 0.26);
        playSweep(90, 35, 0.45, "sine", 0.35);
        playNoiseHit(1800, 1.0, 0.28, 0.24);
        break;
      case "ko":
        playSweep(140, 24, 0.85, "sawtooth", 0.4);
        playNoiseHit(320, 0.7, 0.65, 0.35);
        break;
      // 10 sonidos únicos de respaldo para cada personaje
      case "special_1": playSweep(90, 28, 0.55, "sawtooth", 0.38); playNoiseHit(350, 0.6, 0.5, 0.35); break; // Luis: Meteoro
      case "special_2": playSweep(900, 260, 0.22, "triangle", 0.28); playNoiseHit(2400, 2.5, 0.18, 0.26); break; // Sergio: Arpón
      case "special_3": playSweep(1046, 1568, 0.4, "sine", 0.24); playSweep(1318, 2093, 0.35, "triangle", 0.16); break; // Álvaro: Campana
      case "special_4": playNoiseHit(3200, 3.0, 0.22, 0.34); playSweep(420, 90, 0.32, "sawtooth", 0.32); break; // Chino: Katana + ariete
      case "special_5": playSweep(520, 1400, 0.26, "sine", 0.22); playNoiseHit(1900, 1.4, 0.25, 0.22); break; // Dani: Sprint + sirena
      case "special_6": playSweep(220, 60, 0.22, "triangle", 0.4); playNoiseHit(520, 1.6, 0.15, 0.3); break; // Lucas: Bonk pan
      case "special_7": playSweep(320, 110, 0.6, "sawtooth", 0.32); playNoiseHit(1000, 0.9, 0.55, 0.32); break; // Javier: Grito
      case "special_8": playNoiseHit(2600, 2.2, 0.12, 0.24); setTimeout(() => playNoiseHit(2800, 2.2, 0.12, 0.22), 90); break; // Diego Dibujos
      case "special_9": playSweep(480, 140, 0.55, "sine", 0.24); break; // Diego Rápido: Sopor
      case "special_10": playSweep(340, 980, 0.22, "triangle", 0.26); break; // Jorge: Plátano cartoon
      default: playSweep(200, 60, 0.14, "square", 0.2);
    }
  }

  // Respaldo con la voz del sistema cuando no existe el MP3 del narrador
  function announce(text) {
    if (muted || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "es-ES";
      u.rate = 1.18;
      u.pitch = 0.72;
      u.volume = 0.85;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  // ---------- NARRADOR: voces pre-generadas + bus de megafonía de estadio ----------
  const VOICE_NAMES = ["intro_p1", "intro_p2", "fight_start", "round_2", "round_final", "ko"];
  for (let i = 1; i <= 10; i++) VOICE_NAMES.push(`fighter_${i}`, `super_${i}`, `winner_${i}`);
  const voiceRaw = {};      // ArrayBuffers descargados antes de desbloquear el audio
  const voiceBuffers = {};  // AudioBuffers decodificados
  let voiceBus = null;
  let activeVoices = [];

  function prefetchVoices() {
    VOICE_NAMES.forEach((name) => {
      fetch(`assets/audio/voices/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((ab) => { voiceRaw[name] = ab; if (ctx) decodeVoice(name); })
        .catch(() => {});
    });
  }

  function decodeVoice(name) {
    const ab = voiceRaw[name];
    if (!ab || voiceBuffers[name]) return;
    ctx.decodeAudioData(ab.slice(0)).then((buf) => { voiceBuffers[name] = buf; }).catch(() => {});
  }

  // Respuesta al impulso procedural: reflexiones tempranas + cola difusa de pabellón
  function buildImpulseResponse(seconds, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * seconds);
    const ir = ctx.createBuffer(2, len, rate);
    const reflStep = Math.floor(rate * 0.047);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        let v = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
        if (t < 0.25 && i % reflStep < 40) v += (Math.random() * 2 - 1) * 0.35 * (1 - t * 4);
        d[i] = v;
      }
    }
    return ir;
  }

  // Saturación cálida sutil (voz gritada al micro)
  function makeWarmCurve(amount) {
    const n = 1024, curve = new Float32Array(n);
    const norm = Math.tanh(amount);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * amount) / norm;
    }
    return curve;
  }

  // Micro de estadio: pasa-altos -> presencia -> saturación -> compresor -> eco corto + reverb ligera
  function buildVoiceBus() {
    if (voiceBus) return;
    const input = ctx.createGain();
    input.gain.value = 1.0;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 180;
    const presence = ctx.createBiquadFilter(); presence.type = "peaking";
    presence.frequency.value = 3000; presence.Q.value = 1.0; presence.gain.value = 8;
    const shaper = ctx.createWaveShaper(); shaper.curve = makeWarmCurve(1.8); shaper.oversample = "2x";
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -24; comp.knee.value = 8; comp.ratio.value = 10;
    comp.attack.value = 0.003; comp.release.value = 0.2;
    const dry = ctx.createGain(); dry.gain.value = 0.9;
    const delay = ctx.createDelay(0.5); delay.delayTime.value = 0.095;
    const fb = ctx.createGain(); fb.gain.value = 0.22;
    const dlp = ctx.createBiquadFilter(); dlp.type = "lowpass"; dlp.frequency.value = 2400;
    const dmix = ctx.createGain(); dmix.gain.value = 0.3;
    const conv = ctx.createConvolver(); conv.buffer = buildImpulseResponse(1.3, 4.0);
    const wet = ctx.createGain(); wet.gain.value = 0.16;

    input.connect(hp); hp.connect(presence); presence.connect(shaper); shaper.connect(comp);
    comp.connect(dry); dry.connect(ctx.destination);
    comp.connect(delay); delay.connect(dlp); dlp.connect(fb); fb.connect(delay);
    dlp.connect(dmix); dmix.connect(ctx.destination);
    comp.connect(conv); conv.connect(wet); wet.connect(ctx.destination);
    voiceBus = input;
  }

  // ---------- Auto-ducking de la música mientras habla el narrador ----------
  function applyBgmVolume() {
    Object.values(bgmElements).forEach((a) => { a.volume = BGM_VOL * bgmDuck; });
  }

  function rampDuck(target, ms) {
    if (duckAnim) clearInterval(duckAnim);
    const start = bgmDuck, t0 = performance.now();
    duckAnim = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      bgmDuck = start + (target - start) * k;
      applyBgmVolume();
      if (k >= 1) { clearInterval(duckAnim); duckAnim = null; }
    }, 30);
  }

  function duckBGM(ms) {
    const until = performance.now() + ms + 120;
    if (until > duckUntil) duckUntil = until;
    rampDuck(DUCK_LEVEL, 150);
    if (duckTimer) clearTimeout(duckTimer);
    duckTimer = setTimeout(() => { duckTimer = null; rampDuck(1, 450); }, Math.max(0, duckUntil - performance.now()));
  }

  function estimateSpeechMs(text) { return 700 + text.length * 62; }

  // Reproduce una voz del narrador por el bus de estadio; devuelve su duración en ms
  function playVoice(name, fallbackText) {
    if (muted) return 0;
    ensureCtx();
    const buf = voiceBuffers[name];
    if (buf && voiceBus) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain(); g.gain.value = 1.25;
      src.connect(g); g.connect(voiceBus);
      src.start();
      activeVoices.push(src);
      src.onended = () => { activeVoices = activeVoices.filter((v) => v !== src); };
      const ms = Math.round(buf.duration * 1000);
      duckBGM(ms);
      return ms;
    }
    if (fallbackText) {
      announce(fallbackText);
      const ms = estimateSpeechMs(fallbackText);
      duckBGM(ms);
      return ms;
    }
    return 0;
  }

  function stopVoices() {
    activeVoices.forEach((v) => { try { v.stop(); } catch (_) {} });
    activeVoices = [];
    stopCrowd();
    if (duckTimer) { clearTimeout(duckTimer); duckTimer = null; }
    duckUntil = 0;
    rampDuck(1, 300);
    if ("speechSynthesis" in window) { try { window.speechSynthesis.cancel(); } catch (_) {} }
  }

  // Campana de ring sintetizada (parciales inarmónicos) a través del bus de estadio
  function playBell(times = 1, gap = 0.5) {
    if (muted) return;
    ensureCtx();
    const out = voiceBus || ctx.destination;
    for (let k = 0; k < times; k++) {
      const t0 = ctx.currentTime + k * gap;
      [[1.0, 0.5], [2.01, 0.28], [2.97, 0.18], [4.23, 0.1], [5.6, 0.06]].forEach(([ratio, vol]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = 860 * ratio;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(vol, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4 / Math.sqrt(ratio));
        o.connect(g); g.connect(out);
        o.start(t0); o.stop(t0 + 1.6);
      });
      const n = ctx.createBufferSource(); n.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 3200; f.Q.value = 2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.3, t0); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
      n.connect(f); f.connect(ng); ng.connect(out);
      n.start(t0); n.stop(t0 + 0.08);
    }
  }

  // ---------- Público real (MP3 limpio) con fade-in/out; sin MP3 no hay público ----------
  function fadeCrowd(target, ms, onDone) {
    if (!crowdAudio) return;
    if (crowdFade) clearInterval(crowdFade);
    const a = crowdAudio, start = a.volume, t0 = performance.now();
    crowdFade = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      a.volume = Math.max(0, Math.min(1, start + (target - start) * k));
      if (k >= 1) { clearInterval(crowdFade); crowdFade = null; if (onDone) onDone(); }
    }, 30);
  }

  function playCrowd(seconds = 2.4) {
    if (muted || !crowdAvailable || !crowdAudio) return;
    const a = crowdAudio;
    if (crowdStopTimer) { clearTimeout(crowdStopTimer); crowdStopTimer = null; }
    if (a.paused) {
      try { a.currentTime = 0; } catch (_) {}
      a.volume = 0;
      a.play().catch(() => {});
    }
    fadeCrowd(0.22, 450);
    crowdStopTimer = setTimeout(() => {
      crowdStopTimer = null;
      fadeCrowd(0, 800, () => a.pause());
    }, Math.max(300, seconds * 1000 - 800));
  }

  function stopCrowd() {
    if (crowdStopTimer) { clearTimeout(crowdStopTimer); crowdStopTimer = null; }
    if (crowdAudio && !crowdAudio.paused) fadeCrowd(0, 250, () => crowdAudio.pause());
  }

  // Golpe de subgrave dramático al presentar a cada luchador
  function playSubHit() {
    if (muted) return;
    ensureCtx();
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(90, t0);
    o.frequency.exponentialRampToValueAtTime(28, t0 + 0.55);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.7, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + 0.95);
    const n = ctx.createBufferSource(); n.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 500;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.35, t0);
    ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    n.connect(f); f.connect(ng); ng.connect(ctx.destination);
    n.start(t0); n.stop(t0 + 0.14);
  }

  prefetchVoices();

  return { unlock, setBGM, toggleMute, playSFX, announce, playVoice, stopVoices, playBell, playCrowd, playSubHit };
})();

window.addEventListener("pointerdown", () => AudioManager.unlock(), { once: true });
window.addEventListener("keydown", () => AudioManager.unlock(), { once: true });
document.getElementById("btn-mute-select").addEventListener("click", () => AudioManager.toggleMute());
document.getElementById("btn-mute-fight").addEventListener("click", () => AudioManager.toggleMute());

// =========================================================
// 2b. VIEWPORT REAL (BARRAS DE CHROME), PANTALLA COMPLETA Y CONTROLES EN PC
// =========================================================
function syncViewportHeight() {
  const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  document.documentElement.style.setProperty("--app-h", `${Math.round(h)}px`);
}
syncViewportHeight();
window.addEventListener("resize", syncViewportHeight);
window.addEventListener("orientationchange", () => { syncViewportHeight(); setTimeout(syncViewportHeight, 350); });
if (window.visualViewport) window.visualViewport.addEventListener("resize", syncViewportHeight);

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

function toggleFullscreen() {
  try {
    if (!isFullscreen()) {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) { const p = req.call(el, { navigationUI: "hide" }); if (p && p.catch) p.catch(() => {}); }
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) { const p = exit.call(document); if (p && p.catch) p.catch(() => {}); }
    }
  } catch (_) {}
}

function refreshFullscreenButtons() {
  const on = isFullscreen();
  document.querySelectorAll(".btn-fs").forEach((b) => {
    b.classList.toggle("active", on);
    b.title = on ? "Salir de pantalla completa" : "Pantalla completa";
  });
  syncViewportHeight();
  setTimeout(syncViewportHeight, 250);
}
document.querySelectorAll(".btn-fs").forEach((b) => b.addEventListener("click", toggleFullscreen));
document.addEventListener("fullscreenchange", refreshFullscreenButtons);
document.addEventListener("webkitfullscreenchange", refreshFullscreenButtons);

// En PC los botones táctiles van ocultos; 🎮 los muestra por si se juega en tablet/táctil
document.getElementById("btn-toggle-touch").addEventListener("click", () => {
  const tc = document.querySelector(".touch-controls");
  tc.classList.toggle("force-show");
  document.getElementById("btn-toggle-touch").classList.toggle("active", tc.classList.contains("force-show"));
});

// Saltar la presentación de luchadores con un toque (Espacio/Enter se gestionan en el teclado)
document.getElementById("fight-screen").addEventListener("pointerdown", (e) => {
  if (e.target.closest(".btn-mini")) return;
  skipPresentation();
});

// =========================================================
// 3. PRECARGA DE IMÁGENES
// =========================================================
const loadedImages = {};
CHARACTERS.forEach((c) => {
  const img = new Image();
  img.src = c.image;
  img.onload = () => { loadedImages[c.id] = img; };
  img.onerror = () => { loadedImages[c.id] = null; };
});

// =========================================================
// 4. CONSTANTES Y ESTADO GLOBAL
// =========================================================
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const WORLD_W = 960;
const WORLD_H = 540;
const FLOOR_Y = 472;
const GRAVITY = 0.86;

let selectedP1 = null;
let selectedP2 = null;
let selectedDiff = "normal";
let gameLoopId = null;
let state = null;
let activeTimeouts = [];

const input = {
  left: false, right: false, up: false, down: false,
  punch: false, kick: false, block: false, special: false,
  dash: false, grab: false
};

function schedule(fn, ms) {
  const id = setTimeout(() => {
    activeTimeouts = activeTimeouts.filter((t) => t !== id);
    fn();
  }, ms);
  activeTimeouts.push(id);
}

function clearMatchTimers() {
  activeTimeouts.forEach((id) => clearTimeout(id));
  activeTimeouts = [];
}

// =========================================================
// 5. PANTALLA DE SELECCIÓN
// =========================================================
const rosterGrid = document.getElementById("roster-grid");
const btnStart = document.getElementById("btn-start-fight");
const subtitle = document.getElementById("select-subtitle");
const canHover = !!(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
const STAT_MAX = { hp: 215, speed: 7.0, power: 1.15 };
let changeSlot = null; // ranura marcada con CAMBIAR (o tocando su panel)

document.querySelectorAll(".diff-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".diff-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedDiff = btn.dataset.diff;
  });
});

document.getElementById("select-hint").textContent = canHover
  ? "Pasa el ratón para previsualizar · CAMBIAR o pulsa un panel para sustituir"
  : "Toca un luchador para colocarlo · Toca su panel para cambiarlo";

// Ranura que recibirá el siguiente luchador elegido o previsualizado
function activeSlot() {
  if (changeSlot) return changeSlot;
  if (!selectedP1) return "p1";
  if (!selectedP2) return "p2";
  return "p2";
}

function renderVsPanel(slot, char, preview = false) {
  const panel = document.getElementById(`vs-${slot}`);
  const img = document.getElementById(`vs-${slot}-img`);
  panel.classList.toggle("empty", !char);
  panel.classList.toggle("filled", !!char && !preview);
  panel.classList.toggle("preview", !!char && preview);
  panel.classList.toggle("awaiting", changeSlot === slot || (!char && activeSlot() === slot));

  if (!char) {
    img.removeAttribute("src");
    panel.style.setProperty("--accent-rgb", slot === "p1" ? "0, 180, 216" : "230, 57, 70");
    document.getElementById(`vs-${slot}-name`).textContent = slot === "p1" ? "ELIGE LUCHADOR" : "ELIGE RIVAL";
    document.getElementById(`vs-${slot}-nick`).textContent = "";
    document.getElementById(`vs-${slot}-special`).textContent = "";
    ["hp", "vel", "pow"].forEach((k) => { document.getElementById(`vs-${slot}-${k}`).style.width = "0%"; });
    return;
  }

  const [r, g, b] = hexToRgb(char.accentColor);
  panel.style.setProperty("--accent-rgb", `${r}, ${g}, ${b}`);
  if (img.getAttribute("src") !== char.image) img.src = char.image;
  document.getElementById(`vs-${slot}-name`).textContent = char.name.toUpperCase();
  document.getElementById(`vs-${slot}-nick`).textContent = `"${char.nickname}"`;
  document.getElementById(`vs-${slot}-special`).textContent = `★ ${char.specialName}`;
  document.getElementById(`vs-${slot}-hp`).style.width = `${Math.min(100, (char.maxHp / STAT_MAX.hp) * 100)}%`;
  document.getElementById(`vs-${slot}-vel`).style.width = `${Math.min(100, (char.speed / STAT_MAX.speed) * 100)}%`;
  document.getElementById(`vs-${slot}-pow`).style.width = `${Math.min(100, (char.power / STAT_MAX.power) * 100)}%`;
}

function refreshVsPanels() {
  renderVsPanel("p1", selectedP1);
  renderVsPanel("p2", selectedP2);
}

// Vista previa en directo (PC): la figura grande de la ranura activa cambia al pasar el ratón
function previewChar(char) {
  if (!char) { refreshVsPanels(); return; }
  renderVsPanel(activeSlot(), char, true);
}

function pickChar(char) {
  const slot = activeSlot();
  if (slot === "p1") selectedP1 = char; else selectedP2 = char;
  changeSlot = null;
  subtitle.textContent = !selectedP1 ? "ELIGE A TU LUCHADOR (J1)"
    : !selectedP2 ? "AHORA ELIGE AL RIVAL (CPU)"
    : "¡PULSA «¡A LUCHAR!» PARA EMPEZAR!";
  updateSelectUI();
}

function requestChange(slot) {
  if ((slot === "p1" && !selectedP1) || (slot === "p2" && !selectedP2)) return;
  changeSlot = changeSlot === slot ? null : slot;
  subtitle.textContent = !changeSlot ? "¡PULSA «¡A LUCHAR!» PARA EMPEZAR!"
    : slot === "p1" ? "ELIGE AL NUEVO J1" : "ELIGE AL NUEVO RIVAL (CPU)";
  updateSelectUI();
}

function renderRoster() {
  rosterGrid.innerHTML = "";
  CHARACTERS.forEach((char) => {
    const card = document.createElement("div");
    card.className = "char-card";
    const [r, g, b] = hexToRgb(char.accentColor);
    card.style.setProperty("--accent-rgb", `${r}, ${g}, ${b}`);
    if (selectedP1?.id === char.id) card.classList.add("selected-p1");
    if (selectedP2?.id === char.id) card.classList.add("selected-p2");

    const avatar = document.createElement("img");
    avatar.className = "char-avatar";
    avatar.src = char.image;
    avatar.alt = char.name;
    avatar.draggable = false;
    avatar.onerror = () => {
      avatar.src = "data:image/svg+xml;utf8," + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="80">
          <rect width="60" height="80" rx="8" fill="${char.accentColor}"/>
          <text x="50%" y="58%" font-size="30" text-anchor="middle" fill="#111" font-family="sans-serif" font-weight="bold">${char.name[0]}</text>
        </svg>`
      );
    };

    card.innerHTML = `
      <div class="char-text">
        <div class="char-name">${char.name}</div>
        <div class="char-nick">"${char.nickname}"</div>
        <div class="char-special">★ ${char.specialName}</div>
      </div>
    `;
    card.prepend(avatar);

    card.addEventListener("click", () => pickChar(char));
    if (canHover) {
      card.addEventListener("mouseenter", () => previewChar(char));
      card.addEventListener("mouseleave", () => previewChar(null));
    }

    rosterGrid.appendChild(card);
  });
}

function updateSelectUI() {
  btnStart.disabled = !(selectedP1 && selectedP2);
  renderRoster();
  refreshVsPanels();
}

document.querySelectorAll(".btn-change").forEach((b) => {
  b.addEventListener("click", (e) => { e.stopPropagation(); requestChange(b.dataset.slot); });
});
document.querySelectorAll(".vs-panel").forEach((p) => {
  p.addEventListener("click", () => requestChange(p.dataset.slot));
});

document.getElementById("btn-random").addEventListener("click", () => {
  const i1 = Math.floor(Math.random() * CHARACTERS.length);
  let i2 = Math.floor(Math.random() * CHARACTERS.length);
  while (i2 === i1) i2 = Math.floor(Math.random() * CHARACTERS.length);
  selectedP1 = CHARACTERS[i1];
  selectedP2 = CHARACTERS[i2];
  changeSlot = null;
  subtitle.textContent = "¡EMPAREJAMIENTO ALEATORIO LISTO!";
  updateSelectUI();
});

btnStart.addEventListener("click", () => {
  if (!(selectedP1 && selectedP2)) return;
  changeSlot = null;
  document.getElementById("select-screen").classList.remove("active");
  document.getElementById("fight-screen").classList.add("active");
  startMatch(selectedP1, selectedP2);
});

function exitToSelect() {
  clearMatchTimers();
  cancelAnimationFrame(gameLoopId);
  state = null;
  document.getElementById("gameover-overlay").classList.add("hidden");
  document.getElementById("super-banner").classList.add("hidden");
  document.getElementById("announcement").classList.remove("show");
  AudioManager.stopVoices();
  hideIntroCard();
  document.getElementById("fight-screen").classList.remove("active");
  document.getElementById("select-screen").classList.add("active");
  AudioManager.setBGM("menu");
}

document.getElementById("btn-rematch").addEventListener("click", () => {
  document.getElementById("gameover-overlay").classList.add("hidden");
  startMatch(selectedP1, selectedP2);
});
document.getElementById("btn-back-select").addEventListener("click", exitToSelect);
document.getElementById("btn-exit-match").addEventListener("click", exitToSelect);

// =========================================================
// 6. CLASE LUCHADOR (COMBOS, JUGGLES, DASH, GRAB Y 10 SUPERS)
// =========================================================
class Fighter {
  constructor(charData, x, facing, isCPU) {
    this.data = charData;
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.isCPU = isCPU;
    this.maxHp = charData.maxHp;
    this.hp = charData.maxHp;
    this.sp = 35;
    this.roundsWon = 0;
    this.resetForRound(x, facing);
  }

  resetForRound(x, facing) {
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.state = "idle"; // idle, walk, jump, crouch, block, dash, punch, kick, launcher, grab, special, hurt, launched, stunned, ko
    this.stateTimer = 0;
    this.punchStep = 0;
    this.comboWindow = 0;
    this.dashCooldown = 0;
    this.invulnerableTimer = 0;
    this.activeSpecial = null;
    this.attackHasHit = false;
    this.stunLabel = "";
    this.comboTaken = 0;
    this.comboDmgTaken = 0;
    this.animFrame = 0;
    this.afterimages = [];
    // Variables IA
    this.aiCooldown = 30;
    this.aiMode = "approach";
    this.aiModeTimer = 40;
    this.aiConsecutiveBlocks = 0;
  }

  startDash(dir) {
    if (this.dashCooldown > 0 || !["idle", "walk", "crouch", "block"].includes(this.state)) return;
    this.state = "dash";
    this.stateTimer = 11;
    this.dashCooldown = 26;
    this.invulnerableTimer = 10;
    this.vx = dir * 16.5;
    AudioManager.playSFX("dash");
    spawnDust(this.x, FLOOR_Y, -dir, 7);
  }

  startAttack(type, opponent) {
    const busy = ["kick", "launcher", "grab", "special", "hurt", "launched", "stunned", "ko", "dash"].includes(this.state);
    if (busy) return;

    // Encadenado de combo de 3 golpes en PUÑO
    if (type === "punch") {
      if (this.state === "punch") {
        if (this.stateTimer <= 8 && this.punchStep < 3) {
          this.punchStep++;
          this.attackHasHit = false;
          this.stateTimer = this.punchStep === 3 ? 22 : 14;
          this.vx = this.facing * (this.punchStep === 3 ? 6 : 3);
        }
        return;
      }
      this.punchStep = this.comboWindow > 0 && this.punchStep < 3 ? this.punchStep + 1 : 1;
      this.state = "punch";
      this.attackHasHit = false;
      this.stateTimer = this.punchStep === 3 ? 22 : 14;
      this.comboWindow = 28;
      this.vx = this.facing * (this.punchStep === 3 ? 6 : 2.8);
      return;
    }

    if (this.state === "punch") return;
    if (type === "special" && this.sp < 100) return;

    this.attackHasHit = false;
    this.punchStep = 0;

    if (type === "kick") {
      this.state = "kick";
      this.stateTimer = 23;
      this.vx = this.facing * 5;
    } else if (type === "launcher") {
      this.state = "launcher";
      this.stateTimer = 26;
      this.vx = this.facing * 4;
      this.vy = -6;
    } else if (type === "grab") {
      this.state = "grab";
      this.stateTimer = 22;
      this.vx = this.facing * 4.5;
    } else if (type === "special") {
      this.sp = 0;
      this.state = "special";
      this.stateTimer = 40;
      this.vx = 0;
      this.facing = opponent.x >= this.x ? 1 : -1;
      triggerSuperFlash(this);
    }
  }

  executeUniqueSpecial() {
    const t = this.data.specialType;
    this.activeSpecial = t;
    AudioManager.playSFX(`special_${this.data.idx}`);

    switch (t) {
      case "meteor_headbutt": // Luis: bola de fuego meteoro + onda al aterrizar
        this.stateTimer = 34;
        this.invulnerableTimer = 18;
        this.vx = this.facing * 20;
        this.vy = -7.5;
        state.shake = 8;
        break;

      case "harpoon": // Sergio: arpón con cuerda que arrastra y aturde
        this.stateTimer = 30;
        this.vx = 0;
        spawnParticles(this.x + this.facing * 45, this.y - 115, "#90e0ef", 26);
        state.projectiles.push({
          type: "harpoon", owner: this,
          x: this.x + this.facing * 55, y: this.y - 115,
          vx: this.facing * 18, vy: 0, radius: 24,
          damage: Math.round(18 * this.data.power), life: 50
        });
        break;

      case "wedding_ring": // Álvaro: anillo gigante que encierra y compromete
        this.stateTimer = 28;
        this.vx = 0;
        state.projectiles.push({
          type: "wedding_ring", owner: this,
          x: this.x + this.facing * 50, y: this.y - 118,
          vx: this.facing * 12, vy: 0, radius: 34,
          damage: Math.round(17 * this.data.power), life: 78, spin: 0
        });
        break;

      case "battering_ram": // Chino: ariete + cortes samurái rompe-guardia
        this.stateTimer = 34;
        this.invulnerableTimer = 16;
        this.vx = this.facing * 17;
        state.shake = 10;
        break;

      case "speed_escape": { // Dani: ida y vuelta supersónica + curación +18 HP
        this.stateTimer = 34;
        this.invulnerableTimer = 36;
        const heal = 28;
        this.hp = Math.min(this.maxHp, this.hp + heal);
        spawnFloatingText(this.x, this.y - 195, `+${heal} HP`, "#2ec4b6");
        spawnParticles(this.x, this.y - 110, "#2ec4b6", 18);
        const dir = this.x < WORLD_W / 2 ? 1 : -1;
        this.facing = dir;
        this.vx = dir * 26;
        break;
      }

      case "baguette_slam": // Lucas: baguette de 2 metros + nube de harina
        this.stateTimer = 36;
        this.vx = this.facing * 5;
        state.shake = 12;
        spawnParticles(this.x + this.facing * 95, this.y - 95, "#ffffff", 60);
        break;

      case "sonic_scream": // Javier: 4 anillos sónicos gigantes
        this.stateTimer = 36;
        this.vx = 0;
        state.shake = 14;
        [0, 1, 2, 3].forEach((i) => {
          state.projectiles.push({
            type: "sonic_wave", owner: this,
            x: this.x + this.facing * (45 + i * 28), y: this.y - 135,
            vx: this.facing * (11 + i * 1.4), vy: 0,
            radius: 38 + i * 14,
            damage: Math.round(7 * this.data.power), life: 52
          });
        });
        break;

      case "throw_drawings": // El Diego (Dibujos): 5 láminas en abanico + pintura
        this.stateTimer = 30;
        this.vx = 0;
        [-4.2, -2.1, 0, 2.0, 3.6].forEach((vyVal, i) => {
          state.projectiles.push({
            type: "drawing", owner: this,
            x: this.x + this.facing * 48, y: this.y - 125,
            vx: this.facing * (12 + (i % 2) * 2), vy: vyVal,
            radius: 26, damage: Math.round(7 * this.data.power),
            life: 72, spin: i, color: ["#ff595e", "#ffca3a", "#8ac926", "#1982c4", "#6a4c93"][i]
          });
        });
        break;

      case "bore_opponent": // El Diego (Rápido): nube soporífera + discurso infinito
        this.stateTimer = 32;
        this.vx = 0;
        state.projectiles.push({
          type: "zzz_wave", owner: this,
          x: this.x + this.facing * 50, y: this.y - 125,
          vx: this.facing * 9.8, vy: 0, radius: 42,
          damage: Math.round(14 * this.data.power), life: 88
        });
        break;

      case "throw_bananas": // Jorge: 3 plátanos + 2 cáscaras trampa en el suelo
        this.stateTimer = 30;
        this.vx = 0;
        [0, 1, 2].forEach((i) => {
          state.projectiles.push({
            type: "banana", owner: this,
            x: this.x + this.facing * (45 + i * 18), y: this.y - 140,
            vx: this.facing * (10 + i * 2.4), vy: -5.5 - i * 1.4,
            gravity: 0.26, radius: 24,
            damage: Math.round(9 * this.data.power), life: 80, spin: 0
          });
        });
        [120, 250].forEach((offset) => {
          state.hazards.push({
            type: "banana_peel", owner: this,
            x: Math.max(85, Math.min(WORLD_W - 85, this.x + this.facing * offset)),
            y: FLOOR_Y, life: 480
          });
        });
        break;
    }
  }

  getHitbox() {
    if (this.state === "punch" && this.stateTimer >= 5 && this.stateTimer <= 13) {
      const heavy = this.punchStep === 3;
      return {
        x: this.facing === 1 ? this.x + 12 : this.x - (heavy ? 115 : 102),
        y: this.y - 155, w: heavy ? 105 : 90, h: 65,
        damage: Math.round((heavy ? 13 : this.punchStep === 2 ? 8 : 6) * this.data.power),
        knockback: heavy ? 16 : 6,
        launchY: heavy ? -6 : 0,
        unblockable: false,
        sound: heavy ? "heavy" : "punch"
      };
    }
    if (this.state === "kick" && this.stateTimer >= 7 && this.stateTimer <= 17) {
      return {
        x: this.facing === 1 ? this.x + 18 : this.x - 128,
        y: this.y - 115, w: 110, h: 70,
        damage: Math.round(12 * this.data.power),
        knockback: 13, launchY: 0, unblockable: false, sound: "kick"
      };
    }
    if (this.state === "launcher" && this.stateTimer >= 9 && this.stateTimer <= 20) {
      return {
        x: this.facing === 1 ? this.x + 10 : this.x - 110,
        y: this.y - 175, w: 100, h: 120,
        damage: Math.round(11 * this.data.power),
        knockback: 5, launchY: -17.5, unblockable: false, sound: "heavy"
      };
    }
    if (this.state === "grab" && this.stateTimer >= 9 && this.stateTimer <= 17) {
      return {
        x: this.facing === 1 ? this.x + 5 : this.x - 88,
        y: this.y - 150, w: 83, h: 100,
        damage: Math.round(14 * this.data.power),
        knockback: 20, launchY: -8, unblockable: true, isGrab: true, sound: "grab"
      };
    }
    if (this.state === "special" && this.activeSpecial) {
      if (this.activeSpecial === "meteor_headbutt" && this.stateTimer > 5) {
        return {
          x: this.x - 68, y: this.y - 185, w: 136, h: 165,
          damage: Math.round(25 * this.data.power), knockback: 24, launchY: -9, unblockable: false, sound: "heavy"
        };
      }
      if (this.activeSpecial === "battering_ram" && this.stateTimer > 5) {
        return {
          x: this.x - 65, y: this.y - 185, w: 130, h: 170,
          damage: Math.round(26 * this.data.power), knockback: 26, launchY: -7, unblockable: true, sound: "heavy"
        };
      }
      if (this.activeSpecial === "speed_escape" && this.stateTimer > 4) {
        return {
          x: this.x - 58, y: this.y - 175, w: 116, h: 160,
          damage: Math.round(14 * this.data.power), knockback: 12, launchY: -6, unblockable: false, sound: "kick"
        };
      }
      if (this.activeSpecial === "baguette_slam" && this.stateTimer >= 9 && this.stateTimer <= 26) {
        return {
          x: this.facing === 1 ? this.x : this.x - 210,
          y: this.y - 185, w: 210, h: 170,
          damage: Math.round(26 * this.data.power), knockback: 22, launchY: -10, unblockable: false, sound: "heavy"
        };
      }
    }
    return null;
  }

  applyStun(frames, label) {
    if (this.state === "ko") return;
    this.state = "stunned";
    this.stateTimer = frames;
    this.stunLabel = label;
    this.vx = 0;
    spawnFloatingText(this.x, this.y - 205, label, "#ffd166");
  }

  takeDamage(amount, knockback, fromX, opts = {}) {
    if (this.state === "ko" || this.invulnerableTimer > 0) return false;

    const { unblockable = false, launchY = 0, isGrab = false } = opts;
    const isBlocking = this.state === "block" && !unblockable;
    const finalDmg = isBlocking ? Math.max(1, Math.round(amount * 0.2)) : amount;

    this.hp = Math.max(0, this.hp - finalDmg);
    this.sp = Math.min(100, this.sp + 13);

    const dir = this.x >= fromX ? 1 : -1;
    this.vx = dir * (isBlocking ? knockback * 0.35 : knockback);

    if (isBlocking) {
      AudioManager.playSFX("block");
      spawnSparks(this.x, this.y - 115, "#a8dadc", 8);
      spawnFloatingText(this.x, this.y - 185, "BLOQUEO", "#a8dadc");
      return false;
    }

    // Registrar combo si ya estaba tocado/en el aire/aturdido
    const inCombo = ["hurt", "launched", "stunned"].includes(this.state) || this.y < FLOOR_Y - 12;
    this.comboTaken = inCombo ? this.comboTaken + 1 : 1;
    this.comboDmgTaken = inCombo ? this.comboDmgTaken + finalDmg : finalDmg;
    updateComboBadge(this === state.p1 ? state.p2 : state.p1, this.comboTaken, this.comboDmgTaken);

    if (this.state === "block" && unblockable) {
      spawnFloatingText(this.x, this.y - 215, isGrab ? "¡AGARRE!" : "¡GUARDIA ROTA!", "#ff4d6d");
    }

    this.activeSpecial = null;
    if (launchY < -10) {
      this.state = "launched";
      this.vy = launchY;
      this.stateTimer = 42;
      spawnFloatingText(this.x, this.y - 205, "¡AL AIRE!", "#ffb703");
    } else if (this.y < FLOOR_Y - 10) {
      // Juggle aéreo: mantiene un poco en el aire al golpear
      this.state = "launched";
      this.vy = Math.min(this.vy, -8.5);
      this.stateTimer = 26;
    } else {
      this.state = "hurt";
      this.stateTimer = 17;
      if (launchY < 0) this.vy = launchY;
    }

    state.shake = Math.min(18, 6 + finalDmg * 0.45);
    state.hitstop = finalDmg >= 14 ? 6 : 3;
    spawnSparks((this.x + fromX) / 2, this.y - 120, "#ffb703", finalDmg >= 14 ? 18 : 10);
    spawnFloatingText(this.x, this.y - 180, `-${finalDmg}`, "#ff4d6d");

    if (this.hp <= 0) {
      this.state = "ko";
      this.vy = -12;
      this.vx = dir * 13;
      AudioManager.playSFX("ko");
      handleRoundEnd(this === state.p1 ? state.p2 : state.p1);
    }
    return true;
  }

  update(opponent, controls) {
    this.animFrame += 0.16;
    if (this.invulnerableTimer > 0) this.invulnerableTimer--;
    if (this.dashCooldown > 0) this.dashCooldown--;
    if (this.comboWindow > 0) this.comboWindow--;

    // Estelas en dash y especiales veloces
    const leavingTrail = this.state === "dash" || (this.state === "special" && ["meteor_headbutt", "battering_ram", "speed_escape"].includes(this.activeSpecial));
    if (leavingTrail) {
      this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.6, tint: this.data.accentColor });
      if (this.activeSpecial === "meteor_headbutt") {
        spawnParticles(this.x - this.facing * 40, this.y - 135, "#ff6b35", 9);
        spawnParticles(this.x - this.facing * 20, this.y - 135, "#ffca3a", 5);
        spawnParticles(this.x - this.facing * 70, this.y - 150, "rgba(90, 90, 110, 0.55)", 3);
      }
      if (this.activeSpecial === "speed_escape") {
        spawnParticles(this.x - this.facing * 30, this.y - 60 - Math.random() * 120, "#2ec4b6", 3);
        spawnParticles(this.x - this.facing * 20, this.y - 60 - Math.random() * 120, "#ffffff", 1);
      }
      if (this.activeSpecial === "speed_escape" && this.stateTimer === 17) {
        // Rebote supersónico de vuelta
        this.vx = -this.vx;
        this.facing = -this.facing;
        this.attackHasHit = false;
      }
    }
    this.afterimages = this.afterimages
      .map((a) => ({ ...a, alpha: a.alpha - 0.08 }))
      .filter((a) => a.alpha > 0);

    // Nube de harina continua mientras Lucas blande la baguette
    if (this.state === "special" && this.activeSpecial === "baguette_slam" && this.stateTimer >= 9 && this.stateTimer <= 26 && this.stateTimer % 2 === 0) {
      spawnParticles(this.x + this.facing * (90 + Math.random() * 80), this.y - 80 - Math.random() * 90, "rgba(255,255,255,0.85)", 5);
    }

    if (["idle", "walk", "crouch", "block"].includes(this.state)) {
      this.facing = opponent.x >= this.x ? 1 : -1;
      if (this.comboTaken > 0) {
        this.comboTaken = 0;
        this.comboDmgTaken = 0;
        hideComboBadge(this === state.p1 ? state.p2 : state.p1);
      }
    }

    if (this.stateTimer > 0) {
      this.stateTimer--;
      if (this.stateTimer === 0 && this.state !== "ko") {
        if (this.state !== "launched" || this.y >= FLOOR_Y) {
          this.state = "idle";
          this.activeSpecial = null;
        }
      }
    }

    const canAct = ["idle", "walk", "crouch", "block", "jump"].includes(this.state);
    if (state.phase === "fight") {
      if (this.state === "punch" && controls.punch) {
        this.startAttack("punch", opponent);
      } else if (canAct) {
        if (controls.special && this.sp >= 100) {
          this.startAttack("special", opponent);
        } else if (controls.dash) {
          const dir = controls.left ? -1 : controls.right ? 1 : this.facing;
          this.startDash(dir);
        } else if (controls.grab || (controls.punch && controls.block)) {
          this.startAttack("grab", opponent);
        } else if (controls.down && controls.kick && this.y >= FLOOR_Y) {
          this.startAttack("launcher", opponent);
        } else if (controls.punch) {
          this.startAttack("punch", opponent);
        } else if (controls.kick) {
          this.startAttack("kick", opponent);
        } else if (controls.block && this.y >= FLOOR_Y) {
          this.state = "block";
          this.vx = 0;
        } else if (controls.down && this.y >= FLOOR_Y) {
          this.state = "crouch";
          this.vx = 0;
        } else {
          let moving = false;
          if (controls.left) { this.vx = -this.data.speed; moving = true; }
          else if (controls.right) { this.vx = this.data.speed; moving = true; }
          else { this.vx *= 0.72; }

          if (controls.up && this.y >= FLOOR_Y) {
            this.vy = -18.5;
            this.state = "jump";
            spawnDust(this.x, FLOOR_Y, 0, 5);
          } else if (this.y >= FLOOR_Y) {
            this.state = moving ? "walk" : "idle";
          }
        }
      } else if (!leavingTrail) {
        this.vx *= 0.85;
      }
    } else {
      this.vx *= 0.8;
    }

    this.x += this.vx;
    this.y += this.vy;

    if (this.y < FLOOR_Y) {
      this.vy += GRAVITY;
    } else {
      if (this.vy > 8) {
        spawnDust(this.x, FLOOR_Y, 0, 8);
        if (this.activeSpecial === "meteor_headbutt") {
          state.shake = 14;
          spawnParticles(this.x, FLOOR_Y - 10, "#ff6b35", 24);
        }
      }
      this.y = FLOOR_Y;
      this.vy = 0;
      if (["jump", "launched"].includes(this.state)) {
        this.state = "idle";
      }
    }

    // Rebote contra las esquinas si recibe golpe fuerte
    if (this.x < 68 || this.x > WORLD_W - 68) {
      if (this.state === "hurt" && Math.abs(this.vx) > 16) {
        this.vx = -this.vx * 0.45;
        state.shake = 12;
        spawnSparks(this.x, this.y - 110, "#fff", 10);
      }
      this.x = Math.max(68, Math.min(WORLD_W - 68, this.x));
    }

    // Separación de cuerpos (se ignora en dash o Huir Rápido)
    const phaseThrough = this.state === "dash" || opponent.state === "dash" ||
      this.activeSpecial === "speed_escape" || opponent.activeSpecial === "speed_escape";
    const dist = Math.abs(this.x - opponent.x);
    if (!phaseThrough && dist < 64 && Math.abs(this.y - opponent.y) < 120) {
      const push = (64 - dist) / 2;
      if (this.x < opponent.x) { this.x -= push; opponent.x += push; }
      else { this.x += push; opponent.x -= push; }
    }
  }

  drawSpriteAt(ctx, x, y, facing, alpha = 1) {
    const img = loadedImages[this.data.id];
    const targetH = 205;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);

    if (this.state === "ko") {
      ctx.rotate(-facing * Math.PI / 2.1);
      ctx.translate(0, -35);
    } else if (this.state === "launched") {
      ctx.rotate(-facing * 0.55);
    } else if (this.state === "hurt") {
      ctx.rotate(-facing * 0.2);
    } else if (this.state === "stunned") {
      ctx.rotate(Math.sin(this.animFrame * 2.5) * 0.12);
    } else if (this.state === "punch") {
      ctx.translate(facing * (this.punchStep === 3 ? 28 : 16), this.punchStep === 3 ? -8 : 0);
      ctx.rotate(facing * (this.punchStep === 3 ? 0.15 : 0.08));
    } else if (this.state === "kick") {
      ctx.translate(facing * 14, -10);
      ctx.rotate(-facing * 0.16);
    } else if (this.state === "launcher") {
      ctx.translate(facing * 10, -18);
      ctx.rotate(-facing * 0.26);
    } else if (this.state === "dash") {
      ctx.rotate(facing * 0.22);
    } else if (this.state === "special" && this.activeSpecial === "meteor_headbutt") {
      ctx.rotate(facing * 0.52);
    }

    ctx.scale(facing, 1);

    let sx = 1, sy = 1, bobY = 0;
    if (this.state === "idle") {
      sy = 1 + Math.sin(this.animFrame) * 0.025;
      sx = 1 - Math.sin(this.animFrame) * 0.02;
    } else if (this.state === "walk") {
      bobY = -Math.abs(Math.sin(this.animFrame * 2.4)) * 10;
    } else if (this.state === "crouch") {
      sy = 0.76; sx = 1.1;
    }

    ctx.translate(0, bobY);
    ctx.scale(sx, sy);

    if (img && img.naturalWidth > 0) {
      const drawW = targetH * (img.naturalWidth / img.naturalHeight);
      ctx.drawImage(img, -drawW / 2, -targetH + 10, drawW, targetH);
    } else {
      ctx.fillStyle = this.data.accentColor;
      ctx.beginPath();
      ctx.roundRect(-34, -180, 68, 175, 14);
      ctx.fill();
    }
    ctx.restore();
  }

  draw(ctx, dim = 1) {
    this.afterimages.forEach((a) => this.drawSpriteAt(ctx, a.x, a.y, a.facing, a.alpha * 0.55 * dim));

    // Sombra proporcional a la altura
    const heightRatio = Math.max(0.45, 1 - (FLOOR_Y - this.y) / 260);
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.48)";
    ctx.beginPath();
    ctx.ellipse(this.x, FLOOR_Y + 4, 48 * heightRatio, 11 * heightRatio, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const flicker = this.invulnerableTimer > 0 && Math.floor(this.animFrame * 4) % 2 === 0 ? 0.6 : 1;
    this.drawSpriteAt(ctx, this.x, this.y, this.facing, flicker * dim);

    // Efectos de golpe y especiales notorios
    ctx.save();
    ctx.translate(this.x, this.y);

    if (this.state === "punch" && this.stateTimer >= 5 && this.stateTimer <= 13) {
      ctx.fillStyle = this.punchStep === 3 ? "rgba(255, 77, 109, 0.85)" : "rgba(255, 183, 3, 0.75)";
      ctx.beginPath();
      ctx.arc(this.facing * (this.punchStep === 3 ? 82 : 70), -125, this.punchStep === 3 ? 30 : 20, 0, Math.PI * 2);
      ctx.fill();
    }

    if ((this.state === "kick" || this.state === "launcher") && this.stateTimer >= 7 && this.stateTimer <= 18) {
      ctx.strokeStyle = this.state === "launcher" ? "#ff4d6d" : this.data.accentColor;
      ctx.lineWidth = this.state === "launcher" ? 10 : 7;
      ctx.beginPath();
      ctx.arc(this.facing * 35, -105, 74, this.facing === 1 ? -1.2 : Math.PI - 0.4, this.facing === 1 ? 0.4 : Math.PI + 1.2);
      ctx.stroke();
    }

    if (this.state === "block") {
      ctx.strokeStyle = "rgba(168, 218, 220, 0.9)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(this.facing * 32, -110, 65, this.facing === 1 ? -1.1 : Math.PI - 1.1, this.facing === 1 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();
    }

    if (this.state === "special" && this.activeSpecial) {
      const V = 1.4; // escala visual de los especiales
      if (this.activeSpecial === "meteor_headbutt") {
        // Cola de fuego tras el meteoro + núcleo incandescente + chispas orbitales
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const tailLen = 240;
        const tail = ctx.createLinearGradient(this.facing * 20, -120, -this.facing * tailLen, -150);
        tail.addColorStop(0, "rgba(255, 230, 120, 0.85)");
        tail.addColorStop(0.4, "rgba(255, 107, 53, 0.55)");
        tail.addColorStop(1, "rgba(230, 57, 70, 0)");
        ctx.fillStyle = tail;
        ctx.beginPath();
        ctx.moveTo(this.facing * 20, -205);
        ctx.quadraticCurveTo(-this.facing * tailLen * 0.5, -200, -this.facing * tailLen, -150);
        ctx.quadraticCurveTo(-this.facing * tailLen * 0.5, -95, this.facing * 20, -35);
        ctx.closePath(); ctx.fill();
        const grad = ctx.createRadialGradient(this.facing * 20, -120, 14, this.facing * 20, -120, 88 * V);
        grad.addColorStop(0, "rgba(255, 255, 220, 0.95)");
        grad.addColorStop(0.45, "rgba(255, 107, 53, 0.8)");
        grad.addColorStop(1, "rgba(230, 57, 70, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(this.facing * 20, -120, 88 * V, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffca3a";
        for (let i = 0; i < 6; i++) {
          const a = this.animFrame * 3 + i * 1.05;
          ctx.beginPath(); ctx.arc(this.facing * 20 + Math.cos(a) * 70, -120 + Math.sin(a) * 60, 5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      } else if (this.activeSpecial === "battering_ram") {
        // Cortes de katana a pantalla completa + silueta de ariete carmesí
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const prog = (34 - this.stateTimer) / 34;
        ctx.shadowColor = "#ff4d6d"; ctx.shadowBlur = 24;
        for (let i = 0; i < 3; i++) {
          const off = (i - 1) * 120;
          const len = 520 + i * 80;
          ctx.strokeStyle = i === 1 ? "rgba(255,255,255,0.95)" : "rgba(255, 77, 109, 0.85)";
          ctx.lineWidth = i === 1 ? 7 : 11;
          ctx.beginPath();
          ctx.moveTo(this.facing * (-len * 0.3 + prog * 60) + off, -300 + off * 0.4);
          ctx.lineTo(this.facing * (len * 0.7 + prog * 60) + off, 40 + off * 0.4);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(this.facing * (-len * 0.3 + prog * 60) + off, 40 - off * 0.4);
          ctx.lineTo(this.facing * (len * 0.7 + prog * 60) + off, -300 - off * 0.4);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = "#ff4d6d";
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(this.facing * 60, -240);
        ctx.lineTo(this.facing * 150, -110);
        ctx.lineTo(this.facing * 60, -5);
        ctx.stroke();
      } else if (this.activeSpecial === "speed_escape") {
        // Estelas neón + cruz médica grande
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineCap = "round";
        for (let i = 0; i < 5; i++) {
          const yy = -190 + i * 42;
          const len = 150 + (i % 2) * 70;
          const g = ctx.createLinearGradient(-this.facing * 10, yy, -this.facing * len, yy);
          g.addColorStop(0, "rgba(46, 196, 182, 0.95)");
          g.addColorStop(1, "rgba(46, 196, 182, 0)");
          ctx.strokeStyle = g; ctx.lineWidth = 6 - i * 0.6;
          ctx.beginPath(); ctx.moveTo(-this.facing * 10, yy); ctx.lineTo(-this.facing * len, yy); ctx.stroke();
        }
        ctx.restore();
        ctx.save();
        ctx.fillStyle = "#2ec4b6";
        ctx.shadowColor = "#2ec4b6"; ctx.shadowBlur = 18;
        ctx.fillRect(-22, -236, 44, 12);
        ctx.fillRect(-6, -252, 12, 44);
        ctx.restore();
      } else if (this.activeSpecial === "baguette_slam" && this.stateTimer >= 9 && this.stateTimer <= 26) {
        // Baguette gigante con corteza, cortes y nube de harina densa
        ctx.save();
        ctx.translate(this.facing * 125, -115);
        ctx.rotate(this.facing * (0.7 - (26 - this.stateTimer) * 0.055));
        ctx.shadowColor = "rgba(255, 200, 80, 0.8)"; ctx.shadowBlur = 22;
        ctx.fillStyle = "#e09f3e";
        ctx.strokeStyle = "#5c3317";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(-135, -33, 270, 66, 33);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(255, 243, 176, 0.55)";
        ctx.beginPath(); ctx.roundRect(-120, -26, 240, 18, 9); ctx.fill();
        ctx.strokeStyle = "#fff3b0";
        ctx.lineWidth = 4;
        [-85, -45, -5, 35, 75].forEach((bx) => {
          ctx.beginPath(); ctx.moveTo(bx - 12, -20); ctx.lineTo(bx + 12, 16); ctx.stroke();
        });
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = "#ffffff";
        for (let i = 0; i < 7; i++) {
          const a = i * 0.9 + this.animFrame;
          ctx.beginPath();
          ctx.arc(this.facing * (110 + Math.cos(a) * 60), -100 + Math.sin(a) * 50, 26 + (i % 3) * 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    if (this.state === "stunned") {
      if (this.stunLabel.includes("COMPROMETIDO")) {
        // Aura dorada de boda alrededor del rival
        ctx.strokeStyle = "rgba(255, 209, 102, 0.85)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(0, -105, 56, 98, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffd166";
      ctx.font = "900 22px system-ui";
      ctx.textAlign = "center";
      const icon = this.stunLabel.includes("SOPOR") ? "Z z Z" : this.stunLabel.includes("COMPROMETIDO") ? "💍 ♥ 💍" : "★ ★ ★";
      ctx.fillText(icon, Math.sin(this.animFrame * 2.2) * 18, -215);
    }

    ctx.restore();
  }
}

// =========================================================
// 7. IA HUMANA Y EQUILIBRADA (CON RETARDO Y VENTANAS DE CASTIGO)
// =========================================================
function getCPUControls(cpu, player) {
  const c = { left: false, right: false, up: false, down: false, punch: false, kick: false, block: false, special: false, dash: false, grab: false };
  const cfg = AI_DIFFICULTY[selectedDiff] || AI_DIFFICULTY.normal;

  // Guardar historial del jugador para simular tiempo de reacción humano
  state.p1History.push({ x: player.x, state: player.state });
  if (state.p1History.length > 35) state.p1History.shift();
  const delayed = state.p1History[Math.max(0, state.p1History.length - 1 - cfg.reaction)] || { x: player.x, state: player.state };

  const dist = Math.abs(cpu.x - delayed.x);

  if (cpu.aiCooldown > 0) cpu.aiCooldown--;
  cpu.aiModeTimer--;
  if (cpu.aiModeTimer <= 0) {
    const r = Math.random();
    cpu.aiMode = r < cfg.aggr ? "approach" : r < 0.82 ? "space" : "retreat";
    cpu.aiModeTimer = 28 + Math.floor(Math.random() * 36);
  }

  // Reacción defensiva limitada (nunca bloqueo perfecto infinito)
  const playerAttacking = ["punch", "kick", "launcher"].includes(delayed.state);
  if (dist < 135 && playerAttacking) {
    if (cpu.aiConsecutiveBlocks < cfg.maxBlocks && Math.random() < cfg.blockChance) {
      c.block = true;
      cpu.aiConsecutiveBlocks++;
      return c;
    }
  } else {
    cpu.aiConsecutiveBlocks = 0;
  }

  // Uso moderado del ataque especial
  if (cpu.sp >= 100 && cpu.aiCooldown === 0 && Math.random() < cfg.spChance) {
    c.special = true;
    cpu.aiCooldown = cfg.cdMax + 15;
    return c;
  }

  // Movimiento con espaciado natural
  if (cpu.aiMode === "retreat" && dist < 240) {
    if (delayed.x < cpu.x) c.right = true;
    else c.left = true;
    return c;
  }

  if (dist > 118) {
    if (cpu.aiMode === "approach") {
      if (delayed.x < cpu.x) c.left = true;
      else c.right = true;
      if (Math.random() < 0.008) c.up = true;
    }
  } else if (cpu.aiCooldown === 0) {
    const roll = Math.random();
    if (roll < 0.45) c.punch = true;
    else if (roll < 0.72) c.kick = true;
    else if (roll < 0.82 && selectedDiff !== "easy") c.grab = true;
    else if (roll < 0.9 && selectedDiff === "hard") { c.down = true; c.kick = true; }
    else c.block = true;

    // Pausa castigable después de atacar para que el jugador pueda contraatacar
    cpu.aiCooldown = cfg.cdMin + Math.floor(Math.random() * (cfg.cdMax - cfg.cdMin));
  }

  return c;
}

// =========================================================
// 8. SUPER FLASH, PARTÍCULAS, COMBOS Y RONDAS
// =========================================================
function triggerSuperFlash(fighter) {
  state.superFreeze = 48;
  state.pendingSpecialFighter = fighter;
  state.flashTimer = 5;
  AudioManager.playSFX("super_flash");
  AudioManager.playVoice(`super_${fighter.data.idx}`, fighter.data.specialName);

  const banner = document.getElementById("super-banner");
  const isRight = fighter === state.p2;
  banner.classList.toggle("right-side", isRight);
  document.getElementById("super-portrait").src = fighter.data.image;
  document.getElementById("super-char-name").textContent = `${fighter.data.name.toUpperCase()} · "${fighter.data.nickname.toUpperCase()}"`;
  document.getElementById("super-move-name").textContent = fighter.data.specialName;
  banner.classList.remove("hidden");
}

function updateComboBadge(attacker, hits, dmg) {
  if (hits < 2) return;
  const el = document.getElementById(attacker === state.p1 ? "combo-p1" : "combo-p2");
  el.querySelector(".combo-hits").textContent = `${hits} HITS!`;
  el.querySelector(".combo-dmg").textContent = `${dmg} DMG`;
  el.classList.remove("hidden");
}

function hideComboBadge(attacker) {
  const el = document.getElementById(attacker === state.p1 ? "combo-p1" : "combo-p2");
  el.classList.add("hidden");
}

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 14,
      life: 18 + Math.random() * 18,
      color, size: 4 + Math.random() * 6
    });
  }
}

function spawnSparks(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 6 + Math.random() * 12;
    state.sparks.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, color, life: 12 + Math.random() * 8 });
  }
}

function spawnDust(x, y, dir, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * 24, y: y - 4,
      vx: dir * (2 + Math.random() * 4) + (Math.random() - 0.5) * 3,
      vy: -1 - Math.random() * 3,
      life: 16 + Math.random() * 12,
      color: "rgba(220,220,235,0.65)", size: 6 + Math.random() * 6
    });
  }
}

function spawnFloatingText(x, y, text, color) {
  state.texts.push({ x, y, text, color, life: 54 });
}

function showAnnouncement(text, ms = 1250) {
  const el = document.getElementById("announcement");
  el.textContent = text;
  el.classList.add("show");
  schedule(() => el.classList.remove("show"), ms);
}

function startMatch(char1, char2) {
  clearMatchTimers();
  cancelAnimationFrame(gameLoopId);
  AudioManager.setBGM("fight");

  state = {
    p1: new Fighter(char1, 240, 1, false),
    p2: new Fighter(char2, WORLD_W - 240, -1, true),
    p1History: [],
    stageIndex: Math.floor(Math.random() * 3),
    round: 1,
    timer: 99,
    timerTicks: 0,
    phase: "intro",
    superFreeze: 0,
    pendingSpecialFighter: null,
    camZoom: 1,
    camX: WORLD_W / 2,
    particles: [],
    sparks: [],
    projectiles: [],
    hazards: [],
    texts: [],
    shake: 0,
    hitstop: 0,
    lastP1Rounds: -1,
    lastP2Rounds: -1,
    // v3: velocidad de simulación y cinemáticas
    timeScale: 1,
    simAcc: 0,
    slowMoTimer: 0,
    slowMoColor: null,
    impactSlowTimer: 0,
    impactPoint: null,
    flashTimer: 0,
    pres: null
  };

  document.getElementById("hud-p1-name").textContent = char1.name;
  document.getElementById("hud-p1-nick").textContent = `"${char1.nickname}"`;
  document.getElementById("hud-p2-name").textContent = char2.name;
  document.getElementById("hud-p2-nick").textContent = `"${char2.nickname}"`;

  startPresentation();
  loop();
}

function startRound() {
  state.p1.resetForRound(240, 1);
  state.p2.resetForRound(WORLD_W - 240, -1);
  state.p1History = [];
  state.projectiles = [];
  state.hazards = [];
  state.superFreeze = 0;
  state.pendingSpecialFighter = null;
  document.getElementById("super-banner").classList.add("hidden");
  hideComboBadge(state.p1);
  hideComboBadge(state.p2);

  state.timer = 99;
  state.timerTicks = 0;
  state.phase = "intro";
  state.timeScale = 1;
  state.simAcc = 0;
  state.slowMoTimer = 0;
  state.impactSlowTimer = 0;
  state.impactPoint = null;
  updateHUD();

  const isFinal = state.round >= 3;
  const roundKey = state.round === 1 ? "fight_start" : state.round === 2 ? "round_2" : "round_final";
  const roundText = state.round === 1 ? "¡Es la hora!... ¡A luchar!" : state.round === 2 ? "¡Segundo asalto!... ¡A luchar!" : "¡Asalto final!... ¡Todo o nada!";
  showAnnouncement(isFinal ? "ROUND FINAL" : `ROUND ${state.round}`, 1300);
  AudioManager.playBell(1);
  const dv = AudioManager.playVoice(roundKey, roundText) || 1500;

  schedule(() => {
    if (!state) return;
    showAnnouncement("¡FIGHT!", 850);
    state.phase = "fight";
  }, Math.max(1100, Math.min(dv - 350, 2200)));
}

function handleRoundEnd(winner) {
  if (!state || state.phase !== "fight") return;
  state.phase = "roundEnd";
  winner.roundsWon++;
  updateHUD();
  showAnnouncement("K.O.!", 1800);
  AudioManager.playVoice("ko", "¡Se acabó!... ¡Nocaút brutal!");
  AudioManager.playBell(3, 0.42);
  AudioManager.playCrowd(3.2);
  // El K.O. también se saborea en cámara lenta
  state.slowMoTimer = 70;
  state.timeScale = 0.35;
  state.slowMoColor = winner.data.accentColor;

  schedule(() => {
    if (!state) return;
    if (winner.roundsWon >= 2) {
      state.phase = "matchEnd";
      document.getElementById("winner-text").textContent = `¡GANADOR: ${winner.data.name.toUpperCase()}!`;
      document.getElementById("winner-sub").textContent = `"${winner.data.nickname}" domina Fight a Tronki`;
      document.getElementById("gameover-overlay").classList.remove("hidden");
      AudioManager.playVoice(`winner_${winner.data.idx}`, `¡Y el ganador es... ${winner.data.name}, ${winner.data.nickname}!`);
      AudioManager.playCrowd(4);
    } else {
      state.round++;
      startRound();
    }
  }, 2050);
}

function updateHUD() {
  const p1Pct = `${(state.p1.hp / state.p1.maxHp) * 100}%`;
  const p2Pct = `${(state.p2.hp / state.p2.maxHp) * 100}%`;
  document.getElementById("hud-p1-hp").style.width = p1Pct;
  document.getElementById("hud-p1-hp-delay").style.width = p1Pct;
  document.getElementById("hud-p2-hp").style.width = p2Pct;
  document.getElementById("hud-p2-hp-delay").style.width = p2Pct;

  document.getElementById("hud-p1-sp").style.width = `${state.p1.sp}%`;
  document.getElementById("hud-p2-sp").style.width = `${state.p2.sp}%`;
  document.getElementById("hud-timer").textContent = String(state.timer).padStart(2, "0");
  document.getElementById("btn-touch-special").classList.toggle("ready", state.p1.sp >= 100);

  if (state.lastP1Rounds !== state.p1.roundsWon) {
    state.lastP1Rounds = state.p1.roundsWon;
    document.getElementById("hud-p1-rounds").innerHTML = [0, 1]
      .map((i) => `<span class="round-dot ${i < state.p1.roundsWon ? "won" : ""}"></span>`).join("");
  }
  if (state.lastP2Rounds !== state.p2.roundsWon) {
    state.lastP2Rounds = state.p2.roundsWon;
    document.getElementById("hud-p2-rounds").innerHTML = [0, 1]
      .map((i) => `<span class="round-dot ${i < state.p2.roundsWon ? "won" : ""}"></span>`).join("");
  }
}

// =========================================================
// 9. ESCENARIOS, PROYECTILES Y BUCLE PRINCIPAL
// =========================================================
function drawStage() {
  const palettes = [
    ["#0f1024", "#231942", "#5e2c52", "#2b2d42", "#ffb703"],
    ["#102542", "#1d4e89", "#f79256", "#3d2c2e", "#ffd166"],
    ["#141e30", "#243b55", "#6b2d5c", "#2d2a32", "#ff595e"]
  ];
  const [c1, c2, c3, fl, line] = palettes[state.stageIndex];

  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, c1); sky.addColorStop(0.6, c2); sky.addColorStop(1, c3);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, FLOOR_Y);

  ctx.fillStyle = "rgba(255, 220, 150, 0.22)";
  ctx.beginPath(); ctx.arc(WORLD_W / 2, 165, 85, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "rgba(10, 12, 24, 0.7)";
  [[30, 190, 95], [145, 135, 115], [290, 210, 90], [420, 155, 130], [585, 195, 100], [720, 125, 120], [860, 175, 95]]
    .forEach(([bx, by, bw]) => ctx.fillRect(bx, by, bw, FLOOR_Y - by));

  const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, WORLD_H);
  floor.addColorStop(0, fl); floor.addColorStop(1, "#0d0f1a");
  ctx.fillStyle = floor;
  ctx.fillRect(0, FLOOR_Y, WORLD_W, WORLD_H - FLOOR_Y);

  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, FLOOR_Y); ctx.lineTo(WORLD_W, FLOOR_Y); ctx.stroke();
}

function drawSpeedLines() {
  ctx.save();
  ctx.fillStyle = "rgba(5, 6, 15, 0.62)";
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  ctx.lineWidth = 3;
  const cx = WORLD_W / 2, cy = WORLD_H / 2;
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + state.superFreeze * 0.04;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 140, cy + Math.sin(a) * 140);
    ctx.lineTo(cx + Math.cos(a) * 650, cy + Math.sin(a) * 650);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(p) {
  const V = 1.4; // escala visual (las colisiones no cambian)
  ctx.save();
  if (p.type === "harpoon") {
    const dir = Math.sign(p.vx);
    const ox = p.owner.x, oy = p.owner.y - 115;
    // Cuerda tensada con ligera comba y brillo
    ctx.strokeStyle = "#e9c46a"; ctx.lineWidth = 6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo((ox + p.x) / 2, oy + 26, p.x, p.y); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ox, oy - 2); ctx.quadraticCurveTo((ox + p.x) / 2, oy + 22, p.x, p.y - 2); ctx.stroke();
    // Punta de arpón grande
    ctx.fillStyle = "#e0fbfc"; ctx.strokeStyle = "#023047"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + dir * 32 * V, p.y);
    ctx.lineTo(p.x - dir * 18 * V, p.y - 15 * V);
    ctx.lineTo(p.x - dir * 10 * V, p.y);
    ctx.lineTo(p.x - dir * 18 * V, p.y + 15 * V);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Salpicaduras de agua alrededor de la punta
    ctx.fillStyle = "rgba(144, 224, 239, 0.8)";
    for (let i = 0; i < 5; i++) {
      const a = p.life * 0.5 + i * 1.26;
      ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 22, 4 + (i % 2) * 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (p.type === "wedding_ring") {
    const r = p.radius * 0.85 * V;
    ctx.save();
    ctx.shadowColor = "#ffd166"; ctx.shadowBlur = 26;
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y, r - 6, -2.4, -0.9); ctx.stroke();
    ctx.restore();
    // Diamante grande
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r - 18);
    ctx.lineTo(p.x + 15, p.y - r + 2);
    ctx.lineTo(p.x, p.y - r + 14);
    ctx.lineTo(p.x - 15, p.y - r + 2);
    ctx.closePath(); ctx.fill();
    // Destellos y corazones girando alrededor
    ctx.textAlign = "center";
    for (let i = 0; i < 6; i++) {
      const a = p.spin * 1.5 + i * 1.047;
      const rr = r + 26;
      if (i % 2 === 0) {
        ctx.fillStyle = "#ff8fa3"; ctx.font = "900 22px system-ui";
        ctx.fillText("♥", p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr + 8);
      } else {
        ctx.fillStyle = "#fff"; ctx.font = "900 20px system-ui";
        ctx.fillText("✦", p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr + 7);
      }
    }
  } else if (p.type === "sonic_wave") {
    const dir = Math.sign(p.vx);
    const a0 = dir === 1 ? -0.95 : Math.PI - 0.95, a1 = dir === 1 ? 0.95 : Math.PI + 0.95;
    ctx.save();
    ctx.shadowColor = "#90e0ef"; ctx.shadowBlur = 18;
    [1.0, 0.72, 0.46].forEach((k, i) => {
      ctx.strokeStyle = `rgba(144, 224, 239, ${0.95 - i * 0.25})`; ctx.lineWidth = 12 - i * 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.radius * V * k, a0, a1); ctx.stroke();
    });
    ctx.restore();
  } else if (p.type === "drawing") {
    // Estela de color detrás de cada lámina
    if (p.trail && p.trail.length > 1) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = 1; i < p.trail.length; i++) {
        const k = i / p.trail.length;
        ctx.strokeStyle = p.color || "#ff595e"; ctx.globalAlpha = k * 0.55; ctx.lineWidth = 3 + k * 14;
        ctx.beginPath(); ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y); ctx.lineTo(p.trail[i].x, p.trail[i].y); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.translate(p.x, p.y); ctx.rotate(p.spin);
    ctx.fillStyle = "#fdfcdc"; ctx.strokeStyle = "#222"; ctx.lineWidth = 3;
    ctx.fillRect(-28, -34, 56, 68); ctx.strokeRect(-28, -34, 56, 68);
    ctx.fillStyle = p.color || "#ff595e";
    ctx.beginPath(); ctx.arc(0, -8, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = p.color || "#ff595e"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-18, 14); ctx.lineTo(-6, 24); ctx.lineTo(8, 10); ctx.lineTo(18, 26); ctx.stroke();
  } else if (p.type === "zzz_wave") {
    const R = p.radius * V;
    // Nube morada gigante con varios lóbulos
    [[0, 0, R + 16], [-R * 0.7, 10, R * 0.7], [R * 0.7, 12, R * 0.72], [0, -R * 0.55, R * 0.75]].forEach(([dx, dy, rr]) => {
      const grad = ctx.createRadialGradient(p.x + dx, p.y + dy, 6, p.x + dx, p.y + dy, rr);
      grad.addColorStop(0, "rgba(199, 125, 255, 0.9)");
      grad.addColorStop(1, "rgba(123, 44, 191, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy, rr, 0, Math.PI * 2); ctx.fill();
    });
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff"; ctx.font = "900 28px system-ui";
    ctx.fillText("BLA BLA BLA...", p.x, p.y - 16);
    ctx.fillStyle = "#e0aaff"; ctx.font = "900 46px system-ui";
    ctx.fillText("ZzZ", p.x + Math.sin(p.life * 0.15) * 10, p.y + 30);
  } else if (p.type === "banana") {
    ctx.translate(p.x, p.y); ctx.rotate(p.spin);
    ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 8;
    ctx.strokeStyle = "#ffca3a"; ctx.lineWidth = 17; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(0, 0, 28, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -4, 26, 0.5, Math.PI - 0.5); ctx.stroke();
    ctx.strokeStyle = "#5c3317"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(27, 6); ctx.lineTo(33, 0); ctx.stroke();
  }
  ctx.restore();
}

function checkAttackCollision(attacker, defender) {
  const box = attacker.getHitbox();
  if (!box || attacker.attackHasHit) return;

  const defRect = { x: defender.x - 42, y: defender.y - 190, w: 84, h: 190 };
  const hit = box.x < defRect.x + defRect.w && box.x + box.w > defRect.x &&
              box.y < defRect.y + defRect.h && box.y + box.h > defRect.y;

  if (hit) {
    attacker.attackHasHit = true;
    if (attacker.state !== "special") attacker.sp = Math.min(100, attacker.sp + 22);
    AudioManager.playSFX(box.sound);
    const landed = defender.takeDamage(box.damage, box.knockback, attacker.x, {
      unblockable: box.unblockable,
      launchY: box.launchY,
      isGrab: box.isGrab
    });
    if (landed && attacker.state === "special") triggerImpactSlowMo(defender.x, defender.y - 110);
  }
}

// ---------- Presentación previa al combate (solo antes de la Ronda 1) ----------
function showIntroCard(fighter, side, label) {
  const card = document.getElementById("intro-card");
  card.classList.remove("hidden", "left", "right");
  card.classList.add(side);
  card.style.setProperty("--intro-accent", fighter.data.accentColor);
  document.getElementById("intro-label").textContent = label;
  document.getElementById("intro-name").textContent = fighter.data.name.toUpperCase();
  document.getElementById("intro-nick").textContent = `"${fighter.data.nickname.toUpperCase()}"`;
  card.style.animation = "none";
  void card.offsetWidth; // reinicia la animación de entrada
  card.style.animation = "";
}

function hideIntroCard() {
  document.getElementById("intro-card").classList.add("hidden");
  document.getElementById("skip-hint").classList.add("hidden");
}

function startPresentation() {
  const p1 = state.p1, p2 = state.p2;
  state.phase = "presentation";
  state.pres = { focus: p1, spot: 0, dark: 0 };
  state.camZoom = 1;
  state.camX = WORLD_W / 2;
  document.getElementById("skip-hint").classList.remove("hidden");

  // 1) "¡En la esquina azul...!" + foco sobre J1 + subgrave + nombre y apodo
  showIntroCard(p1, "left", "EN LA ESQUINA AZUL");
  AudioManager.playSubHit();
  const d1 = AudioManager.playVoice("intro_p1", "¡En la esquina azul!") || 1100;

  schedule(() => {
    if (!state || state.phase !== "presentation") return;
    const dF1 = AudioManager.playVoice(`fighter_${p1.data.idx}`, `¡${p1.data.name}!... ¡${p1.data.nickname}!`) || 1600;
    AudioManager.playCrowd(dF1 / 1000 + 1.2);

    schedule(() => {
      if (!state || state.phase !== "presentation") return;
      // 2) "¡Y frente a él...!" + la cámara se desliza hasta la CPU
      state.pres.focus = p2;
      state.pres.spot = 0;
      showIntroCard(p2, "right", "Y FRENTE A ÉL");
      AudioManager.playSubHit();
      const d2 = AudioManager.playVoice("intro_p2", "¡Y frente a él!") || 1100;

      schedule(() => {
        if (!state || state.phase !== "presentation") return;
        const dF2 = AudioManager.playVoice(`fighter_${p2.data.idx}`, `¡${p2.data.name}!... ¡${p2.data.nickname}!`) || 1600;
        AudioManager.playCrowd(dF2 / 1000 + 1.2);

        schedule(() => {
          if (!state || state.phase !== "presentation") return;
          // 3) Plano general y arranque: campana + "¡ES LA HORA!... ¡A LUCHAR!" (en startRound)
          state.pres.focus = null;
          hideIntroCard();
          schedule(endPresentation, 600);
        }, dF2 + 400);
      }, d2 + 150);
    }, dF1 + 500);
  }, d1 + 150);
}

function endPresentation() {
  if (!state) return;
  state.pres = null;
  startRound();
}

function skipPresentation() {
  if (!state || state.phase !== "presentation") return;
  clearMatchTimers();
  AudioManager.stopVoices();
  hideIntroCard();
  endPresentation();
}

// ---------- Cámara súper lenta al impactar un especial ----------
function triggerImpactSlowMo(x, y) {
  if (!state) return;
  state.hitstop = 10;
  state.flashTimer = 2;
  state.impactPoint = { x, y };
  state.impactSlowTimer = 22;
  state.timeScale = 0.22;
  state.simAcc = 0;
  state.shake = Math.max(state.shake, 16);
}

// ---------- Un paso de simulación (física, timers, proyectiles, partículas) ----------
function simulateStep() {
  if (state.phase === "fight") {
    state.timerTicks++;
    if (state.timerTicks >= 60) {
      state.timerTicks = 0;
      state.timer = Math.max(0, state.timer - 1);
      if (state.timer === 0) handleRoundEnd(state.p1.hp >= state.p2.hp ? state.p1 : state.p2);
    }
  }

  const cpuCtrl = getCPUControls(state.p2, state.p1);
  state.p1.update(state.p2, input);
  state.p2.update(state.p1, cpuCtrl);

  input.punch = false; input.kick = false;
  input.special = false; input.dash = false; input.grab = false;

  if (state.phase === "fight") {
    checkAttackCollision(state.p1, state.p2);
    checkAttackCollision(state.p2, state.p1);
  }

  // Proyectiles especiales
  state.projectiles = state.projectiles.filter((p) => {
    p.x += p.vx;
    p.y += p.vy || 0;
    if (p.gravity) p.vy += p.gravity;
    if (p.spin !== undefined) p.spin += 0.3;
    p.life--;

    // Detalle visual extra: estelas de color y salpicaduras
    if (p.type === "drawing") {
      (p.trail = p.trail || []).push({ x: p.x, y: p.y });
      if (p.trail.length > 9) p.trail.shift();
    } else if (p.type === "harpoon" && Math.random() < 0.7) {
      spawnParticles(p.x, p.y, "#90e0ef", 1);
    } else if (p.type === "banana" && p.life % 3 === 0) {
      spawnParticles(p.x, p.y, "rgba(255,202,58,0.7)", 1);
    }

    const target = p.owner === state.p1 ? state.p2 : state.p1;
    const hitTarget = Math.abs(p.x - target.x) < p.radius + 38 &&
                      Math.abs(p.y - (target.y - 105)) < p.radius + 82;

    if (hitTarget && target.invulnerableTimer === 0 && target.state !== "ko") {
      const landed = target.takeDamage(p.damage, p.type === "sonic_wave" ? 20 : 12, p.x, {});
      if (landed) triggerImpactSlowMo(p.x, p.y);
      if (landed && target.state !== "ko") {
        if (p.type === "harpoon") {
          // Arrastra al rival justo frente a Sergio y lo deja aturdido
          target.x = p.owner.x + p.owner.facing * 92;
          target.applyStun(55, "¡ATRAÍDO!");
        } else if (p.type === "wedding_ring") {
          target.applyStun(95, "¡COMPROMETIDO!");
        } else if (p.type === "zzz_wave") {
          target.applyStun(138, "¡DORMIDO!");
        }
      }
      return false;
    }
    return p.life > 0 && p.x > -60 && p.x < WORLD_W + 60 && p.y < FLOOR_Y + 25;
  });

  // Trampas (cáscaras de plátano de Jorge)
  state.hazards = state.hazards.filter((h) => {
    h.life--;
    const target = h.owner === state.p1 ? state.p2 : state.p1;
    if (state.phase === "fight" && Math.abs(target.x - h.x) < 42 && target.y >= FLOOR_Y - 14 && target.state !== "ko") {
      AudioManager.playSFX("special_10");
      const landed = target.takeDamage(12, 11, h.x, { unblockable: true, launchY: -14 });
      spawnFloatingText(target.x, target.y - 210, "¡RESBALÓN!", "#ffca3a");
      if (landed) triggerImpactSlowMo(target.x, target.y - 100);
      return false;
    }
    return h.life > 0;
  });

  // Partículas, chispas y textos flotantes avanzan con el tiempo de simulación
  state.sparks = state.sparks.filter((sp) => {
    sp.x += sp.vx; sp.y += sp.vy; sp.vx *= 0.88; sp.vy *= 0.88; sp.life--;
    return sp.life > 0;
  });
  state.particles = state.particles.filter((pt) => {
    pt.x += pt.vx; pt.y += pt.vy; pt.life--;
    return pt.life > 0;
  });
  state.texts = state.texts.filter((t) => {
    t.y -= 1.3; t.life--;
    return t.life > 0;
  });
}

// ---------- Utilidades de render ----------
function applyCamera(zoom, camX) {
  const maxOffsetX = (WORLD_W * (zoom - 1)) / 2;
  const shiftX = Math.max(-maxOffsetX, Math.min(maxOffsetX, (WORLD_W / 2 - camX) * zoom));
  ctx.translate(WORLD_W / 2 + shiftX, WORLD_H);
  ctx.scale(zoom, zoom);
  ctx.translate(-WORLD_W / 2, -WORLD_H);
}

function hexToRgb(hex) {
  let h = (hex || "#ffffff").replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function drawSpotlight(f, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const topW = 70, botW = 200;
  const g = ctx.createLinearGradient(0, -60, 0, FLOOR_Y);
  g.addColorStop(0, `rgba(255, 245, 200, ${0.5 * alpha})`);
  g.addColorStop(1, `rgba(255, 245, 200, ${0.06 * alpha})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(f.x - topW / 2, -60);
  ctx.lineTo(f.x + topW / 2, -60);
  ctx.lineTo(f.x + botW / 2, FLOOR_Y + 6);
  ctx.lineTo(f.x - botW / 2, FLOOR_Y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255, 245, 200, ${0.28 * alpha})`;
  ctx.beginPath(); ctx.ellipse(f.x, FLOOR_Y + 4, botW / 2, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawVignette(color, strength) {
  const [r, g, b] = hexToRgb(color);
  const grad = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.3, WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.82);
  grad.addColorStop(0, "rgba(0, 0, 0, 0)");
  grad.addColorStop(0.6, `rgba(${(r * 0.25) | 0}, ${(g * 0.25) | 0}, ${(b * 0.25) | 0}, ${0.45 * strength})`);
  grad.addColorStop(1, `rgba(${(r * 0.12) | 0}, ${(g * 0.12) | 0}, ${(b * 0.12) | 0}, ${0.88 * strength})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.07 * strength})`;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
}

function drawHazard(h) {
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.fillStyle = "#ffca3a"; ctx.strokeStyle = "#5c3317"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-34, 2); ctx.quadraticCurveTo(0, -42, 34, 2); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-18, -4); ctx.quadraticCurveTo(0, -24, 16, -6); ctx.stroke();
  ctx.restore();
}

// ---------- Render del Super Flash (zoom al atacante + destello + líneas de velocidad) ----------
function renderSuperFreeze() {
  const f = state.pendingSpecialFighter || state.p1;
  const prog = 1 - state.superFreeze / 48;
  const zoom = 1 + 0.22 * Math.min(1, prog * 2.5);
  state.camZoom = zoom;
  state.camX += (f.x - state.camX) * 0.25;

  ctx.save(); applyCamera(zoom, state.camX); drawStage(); ctx.restore();
  drawSpeedLines();
  ctx.save();
  applyCamera(zoom, state.camX);
  const other = f === state.p1 ? state.p2 : state.p1;
  other.draw(ctx, 0.55);
  f.draw(ctx, 1);
  ctx.restore();

  if (state.flashTimer > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.92, state.flashTimer * 0.22)})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
}

// ---------- Render normal (siempre a la velocidad de refresco) ----------
function render() {
  // Cámara: presentación > impacto > combate normal
  let targetZoom, targetX, ease;
  if (state.phase === "presentation" && state.pres) {
    if (state.pres.focus) { targetZoom = 1.28; targetX = state.pres.focus.x; }
    else { targetZoom = 1; targetX = WORLD_W / 2; }
    ease = 0.06;
  } else if (state.impactSlowTimer > 0 && state.impactPoint) {
    targetZoom = 1.32; targetX = state.impactPoint.x; ease = 0.18;
  } else {
    const dist = Math.abs(state.p1.x - state.p2.x);
    targetZoom = dist < 340 ? 1.12 : dist < 560 ? 1.05 : 1.0;
    targetX = (state.p1.x + state.p2.x) / 2;
    ease = 0.08;
  }
  state.camZoom += (targetZoom - state.camZoom) * ease;
  state.camX += (targetX - state.camX) * (ease + 0.02);

  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.8;
    if (state.shake < 0.5) state.shake = 0;
  }
  applyCamera(state.camZoom, state.camX);

  drawStage();

  const focus = state.pres ? state.pres.focus : null;
  if (state.phase === "presentation" && state.pres) {
    state.pres.dark += (0.5 - state.pres.dark) * 0.08;
    state.pres.spot += ((focus ? 1 : 0) - state.pres.spot) * 0.1;
    ctx.fillStyle = `rgba(0, 0, 0, ${state.pres.dark})`;
    ctx.fillRect(-WORLD_W, -WORLD_H, WORLD_W * 3, WORLD_H * 3);
    if (focus) drawSpotlight(focus, state.pres.spot);
  }

  state.hazards.forEach(drawHazard);

  state.p1.draw(ctx, focus && focus !== state.p1 ? 0.3 : 1);
  state.p2.draw(ctx, focus && focus !== state.p2 ? 0.3 : 1);
  state.projectiles.forEach(drawProjectile);

  state.sparks.forEach((sp) => {
    ctx.strokeStyle = sp.color; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x - sp.vx * 1.8, sp.y - sp.vy * 1.8); ctx.stroke();
  });

  state.particles.forEach((pt) => {
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
  });

  ctx.font = "900 23px system-ui"; ctx.textAlign = "center";
  state.texts.forEach((t) => {
    ctx.fillStyle = "#000"; ctx.fillText(t.text, t.x + 2, t.y + 2);
    ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
  });

  ctx.restore();

  // Capas en espacio de pantalla: viñeta de cámara lenta y destello de impacto
  if (state.slowMoTimer > 0 || state.impactSlowTimer > 0) {
    const strength = state.impactSlowTimer > 0 ? 1 : Math.min(1, state.slowMoTimer / 12);
    drawVignette(state.slowMoColor || "#ffffff", strength);
  }
  if (state.flashTimer > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.9, state.flashTimer * 0.3)})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }
}

function loop() {
  gameLoopId = requestAnimationFrame(loop);
  if (!state) return;
  if (state.flashTimer > 0) state.flashTimer--;

  // Cinemática Super Flash (congela el combate, zoom al atacante y retrato)
  if (state.superFreeze > 0) {
    state.superFreeze--;
    renderSuperFreeze();
    if (state.superFreeze === 0) {
      document.getElementById("super-banner").classList.add("hidden");
      const f = state.pendingSpecialFighter;
      if (f) {
        f.executeUniqueSpecial();
        state.pendingSpecialFighter = null;
        // Ejecución del especial en cámara lenta muy notoria
        state.slowMoTimer = 75;
        state.timeScale = 0.35;
        state.slowMoColor = f.data.accentColor;
        state.simAcc = 0;
      }
    }
    return;
  }

  if (state.hitstop > 0) {
    state.hitstop--;
  } else {
    // Acumulador: la física avanza a timeScale mientras el render sigue a 60 FPS
    state.simAcc += state.timeScale;
    let steps = 0;
    while (state && state.simAcc >= 1 && steps < 3) {
      state.simAcc -= 1;
      simulateStep();
      steps++;
    }
    if (!state) return;
    if (state.impactSlowTimer > 0) {
      state.impactSlowTimer--;
      if (state.impactSlowTimer === 0) {
        state.impactPoint = null;
        state.timeScale = state.slowMoTimer > 0 ? 0.35 : 1;
      }
    } else if (state.slowMoTimer > 0) {
      state.slowMoTimer--;
      if (state.slowMoTimer === 0) state.timeScale = 1;
    }
  }

  updateHUD();
  render();
}

// =========================================================
// 10. CONTROLES TÁCTILES Y TECLADO (INCLUYE DOBLE TOQUE DASH)
// =========================================================
let lastDirTap = { dir: null, time: 0 };

function registerDirTap(dir) {
  const now = performance.now();
  if (lastDirTap.dir === dir && now - lastDirTap.time < 240) {
    input.dash = true;
    lastDirTap.time = 0;
  } else {
    lastDirTap = { dir, time: now };
  }
}

document.querySelectorAll(".ctrl-btn").forEach((btn) => {
  const action = btn.dataset.action;
  const press = (e) => {
    e.preventDefault();
    btn.classList.add("pressed");
    if (action === "left" || action === "right") registerDirTap(action);
    input[action] = true;
  };
  const release = (e) => {
    e.preventDefault();
    btn.classList.remove("pressed");
    if (["left", "right", "up", "down", "block"].includes(action)) input[action] = false;
  };
  btn.addEventListener("pointerdown", press);
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointercancel", release);
  btn.addEventListener("pointerleave", release);
});

const keyMap = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  KeyJ: "punch", KeyK: "kick", KeyL: "block",
  KeyI: "grab", ShiftLeft: "dash", ShiftRight: "dash",
  KeyU: "special", Space: "special"
};

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (state && state.phase === "presentation" && (e.code === "Space" || e.code === "Enter")) {
    e.preventDefault();
    skipPresentation();
    return;
  }
  const act = keyMap[e.code];
  if (act) {
    if (e.code === "Space") e.preventDefault();
    if (act === "left" || act === "right") registerDirTap(act);
    input[act] = true;
  }
});

window.addEventListener("keyup", (e) => {
  const act = keyMap[e.code];
  if (act && ["left", "right", "up", "down", "block"].includes(act)) input[act] = false;
});

renderRoster();
