// G1332-obsisian alembic - 2D Canvas Arcade Engine
(function () {
  const STORAGE_KEY = 'g1332_obsisian_alembic_best';

  const ESSENCE_TYPES = {
    aether: { color: '#22d3ee', glow: 'rgba(34, 211, 238, 0.55)', points: 100, charge: 12 },
    ignis: { color: '#f5b841', glow: 'rgba(245, 184, 65, 0.55)', points: 100, charge: 12 },
    void: { color: '#a855f7', glow: 'rgba(168, 85, 247, 0.55)', points: 100, charge: 12 },
    catalyst: { color: '#34d399', glow: 'rgba(52, 211, 153, 0.7)', points: 250, charge: 28 },
    dross: { color: '#f43f5e', glow: 'rgba(244, 63, 94, 0.65)', points: 0, charge: 0 },
  };

  const COLOR_KEYS = ['aether', 'ignis', 'void'];

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const WORLD_W = 1600;

  // Smooth camera system
  const camera = {
    x: (WORLD_W - W) / 2,
    y: 0,
    lookAhead: 0,
  };

  // HUD elements
  const hudScore = document.getElementById('hud-score');
  const hudBest = document.getElementById('hud-best');
  const hudStage = document.getElementById('hud-stage');
  const hudVapor = document.getElementById('hud-vapor');
  const hudElixir = document.getElementById('hud-elixir');
  const hudCrystals = document.getElementById('hud-crystals');
  const hudCombo = document.getElementById('hud-combo');
  const hudLives = document.getElementById('hud-lives');
  const hudHeat = document.getElementById('hud-heat');
  const heatVal = document.getElementById('heat-val');
  const heatLabel = document.getElementById('heat-label');
  const hudGauge = document.getElementById('hud-gauge');
  const pulseHint = document.getElementById('pulse-hint');
  const btnMute = document.getElementById('btn-mute');
  const btnPause = document.getElementById('btn-pause');

  // Overlays
  const overlayStart = document.getElementById('overlay-start');
  const overlayLevels = document.getElementById('overlay-levels');
  const overlayInstructions = document.getElementById('overlay-instructions');
  const overlaySettings = document.getElementById('overlay-settings');
  const overlayExit = document.getElementById('overlay-exit');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayGameOver = document.getElementById('overlay-gameover');
  const setSfxBtn = document.getElementById('set-sfx');
  const setShakeBtn = document.getElementById('set-shake');
  const setDiffBtn = document.getElementById('set-difficulty');
  const setResetBtn = document.getElementById('set-reset-best');
  const goScore = document.getElementById('go-score');
  const goBest = document.getElementById('go-best');
  const goStage = document.getElementById('go-stage');
  const goCombo = document.getElementById('go-combo');

  const audio = new window.AlembicAudio();

  // Settings
  const DIFFICULTIES = [
    { key: 'NORMAL', speedMult: 1.0 },
    { key: 'HARD', speedMult: 1.25 },
    { key: 'MASTER', speedMult: 1.5 },
  ];
  let diffIndex = 0;
  let screenShakeEnabled = true;
  let selectedStartStage = 1;

  // Game state
  let mode = 'title'; // 'title' | 'playing' | 'paused' | 'gameover'
  let score = 0;
  let bestScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  let stage = 1;
  let vaporCollected = 0;
  let elixirCount = 0;
  let crystalsCollected = 0;
  let bonusCollected = 0;
  let lives = 3;

  // Stage collectibles: crystals and hidden bonus relics
  let levelCollectibles = [];
  function spawnLevelCollectibles() {
    levelCollectibles = [
      { kind: 'crystal', x: 165, y: GROUND_Y - 120, collected: false, phase: 0.2 },
      { kind: 'crystal', x: 400, y: GROUND_Y - 145, collected: false, phase: 1.4 },
      { kind: 'crystal', x: 1200, y: GROUND_Y - 145, collected: false, phase: 2.1 },
      { kind: 'crystal', x: 1435, y: GROUND_Y - 120, collected: false, phase: 3.0 },
      { kind: 'hidden', x: 95, y: GROUND_Y - 175, collected: false, phase: 0.8 },
      { kind: 'hidden', x: 1505, y: GROUND_Y - 175, collected: false, phase: 2.6 },
    ];
  }
  spawnLevelCollectibles();

  // Interactive Alembic Machine positioned at the heart of the quarry
  const VAPOR_COST = 3;
  const machine = {
    x: WORLD_W / 2,
    y: GROUND_Y,
    processing: false,
    progress: 0,
    duration: 2.2,
    flashTimer: 0,
    temp: 28,
    overheated: false,
    ventCooldown: 0,
  };
  let combo = 0;
  let maxCombo = 1;
  let lastEssenceColor = null;
  let distillGauge = 0;
  let stageScoreThreshold = 1500;
  let shakeTime = 0;
  let shakeMag = 0;
  let pulseWave = null;
  let invulnTimer = 0;
  let spawnTimer = 0.6;
  let ambientTime = 0;
  let bannerText = '';
  let bannerTimer = 0;

  // Input state
  const keys = { left: false, right: false, jump: false };
  let jumpBufferTimer = 0;
  let pointerTargetX = null;

  function clearInputs() {
    keys.left = false;
    keys.right = false;
    keys.jump = false;
    jumpBufferTimer = 0;
    pointerTargetX = null;
  }

  // Player (Animated Alchemist carrying the Obsidian Alembic)
  const GROUND_Y = H - 58;
  const player = {
    x: WORLD_W / 2,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    animState: 'idle', // 'idle' | 'walk' | 'jump' | 'land'
    walkCycle: 0,
    landTimer: 0,
    squashX: 1,
    squashY: 1,
    width: 82,
    height: 62,
    maxSpeed: 420,
    accel: 2400,
    friction: 1900,
    jumpForce: -560,
    gravity: 1450,
    slosh: 0,
    liquidColor: '#a855f7',
    // Dynamic catch hitbox (alembic bowl held above head)
    catchX: WORLD_W / 2,
    catchY: GROUND_Y - 78,
    catchHalfW: 40,
    catchHalfH: 24,
  };

  // Ambient floating runes / motes / embers
  const motes = Array.from({ length: 58 }, (_, i) => ({
    x: Math.random() * WORLD_W,
    y: Math.random() * H,
    r: 1 + Math.random() * 2.4,
    vy: i % 3 === 0 ? -24 - Math.random() * 34 : -10 - Math.random() * 18,
    drift: (Math.random() - 0.5) * 18,
    alpha: 0.2 + Math.random() * 0.45,
    hue: i % 3 === 0 ? '#ff9f43' : i % 2 === 0 ? '#c4b5fd' : '#e8b95b',
  }));

  // Cooling obsidian crust plates drifting across the lava river
  const lavaPlates = Array.from({ length: 12 }, (_, i) => ({
    x: (i / 12) * WORLD_W + Math.random() * 40,
    w: 56 + Math.random() * 54,
    h: 7 + Math.random() * 5,
    speed: 10 + Math.random() * 12,
    phase: Math.random() * Math.PI * 2,
  }));

  // Volcanic crystal clusters anchored across the wider quarry
  const crystalClusters = [
    { x: 94, y: 274, scale: 0.95, hue: '#a855f7', light: '#e9d5ff', phase: 0.2 },
    { x: 152, y: 276, scale: 0.65, hue: '#22d3ee', light: '#cffafe', phase: 1.5 },
    { x: 510, y: 254, scale: 0.95, hue: '#22d3ee', light: '#cffafe', phase: 0.8 },
    { x: 1060, y: 266, scale: 0.85, hue: '#a855f7', light: '#e9d5ff', phase: 2.3 },
    { x: 1470, y: 254, scale: 1.0, hue: '#f5b841', light: '#fef3c7', phase: 1.1 },
    { x: 1528, y: 258, scale: 0.72, hue: '#22d3ee', light: '#cffafe', phase: 3.1 },
  ];

  // Hanging magical laboratory lanterns
  const lanterns = [
    { x: 240, topY: 16, cordLen: 74, phase: 0.4 },
    { x: 640, topY: 16, cordLen: 66, phase: 1.6 },
    { x: 980, topY: 16, cordLen: 72, phase: 2.4 },
    { x: 1360, topY: 16, cordLen: 68, phase: 3.3 },
  ];

  let drops = [];
  let vapors = [];
  let vaporSpawnTimer = 1.6;
  let particles = [];
  let popups = [];

  // Positive (+) and Negative (-) Polarity Blocks
  let polarityBlocks = [];
  // Glowing polarity bridges activated by connected polarity block pairs
  let polarityBridges = [];
  function resetPolarityBlocks() {
    polarityBlocks = [
      { id: 0, x: 340, vx: 0, size: 36, polarity: 1, connected: false, bridgeId: 0 },
      { id: 1, x: 520, vx: 0, size: 36, polarity: -1, connected: false, bridgeId: 0 },
      { id: 2, x: 1080, vx: 0, size: 36, polarity: -1, connected: false, bridgeId: 1 },
      { id: 3, x: 1260, vx: 0, size: 36, polarity: 1, connected: false, bridgeId: 1 },
    ];
    polarityBridges = [
      { id: 0, x1: 230, x2: 570, y: GROUND_Y - 110, active: false, progress: 0 },
      { id: 1, x1: 1030, x2: 1370, y: GROUND_Y - 110, active: false, progress: 0 },
    ];
  }
  resetPolarityBlocks();

  function setOverlay(target) {
    overlayStart.classList.toggle('hidden', target !== 'title');
    overlayLevels.classList.toggle('hidden', target !== 'levels');
    overlayInstructions.classList.toggle('hidden', target !== 'instructions');
    overlaySettings.classList.toggle('hidden', target !== 'settings');
    overlayExit.classList.toggle('hidden', target !== 'exit');
    overlayPause.classList.toggle('hidden', target !== 'paused');
    overlayGameOver.classList.toggle('hidden', target !== 'gameover');
  }

  function showMenu(screen) {
    clearInputs();
    mode = screen === 'title' ? 'title' : screen;
    setOverlay(screen);
  }

  function updateHUD() {
    hudScore.textContent = Math.floor(score).toLocaleString();
    hudBest.textContent = Math.floor(bestScore).toLocaleString();
    hudStage.textContent = stage;
    hudVapor.textContent = vaporCollected;
    hudElixir.textContent = elixirCount;
    hudCrystals.textContent = `${crystalsCollected + bonusCollected}`;
    const mult = getMultiplier();
    hudCombo.textContent = `x${mult}`;

    const pips = hudLives.querySelectorAll('.pip');
    pips.forEach((pip, idx) => {
      pip.classList.toggle('active', idx < lives);
    });

    const pct = Math.min(100, Math.round(distillGauge));
    hudGauge.style.width = `${pct}%`;
    const ready = distillGauge >= 100;
    hudGauge.classList.toggle('ready', ready);
    pulseHint.classList.toggle('ready', ready);
    pulseHint.textContent = ready ? 'READY!' : 'SPACE';

    // Update functional heat meter
    const heatPct = Math.max(0, Math.min(100, ((machine.temp - 20) / 100) * 100));
    hudHeat.style.width = `${heatPct}%`;
    hudHeat.classList.toggle('overheat', machine.overheated);
    heatLabel.textContent = machine.overheated ? 'OVERHEAT' : 'HEAT';
    heatVal.textContent = `${Math.round(machine.temp)}°C`;
  }

  function getMultiplier() {
    if (combo >= 12) return 5;
    if (combo >= 8) return 4;
    if (combo >= 5) return 3;
    if (combo >= 2) return 2;
    return 1;
  }

  function addPopup(x, y, text, color) {
    popups.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  function spawnParticles(x, y, color, count = 12, speed = 170) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const mag = speed * (0.4 + Math.random() * 0.8);
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 25,
        r: 2 + Math.random() * 3.5,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  function triggerShake(mag, duration = 0.22) {
    if (!screenShakeEnabled) return;
    shakeMag = Math.max(shakeMag, mag);
    shakeTime = Math.max(shakeTime, duration);
  }

  function resetGame(startStage = selectedStartStage) {
    score = 0;
    stage = startStage;
    vaporCollected = 0;
    elixirCount = 0;
    crystalsCollected = 0;
    bonusCollected = 0;
    spawnLevelCollectibles();
    machine.processing = false;
    machine.progress = 0;
    machine.flashTimer = 0;
    machine.temp = 28;
    machine.overheated = false;
    machine.ventCooldown = 0;
    lives = 3;
    combo = 0;
    maxCombo = 1;
    lastEssenceColor = null;
    distillGauge = 0;
    stageScoreThreshold = 1500 + (stage - 1) * 1200;
    invulnTimer = 0;
    pulseWave = null;
    spawnTimer = 0.4;
    bannerText = `STAGE ${stage}`;
    bannerTimer = 1.4;
    drops = [];
    vapors = [];
    vaporSpawnTimer = 1.1;
    particles = [];
    popups = [];
    resetPolarityBlocks();
    player.x = WORLD_W / 2;
    player.y = GROUND_Y;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.grounded = true;
    player.animState = 'idle';
    player.walkCycle = 0;
    player.landTimer = 0;
    player.squashX = 1;
    player.squashY = 1;
    player.slosh = 0;
    player.liquidColor = '#a855f7';
    player.catchX = player.x;
    player.catchY = player.y - 78;
    camera.x = Math.max(0, Math.min(WORLD_W - W, player.x - W / 2));
    camera.lookAhead = 0;
    pointerTargetX = null;
    updateHUD();
  }

  function startGame(startStage = selectedStartStage) {
    audio.ensureContext();
    clearInputs();
    selectedStartStage = startStage;
    resetGame(startStage);
    mode = 'playing';
    setOverlay(null);
  }

  function togglePause() {
    if (mode === 'playing') {
      clearInputs();
      mode = 'paused';
      setOverlay('paused');
    } else if (mode === 'paused') {
      clearInputs();
      mode = 'playing';
      setOverlay(null);
      lastFrame = performance.now();
    }
  }

  function endGame() {
    mode = 'gameover';
    if (score > bestScore) {
      bestScore = Math.floor(score);
      localStorage.setItem(STORAGE_KEY, String(bestScore));
    }
    goScore.textContent = Math.floor(score).toLocaleString();
    goBest.textContent = Math.floor(bestScore).toLocaleString();
    goStage.textContent = stage;
    goCombo.textContent = `x${maxCombo}`;
    updateHUD();
    setOverlay('gameover');
  }

  function ventHeat() {
    if (mode !== 'playing' || machine.ventCooldown > 0 || machine.temp <= 30) return;
    machine.temp = Math.max(28, machine.temp - 22);
    machine.ventCooldown = 0.6;
    if (machine.overheated && machine.temp < 65) {
      machine.overheated = false;
      addPopup(machine.x, machine.y - 110, 'COOLED!', '#38bdf8');
    } else {
      addPopup(machine.x, machine.y - 102, 'STEAM VENT -22°C', '#67e8f9');
    }
    spawnParticles(machine.x, machine.y - 78, '#bae6fd', 14, 150);
    audio.playCatch(3, false);
    updateHUD();
  }

  function tryInteractMachine() {
    if (mode !== 'playing') return false;
    const near = Math.abs(player.x - machine.x) < 115 && player.grounded;
    if (!near || machine.processing || machine.overheated || vaporCollected < VAPOR_COST) return false;
    vaporCollected -= VAPOR_COST;
    machine.processing = true;
    machine.progress = 0;
    audio.playCatch(6, true);
    spawnParticles(machine.x, machine.y - 52, '#67e8f9', 14, 150);
    addPopup(machine.x, machine.y - 108, 'DISTILLING...', '#67e8f9');
    updateHUD();
    return true;
  }

  function triggerPulse() {
    if (mode !== 'playing' || distillGauge < 100) return;
    distillGauge = 0;
    audio.playPulse();
    triggerShake(9, 0.35);
    pulseWave = {
      x: player.x,
      y: player.y - 10,
      radius: 24,
      maxRadius: Math.hypot(W, H),
      alpha: 0.95,
    };

    let shattered = 0;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      if (d.type === 'dross') {
        spawnParticles(d.x, d.y, '#f5b841', 14, 210);
        addPopup(d.x, d.y, '+75', '#f5b841');
        score += 75;
        shattered++;
        drops.splice(i, 1);
      } else {
        d.magnetized = true;
      }
    }
    bannerText = shattered > 0 ? `PULSE! ${shattered} PURGED` : 'OBSIDIAN PULSE!';
    bannerTimer = 1.2;
    updateHUD();
  }

  function spawnDrop() {
    const roll = Math.random();
    const drossChance = Math.min(0.42, 0.19 + stage * 0.032);
    const catalystChance = 0.065;
    let type;

    if (roll < drossChance) {
      type = 'dross';
    } else if (roll < drossChance + catalystChance) {
      type = 'catalyst';
    } else {
      type = COLOR_KEYS[Math.floor(Math.random() * COLOR_KEYS.length)];
    }

    const diffMult = DIFFICULTIES[diffIndex].speedMult;
    const baseSpeed = (145 + stage * 22 + Math.random() * 55) * diffMult;
    const minSpawnX = Math.max(52, camera.x - 80);
    const maxSpawnX = Math.min(WORLD_W - 52, camera.x + W + 80);
    drops.push({
      type,
      x: minSpawnX + Math.random() * (maxSpawnX - minSpawnX),
      y: -26,
      vx: (Math.random() - 0.5) * (type === 'dross' ? 35 : 18),
      vy: baseSpeed,
      r: type === 'catalyst' ? 16 : type === 'dross' ? 15 : 13,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * (type === 'dross' ? 4.5 : 1.5),
      magnetized: false,
      wobblePhase: Math.random() * Math.PI * 2,
    });
  }

  function spawnVapor() {
    const minX = Math.max(80, camera.x - 100);
    const maxX = Math.min(WORLD_W - 80, camera.x + W + 100);
    const huePick = Math.random();
    const color = huePick < 0.4 ? '#67e8f9' : huePick < 0.8 ? '#d8b4fe' : '#fde68a';
    vapors.push({
      x: minX + Math.random() * (maxX - minX),
      y: GROUND_Y - 56 - Math.random() * 115,
      baseY: 0,
      vx: (Math.random() > 0.5 ? 1 : -1) * (28 + Math.random() * 26),
      r: 12,
      color,
      phase: Math.random() * Math.PI * 2,
      life: 11,
    });
    vapors[vapors.length - 1].baseY = vapors[vapors.length - 1].y;
  }

  function checkStageProgression() {
    while (score >= stageScoreThreshold) {
      stage++;
      stageScoreThreshold = Math.round(stageScoreThreshold * 1.45 + 1000);
      audio.playStageUp();
      bannerText = `STAGE ${stage}`;
      bannerTimer = 1.6;
      spawnLevelCollectibles();
      spawnParticles(player.x, player.y - 20, '#e8b95b', 20, 230);
    }
  }

  function update(dt) {
    ambientTime += dt;

    // Update ambient motes & drifting lava plates even on title/gameover
    for (const m of motes) {
      m.y += m.vy * dt;
      m.x += Math.sin(ambientTime * 1.4 + m.drift) * 8 * dt;
      if (m.y < -10) {
        m.y = H - 30;
        m.x = Math.random() * WORLD_W;
      }
    }
    for (const plate of lavaPlates) {
      plate.x += plate.speed * dt;
      if (plate.x - plate.w > WORLD_W + 20) {
        plate.x = -plate.w - 20;
      }
    }

    if (mode !== 'playing') return;

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
    }
    if (invulnTimer > 0) {
      invulnTimer = Math.max(0, invulnTimer - dt);
    }
    if (bannerTimer > 0) {
      bannerTimer = Math.max(0, bannerTimer - dt);
    }

    // Smooth horizontal movement with acceleration & friction
    let moveDir = 0;
    if (keys.left) moveDir -= 1;
    if (keys.right) moveDir += 1;

    const airControl = player.grounded ? 1 : 0.72;
    if (moveDir !== 0) {
      pointerTargetX = null;
      player.vx += moveDir * player.accel * airControl * dt;
      player.vx = Math.max(-player.maxSpeed, Math.min(player.maxSpeed, player.vx));
      player.facing = moveDir;
    } else if (pointerTargetX !== null) {
      const dx = pointerTargetX - player.x;
      if (Math.abs(dx) > 4) {
        const desired = Math.max(-player.maxSpeed, Math.min(player.maxSpeed, dx * 6));
        player.vx += (desired - player.vx) * Math.min(1, dt * 12);
        player.facing = desired >= 0 ? 1 : -1;
      } else {
        player.vx *= Math.pow(0.01, dt);
      }
    } else {
      const decel = player.friction * airControl * dt;
      if (Math.abs(player.vx) <= decel) player.vx = 0;
      else player.vx -= Math.sign(player.vx) * decel;
    }

    player.x += player.vx * dt;
    const halfW = 46;
    if (player.x < halfW) {
      player.x = halfW;
      player.vx = Math.max(0, player.vx);
    } else if (player.x > WORLD_W - halfW) {
      player.x = WORLD_W - halfW;
      player.vx = Math.min(0, player.vx);
    }

    // Smooth camera follow with subtle look-ahead and strict boundaries
    const desiredLook = Math.max(-75, Math.min(75, player.vx * 0.22));
    camera.lookAhead += (desiredLook - camera.lookAhead) * Math.min(1, dt * 5);
    const targetCamX = Math.max(0, Math.min(WORLD_W - W, player.x - W / 2 + camera.lookAhead));
    camera.x += (targetCamX - camera.x) * Math.min(1, dt * 7);

    // Jumping & Gravity (with responsive jump buffer)
    if (jumpBufferTimer > 0) jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);
    if ((keys.jump || jumpBufferTimer > 0) && player.grounded) {
      player.vy = player.jumpForce;
      player.grounded = false;
      jumpBufferTimer = 0;
      player.squashX = 0.82;
      player.squashY = 1.2;
      spawnParticles(player.x, GROUND_Y, '#e8b95b', 7, 90);
    }

    const wasGrounded = player.grounded;
    const prevY = player.y;
    player.vy += player.gravity * dt;
    player.y += player.vy * dt;

    // One-way collision with activated glowing polarity bridges
    let landedOnSurface = false;
    if (player.vy >= 0) {
      for (const br of polarityBridges) {
        if (
          br.active &&
          br.progress > 0.7 &&
          player.x >= br.x1 + 8 &&
          player.x <= br.x2 - 8 &&
          prevY <= br.y + 8 &&
          player.y >= br.y
        ) {
          player.y = br.y;
          landedOnSurface = true;
          break;
        }
      }
    }

    if (landedOnSurface || player.y >= GROUND_Y) {
      if (!landedOnSurface) player.y = GROUND_Y;
      if (!wasGrounded) {
        player.grounded = true;
        player.landTimer = 0.16;
        player.squashX = 1.22;
        player.squashY = 0.78;
        spawnParticles(player.x, player.y, '#c4b5fd', 9, 110);
      }
      player.vy = 0;
    } else {
      player.grounded = false;
    }

    // Animation state machine
    if (!player.grounded) {
      player.animState = 'jump';
    } else if (player.landTimer > 0) {
      player.landTimer = Math.max(0, player.landTimer - dt);
      player.animState = 'land';
    } else if (Math.abs(player.vx) > 22) {
      player.animState = 'walk';
      player.walkCycle += (Math.abs(player.vx) / 68) * dt * 2.2;
    } else {
      player.animState = 'idle';
    }

    // Smooth squash-and-stretch recovery
    player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
    player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);

    // Update dynamic Alembic catch hitbox above the Alchemist
    const bobOffset =
      player.animState === 'walk' ? Math.abs(Math.sin(player.walkCycle)) * -5 :
      player.animState === 'idle' ? Math.sin(ambientTime * 3.4) * 2.5 : 0;
    player.catchX = player.x;
    player.catchY = player.y - 78 * player.squashY + bobOffset;

    // Sloshing liquid physics
    const targetSlosh = Math.max(-0.4, Math.min(0.4, -player.vx / 1100));
    player.slosh += (targetSlosh - player.slosh) * Math.min(1, dt * 9);

    // Spawner
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnDrop();
      const minInterval = 0.28;
      const interval = Math.max(minInterval, 0.88 - stage * 0.065) * (0.75 + Math.random() * 0.5);
      spawnTimer = interval;
    }

    // Pulse wave expansion
    if (pulseWave) {
      pulseWave.radius += 1100 * dt;
      pulseWave.alpha -= 1.45 * dt;
      if (pulseWave.alpha <= 0) {
        pulseWave = null;
      }
    }

    // Update drops & accurate circle-vs-AABB collision with the held Alembic
    const catchLeft = player.catchX - player.catchHalfW;
    const catchRight = player.catchX + player.catchHalfW;
    const catchTop = player.catchY - player.catchHalfH;
    const catchBottom = player.catchY + player.catchHalfH;

    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      if (d.magnetized) {
        const dx = player.catchX - d.x;
        const dy = player.catchY - d.y;
        const dist = Math.hypot(dx, dy) || 1;
        d.x += (dx / dist) * 620 * dt;
        d.y += (dy / dist) * 620 * dt;
      } else {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.x < 24 || d.x > WORLD_W - 24) d.vx *= -1;
      }
      d.rot += d.rotSpeed * dt;

      // Closest-point circle vs Alembic box collision
      const closestX = Math.max(catchLeft, Math.min(d.x, catchRight));
      const closestY = Math.max(catchTop, Math.min(d.y, catchBottom));
      const hitDistSq = (d.x - closestX) ** 2 + (d.y - closestY) ** 2;
      const hit = hitDistSq <= (d.r * 0.92) ** 2;

      if (hit) {
        const meta = ESSENCE_TYPES[d.type];
        if (d.type === 'dross') {
          if (invulnTimer <= 0) {
            lives--;
            combo = 0;
            lastEssenceColor = null;
            invulnTimer = 1.3;
            audio.playDamage();
            triggerShake(11, 0.35);
            spawnParticles(d.x, d.y, meta.color, 20, 220);
            addPopup(player.x, player.y - 46, 'CRACK!', meta.color);
            if (lives <= 0) {
              drops.splice(i, 1);
              endGame();
              return;
            }
          } else {
            spawnParticles(d.x, d.y, meta.color, 8, 130);
          }
        } else if (d.type === 'catalyst') {
          combo++;
          const mult = getMultiplier();
          maxCombo = Math.max(maxCombo, mult);
          const pts = meta.points * mult;
          score += pts;
          distillGauge = Math.min(100, distillGauge + meta.charge);
          player.liquidColor = meta.color;
          audio.playCatalyst();
          spawnParticles(d.x, d.y, meta.color, 24, 240);
          addPopup(d.x, d.y - 12, `+${pts}`, meta.color);
          // Clear nearest dross
          for (let j = drops.length - 1; j >= 0; j--) {
            if (drops[j].type === 'dross' && Math.hypot(drops[j].x - d.x, drops[j].y - d.y) < 170) {
              spawnParticles(drops[j].x, drops[j].y, '#e8b95b', 10, 150);
              drops.splice(j, 1);
              if (j < i) i--;
            }
          }
        } else {
          const isMatch = lastEssenceColor === d.type;
          combo = isMatch ? combo + 2 : combo + 1;
          lastEssenceColor = d.type;
          const mult = getMultiplier();
          maxCombo = Math.max(maxCombo, mult);
          const pts = (meta.points + (isMatch ? 50 : 0)) * mult;
          score += pts;
          distillGauge = Math.min(100, distillGauge + meta.charge + (isMatch ? 5 : 0));
          player.liquidColor = meta.color;
          audio.playCatch(combo, isMatch);
          spawnParticles(d.x, d.y, meta.color, isMatch ? 16 : 10, isMatch ? 185 : 135);
          addPopup(d.x, d.y - 12, isMatch ? `MATCH +${pts}` : `+${pts}`, meta.color);
        }

        if (score > bestScore) {
          bestScore = Math.floor(score);
          localStorage.setItem(STORAGE_KEY, String(bestScore));
        }
        checkStageProgression();
        updateHUD();
        drops.splice(i, 1);
        continue;
      }

      if (d.y > H + 30) {
        if (d.type !== 'dross' && !d.magnetized) {
          // Missing a good essence gently resets streak
          if (combo > 0) combo = Math.max(0, combo - 1);
          updateHUD();
        }
        drops.splice(i, 1);
      }
    }

    // Spawner for collectible floating vapor wisps
    vaporSpawnTimer -= dt;
    if (vaporSpawnTimer <= 0 && vapors.length < 5) {
      spawnVapor();
      vaporSpawnTimer = 2.0 + Math.random() * 1.4;
    }

    // Update polarity blocks (player push, opposite attraction, same repulsion)
    for (const b of polarityBlocks) {
      b.vx *= Math.pow(0.02, dt);
      if (player.grounded && Math.abs(player.x - b.x) < b.size * 0.5 + 18) {
        const pushDir = Math.sign(b.x - player.x) || player.facing;
        if (Math.abs(player.vx) > 20 && pushDir === Math.sign(player.vx)) {
          b.vx = player.vx * 0.85;
        }
      }
      b.x += b.vx * dt;
      b.x = Math.max(40, Math.min(WORLD_W - 40, b.x));
    }

    for (let i = 0; i < polarityBlocks.length; i++) {
      for (let j = i + 1; j < polarityBlocks.length; j++) {
        const a = polarityBlocks[i];
        const b = polarityBlocks[j];
        const dx = b.x - a.x;
        const dist = Math.abs(dx) || 1;
        const dir = dx >= 0 ? 1 : -1;
        const touchDist = (a.size + b.size) * 0.5 + 2;

        if (a.polarity !== b.polarity) {
          // Opposite polarity: attract and connect
          if (dist < 150 && dist > touchDist) {
            const pull = 120 * dt;
            if (!a.connected) a.x += dir * pull;
            if (!b.connected) b.x -= dir * pull;
          } else if (dist <= touchDist + 4) {
            if (!a.connected || !b.connected) {
              a.connected = true;
              b.connected = true;
              a.vx = 0;
              b.vx = 0;
              if (a.bridgeId === b.bridgeId) {
                const br = polarityBridges[a.bridgeId];
                if (br && !br.active) {
                  br.active = true;
                  spawnParticles((br.x1 + br.x2) * 0.5, br.y, '#22d3ee', 24, 210);
                }
              }
              const midX = (a.x + b.x) * 0.5;
              const pts = 400 * getMultiplier();
              score += pts;
              distillGauge = Math.min(100, distillGauge + 20);
              audio.playStageUp();
              spawnParticles(midX, GROUND_Y - 22, '#e8b95b', 20, 190);
              addPopup(midX, GROUND_Y - 64, `BRIDGE ACTIVE +${pts}`, '#fde68a');
              if (score > bestScore) {
                bestScore = Math.floor(score);
                localStorage.setItem(STORAGE_KEY, String(bestScore));
              }
              checkStageProgression();
              updateHUD();
            }
          }
        } else if (dist < 96) {
          // Same polarity: repel apart
          const push = (96 - dist) * 2.2 * dt;
          a.vx -= dir * push * 18;
          b.vx += dir * push * 18;
        }
      }
    }

    // Animate active polarity bridges
    for (const br of polarityBridges) {
      if (br.active && br.progress < 1) {
        br.progress = Math.min(1, br.progress + dt * 1.9);
      }
    }

    // Update interactive Alembic Machine & Temperature System
    if (machine.flashTimer > 0) machine.flashTimer = Math.max(0, machine.flashTimer - dt);
    if (machine.ventCooldown > 0) machine.ventCooldown = Math.max(0, machine.ventCooldown - dt);

    if (machine.overheated) {
      // Natural cooling while overheated
      machine.temp = Math.max(28, machine.temp - 14 * dt);
      if (Math.random() < 0.28) {
        particles.push({
          x: machine.x + (Math.random() - 0.5) * 38,
          y: machine.y - 68,
          vx: (Math.random() - 0.5) * 35,
          vy: -55 - Math.random() * 40,
          r: 2.5 + Math.random() * 2.5,
          color: '#ef4444',
          life: 0.4,
          maxLife: 0.4,
        });
      }
      if (machine.temp < 65) {
        machine.overheated = false;
        addPopup(machine.x, machine.y - 110, 'TEMP SAFE', '#38bdf8');
      }
      updateHUD();
    } else if (machine.processing) {
      // Flask heats up while distilling
      machine.temp = Math.min(120, machine.temp + 24 * dt);
      if (machine.temp >= 100) {
        machine.overheated = true;
        audio.playDamage();
        triggerShake(8, 0.3);
        spawnParticles(machine.x, machine.y - 60, '#ef4444', 24, 210);
        addPopup(machine.x, machine.y - 116, 'OVERHEATED! [C] VENT', '#ef4444');
      } else {
        const sweetSpot = machine.temp >= 65 && machine.temp <= 95;
        const speedMult = sweetSpot ? 1.3 : 1.0;
        machine.progress += (dt / machine.duration) * speedMult;
        if (Math.random() < 0.38) {
          particles.push({
            x: machine.x + (Math.random() - 0.5) * 34,
            y: machine.y - 68,
            vx: (Math.random() - 0.5) * 28,
            vy: -45 - Math.random() * 45,
            r: 2 + Math.random() * 2.8,
            color: sweetSpot ? '#fbbf24' : '#67e8f9',
            life: 0.45,
            maxLife: 0.45,
          });
        }
        if (machine.progress >= 1) {
          machine.processing = false;
          machine.progress = 0;
          machine.flashTimer = 0.7;
          elixirCount++;
          const tempBonus = sweetSpot ? 200 : 0;
          const pts = (600 + tempBonus) * getMultiplier();
          score += pts;
          distillGauge = Math.min(100, distillGauge + 25);
          if (lives < 3) lives++;
          audio.playCatalyst();
          spawnParticles(machine.x, machine.y - 64, '#34d399', 26, 220);
          addPopup(
            machine.x,
            machine.y - 118,
            sweetSpot ? `OPTIMAL ELIXIR +${pts}!` : `PURE ELIXIR +${pts}!`,
            '#34d399'
          );
          bannerText = 'ELIXIR DISTILLED!';
          bannerTimer = 1.2;
          if (score > bestScore) {
            bestScore = Math.floor(score);
            localStorage.setItem(STORAGE_KEY, String(bestScore));
          }
          checkStageProgression();
        }
      }
      updateHUD();
    } else if (machine.temp > 28) {
      // Natural ambient cooling when idle
      machine.temp = Math.max(28, machine.temp - 10 * dt);
      updateHUD();
    }

    // Collectibles: Quarry Crystals & Hidden Bonus Relics
    for (const c of levelCollectibles) {
      if (c.collected) continue;
      const cy = c.y + Math.sin(ambientTime * 3.2 + c.phase) * 7;
      const dAlembic = Math.hypot(c.x - player.catchX, cy - player.catchY);
      const dBody = Math.hypot(c.x - player.x, cy - (player.y - 34));
      if (dAlembic < 46 || dBody < 34) {
        c.collected = true;
        if (c.kind === 'hidden') {
          bonusCollected++;
          const pts = 500 * getMultiplier();
          score += pts;
          distillGauge = Math.min(100, distillGauge + 25);
          audio.playCatalyst();
          spawnParticles(c.x, cy, '#fde68a', 26, 220);
          addPopup(c.x, cy - 12, `HIDDEN RELIC +${pts}!`, '#fde68a');
        } else {
          crystalsCollected++;
          const pts = 200 * getMultiplier();
          score += pts;
          distillGauge = Math.min(100, distillGauge + 10);
          audio.playVaporCollect();
          spawnParticles(c.x, cy, '#d946ef', 16, 170);
          addPopup(c.x, cy - 10, `CRYSTAL +${pts}`, '#f0abfc');
        }
        if (score > bestScore) {
          bestScore = Math.floor(score);
          localStorage.setItem(STORAGE_KEY, String(bestScore));
        }
        checkStageProgression();
        updateHUD();
      }
    }

    // Update vapors & accurate collection detection (player body or held alembic)
    for (let i = vapors.length - 1; i >= 0; i--) {
      const v = vapors[i];
      v.life -= dt;
      v.x += v.vx * dt;
      v.y = v.baseY + Math.sin(ambientTime * 3 + v.phase) * 14;
      if (v.x < 60 || v.x > WORLD_W - 60) v.vx *= -1;

      // Subtle glowing trail particle
      if (Math.random() < 0.3) {
        particles.push({
          x: v.x + (Math.random() - 0.5) * 6,
          y: v.y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 18,
          vy: -20 - Math.random() * 18,
          r: 1.5 + Math.random() * 2,
          color: v.color,
          life: 0.35,
          maxLife: 0.35,
        });
      }

      const dAlembic = Math.hypot(v.x - player.catchX, v.y - player.catchY);
      const dBody = Math.hypot(v.x - player.x, v.y - (player.y - 34));
      if (dAlembic < 48 || dBody < 34) {
        vaporCollected++;
        const pts = 150 * getMultiplier();
        score += pts;
        distillGauge = Math.min(100, distillGauge + 14);
        audio.playVaporCollect();
        spawnParticles(v.x, v.y, v.color, 18, 175);
        addPopup(v.x, v.y - 10, `VAPOR +${pts}`, v.color);
        if (score > bestScore) {
          bestScore = Math.floor(score);
          localStorage.setItem(STORAGE_KEY, String(bestScore));
        }
        checkStageProgression();
        updateHUD();
        vapors.splice(i, 1);
        continue;
      }

      if (v.life <= 0) vapors.splice(i, 1);
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 280 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y -= 48 * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }
  }

  function drawCrystalCluster(c) {
    const pulse = 0.72 + Math.sin(ambientTime * 2.2 + c.phase) * 0.28;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);

    // Ambient radial bloom
    const glow = ctx.createRadialGradient(0, -18, 2, 0, -18, 48);
    glow.addColorStop(0, c.hue);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.28 * pulse;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -18, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 3 faceted crystal spires with 3D light/shadow sides
    const spires = [
      { ox: -16, h: 30, w: 9, tilt: -0.28 },
      { ox: 14, h: 26, w: 8, tilt: 0.3 },
      { ox: 0, h: 46, w: 12, tilt: 0.04 },
    ];
    for (const s of spires) {
      ctx.save();
      ctx.translate(s.ox, 0);
      ctx.rotate(s.tilt);
      // Shadow side
      ctx.fillStyle = '#1b112c';
      ctx.beginPath();
      ctx.moveTo(0, -s.h);
      ctx.lineTo(s.w, -s.h * 0.22);
      ctx.lineTo(s.w * 0.65, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      // Lit crystal facet
      ctx.fillStyle = c.hue;
      ctx.beginPath();
      ctx.moveTo(0, -s.h);
      ctx.lineTo(-s.w, -s.h * 0.25);
      ctx.lineTo(-s.w * 0.6, 0);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      // Bright specular ridge
      ctx.strokeStyle = c.light;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.65 + pulse * 0.35;
      ctx.beginPath();
      ctx.moveTo(0, -s.h);
      ctx.lineTo(0, -s.h * 0.12);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    ctx.restore();
  }

  function drawObsidianPlatform(x, y, w, h, alignRight) {
    ctx.save();
    // Underside drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.moveTo(x + 8, y + h);
    ctx.lineTo(x + w - 8, y + h);
    ctx.lineTo(x + w - 22, y + h + 26);
    ctx.lineTo(x + 22, y + h + 26);
    ctx.closePath();
    ctx.fill();

    // Main faceted obsidian block
    const bodyGrad = ctx.createLinearGradient(x, y, x, y + h + 18);
    bodyGrad.addColorStop(0, '#2a203e');
    bodyGrad.addColorStop(0.45, '#130e1f');
    bodyGrad.addColorStop(1, '#3b1518'); // warm lava bounce at bottom
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w - (alignRight ? 0 : 18), y + h + 12);
    ctx.lineTo(x + (alignRight ? 18 : 0), y + h + 12);
    ctx.closePath();
    ctx.fill();

    // Top glass bevel rim light
    ctx.fillStyle = '#4c3a6e';
    ctx.fillRect(x, y, w, 5);
    ctx.strokeStyle = 'rgba(232, 185, 91, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    ctx.lineTo(x + w, y + 1);
    ctx.stroke();

    // Glowing bottom rim from lava reflection
    ctx.strokeStyle = 'rgba(255, 120, 48, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + (alignRight ? 18 : 0), y + h + 11);
    ctx.lineTo(x + w - (alignRight ? 0 : 18), y + h + 11);
    ctx.stroke();
    ctx.restore();
  }

  function drawLabApparatus(x, y, flip) {
    const bubble = (ambientTime * 40) % 18;
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);

    // Brass stand
    ctx.strokeStyle = '#c89b46';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(22, 0);
    ctx.moveTo(-14, 0);
    ctx.lineTo(-14, -44);
    ctx.lineTo(8, -44);
    ctx.stroke();

    // Glass alembic flask
    ctx.fillStyle = 'rgba(18, 13, 30, 0.8)';
    ctx.beginPath();
    ctx.arc(8, -16, 15, 0, Math.PI * 2);
    ctx.fill();

    // Glowing liquid inside
    ctx.save();
    ctx.beginPath();
    ctx.arc(8, -16, 13, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = flip ? 'rgba(34, 211, 238, 0.72)' : 'rgba(168, 85, 247, 0.72)';
    ctx.fillRect(-8, -16, 32, 24);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.arc(5, -6 - bubble, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(220, 210, 255, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(8, -16, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawLantern(l) {
    const sway = Math.sin(ambientTime * 1.3 + l.phase) * 0.08;
    const flicker = 0.85 + Math.sin(ambientTime * 9 + l.phase * 3) * 0.15;
    ctx.save();
    ctx.translate(l.x, l.topY);
    ctx.rotate(sway);

    // Chain
    ctx.strokeStyle = 'rgba(214, 174, 96, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, l.cordLen);
    ctx.stroke();

    // Warm halo
    const halo = ctx.createRadialGradient(0, l.cordLen + 10, 2, 0, l.cordLen + 10, 62);
    halo.addColorStop(0, `rgba(255, 196, 92, ${0.42 * flicker})`);
    halo.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, l.cordLen + 10, 62, 0, Math.PI * 2);
    ctx.fill();

    // Brass cage
    ctx.fillStyle = '#e8b95b';
    ctx.fillRect(-7, l.cordLen, 14, 3);
    ctx.fillRect(-6, l.cordLen + 18, 12, 3);
    ctx.fillStyle = `rgba(255, 224, 140, ${0.9 * flicker})`;
    ctx.fillRect(-5, l.cordLen + 3, 10, 15);
    ctx.restore();
  }

  function drawBackground() {
    // 1. Deep volcanic cavern sky gradient (screen space)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#090612');
    bg.addColorStop(0.35, '#19102e');
    bg.addColorStop(0.76, '#231126');
    bg.addColorStop(1, '#3d1216');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 2. Volumetric light shafts (slow parallax 0.2x)
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const sx = i * 320 + 180 - camera.x * 0.2;
      const rayGrad = ctx.createLinearGradient(sx, 0, sx + 40, H * 0.78);
      rayGrad.addColorStop(0, 'rgba(168, 85, 247, 0.11)');
      rayGrad.addColorStop(0.6, 'rgba(232, 185, 91, 0.04)');
      rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(sx - 38, 0);
      ctx.lineTo(sx + 38, 0);
      ctx.lineTo(sx + 135, H * 0.8);
      ctx.lineTo(sx - 105, H * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3. Far quarry canyon ridges (parallax 0.3x)
    ctx.save();
    ctx.translate(-camera.x * 0.3, 0);
    ctx.fillStyle = '#120c1f';
    ctx.beginPath();
    ctx.moveTo(-40, H);
    ctx.lineTo(-40, 190);
    ctx.lineTo(130, 140);
    ctx.lineTo(250, 235);
    ctx.lineTo(390, 175);
    ctx.lineTo(520, 220);
    ctx.lineTo(660, 150);
    ctx.lineTo(790, 200);
    ctx.lineTo(940, 130);
    ctx.lineTo(1120, 210);
    ctx.lineTo(1280, 155);
    ctx.lineTo(1480, 185);
    ctx.lineTo(1640, 145);
    ctx.lineTo(1640, H);
    ctx.closePath();
    ctx.fill();

    // Glowing magma fissures in the distant quarry wall
    const fissureGlow = 0.45 + Math.sin(ambientTime * 2.5) * 0.2;
    ctx.strokeStyle = `rgba(255, 110, 40, ${fissureGlow})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = '#ff5a1f';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(220, 290);
    ctx.lineTo(245, 345);
    ctx.lineTo(228, 410);
    ctx.moveTo(675, 250);
    ctx.lineTo(652, 325);
    ctx.lineTo(672, 395);
    ctx.moveTo(1060, 265);
    ctx.lineTo(1088, 330);
    ctx.lineTo(1065, 398);
    ctx.stroke();
    ctx.restore();

    // 4. Magical laboratory rotating arcane rune circle (parallax 0.45x)
    ctx.save();
    const runeCenterX = WORLD_W * 0.5 - camera.x * 0.45 - 120;
    ctx.strokeStyle = 'rgba(214, 174, 96, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(runeCenterX, H * 0.45, 165, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([10, 14]);
    ctx.save();
    ctx.translate(runeCenterX, H * 0.45);
    ctx.rotate(ambientTime * 0.12);
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.2)';
    ctx.beginPath();
    ctx.arc(0, 0, 198, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);
    ctx.restore();

    // 5. World-space layer (1.0x camera scroll)
    ctx.save();
    ctx.translate(-camera.x, 0);

    // Overhead crucible iron beam
    ctx.fillStyle = '#120d1c';
    ctx.fillRect(0, 0, WORLD_W, 16);
    ctx.strokeStyle = 'rgba(232, 185, 91, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(WORLD_W, 16);
    ctx.stroke();

    // Hanging laboratory lanterns
    for (const l of lanterns) drawLantern(l);

    // Side 3D obsidian platforms & lab apparatus
    drawObsidianPlatform(30, 274, 160, 22, false);
    drawObsidianPlatform(455, 254, 150, 22, true);
    drawObsidianPlatform(995, 266, 150, 22, false);
    drawObsidianPlatform(1410, 254, 160, 22, true);

    drawLabApparatus(108, 274, false);
    drawLabApparatus(530, 254, true);
    drawLabApparatus(1070, 266, false);
    drawLabApparatus(1490, 254, true);

    // Glowing volcanic crystal clusters
    for (const c of crystalClusters) drawCrystalCluster(c);

    // Obsidian Quarry Bridge (player ground plane)
    const bridgeGrad = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 22);
    bridgeGrad.addColorStop(0, '#3a2b57');
    bridgeGrad.addColorStop(0.5, '#191128');
    bridgeGrad.addColorStop(1, '#421519');
    ctx.fillStyle = bridgeGrad;
    ctx.fillRect(0, GROUND_Y, WORLD_W, 22);
    ctx.strokeStyle = 'rgba(232, 185, 91, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.stroke();

    // Animated molten lava river at bottom foreground
    const lavaY = H - 38;
    const lavaGlow = ctx.createLinearGradient(0, lavaY - 65, 0, H);
    lavaGlow.addColorStop(0, 'rgba(255, 90, 20, 0)');
    lavaGlow.addColorStop(0.55, 'rgba(255, 90, 20, 0.24)');
    lavaGlow.addColorStop(1, 'rgba(255, 130, 30, 0.55)');
    ctx.fillStyle = lavaGlow;
    ctx.fillRect(0, lavaY - 65, WORLD_W, 103);

    const lavaBody = ctx.createLinearGradient(0, lavaY, 0, H);
    lavaBody.addColorStop(0, '#ff9f1c');
    lavaBody.addColorStop(0.35, '#ff4d1a');
    lavaBody.addColorStop(1, '#7a1010');
    ctx.fillStyle = lavaBody;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= WORLD_W; x += 30) {
      const wave = Math.sin(x * 0.02 + ambientTime * 2.8) * 3.5 + Math.cos(x * 0.045 - ambientTime * 1.9) * 2;
      ctx.lineTo(x, lavaY + wave);
    }
    ctx.lineTo(WORLD_W, H);
    ctx.closePath();
    ctx.fill();

    // Bright molten crest highlight
    ctx.strokeStyle = 'rgba(255, 240, 170, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= WORLD_W; x += 30) {
      const wave = Math.sin(x * 0.02 + ambientTime * 2.8) * 3.5 + Math.cos(x * 0.045 - ambientTime * 1.9) * 2;
      if (x === 0) ctx.moveTo(x, lavaY + wave);
      else ctx.lineTo(x, lavaY + wave);
    }
    ctx.stroke();

    // Drifting cooling obsidian crust plates
    ctx.fillStyle = '#1b0e16';
    for (const plate of lavaPlates) {
      const py = lavaY + 8 + Math.sin(ambientTime * 2 + plate.phase) * 2.2;
      ctx.beginPath();
      ctx.roundRect(plate.x, py, plate.w, plate.h, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 160, 60, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Ambient floating runes / rising lava embers
    for (const m of motes) {
      ctx.save();
      ctx.globalAlpha = m.alpha;
      ctx.fillStyle = m.hue;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawDrop(d) {
    const meta = ESSENCE_TYPES[d.type];
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.shadowColor = meta.glow;
    ctx.shadowBlur = 16;

    if (d.type === 'dross') {
      // Jagged crimson shard
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const rad = i % 2 === 0 ? d.r * 1.15 : d.r * 0.55;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (d.type === 'catalyst') {
      // Four-point emerald star
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const rad = i % 2 === 0 ? d.r * 1.2 : d.r * 0.45;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ecfdf5';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Teardrop essence orb
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(0, 2, d.r * 0.88, 0, Math.PI * 2);
      ctx.moveTo(-d.r * 0.65, -2);
      ctx.lineTo(0, -d.r * 1.25);
      ctx.lineTo(d.r * 0.65, -2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(-3, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawVessel() {
    const blink = invulnTimer > 0 && Math.floor(invulnTimer * 14) % 2 === 0;
    if (blink) return;

    // Ground contact shadow on the obsidian bridge
    const heightRatio = Math.max(0.25, 1 - (GROUND_Y - player.y) / 220);
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${0.48 * heightRatio})`;
    ctx.beginPath();
    ctx.ellipse(player.x, GROUND_Y + 2, 26 * heightRatio, 6 * heightRatio, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const walk = player.animState === 'walk';
    const jump = player.animState === 'jump';
    const stride = walk ? Math.sin(player.walkCycle) : 0;
    const breath = player.animState === 'idle' ? Math.sin(ambientTime * 3.4) * 2.2 : 0;

    // Draw Alchemist Character
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.scale(player.squashX * player.facing, player.squashY);

    // Trailing cloak behind character
    const cloakFlutter = Math.sin(ambientTime * (walk ? 11 : 4)) * (walk ? 6 : 2.5) + (jump ? 8 : 0);
    ctx.fillStyle = '#3b1f63';
    ctx.beginPath();
    ctx.moveTo(-8, -42 + breath);
    ctx.lineTo(-22 - Math.abs(cloakFlutter) * 0.4, -4 + (jump ? -8 : 0));
    ctx.lineTo(4, -6);
    ctx.closePath();
    ctx.fill();

    // Legs / Boots
    const legA = jump ? -6 : stride * 10;
    const legB = jump ? 6 : -stride * 10;
    ctx.strokeStyle = '#1b1429';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -16);
    ctx.lineTo(-5 + legA, -2);
    ctx.moveTo(5, -16);
    ctx.lineTo(5 + legB, -2);
    ctx.stroke();

    // Gold boot cuffs
    ctx.fillStyle = '#e8b95b';
    ctx.fillRect(-9 + legA, -6, 8, 4);
    ctx.fillRect(1 + legB, -6, 8, 4);

    // Torso / Alchemist coat
    ctx.fillStyle = '#5b2d91';
    ctx.beginPath();
    ctx.moveTo(-12, -42 + breath);
    ctx.lineTo(12, -42 + breath);
    ctx.lineTo(15, -14);
    ctx.lineTo(-15, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e8b95b';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Raised arms holding the Obsidian Alembic overhead
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, -38 + breath);
    ctx.lineTo(-22, -62 + breath * 0.6);
    ctx.moveTo(10, -38 + breath);
    ctx.lineTo(22, -62 + breath * 0.6);
    ctx.stroke();

    // Head & Alchemist Hood
    ctx.fillStyle = '#1a112b';
    ctx.beginPath();
    ctx.arc(0, -52 + breath, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8b95b';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Glowing arcane eyes
    ctx.fillStyle = distillGauge >= 100 ? '#f0c975' : '#22d3ee';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(4, -52 + breath, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();

    // Draw the Obsidian Alembic vessel held aloft at the exact catch hitbox
    ctx.save();
    ctx.translate(player.catchX, player.catchY);

    // Vessel glass body silhouette
    ctx.beginPath();
    ctx.moveTo(-34, -22);
    ctx.lineTo(-42, 6);
    ctx.quadraticCurveTo(-40, 26, 0, 26);
    ctx.quadraticCurveTo(40, 26, 42, 6);
    ctx.lineTo(34, -22);
    ctx.closePath();

    // Clip interior for sloshing liquid
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(24, 18, 38, 0.85)';
    ctx.fillRect(-50, -30, 100, 64);

    const fillLevel = 22 - (distillGauge / 100) * 34;
    ctx.fillStyle = player.liquidColor;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    const sloshOffset = player.slosh * 22 + Math.sin(ambientTime * 5) * 2;
    ctx.moveTo(-50, fillLevel + sloshOffset);
    ctx.quadraticCurveTo(0, fillLevel - sloshOffset * 0.4, 50, fillLevel - sloshOffset);
    ctx.lineTo(50, 38);
    ctx.lineTo(-50, 38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Obsidian & brass rim
    ctx.strokeStyle = distillGauge >= 100 ? '#f0c975' : '#c4b5fd';
    ctx.lineWidth = distillGauge >= 100 ? 3.5 : 2.5;
    ctx.shadowColor = distillGauge >= 100 ? 'rgba(232,185,91,0.75)' : 'rgba(168,85,247,0.45)';
    ctx.shadowBlur = distillGauge >= 100 ? 18 : 10;
    ctx.stroke();

    // Warm lava bounce rim highlight on bottom curve
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 130, 50, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.quadraticCurveTo(0, 26, 26, 22);
    ctx.stroke();

    // Brass collar / flared rim
    ctx.strokeStyle = '#e8b95b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-38, -22);
    ctx.lineTo(38, -22);
    ctx.stroke();

    // Glass specular highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, -8);
    ctx.quadraticCurveTo(-28, 10, -16, 18);
    ctx.stroke();

    ctx.restore();
  }

  function drawAlembicMachine() {
    const mx = machine.x;
    const my = machine.y;
    const near = mode === 'playing' && Math.abs(player.x - mx) < 115;
    const ready = vaporCollected >= VAPOR_COST && !machine.processing;
    const pulse = machine.processing ? 0.65 + Math.sin(ambientTime * 16) * 0.35 : 0.45 + Math.sin(ambientTime * 3) * 0.15;

    ctx.save();
    ctx.translate(mx, my);

    // Base pedestal
    ctx.fillStyle = '#1b1429';
    ctx.fillRect(-46, -16, 92, 16);
    ctx.strokeStyle = '#e8b95b';
    ctx.lineWidth = 2;
    ctx.strokeRect(-46, -16, 92, 16);

    // Radiant glow when processing or just completed
    if (machine.processing || machine.flashTimer > 0) {
      const glow = ctx.createRadialGradient(0, -52, 6, 0, -52, 74);
      glow.addColorStop(0, machine.flashTimer > 0 ? 'rgba(52, 211, 153, 0.55)' : 'rgba(103, 232, 249, 0.45)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -52, 74, 0, Math.PI * 2);
      ctx.fill();
    }

    // Copper condenser coil pipes
    ctx.strokeStyle = machine.processing ? '#fde68a' : '#c89b46';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-24, -46);
    ctx.bezierCurveTo(-52, -52, -52, -88, 0, -88);
    ctx.bezierCurveTo(52, -88, 52, -52, 24, -46);
    ctx.stroke();

    // Central glass boiler sphere
    ctx.fillStyle = 'rgba(14, 10, 26, 0.88)';
    ctx.beginPath();
    ctx.arc(0, -48, 28, 0, Math.PI * 2);
    ctx.fill();

    // Boiling liquid inside machine
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, -48, 25, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = machine.flashTimer > 0 ? '#34d399' : machine.processing ? '#22d3ee' : '#7c3aed';
    ctx.globalAlpha = 0.65 + pulse * 0.25;
    const fillH = machine.processing ? 10 + machine.progress * 38 : 20;
    ctx.fillRect(-30, -22 - fillH, 60, fillH + 20);
    ctx.restore();

    ctx.strokeStyle = machine.processing ? '#67e8f9' : '#e8b95b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -48, 28, 0, Math.PI * 2);
    ctx.stroke();

    // Circular progress ring during distillation
    if (machine.processing) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, -48, 35, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * machine.progress);
      ctx.stroke();
    }

    // Floating interaction prompt when player is nearby
    if (near && !machine.processing) {
      ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ready ? '#34d399' : '#cbd5e1';
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 6;
      ctx.fillText(
        ready ? `[E] DISTILL ELIXIR (${VAPOR_COST} VAPOR)` : `NEED ${VAPOR_COST} VAPOR`,
        0,
        -102
      );
      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  function drawPolarityBridges() {
    for (const br of polarityBridges) {
      const span = br.x2 - br.x1;
      const midX = (br.x1 + br.x2) * 0.5;
      ctx.save();
      if (!br.active) {
        // Inactive faint outline showing where the bridge will materialize
        ctx.strokeStyle = 'rgba(196, 181, 253, 0.22)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(br.x1, br.y);
        ctx.lineTo(br.x2, br.y);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        const curHalf = span * 0.5 * br.progress;
        const left = midX - curHalf;
        const right = midX + curHalf;

        // Soft glowing underside aura
        const glow = ctx.createLinearGradient(0, br.y - 6, 0, br.y + 18);
        glow.addColorStop(0, 'rgba(34, 211, 238, 0.55)');
        glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(left, br.y, right - left, 18);

        // Glowing solid energy deck
        ctx.fillStyle = '#0e7490';
        ctx.beginPath();
        ctx.roundRect(left, br.y - 4, right - left, 10, 5);
        ctx.fill();

        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2.2;
        ctx.shadowColor = '#22d3ee';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(left + 4, br.y - 2);
        ctx.lineTo(right - 4, br.y - 2);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Shimmering node chevrons along active bridge
        const pulse = 0.55 + Math.sin(ambientTime * 6) * 0.35;
        ctx.fillStyle = `rgba(255, 255, 255, ${pulse})`;
        for (let px = left + 24; px < right - 20; px += 44) {
          ctx.beginPath();
          ctx.arc(px, br.y + 1, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawPolarityBlocks() {
    // Draw magnetic arcs between close opposite-polarity blocks & conduits for connected pairs
    for (let i = 0; i < polarityBlocks.length; i++) {
      for (let j = i + 1; j < polarityBlocks.length; j++) {
        const a = polarityBlocks[i];
        const b = polarityBlocks[j];
        if (a.polarity === b.polarity) continue;
        const dist = Math.abs(b.x - a.x);
        if (dist < 150) {
          ctx.save();
          const midX = (a.x + b.x) * 0.5;
          if (a.connected && b.connected && dist < 56) {
            // Vertical arcane energy conduit to overhead crucible
            const beam = ctx.createLinearGradient(midX - 14, 0, midX + 14, 0);
            beam.addColorStop(0, 'rgba(34,211,238,0)');
            beam.addColorStop(0.5, 'rgba(253,230,138,0.45)');
            beam.addColorStop(1, 'rgba(34,211,238,0)');
            ctx.fillStyle = beam;
            ctx.fillRect(midX - 14, 16, 28, GROUND_Y - 16);
          } else {
            ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
            ctx.lineWidth = 2.5;
            ctx.shadowColor = '#22d3ee';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(a.x, GROUND_Y - 18);
            ctx.lineTo(midX, GROUND_Y - 22 + Math.sin(ambientTime * 22) * 6);
            ctx.lineTo(b.x, GROUND_Y - 18);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }

    // Draw each block with 3D bevel & polarity symbol
    for (const b of polarityBlocks) {
      const half = b.size * 0.5;
      const isPos = b.polarity > 0;
      const main = isPos ? '#f5b841' : '#22d3ee';
      const dark = isPos ? '#7c4a0a' : '#0e4c63';

      ctx.save();
      ctx.translate(b.x, GROUND_Y - half);
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.roundRect(-half, -half, b.size, b.size, 7);
      ctx.fill();

      ctx.strokeStyle = b.connected ? '#34d399' : main;
      ctx.lineWidth = b.connected ? 3 : 2.2;
      ctx.shadowColor = b.connected ? '#34d399' : main;
      ctx.shadowBlur = b.connected ? 14 : 8;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isPos ? '+' : '−', 0, 1);
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0) {
      const dx = (Math.random() - 0.5) * shakeMag * 2;
      const dy = (Math.random() - 0.5) * shakeMag * 2;
      ctx.translate(dx, dy);
    }

    drawBackground();

    // World-space entities translated by smooth camera
    ctx.save();
    ctx.translate(-camera.x, 0);

    drawAlembicMachine();
    drawPolarityBridges();
    drawPolarityBlocks();

    // Pulse wave ring
    if (pulseWave) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pulseWave.alpha);
      ctx.strokeStyle = '#e8b95b';
      ctx.lineWidth = 8;
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(pulseWave.x, pulseWave.y, pulseWave.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const d of drops) drawDrop(d);

    // Draw stage crystals & hidden bonus relics
    for (const c of levelCollectibles) {
      if (c.collected) continue;
      const cy = c.y + Math.sin(ambientTime * 3.2 + c.phase) * 7;
      ctx.save();
      ctx.translate(c.x, cy);
      if (c.kind === 'hidden') {
        const shimmer = 0.4 + Math.sin(ambientTime * 4 + c.phase) * 0.35;
        ctx.globalAlpha = shimmer;
        ctx.fillStyle = '#fde68a';
        ctx.shadowColor = '#f5b841';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + ambientTime * 0.8;
          const r = i % 2 === 0 ? 12 : 5;
          if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
          else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#d946ef';
        ctx.shadowColor = '#e879f9';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 13);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fae8ff';
        ctx.beginPath();
        ctx.arc(-2, -3, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Draw collectible glowing vapor wisps
    for (const v of vapors) {
      const pulse = 0.8 + Math.sin(ambientTime * 5 + v.phase) * 0.2;
      ctx.save();
      ctx.translate(v.x, v.y);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, v.r * 2.4 * pulse);
      glow.addColorStop(0, v.color);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, v.r * 2.4 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = v.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(0, 0, v.r * 0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = v.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, v.r * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawVessel();

    // Particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating score popups
    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = pop.color;
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 6;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
    ctx.restore();

    // Screen-space stage / pulse banner
    if (bannerTimer > 0 && bannerText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bannerTimer);
      ctx.font = '800 32px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f5d07a';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 14;
      ctx.fillText(bannerText, W / 2, H * 0.34);
      ctx.restore();
    }

    ctx.restore();
  }

  let lastFrame = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Event listeners
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
    if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;
    if (code === 'ArrowUp' || code === 'KeyW') {
      keys.jump = true;
      if (!e.repeat && mode === 'playing') jumpBufferTimer = 0.14;
    }

    // Ignore key-repeat for single-shot actions
    if (e.repeat) return;

    if (code === 'KeyE') {
      if (mode === 'title' || mode === 'gameover') {
        startGame(selectedStartStage);
      } else if (mode === 'playing') {
        if (!tryInteractMachine()) triggerPulse();
      }
    } else if (code === 'Space') {
      if (mode === 'title' || mode === 'gameover') {
        startGame(selectedStartStage);
      } else if (mode === 'playing') {
        triggerPulse();
      }
    } else if (code === 'Enter') {
      if (mode === 'title' || mode === 'gameover') {
        startGame(selectedStartStage);
      } else if (mode === 'paused') {
        togglePause();
      }
    } else if (code === 'KeyP' || code === 'Escape') {
      if (mode === 'playing' || mode === 'paused') {
        togglePause();
      } else if (mode !== 'title') {
        showMenu('title');
      }
    } else if (code === 'KeyR') {
      if (mode === 'playing' || mode === 'paused' || mode === 'gameover') {
        startGame(selectedStartStage);
      }
    } else if (code === 'KeyC') {
      if (mode === 'playing') ventHeat();
    } else if (code === 'KeyM') {
      audio.toggleMute();
      syncAudioButtons();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.jump = false;
  });

  // Prevent stuck keys when switching tabs or losing focus
  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInputs();
  });

  function updatePointer(clientX) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    pointerTargetX = (clientX - rect.left) * scaleX + camera.x;
  }

  canvas.addEventListener('mousemove', (e) => {
    if (mode === 'playing') updatePointer(e.clientX);
  });

  canvas.addEventListener('mousedown', (e) => {
    if (mode === 'playing' && e.button === 0) triggerPulse();
  });

  canvas.addEventListener('touchmove', (e) => {
    if (mode === 'playing' && e.touches.length > 0) {
      e.preventDefault();
      updatePointer(e.touches[0].clientX);
    }
  }, { passive: false });

  canvas.addEventListener('touchstart', (e) => {
    if (mode === 'playing' && e.touches.length > 0) {
      updatePointer(e.touches[0].clientX);
    }
  }, { passive: true });

  function syncAudioButtons() {
    const label = audio.muted ? 'OFF' : 'ON';
    btnMute.textContent = `SFX: ${label}`;
    setSfxBtn.textContent = label;
  }

  document.getElementById('btn-start').addEventListener('click', () => startGame(selectedStartStage));
  document.getElementById('btn-level-select').addEventListener('click', () => showMenu('levels'));
  document.getElementById('btn-instructions').addEventListener('click', () => showMenu('instructions'));
  document.getElementById('btn-settings').addEventListener('click', () => showMenu('settings'));
  document.getElementById('btn-exit').addEventListener('click', () => showMenu('exit'));
  document.getElementById('btn-return-menu').addEventListener('click', () => showMenu('title'));
  document.getElementById('btn-restart').addEventListener('click', () => startGame(selectedStartStage));
  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-restart-pause').addEventListener('click', () => startGame(selectedStartStage));
  btnPause.addEventListener('click', togglePause);

  document.querySelectorAll('[data-back="title"]').forEach((btn) => {
    btn.addEventListener('click', () => showMenu('title'));
  });

  document.querySelectorAll('.level-tile').forEach((tile) => {
    tile.addEventListener('click', () => {
      const stageNum = Number(tile.getAttribute('data-stage')) || 1;
      startGame(stageNum);
    });
  });

  setSfxBtn.addEventListener('click', () => {
    audio.toggleMute();
    syncAudioButtons();
  });

  setShakeBtn.addEventListener('click', () => {
    screenShakeEnabled = !screenShakeEnabled;
    setShakeBtn.textContent = screenShakeEnabled ? 'ON' : 'OFF';
  });

  setDiffBtn.addEventListener('click', () => {
    diffIndex = (diffIndex + 1) % DIFFICULTIES.length;
    setDiffBtn.textContent = DIFFICULTIES[diffIndex].key;
  });

  setResetBtn.addEventListener('click', () => {
    bestScore = 0;
    localStorage.setItem(STORAGE_KEY, '0');
    updateHUD();
    setResetBtn.textContent = 'CLEARED';
    setTimeout(() => { setResetBtn.textContent = 'RESET'; }, 1200);
  });

  btnMute.addEventListener('click', () => {
    audio.toggleMute();
    syncAudioButtons();
  });

  // Initial render
  updateHUD();
  requestAnimationFrame(loop);
})();
