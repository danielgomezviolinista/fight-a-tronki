// =========================================================
// 1. LOS 10 LUCHADORES DE FIGHT A TRONKI
// =========================================================
const CHARACTERS = [
  {
    id: "foto1",
    name: "Luis",
    nickname: "El Geógrafo",
    image: "assets/foto1.png",
    accentColor: "#70e000",
    maxHp: 105,
    speed: 5.4,
    power: 1.1,
    specialName: "CABEZAZO METEORO",
    specialType: "meteor_headbutt"
  },
  {
    id: "foto2",
    name: "Sergio",
    nickname: "El Africano",
    image: "assets/foto2.png",
    accentColor: "#00b4d8",
    maxHp: 100,
    speed: 6.0,
    power: 1.0,
    specialName: "ARPÓN DE PESCA",
    specialType: "harpoon"
  },
  {
    id: "foto3",
    name: "Álvaro",
    nickname: "El Casado",
    image: "assets/foto3.png",
    accentColor: "#ffd166",
    maxHp: 100,
    speed: 5.6,
    power: 1.0,
    specialName: "ANILLO DE BODAS",
    specialType: "wedding_ring"
  },
  {
    id: "foto4",
    name: "Chino",
    nickname: "El Asiático",
    image: "assets/foto4.png",
    accentColor: "#e63946",
    maxHp: 110,
    speed: 5.2,
    power: 1.15,
    specialName: "ARIETE SAMURÁI",
    specialType: "battering_ram"
  },
  {
    id: "foto5",
    name: "Dani",
    nickname: "El Prisas",
    image: "assets/foto5.png",
    accentColor: "#2ec4b6",
    maxHp: 95,
    speed: 7.1,
    power: 0.94,
    specialName: "HUIR RÁPIDO",
    specialType: "speed_escape"
  },
  {
    id: "foto6",
    name: "Lucas",
    nickname: "El Amasador",
    image: "assets/foto6.png",
    accentColor: "#f4a261",
    maxHp: 115,
    speed: 5.0,
    power: 1.18,
    specialName: "BARRA DE PAN",
    specialType: "baguette_slam"
  },
  {
    id: "foto7",
    name: "Javier",
    nickname: "El Sereno",
    image: "assets/foto7.png",
    accentColor: "#90e0ef",
    maxHp: 105,
    speed: 5.3,
    power: 1.05,
    specialName: "GRITO DEVASTADOR",
    specialType: "sonic_scream"
  },
  {
    id: "foto8",
    name: "El Diego",
    nickname: "El Dibujos",
    image: "assets/foto8.png",
    accentColor: "#ff595e",
    maxHp: 95,
    speed: 6.2,
    power: 0.98,
    specialName: "LLUVIA DE DIBUJOS",
    specialType: "throw_drawings"
  },
  {
    id: "foto9",
    name: "El Diego",
    nickname: "El Rápido",
    image: "assets/foto9.png",
    accentColor: "#c9ada7",
    maxHp: 100,
    speed: 5.8,
    power: 0.96,
    specialName: "ABURRIR AL RIVAL",
    specialType: "bore_opponent"
  },
  {
    id: "foto10",
    name: "Jorge",
    nickname: "El Progre",
    image: "assets/foto10.png",
    accentColor: "#ffca3a",
    maxHp: 100,
    speed: 6.1,
    power: 1.0,
    specialName: "LLUVIA DE PLÁTANOS",
    specialType: "throw_bananas"
  }
];

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// =========================================================
// 2. SONIDO SINTETIZADO (Web Audio API)
// =========================================================
const AudioFX = (() => {
  let ctx = null;
  const init = () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  };

  const tone = (freq, endFreq, dur, type = "sawtooth", vol = 0.14) => {
    try {
      init();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch (_) {}
  };

  return {
    punch: () => tone(190, 55, 0.11, "square", 0.16),
    kick: () => tone(145, 40, 0.17, "sawtooth", 0.2),
    block: () => tone(620, 310, 0.08, "triangle", 0.12),
    special: () => tone(240, 920, 0.3, "sawtooth", 0.18),
    stun: () => tone(420, 180, 0.35, "sine", 0.15),
    slip: () => tone(300, 900, 0.22, "triangle", 0.16),
    ko: () => tone(120, 28, 0.75, "sawtooth", 0.28)
  };
})();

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
const GRAVITY = 0.88;

let selectedP1 = null;
let selectedP2 = null;
let gameLoopId = null;
let state = null;
let activeTimeouts = [];

