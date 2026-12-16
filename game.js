// =========================================================
// 1. PLANTILLA DE LOS 10 LUCHADORES
// =========================================================
const CHARACTERS = [
  {
    id: "foto1", idx: 1, name: "Luis", nickname: "El Geógrafo",
    image: "assets/foto1.png", accentColor: "#70e000",
    maxHp: 110, speed: 5.5, power: 1.08,
    specialName: "CABEZAZO METEORO", specialType: "meteor_headbutt"
  },
  {
    id: "foto2", idx: 2, name: "Sergio", nickname: "El Africano",
    image: "assets/foto2.png", accentColor: "#00b4d8",
    maxHp: 105, speed: 6.0, power: 1.0,
    specialName: "ARPÓN DE PESCA", specialType: "harpoon"
  },
  {
    id: "foto3", idx: 3, name: "Álvaro", nickname: "El Casado",
    image: "assets/foto3.png", accentColor: "#ffd166",
    maxHp: 105, speed: 5.7, power: 1.0,
    specialName: "ANILLO DE BODAS", specialType: "wedding_ring"
  },
  {
    id: "foto4", idx: 4, name: "Chino", nickname: "El Asiático",
    image: "assets/foto4.png", accentColor: "#e63946",
    maxHp: 115, speed: 5.3, power: 1.12,
    specialName: "ARIETE SAMURÁI", specialType: "battering_ram"
  },
  {
    id: "foto5", idx: 5, name: "Dani", nickname: "El Prisas",
    image: "assets/foto5.png", accentColor: "#2ec4b6",
    maxHp: 100, speed: 7.0, power: 0.96,
    specialName: "HUIR RÁPIDO", specialType: "speed_escape"
  },
  {
    id: "foto6", idx: 6, name: "Lucas", nickname: "El Amasador",
    image: "assets/foto6.png", accentColor: "#f4a261",
    maxHp: 118, speed: 5.1, power: 1.15,
    specialName: "BARRA DE PAN", specialType: "baguette_slam"
  },
  {
    id: "foto7", idx: 7, name: "Javier", nickname: "El Sereno",
    image: "assets/foto7.png", accentColor: "#90e0ef",
    maxHp: 110, speed: 5.4, power: 1.05,
    specialName: "GRITO DEVASTADOR", specialType: "sonic_scream"
  },
  {
    id: "foto8", idx: 8, name: "El Diego", nickname: "El Dibujos",
    image: "assets/foto8.png", accentColor: "#ff595e",
    maxHp: 100, speed: 6.2, power: 0.98,
    specialName: "LLUVIA DE DIBUJOS", specialType: "throw_drawings"
  },
  {
    id: "foto9", idx: 9, name: "El Diego", nickname: "El Rápido",
    image: "assets/foto9.png", accentColor: "#c9ada7",
    maxHp: 105, speed: 5.8, power: 0.97,
    specialName: "ABURRIR AL RIVAL", specialType: "bore_opponent"
  },
  {
    id: "foto10", idx: 10, name: "Jorge", nickname: "El Progre",
    image: "assets/foto10.png", accentColor: "#ffca3a",
    maxHp: 105, speed: 6.1, power: 1.0,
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
    }
    if (ctx.state === "suspended") ctx.resume();
  }

  function preloadFiles() {
    // Cargar BGM reales si existen
    ["bgm_menu", "bgm_fight"].forEach((key) => {
      const audio = new Audio(`assets/audio/${key}.mp3`);
      audio.loop = true;
      audio.volume = 0.34;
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
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      o.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.13);
    }

    // Caja con ruido filtrado
    if (s === 4 || s === 12) {
      const n = ctx.createBufferSource(); n.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 1100;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      n.connect(f); f.connect(g); g.connect(ctx.destination);
      n.start(now); n.stop(now + 0.1);
    }

    // Bajo pulsante
    if (bassFreq > 0) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = "sawtooth"; o.frequency.value = bassFreq;
      f.type = "lowpass"; f.frequency.value = 420;
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(f); f.connect(g); g.connect(ctx.destination);
      o.start(now); o.stop(now + 0.19);
    }

    // Melodía arcade
    if (leadFreq > 0) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = currentMode === "fight" ? "square" : "triangle";
      o.frequency.value = leadFreq;
      g.gain.setValueAtTime(0.045, now);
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
    if (muted) { stopSynthBGM(); stopRealBGM(); }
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

  return { unlock, setBGM, toggleMute, playSFX, announce };
})();