const input = {
  left: false, right: false, up: false, down: false,
  punch: false, kick: false, block: false, special: false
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
// 5. PANTALLA DE SELECCIÓN DE PERSONAJES
// =========================================================
const rosterGrid = document.getElementById("roster-grid");
const btnStart = document.getElementById("btn-start-fight");
const btnRandom = document.getElementById("btn-random");
const p1Label = document.getElementById("p1-label");
const p2Label = document.getElementById("p2-label");
const subtitle = document.getElementById("select-subtitle");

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

btnRandom.addEventListener("click", () => {
  const idx1 = Math.floor(Math.random() * CHARACTERS.length);
  let idx2 = Math.floor(Math.random() * CHARACTERS.length);
  while (idx2 === idx1) idx2 = Math.floor(Math.random() * CHARACTERS.length);
  selectedP1 = CHARACTERS[idx1];
  selectedP2 = CHARACTERS[idx2];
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
  document.getElementById("announcement").classList.remove("show");
  document.getElementById("fight-screen").classList.remove("active");
  document.getElementById("select-screen").classList.add("active");
}

document.getElementById("btn-rematch").addEventListener("click", () => {
  document.getElementById("gameover-overlay").classList.add("hidden");
  startMatch(selectedP1, selectedP2);
});
document.getElementById("btn-back-select").addEventListener("click", exitToSelect);
document.getElementById("btn-exit-match").addEventListener("click", exitToSelect);

// =========================================================
// 6. CLASE LUCHADOR (SPRITES COMPLETOS + 10 ESPECIALES)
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
    this.sp = 30; // Empieza con algo de energía para partidas dinámicas
    this.roundsWon = 0;

    this.state = "idle"; // idle, walk, jump, crouch, block, punch, kick, special, hurt, stunned, ko
    this.stateTimer = 0;
    this.stunLabel = "";
    this.invulnerableTimer = 0;
    this.activeSpecial = null;
    this.attackHasHit = false;
    this.aiCooldown = 0;
    this.animFrame = 0;
    this.afterimages = [];
  }

  resetForRound(x, facing) {
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.state = "idle";
    this.stateTimer = 0;
    this.invulnerableTimer = 0;
    this.activeSpecial = null;
    this.attackHasHit = false;
    this.afterimages = [];
  }

  startAttack(type) {
    if (["punch", "kick", "special", "hurt", "stunned", "ko"].includes(this.state)) return;
    if (type === "special" && this.sp < 100) return;

    this.state = type;
    this.attackHasHit = false;

    if (type === "punch") {
      this.stateTimer = 17;
      this.vx = this.facing * 2.5;
    } else if (type === "kick") {
      this.stateTimer = 25;
      this.vx = this.facing * 5;
    } else if (type === "special") {
      this.sp = 0;
      AudioFX.special();
      this.triggerUniqueSpecial();
    }
  }

  triggerUniqueSpecial() {
    const t = this.data.specialType;
    this.activeSpecial = t;
    spawnFloatingText(this.x, this.y - 215, `★ ${this.data.specialName} ★`, this.data.accentColor);

    switch (t) {
      case "meteor_headbutt": // Luis: embestida meteoro imparable
        this.stateTimer = 28;
        this.invulnerableTimer = 14;
        this.vx = this.facing * 18;
        this.vy = -4;
        break;

      case "harpoon": // Sergio: arpón que atrae al rival
        this.stateTimer = 26;
        this.vx = 0;
        state.projectiles.push({
          type: "harpoon",
          owner: this,
          x: this.x + this.facing * 50,
          y: this.y - 115,
          vx: this.facing * 16,
          vy: 0,
          radius: 20,
          damage: Math.round(17 * this.data.power),
          life: 48
        });
        break;

      case "wedding_ring": // Álvaro: anillo de bodas que atrapa
        this.stateTimer = 26;
        this.vx = 0;
        state.projectiles.push({
          type: "wedding_ring",
          owner: this,
          x: this.x + this.facing * 45,
          y: this.y - 115,
          vx: this.facing * 11,
          vy: 0,
          radius: 26,
          damage: Math.round(16 * this.data.power),
          life: 75,
          spin: 0
        });
        break;

      case "battering_ram": // Chino: ariete que rompe bloqueos
        this.stateTimer = 30;
        this.invulnerableTimer = 12;
        this.vx = this.facing * 15;
        break;

      case "speed_escape": { // Dani: huida ultrarrápida + curación + golpe de viento
        this.stateTimer = 24;
        this.invulnerableTimer = 28;
        const heal = 15;
        this.hp = Math.min(this.maxHp, this.hp + heal);
        spawnFloatingText(this.x, this.y - 180, `+${heal} HP`, "#2ec4b6");
        // Cruza hacia el lado opuesto de la arena
        const dir = this.x < WORLD_W / 2 ? 1 : -1;
        this.facing = dir;
        this.vx = dir * 24;
        break;
      }

      case "baguette_slam": // Lucas: mazazo con barra de pan gigante
        this.stateTimer = 32;
        this.vx = this.facing * 4;
        spawnParticles(this.x + this.facing * 70, this.y - 80, "#ffffff", 18);
        break;

      case "sonic_scream": // Javier: 3 ondas sónicas expansivas
        this.stateTimer = 34;
        this.vx = 0;
        state.shake = 10;
        [0, 1, 2].forEach((i) => {
          state.projectiles.push({
            type: "sonic_wave",
            owner: this,
            x: this.x + this.facing * (45 + i * 26),
            y: this.y - 140,
            vx: this.facing * (10 + i * 1.5),
            vy: 0,
            radius: 34 + i * 10,
            damage: Math.round(9 * this.data.power),
            life: 46
          });
        });
        break;

      case "throw_drawings": // El Diego (Dibujos): abanico de 3 dibujos
        this.stateTimer = 26;
        this.vx = 0;
        [-2.8, 0, 2.2].forEach((vyVal) => {
          state.projectiles.push({
            type: "drawing",
            owner: this,
            x: this.x + this.facing * 45,
            y: this.y - 120,
            vx: this.facing * 12,
            vy: vyVal,
            radius: 22,
            damage: Math.round(9 * this.data.power),
            life: 68,
            spin: Math.random() * 6
          });
        });
        break;

      case "bore_opponent": // El Diego (Rápido): onda soporífera Zzz
        this.stateTimer = 28;
        this.vx = 0;
        state.projectiles.push({
          type: "zzz_wave",
          owner: this,
          x: this.x + this.facing * 45,
          y: this.y - 125,
          vx: this.facing * 9.5,
          vy: 0,
          radius: 30,
          damage: Math.round(13 * this.data.power),
          life: 80
        });
        break;

      case "throw_bananas": // Jorge: 2 plátanos + trampa cáscara en el suelo
        this.stateTimer = 28;
        this.vx = 0;
        [0, 1].forEach((i) => {
          state.projectiles.push({
            type: "banana",
            owner: this,
            x: this.x + this.facing * (45 + i * 20),
            y: this.y - 135,
            vx: this.facing * (11 + i * 2),
            vy: -4.5 - i * 1.5,
            gravity: 0.25,
            radius: 20,
            damage: Math.round(11 * this.data.power),
            life: 75,
            spin: 0
          });
        });
        state.hazards.push({
          type: "banana_peel",
          owner: this,
          x: Math.max(80, Math.min(WORLD_W - 80, this.x + this.facing * 130)),
          y: FLOOR_Y,
          life: 360
        });
        break;
    }
  }

  getHitbox() {
    if (this.state === "punch" && this.stateTimer >= 6 && this.stateTimer <= 13) {
      return {
        x: this.facing === 1 ? this.x + 15 : this.x - 105,
        y: this.y - 150,
        w: 90,
        h: 55,
        damage: Math.round(8 * this.data.power),
        knockback: 8,
        unblockable: false,
        sound: "punch"
      };
    }
    if (this.state === "kick" && this.stateTimer >= 8 && this.stateTimer <= 18) {
      return {
        x: this.facing === 1 ? this.x + 20 : this.x - 125,
        y: this.y - 110,
        w: 105,
        h: 65,
        damage: Math.round(13 * this.data.power),
        knockback: 14,
        unblockable: false,
        sound: "kick"
      };
    }
    if (this.state === "special") {
      if (this.activeSpecial === "meteor_headbutt" && this.stateTimer > 6) {
        return {
          x: this.x - 55, y: this.y - 175, w: 110, h: 150,
          damage: Math.round(23 * this.data.power), knockback: 20, unblockable: false, sound: "kick"
        };
      }
      if (this.activeSpecial === "battering_ram" && this.stateTimer > 6) {
        return {
          x: this.x - 55, y: this.y - 175, w: 110, h: 160,
          damage: Math.round(24 * this.data.power), knockback: 22, unblockable: true, sound: "kick"
        };
      }
      if (this.activeSpecial === "speed_escape" && this.stateTimer > 4) {
        return {
          x: this.x - 50, y: this.y - 165, w: 100, h: 150,
          damage: Math.round(11 * this.data.power), knockback: 10, unblockable: false, sound: "punch"
        };
      }
      if (this.activeSpecial === "baguette_slam" && this.stateTimer >= 10 && this.stateTimer <= 24) {
        return {
          x: this.facing === 1 ? this.x + 5 : this.x - 165,
          y: this.y - 170,
          w: 160,
          h: 155,
          damage: Math.round(24 * this.data.power),
          knockback: 18,
          unblockable: false,
          sound: "kick"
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
    AudioFX.stun();
    spawnFloatingText(this.x, this.y - 195, label, "#ffd166");
  }

  takeDamage(amount, knockback, fromX, unblockable = false) {
    if (this.state === "ko" || this.invulnerableTimer > 0) return;

    const isBlocking = this.state === "block" && !unblockable;
    const finalDmg = isBlocking ? Math.max(1, Math.round(amount * 0.2)) : amount;

    this.hp = Math.max(0, this.hp - finalDmg);
    this.sp = Math.min(100, this.sp + 14);

    const dir = this.x >= fromX ? 1 : -1;
    this.vx = dir * (isBlocking ? knockback * 0.35 : knockback);

    if (isBlocking) {
      AudioFX.block();
      spawnParticles(this.x, this.y - 115, "#a8dadc", 6);
      spawnFloatingText(this.x, this.y - 180, "BLOQUEO", "#a8dadc");
    } else {
      if (this.state === "block" && unblockable) {
        spawnFloatingText(this.x, this.y - 210, "¡GUARDIA ROTA!", "#ff4d6d");
      }
      this.state = "hurt";
      this.stateTimer = 16;
      this.activeSpecial = null;
      state.shake = 10;
      state.hitstop = 4;
      spawnParticles(this.x, this.y - 120, "#ffb703", 14);
      spawnFloatingText(this.x, this.y - 180, `-${finalDmg}`, "#ff4d6d");
    }

    if (this.hp <= 0) {
      this.state = "ko";
      this.vy = -11;
      this.vx = dir * 11;
      AudioFX.ko();
      handleRoundEnd(this === state.p1 ? state.p2 : state.p1);
    }
  }

  update(opponent, controls) {
    this.animFrame += 0.16;
    if (this.invulnerableTimer > 0) this.invulnerableTimer--;

    // Estelas para ataques de velocidad/carga
    if (this.state === "special" && ["meteor_headbutt", "battering_ram", "speed_escape"].includes(this.activeSpecial)) {
      this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.55 });
      if (this.activeSpecial === "meteor_headbutt") {
        spawnParticles(this.x - this.facing * 20, this.y - 140, "#ff6b35", 3);
      }
    }
    this.afterimages = this.afterimages
      .map((a) => ({ ...a, alpha: a.alpha - 0.07 }))
      .filter((a) => a.alpha > 0);

    if (["idle", "walk", "crouch", "block"].includes(this.state)) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }

    if (this.stateTimer > 0) {
      this.stateTimer--;
      if (this.stateTimer === 0 && this.state !== "ko") {
        this.state = "idle";
        this.activeSpecial = null;
      }
    }

    const canAct = ["idle", "walk", "crouch", "block", "jump"].includes(this.state);
    if (canAct && state.phase === "fight") {
      if (controls.special && this.sp >= 100) {
        this.startAttack("special");
      } else if (controls.punch) {
        this.startAttack("punch");
      } else if (controls.kick) {
        this.startAttack("kick");
      } else if (controls.block && this.y >= FLOOR_Y) {
        this.state = "block";
        this.vx = 0;
      } else if (controls.down && this.y >= FLOOR_Y) {
        this.state = "crouch";
        this.vx = 0;
      } else {
        let moving = false;
        if (controls.left) {
          this.vx = -this.data.speed;
          moving = true;
        } else if (controls.right) {
          this.vx = this.data.speed;
          moving = true;
        } else {
          this.vx *= 0.72;
        }

        if (controls.up && this.y >= FLOOR_Y) {
          this.vy = -18.5;
          this.state = "jump";
        } else if (this.y >= FLOOR_Y) {
          this.state = moving ? "walk" : "idle";
        }
      }
    } else if (this.state !== "special" || !["meteor_headbutt", "battering_ram", "speed_escape"].includes(this.activeSpecial)) {
      this.vx *= 0.84;
    }

    this.x += this.vx;
    this.y += this.vy;

    if (this.y < FLOOR_Y) {
      this.vy += GRAVITY;
    } else {
      this.y = FLOOR_Y;
      this.vy = 0;
      if (this.state === "jump") this.state = "idle";
    }

    this.x = Math.max(68, Math.min(WORLD_W - 68, this.x));

    // Evitar solapamiento (excepto durante Huir Rápido de Dani)
    const ignoreBodyPush = this.activeSpecial === "speed_escape" || opponent.activeSpecial === "speed_escape";
    const dist = Math.abs(this.x - opponent.x);
    if (!ignoreBodyPush && dist < 64 && Math.abs(this.y - opponent.y) < 120) {
      const push = (64 - dist) / 2;
      if (this.x < opponent.x) {
        this.x -= push;
        opponent.x += push;
      } else {
        this.x += push;
        opponent.x -= push;
      }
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
    } else if (this.state === "hurt") {
      ctx.rotate(-facing * 0.18);
    } else if (this.state === "stunned") {
      ctx.rotate(Math.sin(this.animFrame * 2.5) * 0.1);
    } else if (this.state === "punch") {
      ctx.translate(facing * 18, 0);
      ctx.rotate(facing * 0.08);
    } else if (this.state === "kick") {
      ctx.translate(facing * 12, -8);
      ctx.rotate(-facing * 0.14);
    } else if (this.state === "special" && this.activeSpecial === "meteor_headbutt") {
      ctx.rotate(facing * 0.38);
    }

    ctx.scale(facing, 1);

    let scaleX = 1;
    let scaleY = 1;
    let bobY = 0;

    if (this.state === "idle") {
      scaleY = 1 + Math.sin(this.animFrame) * 0.025;
      scaleX = 1 - Math.sin(this.animFrame) * 0.02;
    } else if (this.state === "walk") {
      bobY = -Math.abs(Math.sin(this.animFrame * 2.4)) * 10;
    } else if (this.state === "crouch") {
      scaleY = 0.76;
      scaleX = 1.1;
    }

    ctx.translate(0, bobY);
    ctx.scale(scaleX, scaleY);

    if (img && img.naturalWidth > 0) {
      const drawW = targetH * (img.naturalWidth / img.naturalHeight);
      ctx.drawImage(img, -drawW / 2, -targetH + 10, drawW, targetH);
    } else {
      // Respaldo si alguna foto aún no se cargó
      ctx.fillStyle = this.data.accentColor;
      ctx.beginPath();
      ctx.roundRect(-34, -180, 68, 175, 14);
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.font = "900 18px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(this.data.name, 0, -90);
    }

    ctx.restore();
  }

  draw(ctx) {
    // Estelas fantasma
    this.afterimages.forEach((a) => {
      this.drawSpriteAt(ctx, a.x, a.y, a.facing, a.alpha * 0.6);
    });

    // Sombra en el suelo
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.48)";
    ctx.beginPath();
    ctx.ellipse(this.x, FLOOR_Y + 4, 48, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sprite principal
    const flicker = this.invulnerableTimer > 0 && Math.floor(this.animFrame * 4) % 2 === 0 ? 0.6 : 1;
    this.drawSpriteAt(ctx, this.x, this.y, this.facing, flicker);

    // Efectos visuales de ataques y estados
    ctx.save();
    ctx.translate(this.x, this.y);

    if (this.state === "punch" && this.stateTimer >= 6 && this.stateTimer <= 13) {
      ctx.fillStyle = "rgba(255, 183, 3, 0.7)";
      ctx.beginPath();
      ctx.arc(this.facing * 72, -125, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.state === "kick" && this.stateTimer >= 8 && this.stateTimer <= 18) {
      ctx.strokeStyle = this.data.accentColor;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(this.facing * 35, -95, 68, this.facing === 1 ? -0.9 : Math.PI - 0.5, this.facing === 1 ? 0.5 : Math.PI + 0.9);
      ctx.stroke();
    }

    if (this.state === "block") {
      ctx.strokeStyle = "rgba(168, 218, 220, 0.85)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(this.facing * 32, -110, 64, this.facing === 1 ? -1.1 : Math.PI - 1.1, this.facing === 1 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();
    }

    if (this.state === "special") {
      if (this.activeSpecial === "meteor_headbutt") {
        ctx.fillStyle = "rgba(255, 107, 53, 0.45)";
        ctx.beginPath();
        ctx.arc(this.facing * 20, -120, 62, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.activeSpecial === "battering_ram") {
        ctx.strokeStyle = "#e63946";
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(this.facing * 55, -175);
        ctx.lineTo(this.facing * 92, -105);
        ctx.lineTo(this.facing * 55, -35);
        ctx.stroke();
      } else if (this.activeSpecial === "baguette_slam" && this.stateTimer >= 10 && this.stateTimer <= 24) {
        // Barra de pan gigante en barrido
        ctx.save();
        ctx.translate(this.facing * 85, -105);
        ctx.rotate(this.facing * 0.4);
        ctx.fillStyle = "#e09f3e";
        ctx.strokeStyle = "#7f4f24";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(-70, -18, 140, 36, 18);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    if (this.state === "stunned") {
      ctx.fillStyle = "#ffd166";
      ctx.font = "900 20px system-ui";
      ctx.textAlign = "center";
      const icon = this.stunLabel.includes("SOPOR") ? "Z z Z" : "★ 💍 ★";
      ctx.fillText(icon, Math.sin(this.animFrame * 2) * 14, -210);
    }

    ctx.restore();
  }
}

// =========================================================
// 7. INTELIGENCIA ARTIFICIAL DE LA CPU
// =========================================================
function getCPUControls(cpu, player) {
  const c = { left: false, right: false, up: false, down: false, punch: false, kick: false, block: false, special: false };
  const dist = Math.abs(cpu.x - player.x);

  if (cpu.aiCooldown > 0) cpu.aiCooldown--;

  if (dist < 140 && ["punch", "kick"].includes(player.state) && Math.random() < 0.42) {
    c.block = true;
    return c;
  }

  if (cpu.sp >= 100 && Math.random() < 0.05) {
    c.special = true;
    return c;
  }

  if (dist > 118) {
    if (player.x < cpu.x) c.left = true;
    else c.right = true;
    if (Math.random() < 0.012) c.up = true;
  } else if (cpu.aiCooldown === 0) {
    const roll = Math.random();
    if (roll < 0.46) c.punch = true;
    else if (roll < 0.82) c.kick = true;
    else c.block = true;
    cpu.aiCooldown = 16 + Math.floor(Math.random() * 22);
  }
  return c;
}

// =========================================================
// 8. PARTÍCULAS, TEXTOS Y GESTIÓN DE RONDAS
// =========================================================
function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 13,
      vy: (Math.random() - 0.5) * 13,
      life: 18 + Math.random() * 16,
      color,
      size: 3 + Math.random() * 6
    });
  }
}