window.addEventListener("pointerdown", () => AudioManager.unlock(), { once: true });
window.addEventListener("keydown", () => AudioManager.unlock(), { once: true });
document.getElementById("btn-mute-select").addEventListener("click", () => AudioManager.toggleMute());
document.getElementById("btn-mute-fight").addEventListener("click", () => AudioManager.toggleMute());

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
const p1Label = document.getElementById("p1-label");
const p2Label = document.getElementById("p2-label");
const subtitle = document.getElementById("select-subtitle");

document.querySelectorAll(".diff-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".diff-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedDiff = btn.dataset.diff;
  });
});

function renderRoster() {
  rosterGrid.innerHTML = "";
  CHARACTERS.forEach((char) => {
    const card = document.createElement("div");
    card.className = "char-card";
    if (selectedP1?.id === char.id) card.classList.add("selected-p1");
    if (selectedP2?.id === char.id) card.classList.add("selected-p2");

    const avatar = document.createElement("img");
    avatar.className = "char-avatar";
    avatar.src = char.image;
    avatar.alt = char.name;
    avatar.onerror = () => {
      avatar.src = "data:image/svg+xml;utf8," + encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
          <rect width="80" height="80" fill="${char.accentColor}"/>
          <text x="50%" y="58%" font-size="30" text-anchor="middle" fill="#111" font-family="sans-serif" font-weight="bold">${char.name[0]}</text>
        </svg>`
      );
    };

    card.innerHTML = `
      <div class="char-name">${char.name}</div>
      <div class="char-nick">"${char.nickname}"</div>
      <div class="char-special">★ ${char.specialName}</div>
    `;
    card.prepend(avatar);

    card.addEventListener("click", () => {
      if (!selectedP1) {
        selectedP1 = char;
        subtitle.textContent = "AHORA ELIGE AL RIVAL (CPU)";
      } else if (!selectedP2) {
        selectedP2 = char;
        subtitle.textContent = "¡PULSA «¡A LUCHAR!» PARA EMPEZAR!";
      } else {
        selectedP1 = char;
        selectedP2 = null;
        subtitle.textContent = "AHORA ELIGE AL RIVAL (CPU)";
      }
      updateSelectUI();
    });

    rosterGrid.appendChild(card);
  });
}

function updateSelectUI() {
  p1Label.textContent = selectedP1 ? `J1: ${selectedP1.name} (${selectedP1.nickname})` : "J1: ---";
  p2Label.textContent = selectedP2 ? `CPU: ${selectedP2.name} (${selectedP2.nickname})` : "CPU: ---";
  btnStart.disabled = !(selectedP1 && selectedP2);
  renderRoster();
}

document.getElementById("btn-random").addEventListener("click", () => {
  const i1 = Math.floor(Math.random() * CHARACTERS.length);
  let i2 = Math.floor(Math.random() * CHARACTERS.length);
  while (i2 === i1) i2 = Math.floor(Math.random() * CHARACTERS.length);
  selectedP1 = CHARACTERS[i1];
  selectedP2 = CHARACTERS[i2];
  subtitle.textContent = "¡EMPAREJAMIENTO ALEATORIO LISTO!";
  updateSelectUI();
});

btnStart.addEventListener("click", () => {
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
        spawnParticles(this.x + this.facing * 45, this.y - 115, "#90e0ef", 14);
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
        const heal = 18;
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
        spawnParticles(this.x + this.facing * 95, this.y - 95, "#ffffff", 32);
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
        spawnParticles(this.x - this.facing * 25, this.y - 135, "#ff6b35", 5);
        spawnParticles(this.x - this.facing * 15, this.y - 135, "#ffca3a", 3);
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

  draw(ctx) {
    this.afterimages.forEach((a) => this.drawSpriteAt(ctx, a.x, a.y, a.facing, a.alpha * 0.55));

    // Sombra proporcional a la altura
    const heightRatio = Math.max(0.45, 1 - (FLOOR_Y - this.y) / 260);
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.48)";
    ctx.beginPath();
    ctx.ellipse(this.x, FLOOR_Y + 4, 48 * heightRatio, 11 * heightRatio, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const flicker = this.invulnerableTimer > 0 && Math.floor(this.animFrame * 4) % 2 === 0 ? 0.6 : 1;
    this.drawSpriteAt(ctx, this.x, this.y, this.facing, flicker);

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
      if (this.activeSpecial === "meteor_headbutt") {
        const grad = ctx.createRadialGradient(this.facing * 20, -120, 10, this.facing * 20, -120, 88);
        grad.addColorStop(0, "rgba(255, 255, 200, 0.9)");
        grad.addColorStop(0.5, "rgba(255, 107, 53, 0.75)");
        grad.addColorStop(1, "rgba(230, 57, 70, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(this.facing * 20, -120, 88, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.activeSpecial === "battering_ram") {
        // Silueta de ariete carmesí + cortes diagonales de katana
        ctx.strokeStyle = "#ff4d6d";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(this.facing * 50, -190);
        ctx.lineTo(this.facing * 110, -110);
        ctx.lineTo(this.facing * 50, -25);
        ctx.stroke();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(this.facing * 20, -180); ctx.lineTo(this.facing * 125, -60);
        ctx.moveTo(this.facing * 20, -60);  ctx.lineTo(this.facing * 125, -180);
        ctx.stroke();
      } else if (this.activeSpecial === "speed_escape") {
        // Cruces médicas verdes y líneas de viento
        ctx.fillStyle = "#2ec4b6";
        ctx.fillRect(-14, -210, 28, 8);
        ctx.fillRect(-4, -220, 8, 28);
      } else if (this.activeSpecial === "baguette_slam" && this.stateTimer >= 9 && this.stateTimer <= 26) {
        // Baguette gigante de 2 metros con brillo dorado
        ctx.save();
        ctx.translate(this.facing * 105, -105);
        ctx.rotate(this.facing * (0.65 - (26 - this.stateTimer) * 0.05));
        ctx.fillStyle = "#e09f3e";
        ctx.strokeStyle = "#5c3317";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.roundRect(-95, -24, 190, 48, 24);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#fff3b0";
        ctx.lineWidth = 3;
        [-50, -15, 20, 55].forEach((bx) => {
          ctx.beginPath(); ctx.moveTo(bx - 8, -14); ctx.lineTo(bx + 8, 12); ctx.stroke();
        });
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
  state.superFreeze = 40;
  state.pendingSpecialFighter = fighter;
  AudioManager.playSFX("super_flash");
  AudioManager.announce(fighter.data.specialName);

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
    lastP2Rounds: -1
  };

  document.getElementById("hud-p1-name").textContent = char1.name;
  document.getElementById("hud-p1-nick").textContent = `"${char1.nickname}"`;
  document.getElementById("hud-p2-name").textContent = char2.name;
  document.getElementById("hud-p2-nick").textContent = `"${char2.nickname}"`;

  startRound();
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
  updateHUD();
  showAnnouncement(`ROUND ${state.round}`, 1050);
  AudioManager.announce(`Ronda ${state.round}`);

  schedule(() => {
    if (!state) return;
    showAnnouncement("¡FIGHT!", 850);
    AudioManager.announce("¡Lucha!");
    state.phase = "fight";
  }, 1150);
}

function handleRoundEnd(winner) {
  if (!state || state.phase !== "fight") return;
  state.phase = "roundEnd";
  winner.roundsWon++;
  updateHUD();
  showAnnouncement("K.O.!", 1800);
  AudioManager.announce("K.O.");

  schedule(() => {
    if (!state) return;
    if (winner.roundsWon >= 2) {
      state.phase = "matchEnd";
      document.getElementById("winner-text").textContent = `¡GANADOR: ${winner.data.name.toUpperCase()}!`;
      document.getElementById("winner-sub").textContent = `"${winner.data.nickname}" domina Fight a Tronki`;
      document.getElementById("gameover-overlay").classList.remove("hidden");
      AudioManager.announce(`Victoria para ${winner.data.name}`);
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
  ctx.save();
  if (p.type === "harpoon") {
    ctx.strokeStyle = "#e9c46a"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(p.owner.x, p.owner.y - 115); ctx.lineTo(p.x, p.y); ctx.stroke();
    const dir = Math.sign(p.vx);
    ctx.fillStyle = "#e0fbfc"; ctx.strokeStyle = "#023047"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + dir * 32, p.y);
    ctx.lineTo(p.x - dir * 18, p.y - 15);
    ctx.lineTo(p.x - dir * 10, p.y);
    ctx.lineTo(p.x - dir * 18, p.y + 15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (p.type === "wedding_ring") {
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius * 0.85, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - p.radius - 12);
    ctx.lineTo(p.x + 11, p.y - p.radius + 2);
    ctx.lineTo(p.x, p.y - p.radius + 10);
    ctx.lineTo(p.x - 11, p.y - p.radius + 2);
    ctx.closePath(); ctx.fill();
  } else if (p.type === "sonic_wave") {
    ctx.strokeStyle = "rgba(144, 224, 239, 0.92)"; ctx.lineWidth = 9;
    const dir = Math.sign(p.vx);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, dir === 1 ? -0.95 : Math.PI - 0.95, dir === 1 ? 0.95 : Math.PI + 0.95);
    ctx.stroke();
  } else if (p.type === "drawing") {
    ctx.translate(p.x, p.y); ctx.rotate(p.spin);
    ctx.fillStyle = "#fdfcdc"; ctx.strokeStyle = "#222"; ctx.lineWidth = 2.5;
    ctx.fillRect(-20, -24, 40, 48); ctx.strokeRect(-20, -24, 40, 48);
    ctx.fillStyle = p.color || "#ff595e";
    ctx.beginPath(); ctx.arc(0, -4, 9, 0, Math.PI * 2); ctx.fill();
  } else if (p.type === "zzz_wave") {
    const grad = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, p.radius + 16);
    grad.addColorStop(0, "rgba(199, 125, 255, 0.85)");
    grad.addColorStop(1, "rgba(123, 44, 191, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "900 22px system-ui"; ctx.textAlign = "center";
    ctx.fillText("BLA BLA...", p.x, p.y - 12);
    ctx.fillStyle = "#e0aaff"; ctx.font = "900 32px system-ui";
    ctx.fillText("ZzZ", p.x, p.y + 20);
  } else if (p.type === "banana") {
    ctx.translate(p.x, p.y); ctx.rotate(p.spin);
    ctx.strokeStyle = "#ffca3a"; ctx.lineWidth = 12; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(0, 0, 20, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.strokeStyle = "#5c3317"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(19, 4); ctx.lineTo(23, 0); ctx.stroke();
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
    defender.takeDamage(box.damage, box.knockback, attacker.x, {
      unblockable: box.unblockable,
      launchY: box.launchY,
      isGrab: box.isGrab
    });
  }
}

function loop() {
  gameLoopId = requestAnimationFrame(loop);
  if (!state) return;

  // Cinemática Super Flash (congela el combate y luce el retrato)
  if (state.superFreeze > 0) {
    state.superFreeze--;
    drawStage();
    drawSpeedLines();
    state.p1.draw(ctx);
    state.p2.draw(ctx);
    if (state.superFreeze === 0) {
      document.getElementById("super-banner").classList.add("hidden");
      if (state.pendingSpecialFighter) {
        state.pendingSpecialFighter.executeUniqueSpecial();
        state.pendingSpecialFighter = null;
      }
    }
    return;
  }

  if (state.hitstop > 0) {
    state.hitstop--;
    return;
  }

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

    const target = p.owner === state.p1 ? state.p2 : state.p1;
    const hitTarget = Math.abs(p.x - target.x) < p.radius + 38 &&
                      Math.abs(p.y - (target.y - 105)) < p.radius + 82;

    if (hitTarget && target.invulnerableTimer === 0 && target.state !== "ko") {
      const landed = target.takeDamage(p.damage, p.type === "sonic_wave" ? 20 : 12, p.x, {});
      if (landed && target.state !== "ko") {
        if (p.type === "harpoon") {
          // Arrastra al rival justo frente a Sergio y lo deja aturdido
          target.x = p.owner.x + p.owner.facing * 92;
          target.applyStun(55, "¡VEN AQUÍ!");
        } else if (p.type === "wedding_ring") {
          target.applyStun(95, "¡COMPROMETIDO!");
        } else if (p.type === "zzz_wave") {
          target.applyStun(138, "¡QUÉ SOPOR!");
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
      target.takeDamage(12, 11, h.x, { unblockable: true, launchY: -14 });
      spawnFloatingText(target.x, target.y - 210, "¡RESBALÓN!", "#ffca3a");
      return false;
    }
    return h.life > 0;
  });

  updateHUD();

  // Cámara dinámica (zoom suave según distancia)
  const dist = Math.abs(state.p1.x - state.p2.x);
  const targetZoom = dist < 340 ? 1.12 : dist < 560 ? 1.05 : 1.0;
  state.camZoom += (targetZoom - state.camZoom) * 0.08;
  const midX = (state.p1.x + state.p2.x) / 2;
  state.camX += (midX - state.camX) * 0.1;

  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.8;
    if (state.shake < 0.5) state.shake = 0;
  }

  const maxOffsetX = (WORLD_W * (state.camZoom - 1)) / 2;
  const shiftX = Math.max(-maxOffsetX, Math.min(maxOffsetX, (WORLD_W / 2 - state.camX) * state.camZoom));
  ctx.translate(WORLD_W / 2 + shiftX, WORLD_H);
  ctx.scale(state.camZoom, state.camZoom);
  ctx.translate(-WORLD_W / 2, -WORLD_H);

  drawStage();

  // Cáscaras de plátano bien visibles
  state.hazards.forEach((h) => {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.fillStyle = "#ffca3a"; ctx.strokeStyle = "#5c3317"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-24, 2); ctx.quadraticCurveTo(0, -30, 24, 2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  });

  state.p1.draw(ctx);
  state.p2.draw(ctx);
  state.projectiles.forEach(drawProjectile);

  // Sparks direccionales
  state.sparks = state.sparks.filter((s) => {
    s.x += s.vx; s.y += s.vy; s.vx *= 0.88; s.vy *= 0.88; s.life--;
    ctx.strokeStyle = s.color; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - s.vx * 1.8, s.y - s.vy * 1.8); ctx.stroke();
    return s.life > 0;
  });

  state.particles = state.particles.filter((pt) => {
    pt.x += pt.vx; pt.y += pt.vy; pt.life--;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    return pt.life > 0;
  });

  state.texts = state.texts.filter((t) => {
    t.y -= 1.3; t.life--;
    ctx.font = "900 23px system-ui"; ctx.textAlign = "center";
    ctx.fillStyle = "#000"; ctx.fillText(t.text, t.x + 2, t.y + 2);
    ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
    return t.life > 0;
  });

  ctx.restore();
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