function spawnFloatingText(x, y, text, color) {
  state.texts.push({ x, y, text, color, life: 52 });
}

function showAnnouncement(text, ms = 1300) {
  const el = document.getElementById("announcement");
  el.textContent = text;
  el.classList.add("show");
  schedule(() => el.classList.remove("show"), ms);
}

function startMatch(char1, char2) {
  clearMatchTimers();
  cancelAnimationFrame(gameLoopId);

  state = {
    p1: new Fighter(char1, 240, 1, false),
    p2: new Fighter(char2, WORLD_W - 240, -1, true),
    stageIndex: Math.floor(Math.random() * 3),
    round: 1,
    timer: 99,
    timerTicks: 0,
    phase: "intro",
    particles: [],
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
  state.projectiles = [];
  state.hazards = [];
  state.timer = 99;
  state.timerTicks = 0;
  state.phase = "intro";
  updateHUD();
  showAnnouncement(`ROUND ${state.round}`, 1050);
  schedule(() => {
    if (!state) return;
    showAnnouncement("¡FIGHT!", 850);
    state.phase = "fight";
  }, 1150);
}

function handleRoundEnd(winner) {
  if (!state || state.phase !== "fight") return;
  state.phase = "roundEnd";
  winner.roundsWon++;
  updateHUD();
  showAnnouncement("K.O.!", 1750);

  schedule(() => {
    if (!state) return;
    if (winner.roundsWon >= 2) {
      state.phase = "matchEnd";
      document.getElementById("winner-text").textContent = `¡GANADOR: ${winner.data.name.toUpperCase()}!`;
      document.getElementById("winner-sub").textContent = `"${winner.data.nickname}" domina Fight a Tronki`;
      document.getElementById("gameover-overlay").classList.remove("hidden");
    } else {
      state.round++;
      startRound();
    }
  }, 2000);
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

  // Iluminar botón SUPER cuando está cargado al 100%
  document.getElementById("btn-touch-special").classList.toggle("ready", state.p1.sp >= 100);

  // Actualizar puntos de ronda solo cuando cambian (evita rehacer DOM a 60fps)
  if (state.lastP1Rounds !== state.p1.roundsWon) {
    state.lastP1Rounds = state.p1.roundsWon;
    document.getElementById("hud-p1-rounds").innerHTML = [0, 1]
      .map((i) => `<span class="round-dot ${i < state.p1.roundsWon ? "won" : ""}"></span>`)
      .join("");
  }
  if (state.lastP2Rounds !== state.p2.roundsWon) {
    state.lastP2Rounds = state.p2.roundsWon;
    document.getElementById("hud-p2-rounds").innerHTML = [0, 1]
      .map((i) => `<span class="round-dot ${i < state.p2.roundsWon ? "won" : ""}"></span>`)
      .join("");
  }
}

// =========================================================
// 9. ESCENARIOS, PROYECTILES Y BUCLE PRINCIPAL
// =========================================================
function drawStage() {
  const palettes = [
    ["#0f1024", "#231942", "#5e2c52", "#2b2d42", "#ffb703"], // Dojo Neón
    ["#102542", "#1d4e89", "#f79256", "#3d2c2e", "#ffd166"], // Atardecer Playa
    ["#141e30", "#243b55", "#6b2d5c", "#2d2a32", "#ff595e"]  // Montmartre Nocturno
  ];
  const [c1, c2, c3, fl, line] = palettes[state.stageIndex];

  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, c1);
  sky.addColorStop(0.6, c2);
  sky.addColorStop(1, c3);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, FLOOR_Y);

  // Luna / Sol arcade
  ctx.fillStyle = "rgba(255, 220, 150, 0.22)";
  ctx.beginPath();
  ctx.arc(WORLD_W / 2, 165, 85, 0, Math.PI * 2);
  ctx.fill();

  // Siluetas urbanas de fondo
  ctx.fillStyle = "rgba(10, 12, 24, 0.68)";
  [[30, 190, 95], [145, 135, 115], [290, 210, 90], [420, 155, 130], [585, 195, 100], [720, 125, 120], [860, 175, 95]]
    .forEach(([bx, by, bw]) => ctx.fillRect(bx, by, bw, FLOOR_Y - by));

  // Suelo
  const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, WORLD_H);
  floor.addColorStop(0, fl);
  floor.addColorStop(1, "#0d0f1a");
  ctx.fillStyle = floor;
  ctx.fillRect(0, FLOOR_Y, WORLD_W, WORLD_H - FLOOR_Y);

  ctx.strokeStyle = line;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  ctx.lineTo(WORLD_W, FLOOR_Y);
  ctx.stroke();
}

function checkAttackCollision(attacker, defender) {
  const box = attacker.getHitbox();
  if (!box || attacker.attackHasHit) return;

  const defRect = { x: defender.x - 40, y: defender.y - 185, w: 80, h: 185 };
  const hit =
    box.x < defRect.x + defRect.w &&
    box.x + box.w > defRect.x &&
    box.y < defRect.y + defRect.h &&
    box.y + box.h > defRect.y;

  if (hit) {
    attacker.attackHasHit = true;
    if (attacker.state !== "special") {
      attacker.sp = Math.min(100, attacker.sp + 20);
    }
    AudioFX[box.sound]();
    defender.takeDamage(box.damage, box.knockback, attacker.x, box.unblockable);
  }
}

function drawProjectile(p) {
  ctx.save();
  if (p.type === "harpoon") {
    // Cuerda conectada a Sergio
    ctx.strokeStyle = "#e9c46a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.owner.x, p.owner.y - 115);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    // Punta metálica del arpón
    ctx.fillStyle = "#e0fbfc";
    ctx.beginPath();
    const dir = Math.sign(p.vx);
    ctx.moveTo(p.x + dir * 22, p.y);
    ctx.lineTo(p.x - dir * 16, p.y - 11);
    ctx.lineTo(p.x - dir * 16, p.y + 11);
    ctx.closePath();
    ctx.fill();
  } else if (p.type === "wedding_ring") {
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(p.x, p.y - p.radius * 0.85, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.type === "sonic_wave") {
    ctx.strokeStyle = "rgba(144, 224, 239, 0.85)";
    ctx.lineWidth = 6;
    const dir = Math.sign(p.vx);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, dir === 1 ? -0.8 : Math.PI - 0.8, dir === 1 ? 0.8 : Math.PI + 0.8);
    ctx.stroke();
  } else if (p.type === "drawing") {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.fillStyle = "#fdfcdc";
    ctx.strokeStyle = "#222";
    ctx.lineWidth = 2;
    ctx.fillRect(-16, -20, 32, 40);
    ctx.strokeRect(-16, -20, 32, 40);
    ctx.beginPath();
    ctx.moveTo(-9, -8); ctx.lineTo(9, -8);
    ctx.moveTo(-9, 2); ctx.lineTo(6, 2);
    ctx.stroke();
  } else if (p.type === "zzz_wave") {
    ctx.fillStyle = "#e0aaff";
    ctx.font = "900 32px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("ZzZ", p.x, p.y + 10);
  } else if (p.type === "banana") {
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.strokeStyle = "#ffca3a";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

function loop() {
  gameLoopId = requestAnimationFrame(loop);
  if (!state) return;

  if (state.hitstop > 0) {
    state.hitstop--;
    return;
  }

  if (state.phase === "fight") {
    state.timerTicks++;
    if (state.timerTicks >= 60) {
      state.timerTicks = 0;
      state.timer = Math.max(0, state.timer - 1);
      if (state.timer === 0) {
        handleRoundEnd(state.p1.hp >= state.p2.hp ? state.p1 : state.p2);
      }
    }
  }

  const cpuCtrl = getCPUControls(state.p2, state.p1);
  state.p1.update(state.p2, input);
  state.p2.update(state.p1, cpuCtrl);

  input.punch = false;
  input.kick = false;
  input.special = false;

  if (state.phase === "fight") {
    checkAttackCollision(state.p1, state.p2);
    checkAttackCollision(state.p2, state.p1);
  }

  // Actualizar proyectiles
  state.projectiles = state.projectiles.filter((p) => {
    p.x += p.vx;
    p.y += p.vy || 0;
    if (p.gravity) p.vy += p.gravity;
    if (p.spin !== undefined) p.spin += 0.28;
    p.life--;

    const target = p.owner === state.p1 ? state.p2 : state.p1;
    const hitTarget =
      Math.abs(p.x - target.x) < p.radius + 36 &&
      Math.abs(p.y - (target.y - 105)) < p.radius + 78;

    if (hitTarget && target.invulnerableTimer === 0 && target.state !== "ko") {
      target.takeDamage(p.damage, p.type === "sonic_wave" ? 18 : 11, p.x, false);

      if (p.type === "harpoon") {
        // Arrastra al rival hacia Sergio
        const pullDir = Math.sign(p.owner.x - target.x);
        target.vx = pullDir * 19;
        spawnFloatingText(target.x, target.y - 205, "¡VEN AQUÍ!", "#00b4d8");
      } else if (p.type === "wedding_ring" && target.state !== "ko") {
        target.applyStun(75, "¡COMPROMETIDO!");
      } else if (p.type === "zzz_wave" && target.state !== "ko") {
        target.applyStun(110, "¡QUÉ SOPOR!");
      }
      return false;
    }

    return p.life > 0 && p.x > -40 && p.x < WORLD_W + 40 && p.y < FLOOR_Y + 20;
  });

  // Trampas en el suelo (cáscaras de plátano de Jorge)
  state.hazards = state.hazards.filter((h) => {
    h.life--;
    const target = h.owner === state.p1 ? state.p2 : state.p1;
    if (
      state.phase === "fight" &&
      Math.abs(target.x - h.x) < 38 &&
      target.y >= FLOOR_Y - 12 &&
      target.state !== "ko"
    ) {
      AudioFX.slip();
      target.vy = -12;
      target.takeDamage(10, 9, h.x, true);
      spawnFloatingText(target.x, target.y - 200, "¡RESBALÓN!", "#ffca3a");
      return false;
    }
    return h.life > 0;
  });

  updateHUD();

  // Renderizado
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    state.shake *= 0.8;
    if (state.shake < 0.5) state.shake = 0;
  }

  drawStage();

  // Dibujar trampas en el suelo
  state.hazards.forEach((h) => {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.fillStyle = "#ffca3a";
    ctx.beginPath();
    ctx.moveTo(-18, 0); ctx.quadraticCurveTo(0, -24, 18, 0);
    ctx.fill();
    ctx.restore();
  });

  state.p1.draw(ctx);
  state.p2.draw(ctx);
  state.projectiles.forEach(drawProjectile);

  state.particles = state.particles.filter((pt) => {
    pt.x += pt.vx;
    pt.y += pt.vy;
    pt.life--;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    return pt.life > 0;
  });

  state.texts = state.texts.filter((t) => {
    t.y -= 1.3;
    t.life--;
    ctx.fillStyle = "#000";
    ctx.font = "900 22px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(t.text, t.x + 2, t.y + 2);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
    return t.life > 0;
  });

  ctx.restore();
}

// =========================================================
// 10. CONTROLES TÁCTILES Y TECLADO
// =========================================================
document.querySelectorAll(".ctrl-btn").forEach((btn) => {
  const action = btn.dataset.action;
  const press = (e) => {
    e.preventDefault();
    btn.classList.add("pressed");
    input[action] = true;
  };
  const release = (e) => {
    e.preventDefault();
    btn.classList.remove("pressed");
    if (["left", "right", "up", "down", "block"].includes(action)) {
      input[action] = false;
    }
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
  KeyJ: "punch", KeyK: "kick", KeyL: "block", KeyU: "special", Space: "special"
};

window.addEventListener("keydown", (e) => {
  if (keyMap[e.code]) {
    if (e.code === "Space") e.preventDefault();
    input[keyMap[e.code]] = true;
  }
});
window.addEventListener("keyup", (e) => {
  const act = keyMap[e.code];
  if (act && ["left", "right", "up", "down", "block"].includes(act)) {
    input[act] = false;
  }
});

renderRoster();
