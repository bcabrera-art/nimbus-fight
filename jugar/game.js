(() => {
  "use strict";

  const W = 1280,
    H = 720,
    GROUND = 622;
  const GROUND_LEFT = 90,
    GROUND_RIGHT = 1190;
  let LEFT = GROUND_LEFT,
    RIGHT = GROUND_RIGHT;
  const GRAV_NORMAL = 2600;
  let GRAV = GRAV_NORMAL;
  const ROUND_TIME = 99;
  const MAX_HP = 100;
  const MAX_POWER = 300;
  const COST_SPECIAL = 100; // 1 barra: Especial (proyectil) o Combo Breaker
  const COST_SUPER = 200; // 2 barras: Súper único de personaje
  const COST_ULTRA = 300; // 3 barras: Ultra Combo devastador
  const DASH_MOVE_CD = 3.5;
  const TAUNT_CD = 2.5;
  const VERSION = "NIMBUS v3.0 · EDICIÓN CHILENA CONCHETUFIGHT";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  canvas.width = W;
  canvas.height = H;
  ctx.imageSmoothingEnabled = false;

  function fit() {
    const parent = canvas.parentElement || document.body;
    const box = parent.getBoundingClientRect();
    const cs = window.getComputedStyle ? getComputedStyle(parent) : {};
    const aw = box.width - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
    const ah = box.height - parseFloat(cs.paddingTop || 0) - parseFloat(cs.paddingBottom || 0);
    const s = Math.min(Math.max(aw, 200) / W, Math.max(ah, 112) / H);
    canvas.style.width = Math.floor(W * s) + "px";
    canvas.style.height = Math.floor(H * s) + "px";
  }
  window.addEventListener("resize", fit);
  window.addEventListener("orientationchange", () => setTimeout(fit, 120));
  window.visualViewport?.addEventListener("resize", fit);
  document.addEventListener("fullscreenchange", fit);
  fit();

  const ROUNDS_TO_WIN = 3;
  const DIFF = [
    {
      name: "PICHANGA DE DOMINGO (FÁCIL)",
      agg: 0.42,
      block: 0.14,
      lowBlock: 0.25,
      parry: 0.0,
      combo: 0.12,
      mixup: 0.1,
      antiAir: 0.08,
      punish: 0.1,
      dash: 0.08,
      projReact: 0.15,
      jumpIn: 0.06,
      footsies: 0.05,
      dmgMult: 0.8,
      defMult: 1.08,
      powerMult: 0.85,
      react: [0.55, 1.05],
      col: "#7dff4d",
    },
    {
      name: "ASADO CON LOS CABROS (NORMAL)",
      agg: 0.85,
      block: 0.45,
      lowBlock: 0.6,
      parry: 0.05,
      combo: 0.48,
      mixup: 0.38,
      antiAir: 0.35,
      punish: 0.42,
      dash: 0.32,
      projReact: 0.48,
      jumpIn: 0.2,
      footsies: 0.2,
      dmgMult: 1.0,
      defMult: 1.0,
      powerMult: 1.0,
      react: [0.22, 0.44],
      col: "#ffd23b",
    },
    {
      name: "DISCUSIÓN DE CURAOS (DIFÍCIL)",
      agg: 1.18,
      block: 0.74,
      lowBlock: 0.88,
      parry: 0.16,
      combo: 0.8,
      mixup: 0.68,
      antiAir: 0.72,
      punish: 0.78,
      dash: 0.65,
      projReact: 0.8,
      jumpIn: 0.34,
      footsies: 0.35,
      dmgMult: 1.12,
      defMult: 0.92,
      powerMult: 1.18,
      react: [0.09, 0.2],
      col: "#ff6a2a",
    },
    {
      name: "EL QUE PIERDE PAGA LA CUOTA (PESADILLA)",
      agg: 1.48,
      block: 0.9,
      lowBlock: 0.98,
      parry: 0.3,
      combo: 0.96,
      mixup: 0.88,
      antiAir: 0.92,
      punish: 0.95,
      dash: 0.88,
      projReact: 0.95,
      jumpIn: 0.45,
      footsies: 0.45,
      dmgMult: 1.24,
      defMult: 0.84,
      powerMult: 1.35,
      react: [0.03, 0.09],
      col: "#ff2a4b",
    },
  ];
  let diffIdx = 1;

  // Botón pantalla completa (intenta orientar a horizontal en móviles)
  const btnFS = document.getElementById("btnFullScreen");
  async function requestLandscapeFullscreen() {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.();
    } catch (_) {}
    try {
      await screen.orientation?.lock?.("landscape");
    } catch (_) {}
    setTimeout(fit, 120);
  }
  if (btnFS) {
    btnFS.addEventListener("click", () => {
      if (!document.fullscreenElement) requestLandscapeFullscreen();
      else document.exitFullscreen?.();
    });
  }

  /* ---------------- input (Teclado ConchetuFight + Teclado Arcade Generador + Gamepad + Touch) ---------------- */
  const keys = new Set();
  const pressed = new Set();
  const justPressed = {};
  window.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "enter", "tab"].includes(k)) e.preventDefault();
    if (!keys.has(k)) {
      pressed.add(k);
      justPressed[e.code] = true;
      justPressed[k] = true;
    }
    keys.add(k);
    unlockAudio();
  });
  window.addEventListener("keyup", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    keys.delete(e.key.toLowerCase());
  });
  window.addEventListener("blur", () => {
    keys.clear();
    resetTouchInputs();
  });

  const anyDown = (...ks) => ks.some((k) => keys.has(k));
  const anyPressed = (...ks) => ks.some((k) => pressed.has(k));
  const jp = (codeOrKey) => !!(justPressed[codeOrKey] || pressed.has(String(codeOrKey).toLowerCase()));
  const uiConfirm = () => anyPressed("enter", " ", "f", "u");
  const uiBack = () => anyPressed("escape", "backspace");
  const uiUp = () => anyPressed("w", "arrowup");
  const uiDown = () => anyPressed("s", "arrowdown");
  const uiLeft = () => anyPressed("a", "arrowleft");
  const uiRight = () => anyPressed("d", "arrowright");
  const anyAction = (slot = 0) => {
    const b = slot === 1 ? BIND.p2 : BIND.solo;
    return anyPressed(...b.punch, ...b.hpunch, ...b.kick, ...b.hkick, ...b.special);
  };

  const mouse = { x: 0, y: 0, clicked: false, rclicked: false, moved: false };
  const mouseIn = (x, y, w, h) => mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;

  // Mapeo dual: controles de ConchetuFight (WASD + F,V,G,B,R,Q,T,E) + controles Arcade Generador (U,I,J,K,O,P,L,M,Espacio)
  const BIND = {
    p1: {
      left: ["a"],
      right: ["d"],
      up: ["w"],
      down: ["s"],
      punch: ["f"],
      hpunch: ["v"],
      kick: ["g"],
      hkick: ["b"],
      powerKey: ["x"],
      special: ["r", " "],
      superKey: [],
      ultraKey: ["h"],
      fatalKey: ["c"],
      taunt: ["t"],
      assist: ["e"],
      dash: ["q"],
    },
    p2: {
      left: ["arrowleft"],
      right: ["arrowright"],
      up: ["arrowup"],
      down: ["arrowdown"],
      punch: ["k", "1"],
      hpunch: [",", "2"],
      kick: ["l", "3"],
      hkick: [".", "4"],
      powerKey: ["i"],
      special: ["o", "5"],
      superKey: [],
      ultraKey: ["6"],
      fatalKey: ["7"],
      taunt: ["p", "8"],
      assist: ["u", "9"],
      dash: ["m", "0"],
    },
    solo: {
      left: ["a", "arrowleft"],
      right: ["d", "arrowright"],
      up: ["w", "arrowup"],
      down: ["s", "arrowdown"],
      punch: ["f", "u"],
      hpunch: ["v", "i"],
      kick: ["g", "j"],
      hkick: ["b", "k"],
      powerKey: ["o"],
      special: ["r", " "],
      superKey: ["l"],
      ultraKey: ["m", "h"],
      fatalKey: ["c"],
      taunt: ["t"],
      assist: ["e", "p"],
      dash: ["q"],
    },
  };

  /* ---------------- controles táctiles (solo celular / tablet sin mando conectado) ---------------- */
  const urlParams = new URLSearchParams(location.search);
  const FORCE_TOUCH_URL = urlParams.get("touch") === "1";
  const DISABLE_TOUCH_URL = urlParams.get("touch") === "0";
  function detectMobileDevice() {
    if (FORCE_TOUCH_URL) return true;
    if (DISABLE_TOUCH_URL) return false;
    const ua = navigator.userAgent || "";
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
    const isIpadDesktopUA = navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
    const coarseNoHover = matchMedia("(pointer: coarse)").matches && matchMedia("(hover: none)").matches;
    return isMobileUA || isIpadDesktopUA || coarseNoHover;
  }
  const MOBILE = detectMobileDevice();
  document.body.classList.toggle("is-mobile-device", MOBILE);
  const TOUCH_PREF_KEY = "nimbus_touch_pad";
  const TOUCH_OFFER_DISMISSED_KEY = "nimbus_touch_offer_dismissed";
  const touch = { active: false, held: new Set(), tapped: new Set() };
  let lastGamepadPresent = false;
  let gamepadCount = 0;
  function hasConnectedGamepad() {
    if (gamepadCount > 0) return true;
    if (!navigator.getGamepads) return false;
    try {
      return [...navigator.getGamepads()].some(
        (g) => g && g.connected && ((g.buttons && g.buttons.length >= 4) || (g.axes && g.axes.length >= 2))
      );
    } catch (_) {
      return false;
    }
  }
  let tapPoint = null;
  let lastTouchTapMs = 0;
  const FIGHT_HOME = { x: 185, y: 540, r: 95 };
  const MENU_HOME = { x: 170, y: 545, r: 90 };
  const STICK = { x: FIGHT_HOME.x, y: FIGHT_HOME.y, r: FIGHT_HOME.r, id: null, dx: 0, dy: 0, upLatch: false };
  const TBTN = [
    { id: "punch", label: "GOLPE", x: 1020, y: 500, r: 52, col: "#2b6fe0" },
    { id: "hpunch", label: "FUERTE", x: 1145, y: 455, r: 52, col: "#e6a817" },
    { id: "kick", label: "PATADA", x: 1055, y: 620, r: 52, col: "#2fb85d" },
    { id: "hkick", label: "P.FUERTE", x: 1180, y: 575, r: 52, col: "#e03c3c" },
    { id: "special", label: "ESPECIAL", x: 900, y: 560, r: 50, col: "#ff6a2a" },
    { id: "dash", label: "CARRERA", x: 910, y: 445, r: 40, col: "#2ea8ff" },
    { id: "assist", label: "BICI/APOYO", x: 795, y: 505, r: 40, col: "#26b8c8" },
    { id: "taunt", label: "BURLA", x: 795, y: 610, r: 40, col: "#9a4dff" },
  ];
  const MBTN = [
    { id: "ok", label: "OK", x: 1115, y: 545, r: 66, col: "#2fb85d", key: "enter" },
    { id: "back", label: "ATRÁS", x: 965, y: 590, r: 48, col: "#e03c3c", key: "escape" },
    { id: "color", label: "COLOR", x: 985, y: 455, r: 44, col: "#9a4dff", key: "g" },
  ];

  const padEls = {
    root: document.getElementById("mobilePad"),
    stick: document.getElementById("padStick"),
    knob: document.getElementById("padKnob"),
    dirs: [...document.querySelectorAll("#padStick .pad-dir")],
    toggleBtn: document.getElementById("btnTouchPad"),
    soundBtn: document.getElementById("btnSoundToggle"),
    padSoundBtn: document.getElementById("padSoundBtn"),
    bar: document.getElementById("topPortalBar"),
    barToggle: document.getElementById("btnBarToggle"),
    offerBanner: document.getElementById("touchOfferBanner"),
    offerEnable: document.getElementById("btnOfferEnable"),
    offerDismiss: document.getElementById("btnOfferDismiss"),
    portraitFS: document.getElementById("btnLandscapeFS"),
    portraitDismiss: document.getElementById("btnDismissPortrait"),
    specialBtn: document.querySelector('#mobilePad [data-btn="special"]'),
    ultraBtn: document.querySelector('#mobilePad [data-btn="ultraOrFatal"]'),
    assistBtn: document.querySelector('#mobilePad [data-btn="assist"]'),
    auxBtn: document.querySelector('#mobilePad [data-menu="aux"]'),
  };
  const activeBtnPointers = new Map();
  const stickMenuRepeat = { dir: "", timer: 0 };
  const padUiCache = {
    padScene: "",
    specialLabel: "",
    specialDim: null,
    ultraLabel: "",
    ultraDim: null,
    ultraPulse: null,
    assistDim: null,
    auxLabel: "",
    auxHidden: null,
  };

  function updateSoundIcons() {
    const icon = muted ? "🔇" : "🔊";
    if (padEls.soundBtn) padEls.soundBtn.textContent = icon;
    if (padEls.padSoundBtn) padEls.padSoundBtn.textContent = icon;
  }

  function toggleMute() {
    unlockAudio();
    muted = !muted;
    if (master && actx) {
      try {
        master.gain.setValueAtTime(muted ? 0 : 0.9, actx.currentTime);
      } catch (_) {
        master.gain.value = muted ? 0 : 0.9;
      }
    }
    if (creditsAudio) {
      creditsAudio.muted = muted;
      if (!muted && game.scene === "credits") ensureCreditsAudioPlaying();
    }
    if (bgmActiveAudio) {
      bgmActiveAudio.muted = muted;
      if (!muted && game.scene !== "credits") ensureBgmPlaying();
    }
    updateSoundIcons();
  }

  function resetTouchInputs() {
    touch.held.clear();
    touch.tapped.clear();
    STICK.id = null;
    STICK.dx = 0;
    STICK.dy = 0;
    STICK.upLatch = false;
    stickMenuRepeat.dir = "";
    stickMenuRepeat.timer = 0;
    if (padEls.knob) padEls.knob.style.transform = "translate3d(0px, 0px, 0)";
    for (const d of padEls.dirs) d.classList.remove("active");
    for (const el of activeBtnPointers.values()) el.classList.remove("pressed");
    activeBtnPointers.clear();
    document.querySelectorAll("#mobilePad .pressed").forEach((el) => el.classList.remove("pressed"));
  }

  function setTouchPadActive(enabled, persist = false) {
    const gpConnected = hasConnectedGamepad();
    lastGamepadPresent = gpConnected;
    document.body.classList.toggle("gamepad-connected", gpConnected);
    const allowTouch = (MOBILE || FORCE_TOUCH_URL) && !DISABLE_TOUCH_URL && !gpConnected;
    touch.active = allowTouch && !!enabled;
    document.body.classList.toggle("touch-pad-on", touch.active);
    if (padEls.root) padEls.root.setAttribute("aria-hidden", touch.active ? "false" : "true");
    if (padEls.toggleBtn) {
      padEls.toggleBtn.textContent = touch.active ? "🎮 MANDO: ON" : "🎮 MANDO: OFF";
      padEls.toggleBtn.classList.toggle("is-on", touch.active);
      padEls.toggleBtn.setAttribute("aria-pressed", touch.active ? "true" : "false");
    }
    if (padEls.offerBanner) {
      padEls.offerBanner.classList.remove("open");
    }
    if (persist && MOBILE) {
      try {
        localStorage.setItem(TOUCH_PREF_KEY, touch.active ? "on" : "off");
      } catch (_) {}
    }
    if (!touch.active) resetTouchInputs();
    fit();
  }

  function syncGamepadTouchVisibility() {
    const gpConnected = hasConnectedGamepad();
    if (gpConnected === lastGamepadPresent) return;
    lastGamepadPresent = gpConnected;
    document.body.classList.toggle("gamepad-connected", gpConnected);
    if (gpConnected) {
      if (touch.active) setTouchPadActive(false, false);
    } else if (MOBILE && !DISABLE_TOUCH_URL) {
      let savedPref = null;
      try {
        savedPref = localStorage.getItem(TOUCH_PREF_KEY);
      } catch (_) {}
      if (savedPref !== "off") {
        setTouchPadActive(true, false);
      }
    }
  }

  function initTouchPadPreference() {
    let savedPref = null;
    try {
      savedPref = localStorage.getItem(TOUCH_PREF_KEY);
    } catch (_) {}

    if (FORCE_TOUCH_URL) {
      setTouchPadActive(true, false);
    } else if (DISABLE_TOUCH_URL || !MOBILE || hasConnectedGamepad()) {
      setTouchPadActive(false, false);
    } else if (savedPref === "off") {
      setTouchPadActive(false, false);
    } else {
      setTouchPadActive(true, false);
    }

    try {
      if (localStorage.getItem("nimbus_portrait_hint_dismissed") !== "1") {
        document.body.classList.add("portrait-hint-open");
      }
    } catch (_) {
      document.body.classList.add("portrait-hint-open");
    }
  }

  function updateStickFromClient(clientX, clientY) {
    if (!padEls.stick) return;
    const rect = padEls.stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxVisR = Math.max(24, rect.width * 0.34);
    let vx = clientX - cx;
    let vy = clientY - cy;
    const dist = Math.hypot(vx, vy);
    if (dist > maxVisR) {
      vx = (vx / dist) * maxVisR;
      vy = (vy / dist) * maxVisR;
    }
    const nx = vx / maxVisR;
    const ny = vy / maxVisR;
    STICK.dx = nx * FIGHT_HOME.r;
    STICK.dy = ny * FIGHT_HOME.r;
    if (padEls.knob) {
      padEls.knob.style.transform = `translate3d(${vx.toFixed(1)}px, ${vy.toFixed(1)}px, 0)`;
    }
    const dz = 0.28;
    for (const el of padEls.dirs) {
      const dir = el.dataset.dir;
      const on =
        (dir === "left" && nx < -dz) ||
        (dir === "right" && nx > dz) ||
        (dir === "up" && ny < -dz) ||
        (dir === "down" && ny > dz);
      el.classList.toggle("active", on);
    }
  }

  function updateStickMenuRepeat(dt) {
    if (!touch.active) return;
    const inMenuContext = game.scene !== "fight" || game.paused;
    if (!inMenuContext) {
      stickMenuRepeat.dir = "";
      stickMenuRepeat.timer = 0;
      return;
    }
    const nx = STICK.dx / FIGHT_HOME.r;
    const ny = STICK.dy / FIGHT_HOME.r;
    const dz = 0.42;
    let dir = "";
    if (Math.abs(nx) >= Math.abs(ny)) {
      if (nx < -dz) dir = "a";
      else if (nx > dz) dir = "d";
    } else {
      if (ny < -dz) dir = "w";
      else if (ny > dz) dir = "s";
    }
    if (!dir) {
      stickMenuRepeat.dir = "";
      stickMenuRepeat.timer = 0;
      return;
    }
    if (dir !== stickMenuRepeat.dir) {
      stickMenuRepeat.dir = dir;
      stickMenuRepeat.timer = 0.32;
      pressed.add(dir);
    } else {
      stickMenuRepeat.timer -= dt;
      if (stickMenuRepeat.timer <= 0) {
        stickMenuRepeat.timer = 0.18;
        pressed.add(dir);
      }
    }
  }

  function syncMobilePadUI() {
    if (!touch.active || !padEls.root) return;
    const online = isOnlineMode();
    const kartRacing = game.scene === "kart" && window.NIMBUS_KART && window.NIMBUS_KART.isRacing && window.NIMBUS_KART.isRacing();
    const padScene =
      game.scene === "onlineLobby"
        ? "hidden"
        : game.scene === "fight"
          ? game.paused
            ? "pause"
            : "fight"
          : kartRacing
            ? "kart"
            : "menu";
    if (padUiCache.padScene !== padScene) {
      padUiCache.padScene = padScene;
      padEls.root.dataset.padScene = padScene;
    }
    const onlineFlag = online ? "1" : "0";
    if (padUiCache.onlineFlag !== onlineFlag) {
      padUiCache.onlineFlag = onlineFlag;
      padEls.root.dataset.online = onlineFlag;
    }
    const remotePausedFlag =
      online && game.paused && NET && game.onlinePausedBy !== null && game.onlinePausedBy !== NET.localSlot ? "1" : "0";
    if (padUiCache.remotePausedFlag !== remotePausedFlag) {
      padUiCache.remotePausedFlag = remotePausedFlag;
      padEls.root.dataset.remotePaused = remotePausedFlag;
    }

    if (padScene === "fight" && game.p1) {
      const p1 = game.p1;
      const isFinish = game.phase === "finish";
      let spLbl = "ESPECIAL";
      if (isFinish) spLbl = "HUMILLAR";
      else if (p1.power >= COST_ULTRA) spLbl = "ULTRA!";
      else if (p1.power >= COST_SUPER) spLbl = "SÚPER!";
      else if (p1.power >= COST_SPECIAL) spLbl = "ESPECIAL!";
      const spReady = isFinish || p1.power >= COST_SPECIAL;
      const spDim = !spReady;
      if (padEls.specialBtn) {
        if (padUiCache.specialLabel !== spLbl) {
          padUiCache.specialLabel = spLbl;
          padEls.specialBtn.textContent = spLbl;
        }
        if (padUiCache.specialDim !== spDim) {
          padUiCache.specialDim = spDim;
          padEls.specialBtn.classList.toggle("is-dim", spDim);
          padEls.specialBtn.classList.toggle("is-ready", spReady);
        }
      }

      const ulLbl = isFinish ? "¡PEBRE!" : "ULTRA";
      const ulReady = isFinish || p1.power >= COST_ULTRA;
      const ulDim = !ulReady;
      if (padEls.ultraBtn) {
        if (padUiCache.ultraLabel !== ulLbl) {
          padUiCache.ultraLabel = ulLbl;
          padEls.ultraBtn.textContent = ulLbl;
        }
        if (padUiCache.ultraDim !== ulDim) {
          padUiCache.ultraDim = ulDim;
          padEls.ultraBtn.classList.toggle("is-dim", ulDim);
          padEls.ultraBtn.classList.toggle("is-ready", ulReady);
        }
        if (padUiCache.ultraPulse !== ulReady) {
          padUiCache.ultraPulse = ulReady;
          padEls.ultraBtn.classList.toggle("is-ultra-ready", ulReady);
        }
      }

      const assistDim = !canAssist(p1);
      if (padEls.assistBtn && padUiCache.assistDim !== assistDim) {
        padUiCache.assistDim = assistDim;
        padEls.assistBtn.classList.toggle("is-dim", assistDim);
        padEls.assistBtn.classList.toggle("is-ready", !assistDim);
      }
    } else if (padScene === "menu" && padEls.auxBtn) {
      let auxLabel = "";
      let auxHidden = true;
      if (game.scene === "select") {
        auxLabel = "SKIN";
        auxHidden = false;
      } else if (game.scene === "menu") {
        auxLabel = "DIF";
        auxHidden = false;
      } else if (game.scene === "pad") {
        auxLabel = "SWAP";
        auxHidden = false;
      } else if (game.scene === "controls") {
        auxLabel = "TAB";
        auxHidden = false;
      } else if (game.scene === "kart" && window.NIMBUS_KART && window.NIMBUS_KART.isTitle && window.NIMBUS_KART.isTitle()) {
        auxLabel = "CC";
        auxHidden = false;
      }
      if (padUiCache.auxHidden !== auxHidden) {
        padUiCache.auxHidden = auxHidden;
        padEls.auxBtn.style.display = auxHidden ? "none" : "";
      }
      if (!auxHidden && padUiCache.auxLabel !== auxLabel) {
        padUiCache.auxLabel = auxLabel;
        padEls.auxBtn.textContent = auxLabel;
      }
    }
  }

  function handlePadAction(el, pointerType) {
    unlockAudio();
    if (pointerType === "touch" && navigator.vibrate) {
      try {
        navigator.vibrate(10);
      } catch (_) {}
    }
    const btnId = el.dataset.btn;
    if (btnId) {
      if (btnId === "ultraOrFatal") {
        touch.tapped.add(game.phase === "finish" ? "fatalKey" : "ultraKey");
      } else {
        touch.held.add(btnId);
        touch.tapped.add(btnId);
      }
      return;
    }
    const menuId = el.dataset.menu;
    if (menuId) {
      if (menuId === "ok") pressed.add("enter");
      else if (menuId === "back") pressed.add("escape");
      else if (menuId === "aux") {
        if (game.scene === "select") justPressed["KeyC"] = true;
        else if (game.scene === "menu" || game.scene === "pad" || game.scene === "controls") justPressed["Tab"] = true;
        else if (game.scene === "kart") pressed.add("tab");
      }
      return;
    }
    const utilId = el.dataset.util;
    if (utilId) {
      if (utilId === "pause") {
        justPressed["Escape"] = true;
        if (game.scene === "kart") pressed.add("escape");
      } else if (utilId === "resume") {
        if (isOnlineMode() && NET) {
          if (game.onlinePausedBy === NET.localSlot || game.onlinePausedBy === null) {
            game.paused = false;
            game.onlinePausedBy = null;
            netAcc = 0;
            NET.send({ t: "pause", paused: false, by: NET.localSlot });
            SFX.select();
          }
        } else {
          game.paused = false;
          SFX.select();
        }
      } else if (utilId === "moves") {
        if (!isOnlineMode()) {
          game.paused = false;
          game.movesReturn = "fight";
          setScene("moves");
          SFX.select();
        }
      } else if (utilId === "tomenu") {
        game.paused = false;
        if (isOnlineMode() && NET) {
          NET.disconnect(false);
        }
        setScene("menu");
        SFX.back();
      } else if (utilId === "sound") {
        toggleMute();
      }
    }
  }

  if (padEls.stick) {
    padEls.stick.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      unlockAudio();
      if (STICK.id !== null) return;
      STICK.id = e.pointerId;
      try {
        padEls.stick.setPointerCapture(e.pointerId);
      } catch (_) {}
      updateStickFromClient(e.clientX, e.clientY);
    });
    padEls.stick.addEventListener("pointermove", (e) => {
      if (e.pointerId !== STICK.id) return;
      e.preventDefault();
      updateStickFromClient(e.clientX, e.clientY);
    });
    const endStick = (e) => {
      if (e.pointerId !== STICK.id) return;
      STICK.id = null;
      STICK.dx = 0;
      STICK.dy = 0;
      STICK.upLatch = false;
      stickMenuRepeat.dir = "";
      stickMenuRepeat.timer = 0;
      if (padEls.knob) padEls.knob.style.transform = "translate3d(0px, 0px, 0)";
      for (const d of padEls.dirs) d.classList.remove("active");
    };
    padEls.stick.addEventListener("pointerup", endStick);
    padEls.stick.addEventListener("pointercancel", endStick);
    padEls.stick.addEventListener("lostpointercapture", endStick);
  }

  if (padEls.root) {
    padEls.root.querySelectorAll("[data-btn], [data-menu], [data-util]").forEach((el) => {
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        el.classList.add("pressed");
        activeBtnPointers.set(e.pointerId, el);
        try {
          el.setPointerCapture(e.pointerId);
        } catch (_) {}
        handlePadAction(el, e.pointerType);
      });
      const releaseBtn = (e) => {
        const heldEl = activeBtnPointers.get(e.pointerId) || el;
        activeBtnPointers.delete(e.pointerId);
        heldEl.classList.remove("pressed");
        if (heldEl.dataset.btn) touch.held.delete(heldEl.dataset.btn);
      };
      el.addEventListener("pointerup", releaseBtn);
      el.addEventListener("pointercancel", releaseBtn);
      el.addEventListener("lostpointercapture", releaseBtn);
    });
  }

  padEls.toggleBtn?.addEventListener("click", () => setTouchPadActive(!touch.active, true));
  padEls.soundBtn?.addEventListener("click", toggleMute);
  padEls.barToggle?.addEventListener("click", () => padEls.bar?.classList.toggle("expanded"));
  padEls.offerEnable?.addEventListener("click", () => {
    setTouchPadActive(true, true);
    padEls.offerBanner?.classList.remove("open");
  });
  padEls.offerDismiss?.addEventListener("click", () => {
    padEls.offerBanner?.classList.remove("open");
    try {
      localStorage.setItem(TOUCH_OFFER_DISMISSED_KEY, "1");
    } catch (_) {}
  });
  padEls.portraitFS?.addEventListener("click", requestLandscapeFullscreen);
  padEls.portraitDismiss?.addEventListener("click", () => {
    document.body.classList.remove("portrait-hint-open");
    try {
      localStorage.setItem("nimbus_portrait_hint_dismissed", "1");
    } catch (_) {}
  });

  window.addEventListener(
    "touchstart",
    () => {
      unlockAudio();
      if (!MOBILE || DISABLE_TOUCH_URL || hasConnectedGamepad()) return;
      let pref = null;
      try {
        pref = localStorage.getItem(TOUCH_PREF_KEY);
      } catch (_) {}
      if (!touch.active && pref !== "off") {
        setTouchPadActive(true, false);
      }
    },
    { passive: true }
  );

  initTouchPadPreference();

  function toCanvas(t) {
    const r = canvas.getBoundingClientRect();
    return { x: ((t.clientX - r.left) * W) / (r.width || W), y: ((t.clientY - r.top) * H) / (r.height || H) };
  }
  canvas.addEventListener("mousemove", (e) => {
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.moved = true;
  });
  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      e.preventDefault();
      unlockAudio();
      const p = toCanvas(e.changedTouches[0]);
      mouse.x = p.x;
      mouse.y = p.y;
      mouse.moved = true;
      mouse.clicked = true;
      lastTouchTapMs = performance.now();
    },
    { passive: false }
  );
  canvas.addEventListener("mousedown", (e) => {
    if (performance.now() - lastTouchTapMs < 450) return;
    unlockAudio();
    const p = toCanvas(e);
    mouse.x = p.x;
    mouse.y = p.y;
    if (e.button === 2) mouse.rclicked = true;
    else mouse.clicked = true;
    if (!touch.active) tapPoint = p;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  /* ---------------- controles USB / Bluetooth (Gamepad API) ---------------- */
  const pads = {
    0: { connected: false, name: "", index: -1, mapping: "" },
    1: { connected: false, name: "", index: -1, mapping: "" },
    prev: [{}, {}],
    raw: [null, null],
    edge: [{}, {}],
    axes: [
      [0, 0],
      [0, 0],
    ],
    count: 0,
    swapped: false,
  };
  window.addEventListener("gamepadconnected", () => {
    unlockAudio();
    syncGamepadTouchVisibility();
  });
  window.addEventListener("gamepaddisconnected", () => {
    syncGamepadTouchVisibility();
  });
  function padList() {
    if (!navigator.getGamepads) return [];
    const arr = [...navigator.getGamepads()]
      .filter((g) => g && g.connected && ((g.buttons && g.buttons.length >= 4) || (g.axes && g.axes.length >= 2)))
      .sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    if (pads.swapped && arr.length >= 2) {
      return [arr[1], arr[0], ...arr.slice(2)];
    }
    return arr;
  }
  function readRawPad(gp) {
    if (!gp) return null;
    const b = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
    const ax0 = gp.axes[0] || 0,
      ax1 = gp.axes[1] || 0;
    const dz = 0.35;
    return {
      left: b(14) || ax0 < -dz,
      right: b(15) || ax0 > dz,
      up: b(12) || ax1 < -dz,
      down: b(13) || ax1 > dz,
      a: b(0),
      b: b(1),
      x: b(2),
      y: b(3),
      lb: b(4),
      rb: b(5),
      lt: b(6),
      rt: b(7),
      back: b(8),
      start: b(9),
      rax: gp.axes[2] || 0,
      ray: gp.axes[3] || 0,
    };
  }
  function padPoll() {
    const list = padList();
    pads.count = list.length;
    gamepadCount = list.length;
    syncGamepadTouchVisibility();
    for (let i = 0; i < 2; i++) {
      const gp = list[i];
      pads[i] = {
        connected: !!gp,
        name: gp?.id || "",
        index: gp ? gp.index : -1,
        mapping: gp?.mapping || "",
      };
      pads.axes[i] = gp ? [gp.axes[0] || 0, gp.axes[1] || 0] : [0, 0];
    }
    pads.state = [0, 1].map((i) => {
      const r = readRawPad(list[i]);
      const p = pads.prev[i];
      if (!r) {
        pads.prev[i] = {};
        pads.raw[i] = null;
        pads.edge[i] = {};
        return null;
      }
      const edge = {};
      for (const k in r) edge[k] = r[k] && !p[k];
      pads.prev[i] = r;
      pads.raw[i] = r;
      pads.edge[i] = edge;
      if (Object.values(edge).some(Boolean)) unlockAudio();
      return {
        left: r.left,
        right: r.right,
        down: r.down,
        up: edge.up,
        upHeld: r.up,
        punch: edge.x,
        hpunch: edge.y,
        kick: edge.a,
        hkick: edge.b,
        special: edge.rt,
        taunt: edge.lb,
        assist: edge.rb,
        dash: edge.lt,
        superKey: false,
        ultraKey: false,
        fatalKey: false,
      };
    });
    // Mientras corre el video intro, el mando solo controla el video y NO el menú en segundo plano
    if (window.NIMBUS_OPENING_ACTIVE) {
      pads.state = [null, null];
      pads.edge = [{}, {}];
      return;
    }
    const e0 = pads.edge[0] || {};
    const e1 = pads.edge[1] || {};
    if (game.scene === "fight") {
      if (!game.paused) {
        if (e0.start || e0.back || (game.mode === 1 && e1.start)) pressed.add("escape");
      } else {
        if (e0.start || e0.a || (game.mode === 1 && (e1.start || e1.a))) pressed.add("escape");
        if (e0.b || e0.back || (game.mode === 1 && (e1.b || e1.back))) pressed.add("backspace");
      }
    } else if (game.scene !== "select" && game.scene !== "pad" && game.scene !== "controls" && game.scene !== "onlineLobby") {
      if (e0.left) pressed.add("a");
      if (e0.right) pressed.add("d");
      if (e0.up) pressed.add("w");
      if (e0.down) pressed.add("s");
      if (e0.a || e0.start) pressed.add("enter");
      if (e0.b || e0.back) pressed.add("escape");
      if (game.scene === "title" && (e1.a || e1.start)) pressed.add("enter");
      if (game.scene === "menu" && (e0.lb || e0.rb)) pressed.add("tab");
    }
  }
  function rumble(slot, weak = 0.5, strong = 0.5, ms = 120) {
    const gp = padList()[slot];
    const a = gp && gp.vibrationActuator;
    if (a && a.playEffect) {
      try {
        a.playEffect("dual-rumble", { duration: ms, weakMagnitude: weak, strongMagnitude: strong });
      } catch (e) {}
    }
  }

  function controlState(scheme, useTouch = false) {
    const b = BIND[scheme];
    const s = {
      left: anyDown(...b.left),
      right: anyDown(...b.right),
      down: anyDown(...b.down),
      up: anyPressed(...b.up),
      upHeld: anyDown(...b.up),
      punch: anyPressed(...b.punch),
      hpunch: anyPressed(...b.hpunch),
      kick: anyPressed(...b.kick),
      hkick: anyPressed(...b.hkick),
      special: anyPressed(...b.special),
      powerKey: anyPressed(...(b.powerKey || [])),
      superKey: anyPressed(...(b.superKey || [])),
      ultraKey: anyPressed(...(b.ultraKey || [])),
      fatalKey: anyPressed(...(b.fatalKey || [])),
      taunt: anyPressed(...b.taunt),
      assist: anyPressed(...b.assist),
      dash: anyPressed(...b.dash),
    };
    const padSlot = scheme === "p2" ? 1 : 0;
    const ps = pads.state && pads.state[padSlot];
    if (ps) {
      for (const k in ps) if (ps[k]) s[k] = true;
    }
    if (useTouch && touch.active) {
      if (STICK.dx < -22) s.left = true;
      if (STICK.dx > 22) s.right = true;
      if (STICK.dy > 26) s.down = true;
      if (STICK.dy < -32) {
        s.upHeld = true;
        if (!STICK.upLatch) {
          s.up = true;
          STICK.upLatch = true;
        }
      } else STICK.upLatch = false;
      for (const id of ["punch", "hpunch", "kick", "hkick", "special", "powerKey", "superKey", "ultraKey", "fatalKey", "taunt", "assist", "dash"]) {
        if (touch.tapped.has(id)) s[id] = true;
      }
    }
    return s;
  }

  function readPlayer(slot) {
    if (slot === 0) {
      return controlState(game.mode === 1 ? "p1" : "solo", true);
    }
    return controlState("p2", false);
  }

  /* ---------------- Audio WebAudio 8-Bit (Secuenciador ConchetuFight 152 BPM + SFX + Voces) ---------------- */
  let actx = null;
  let master = null;
  let musicGain = null;
  let sharedNoiseBuf = null;
  let muted = false;
  const music = { song: null, step: 0, next: 0, timer: null };

  function getNoiseBuffer() {
    if (!actx) return null;
    if (sharedNoiseBuf && sharedNoiseBuf.sampleRate === actx.sampleRate) return sharedNoiseBuf;
    try {
      const len = Math.max(1024, Math.floor(actx.sampleRate));
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      sharedNoiseBuf = buf;
      return sharedNoiseBuf;
    } catch (_) {
      return null;
    }
  }

  function unlockAudio() {
    try {
      if (!actx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        actx = new AC();
        master = actx.createGain();
        master.gain.value = muted ? 0 : 0.9;
        master.connect(actx.destination);
        musicGain = actx.createGain();
        musicGain.gain.value = 0.14;
        musicGain.connect(master);
        if (music.song) music.next = actx.currentTime + 0.05;
      }
      if (actx && actx.state === "suspended") {
        actx.resume().then(() => {
          if (actx && music.song) music.next = actx.currentTime + 0.05;
        }).catch(() => {});
      }
      if (bgmNeedsGesture && !muted && game.scene !== "credits") {
        ensureBgmPlaying();
      }
    } catch (_) {}
  }

  function tone(freq, dur, type = "square", vol = 0.25, slide = 0) {
    if (!actx || actx.state !== "running" || muted) return;
    if (!Number.isFinite(freq) || freq <= 0 || !Number.isFinite(dur) || dur <= 0 || !Number.isFinite(vol) || vol <= 0 || !Number.isFinite(slide)) return;
    try {
      const t = actx.currentTime;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(Math.max(0.001, vol), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (_) {}
  }

  function noise(dur, vol = 0.3, lp = 1200, when = null, dest = null) {
    if (!actx || actx.state !== "running" || muted) return;
    if (!Number.isFinite(dur) || dur <= 0 || !Number.isFinite(vol) || vol <= 0 || !Number.isFinite(lp)) return;
    const buf = getNoiseBuffer();
    if (!buf) return;
    try {
      const t = typeof when === "number" && Number.isFinite(when) ? Math.max(actx.currentTime, when) : actx.currentTime;
      const src = actx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = actx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(Math.max(60, Math.min(20000, lp)), t);
      const g = actx.createGain();
      g.gain.setValueAtTime(Math.max(0.001, vol), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(dest || master);
      src.start(t);
      src.stop(t + dur + 0.02);
    } catch (_) {}
  }

  const SFX = {
    hit: () => {
      noise(0.09, 0.45, 1800);
      tone(150, 0.08, "sawtooth", 0.35, -90);
    },
    heavy: () => {
      noise(0.18, 0.65, 900);
      tone(95, 0.18, "sawtooth", 0.45, -60);
    },
    block: () => {
      tone(520, 0.06, "triangle", 0.3, -180);
      noise(0.05, 0.2, 3000);
    },
    whoosh: () => noise(0.07, 0.18, 2400),
    whooshH: () => {
      noise(0.12, 0.28, 1500);
      tone(190, 0.1, "sine", 0.15, -100);
    },
    jump: () => tone(220, 0.12, "square", 0.18, 300),
    select: () => {
      tone(660, 0.06, "square", 0.2);
      setTimeout(() => tone(880, 0.09, "square", 0.2), 50);
    },
    move: () => tone(440, 0.04, "square", 0.14),
    ko: () => {
      noise(0.5, 0.7, 700);
      tone(180, 0.55, "sawtooth", 0.5, -140);
    },
    super: () => {
      [440, 554, 659, 880].forEach((n, i) => setTimeout(() => tone(n, 0.12, "square", 0.26), i * 45));
    },
    max: () => {
      [523, 659, 784, 1046, 1318].forEach((n, i) => setTimeout(() => tone(n, 0.14, "sawtooth", 0.3), i * 45));
    },
    splash: () => {
      noise(0.11, 0.22, 3200);
      tone(600, 0.06, "sine", 0.12, -300);
    },
    boom: () => {
      noise(0.32, 0.65, 650);
      tone(70, 0.3, "sawtooth", 0.5, -45);
    },
    slip: () => {
      tone(700, 0.12, "sine", 0.28, 600);
      setTimeout(() => tone(1200, 0.18, "sine", 0.28, -900), 100);
    },
    bell: () => {
      tone(880, 0.35, "triangle", 0.35);
      tone(1760, 0.25, "sine", 0.2);
    },
    bikeBell: () => {
      tone(2400, 0.08, "triangle", 0.38);
      setTimeout(() => tone(2400, 0.14, "triangle", 0.38), 105);
    },
    land: () => noise(0.06, 0.22, 500),
    scream: () => {
      tone(680, 0.16, "sawtooth", 0.22, 260);
      setTimeout(() => tone(940, 0.22, "sawtooth", 0.2, -520), 130);
    },
    empty: () => {
      tone(150, 0.07, "square", 0.18);
      setTimeout(() => tone(115, 0.09, "square", 0.18), 65);
    },
    coin: () => {
      tone(988, 0.08, "square", 0.28);
      setTimeout(() => tone(1319, 0.22, "square", 0.28), 75);
    },
    back: () => {
      tone(520, 0.06, "square", 0.18);
      setTimeout(() => tone(340, 0.09, "square", 0.18), 50);
    },
    laugh: () => {
      [520, 640, 520, 680].forEach((n, i) => setTimeout(() => tone(n, 0.07, "square", 0.2), i * 65));
    },
  };

  // Secuenciador musical estilo ConchetuFight (152 BPM pelea / 112 BPM menú / 170 BPM jefe)
  const SONGS = {
    fight: {
      bpm: 152,
      prog: [
        { b: 45, c: [57, 60, 64] },
        { b: 41, c: [53, 57, 60] },
        { b: 43, c: [55, 59, 62] },
        { b: 40, c: [52, 56, 59] },
        { b: 45, c: [57, 60, 64] },
        { b: 48, c: [60, 64, 67] },
        { b: 50, c: [62, 65, 69] },
        { b: 40, c: [52, 56, 62] },
      ],
      mel: [
        [69, 0, 72, 0, 76, 0, 72, 76, 79, 0, 76, 0, 72, 0, 69, 0],
        [65, 0, 69, 0, 72, 0, 76, 0, 74, 0, 72, 69, 65, 0, 0, 0],
        [67, 0, 71, 0, 74, 0, 79, 0, 77, 76, 74, 0, 71, 0, 67, 0],
        [64, 0, 68, 0, 71, 0, 76, 0, 74, 71, 68, 0, 64, 0, 0, 0],
        [81, 0, 79, 76, 81, 0, 84, 0, 81, 79, 76, 0, 72, 0, 69, 0],
        [72, 0, 76, 0, 79, 0, 84, 0, 83, 79, 76, 0, 72, 0, 0, 0],
        [74, 0, 77, 0, 81, 0, 86, 0, 84, 81, 77, 0, 74, 0, 71, 0],
        [76, 0, 0, 76, 80, 0, 83, 0, 88, 0, 83, 80, 76, 0, 0, 0],
      ],
      drums: true,
      arp: true,
    },
    menu: {
      bpm: 112,
      prog: [
        { b: 45, c: [57, 60, 64] },
        { b: 48, c: [60, 64, 67] },
        { b: 41, c: [53, 57, 60] },
        { b: 40, c: [52, 56, 59] },
      ],
      mel: [
        [69, 0, 0, 72, 0, 0, 76, 0, 72, 0, 69, 0, 0, 0, 0, 0],
        [72, 0, 0, 76, 0, 0, 79, 0, 76, 0, 72, 0, 0, 0, 0, 0],
        [65, 0, 0, 69, 0, 0, 72, 0, 69, 0, 65, 0, 64, 0, 0, 0],
        [64, 0, 68, 0, 71, 0, 76, 0, 71, 0, 68, 0, 64, 0, 0, 0],
      ],
      drums: false,
      arp: true,
    },
  };
  SONGS.boss = Object.assign({}, SONGS.fight, { bpm: 170 });

  const mtof = (m) => (Number.isFinite(m) ? 440 * Math.pow(2, (m - 69) / 12) : NaN);
  function mNote(f, t, d, type, v, vib) {
    if (!actx || actx.state !== "running" || muted || !musicGain) return;
    if (!Number.isFinite(f) || f <= 0 || !Number.isFinite(t) || !Number.isFinite(d) || d <= 0 || !Number.isFinite(v) || v <= 0) return;
    try {
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (vib && d > 0.2) {
        const l = actx.createOscillator();
        const lg = actx.createGain();
        l.frequency.value = 6;
        lg.gain.value = f * 0.012;
        l.connect(lg);
        lg.connect(o.frequency);
        l.start(t + 0.08);
        l.stop(t + d + 0.04);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(v, t + 0.008);
      g.gain.setValueAtTime(Math.max(0.001, v * 0.8), t + Math.max(0.01, d - 0.04));
      g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.05);
      o.connect(g);
      g.connect(musicGain);
      o.start(t);
      o.stop(t + d + 0.08);
    } catch (_) {}
  }
  function mDrum(kind, t) {
    if (!actx || actx.state !== "running" || muted || !musicGain) return;
    if (!Number.isFinite(t)) return;
    try {
      if (kind === "kick") {
        const o = actx.createOscillator();
        const g = actx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(145, t);
        o.frequency.exponentialRampToValueAtTime(34, t + 0.11);
        g.gain.setValueAtTime(0.65, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
        o.connect(g);
        g.connect(musicGain);
        o.start(t);
        o.stop(t + 0.14);
      } else if (kind === "snare") {
        noise(0.09, 0.18, 2200, t, musicGain);
      } else if (kind === "hat") {
        noise(0.03, 0.07, 6500, t, musicGain);
      }
    } catch (_) {}
  }
  function musicTick() {
    if (!actx || actx.state !== "running" || muted || !music.song || document.hidden) return;
    const S = SONGS[music.song];
    if (!S) return;
    const stepDur = 60 / S.bpm / 4;
    if (!Number.isFinite(music.next) || music.next < actx.currentTime - 0.25 || music.next > actx.currentTime + 2.0) {
      music.next = actx.currentTime + 0.04;
    }
    let steps = 0;
    while (music.next < actx.currentTime + 0.12 && steps < 6) {
      const t = music.next;
      const st = music.step % 16;
      const bar = Math.floor(music.step / 16) % S.prog.length;
      const ch = S.prog[bar];
      const n = S.mel[bar][st];
      if (n) mNote(mtof(n), t, stepDur * 1.7, music.song === "boss" ? "sawtooth" : "square", 0.18, true);
      if (st % 2 === 0) mNote(mtof(ch.b + (st % 4 === 2 ? 12 : 0)), t, stepDur * 1.5, "triangle", 0.24, false);
      if (S.arp) mNote(mtof(ch.c[st % 3] + 12), t, stepDur * 0.85, "square", 0.06, false);
      if (S.drums) {
        if (st % 4 === 0) mDrum("kick", t);
        if (st % 4 === 2) mDrum("snare", t);
        if (st % 2 === 1) mDrum("hat", t);
      }
      music.step++;
      music.next += stepDur;
      steps++;
    }
  }
  // Setlist oficial de música MP3 (Inicio, Menú y Escenarios · homologado a -14 LUFS)
  const BGM_VOLUME = 0.22;
  const BGM_DUCK_FACTOR = 0.42;
  const CREDITS_VOLUME = 0.35;
  const BGM_TRACKS = {
    title: { src: "assets/audio/title_intro.mp3", vol: BGM_VOLUME },
    menu: { src: "assets/audio/menu.mp3", vol: BGM_VOLUME },
    stage_liquidos: { src: "assets/audio/stage_liquidos.mp3", vol: BGM_VOLUME },
    stage_peragallo: { src: "assets/audio/stage_peragallo.mp3", vol: BGM_VOLUME },
    stage_gimnasio_sje: { src: "assets/audio/stage_gimnasio_sje.mp3", vol: BGM_VOLUME },
    stage_intendencia: { src: "assets/audio/stage_intendencia.mp3", vol: BGM_VOLUME },
    stage_sanjuan: { src: "assets/audio/stage_sanjuan.mp3", vol: BGM_VOLUME },
    stage_manquehue: { src: "assets/audio/stage_manquehue.mp3", vol: BGM_VOLUME },
  };
  const bgmAudioCache = {};
  let bgmTrackName = null;
  let bgmActiveAudio = null;
  let bgmNeedsGesture = false;
  let bgmDucked = false;

  function bgmTargetVolume(name = bgmTrackName) {
    const base = (name && BGM_TRACKS[name] ? BGM_TRACKS[name].vol : BGM_VOLUME);
    return bgmDucked ? base * BGM_DUCK_FACTOR : base;
  }

  function setBgmDuck(active) {
    bgmDucked = !!active;
    if (bgmActiveAudio) {
      bgmActiveAudio.volume = bgmTargetVolume();
    }
  }

  function getBgmAudio(name) {
    const spec = BGM_TRACKS[name];
    if (!spec || typeof Audio === "undefined") return null;
    if (!bgmAudioCache[name]) {
      const a = new Audio();
      a.src = spec.src;
      a.preload = "metadata";
      a.loop = true;
      a.volume = spec.vol;
      bgmAudioCache[name] = a;
    }
    return bgmAudioCache[name];
  }

  function stopBgmAudio() {
    bgmNeedsGesture = false;
    bgmTrackName = null;
    if (!bgmActiveAudio) return;
    try {
      bgmActiveAudio.pause();
      bgmActiveAudio.currentTime = 0;
    } catch (_) {}
    bgmActiveAudio = null;
  }

  // Mientras corre el video de opening (index.html) la música espera a que termine
  const openingActive = () => !!window.NIMBUS_OPENING_ACTIVE;
  window.addEventListener("nimbus:opening-done", () => ensureBgmPlaying());

  function ensureBgmPlaying() {
    if (!bgmActiveAudio || muted || document.hidden || game.scene === "credits") return;
    if (openingActive()) return;
    bgmActiveAudio.muted = false;
    if (bgmActiveAudio.paused) {
      const pr = bgmActiveAudio.play();
      if (pr && typeof pr.then === "function") {
        pr.then(() => {
          bgmNeedsGesture = false;
        }).catch(() => {
          bgmNeedsGesture = true;
        });
      }
    } else {
      bgmNeedsGesture = false;
    }
  }

  function setMusic(name) {
    if (!name) {
      stopBgmAudio();
      music.song = null;
      return;
    }
    if (BGM_TRACKS[name]) {
      music.song = null;
      if (bgmTrackName === name && bgmActiveAudio) {
        ensureBgmPlaying();
        return;
      }
      stopBgmAudio();
      const a = getBgmAudio(name);
      if (a) {
        bgmTrackName = name;
        bgmActiveAudio = a;
        a.muted = muted;
        a.volume = bgmTargetVolume(name);
        try {
          a.currentTime = 0;
        } catch (_) {}
        if (!muted && !document.hidden && !openingActive()) {
          const pr = a.play();
          if (pr && typeof pr.then === "function") {
            pr.then(() => {
              bgmNeedsGesture = false;
            }).catch(() => {
              bgmNeedsGesture = true;
            });
          }
        }
      }
      return;
    }
    stopBgmAudio();
    if (music.song === name) return;
    music.song = name;
    if (actx) {
      music.step = 0;
      music.next = actx.currentTime + 0.05;
    }
    if (!music.timer) music.timer = setInterval(musicTick, 40);
  }
  const startMusic = setMusic;

  // Música de Créditos (MP3 / OGG subido por el usuario · ~115.38 BPM)
  let creditsAudio = null;
  let creditsAudioNeedsGesture = false;
  function getCreditsAudio() {
    if (creditsAudio || typeof Audio === "undefined") return creditsAudio;
    const a = new Audio();
    const canMp3 = typeof a.canPlayType === "function" && a.canPlayType("audio/mpeg") !== "";
    a.src = canMp3 ? "assets/audio/credits_walk.mp3" : "assets/audio/credits_walk.ogg";
    a.preload = "auto";
    a.loop = true;
    a.volume = CREDITS_VOLUME;
    creditsAudio = a;
    return creditsAudio;
  }
  function startCreditsAudio() {
    const a = getCreditsAudio();
    if (!a) return;
    creditsAudioNeedsGesture = false;
    a.muted = muted;
    try {
      a.currentTime = 0;
    } catch (_) {}
    const pr = a.play();
    if (pr && typeof pr.catch === "function") {
      pr.catch(() => {
        creditsAudioNeedsGesture = true;
      });
    }
  }
  function stopCreditsAudio() {
    creditsAudioNeedsGesture = false;
    if (!creditsAudio) return;
    try {
      creditsAudio.pause();
      creditsAudio.currentTime = 0;
    } catch (_) {}
  }
  function ensureCreditsAudioPlaying() {
    if (game.scene !== "credits" || muted) return;
    const a = getCreditsAudio();
    if (!a) return;
    a.muted = false;
    if (a.paused) {
      const pr = a.play();
      if (pr && typeof pr.then === "function") {
        pr.then(() => {
          creditsAudioNeedsGesture = false;
        }).catch(() => {
          creditsAudioNeedsGesture = true;
        });
      }
    } else {
      creditsAudioNeedsGesture = false;
    }
  }

  // Cueca 8-bit para humillaciones
  const CUECA = [74, 79, 83, 79, 81, 78, 74, 71, 76, 79, 83, 86, 83, 79, 76, 74];
  function cuecaStep(t, prev, endT) {
    if (!actx || actx.state !== "running" || muted) return;
    let idx = 0;
    if (typeof prev === "number") {
      const limit = typeof endT === "number" ? endT : 2.6;
      if (!Number.isFinite(t) || !Number.isFinite(prev) || t >= limit) return;
      const curStep = Math.floor(t * 6);
      const prevStep = Math.floor(prev * 6);
      if (curStep === prevStep && prev > 0) return;
      idx = Math.max(0, curStep);
    } else {
      if (!Number.isFinite(t)) return;
      idx = Math.max(0, Math.floor(t));
    }
    const n = CUECA[idx % CUECA.length];
    if (!Number.isFinite(n)) return;
    tone(mtof(n), 0.22, "triangle", 0.32);
    if (idx % 2 === 0) tone(mtof(n - 12), 0.2, "square", 0.1);
    noise(0.05, 0.22, 1800);
  }

  // Sistema de Voces IA Multi-Jugador (N voces diferenciadas) + Director de Prioridades e Interrupciones
  const VOICE_PRIO = { AMBIENT: 1, ACTION: 2, IMPACT: 3, CLIMAX: 4, CRITICAL: 5 };
  const voicePools = { male: [], maleStrict: false, female: [], frMale: [], allEs: [], loaded: false };

  function refreshVoicePools() {
    if (!("speechSynthesis" in window) || !window.speechSynthesis.getVoices) return;
    const voices = window.speechSynthesis.getVoices() || [];
    if (!voices.length) return;
    const esVoices = voices.filter((v) => /^es/i.test(v.lang || ""));
    const frVoices = voices.filter((v) => /^fr/i.test(v.lang || ""));
    const femRe = /sabina|helena|laura|paulina|monica|mónica|paloma|camila|sofia|sofía|valentina|maria|maría|elena|lucia|lucía|conchita|penelope|penélope|mia|dalia|salome|salomé|catalina|ximena|andrea|abril|elvira|estrella|irene|lia|triana|vera|beatriz|tania|paola|ramona|ylenia|carmen|esperanza|google español|female|mujer/i;
    const maleRe = /pablo|raul|raúl|jorge|diego|carlos|enrique|miguel|alvaro|álvaro|tomas|tomás|alonso|lorenzo|emilio|sebastian|sebastián|ernesto|gerardo|gonzalo|dario|darío|ramon|ramón|rodrigo|mateo|lucas|javier|sergio|antonio|juan|pedro|luis|andres|andrés|fernando|ricardo|rafael|santiago|nicolas|nicolás|alejandro|marcelo|arturo|arnau|nil|saul|saúl|male|hombre/i;
    const frMaleRe = /paul|henri|alain|claude|remy|rémy|antoine|thomas|nicolas|yves|guillaume|male|homme/i;

    const scoreEs = (v) => (/es-cl/i.test(v.lang) ? 0 : /es-ar|es-mx|es-419/i.test(v.lang) ? 1 : /es-us/i.test(v.lang) ? 2 : 3);
    esVoices.sort((a, b) => scoreEs(a) - scoreEs(b));

    const fem = esVoices.filter((v) => femRe.test(v.name || ""));
    const maleExplicit = esVoices.filter((v) => maleRe.test(v.name || "") && !femRe.test(v.name || ""));
    voicePools.allEs = esVoices;
    voicePools.female = fem.length ? fem : esVoices.slice();
    // SOLO voces masculinas confirmadas para los varones (nunca mezclar voces femeninas ni Google español femenino)
    voicePools.maleStrict = maleExplicit.length > 0;
    voicePools.male = maleExplicit.length ? maleExplicit : esVoices.slice();
    voicePools.frMale = frVoices.filter((v) => frMaleRe.test(v.name || ""));
    voicePools.loaded = true;
    // Reasignar si ya hay luchadores cargados en partida
    if (typeof game !== "undefined" && game.fighters && game.fighters.length) {
      assignMatchVoices(game.fighters);
    }
  }
  if ("speechSynthesis" in window) {
    refreshVoicePools();
    try {
      window.speechSynthesis.onvoiceschanged = refreshVoicePools;
    } catch (_) {}
  }

  function pickSpanishVoice(female = false, slotIdx = 0, langHint = null) {
    if (!("speechSynthesis" in window)) return null;
    if (!voicePools.loaded) refreshVoicePools();
    if (!female && langHint && /^fr/i.test(langHint) && voicePools.frMale.length) {
      return voicePools.frMale[slotIdx % voicePools.frMale.length];
    }
    const pool = female ? voicePools.female : voicePools.male;
    if (!pool.length) return voicePools.allEs[0] || null;
    return pool[Math.abs(slotIdx) % pool.length];
  }

  // Asigna voces IA diferenciadas: SOLO Javi usa voz femenina; todos los varones usan voces masculinas con variaciones claras
  function assignMatchVoices(fighters) {
    if (!fighters || !fighters.length) return;
    if (!voicePools.loaded) refreshVoicePools();
    const males = fighters.filter((f) => f && !f.def?.voiceFemale);
    const females = fighters.filter((f) => f && !!f.def?.voiceFemale);
    const usedPitches = [];

    const assignGroup = (group, isFem) => {
      const n = group.length;
      const pool = isFem ? voicePools.female : voicePools.male;
      // Si el SO no trae ninguna voz masculina instalada, forzamos pitch bien grave (0.54-0.78) para que nunca suene femenino
      const hasMaleVoices = voicePools.maleStrict;
      const spreadRange = isFem
        ? [1.30, 1.54]
        : hasMaleVoices
          ? (n <= 2 ? [0.74, 1.02] : [0.64, 1.04])
          : (n <= 2 ? [0.56, 0.76] : [0.52, 0.78]);
      const rateSteps = [-0.08, 0.05, -0.03, 0.09, -0.10, 0.06];
      const blipSteps = isFem ? [320, 360, 290] : [145, 190, 165, 225, 130, 205];

      group.forEach((f, idx) => {
        const vp = f.def?.voiceProfile || {};
        const voice = pool.length ? pool[idx % pool.length] : null;
        const slotFrac = n <= 1 ? 0.5 : idx / (n - 1);
        const slotPitch = spreadRange[0] + slotFrac * (spreadRange[1] - spreadRange[0]);
        const minP = spreadRange[0], maxP = spreadRange[1];
        const clampedBase = vp.basePitch ? clamp(vp.basePitch, minP, maxP) : slotPitch;
        let pitch = n <= 1 ? clampedBase : (clampedBase * 0.35 + slotPitch * 0.65);

        // Separación garantizada entre varones para distinguir siempre quién habla (1v1 o Free For All)
        const minGap = n <= 2 ? 0.14 : 0.10;
        for (let guard = 0; guard < 10; guard++) {
          if (!usedPitches.some((p) => Math.abs(p - pitch) < minGap)) break;
          pitch = minP + ((pitch - minP + minGap + 0.03) % Math.max(0.15, maxP - minP));
        }
        pitch = clamp(pitch, minP, maxP);
        usedPitches.push(pitch);

        const rate = clamp((vp.baseRate || 1.0) + (n > 1 ? rateSteps[idx % rateSteps.length] : 0), 0.86, 1.12);
        const blipFreq = blipSteps[idx % blipSteps.length];
        f.voiceAssign = { voice, pitch, rate, blipFreq, female: isFem, slotIdx: idx };
      });
    };

    assignGroup(males, false);
    assignGroup(females, true);
  }

  const voiceAudioCache = new Map();

  const VoiceDirector = {
    current: null,
    currentAudio: null,
    pending: null,
    timer: null,
    cooldowns: new WeakMap(),

    isSpeaking(speaker = null) {
      if (!this.current) return false;
      return speaker ? this.current.speaker === speaker : true;
    },

    checkCooldown(speaker, category, cdSec) {
      if (!speaker || !category || !cdSec) return true;
      let map = this.cooldowns.get(speaker);
      if (!map) {
        map = {};
        this.cooldowns.set(speaker, map);
      }
      const now = performance.now() * 0.001;
      if (map[category] && now - map[category] < cdSec) return false;
      map[category] = now;
      return true;
    },

    cancelCurrent(clearPending = false) {
      clearTimeout(this.timer);
      this.timer = null;
      const prev = this.current;
      this.current = null;
      if (this.currentAudio) {
        try {
          this.currentAudio.onended = null;
          this.currentAudio.onerror = null;
          this.currentAudio.pause();
          this.currentAudio.currentTime = 0;
        } catch (_) {}
        this.currentAudio = null;
      }
      if (clearPending) this.pending = null;
      try {
        if ("speechSynthesis" in window && window.speechSynthesis.cancel) {
          window.speechSynthesis.cancel();
        }
      } catch (_) {}
      if (prev && typeof prev.onDone === "function") {
        try { prev.onDone(true); } catch (_) {}
      }
      setBgmDuck(false);
    },

    // Si victim estaba hablando y attacker le cancela el golpe/acción, corta inmediatamente a victim
    interruptSpeaker(victim, attacker = null) {
      if (!victim || !this.current) return false;
      if (this.current.speaker === victim && this.current.prio < VOICE_PRIO.CRITICAL) {
        this.cancelCurrent(false);
        return true;
      }
      return false;
    },

    playTTSFallback(entry) {
      if (this.current !== entry) return;
      if (!("speechSynthesis" in window)) {
        const estMs = Math.max(1000, Math.min(3200, entry.clean.length * 55 + 500));
        this.timer = setTimeout(() => this.finishEntry(entry), estMs);
        return;
      }
      try {
        const u = new SpeechSynthesisUtterance(entry.clean);
        const chosen = entry.voice || pickSpanishVoice(!!entry.female, entry.slotIdx || 0, entry.lang || null);
        if (chosen) u.voice = chosen;
        u.lang = entry.lang || (chosen && chosen.lang) || "es-CL";
        u.pitch = entry.female ? Math.max(1.26, entry.pitch || 1.38) : clamp(entry.pitch || 0.86, 0.52, 1.04);
        u.rate = clamp(entry.rate || 1.04, 0.85, 1.15);
        u.volume = 1.0;
        u.onend = () => this.finishEntry(entry);
        u.onerror = () => this.finishEntry(entry);
        const estMs = Math.max(1800, Math.min(8500, entry.clean.length * 95 + 1200));
        this.timer = setTimeout(() => this.finishEntry(entry), estMs);
        window.speechSynthesis.speak(u);
      } catch (_) {
        this.finishEntry(entry);
      }
    },

    playNow(entry) {
      if (muted || !entry || (!entry.clean && !entry.audioUrl)) {
        if (entry && typeof entry.onDone === "function") entry.onDone(false);
        return;
      }
      this.current = entry;
      clearTimeout(this.timer);
      setBgmDuck(true);

      // 1. Prioridad: clips MP3 con 10 voces masculinas neurales distintas + 1 femenina chilena SOLO para Javi
      if (entry.audioUrl) {
        try {
          let a = voiceAudioCache.get(entry.audioUrl);
          if (!a) {
            a = new Audio(entry.audioUrl);
            a.preload = "auto";
            voiceAudioCache.set(entry.audioUrl, a);
          }
          a.currentTime = 0;
          a.volume = 1.0;
          this.currentAudio = a;
          a.onended = () => {
            if (this.currentAudio === a) this.currentAudio = null;
            this.finishEntry(entry);
          };
          a.onerror = () => {
            if (this.currentAudio === a) this.currentAudio = null;
            this.playTTSFallback(entry);
          };
          this.timer = setTimeout(() => this.finishEntry(entry), 8500);
          const p = a.play();
          if (p && typeof p.catch === "function") {
            p.catch(() => {
              if (this.currentAudio === a) this.currentAudio = null;
              this.playTTSFallback(entry);
            });
          }
          return;
        } catch (_) {
          this.currentAudio = null;
        }
      }

      // 2. Fallback TTS para luchadores custom o frases sin MP3
      this.playTTSFallback(entry);
    },

    finishEntry(entry) {
      if (this.current !== entry) return;
      clearTimeout(this.timer);
      this.timer = null;
      this.current = null;
      if (typeof entry.onDone === "function") {
        try { entry.onDone(false); } catch (_) {}
      }
      if (this.pending) {
        const next = this.pending;
        this.pending = null;
        setTimeout(() => {
          if (!this.current) this.playNow(next);
        }, 70);
      } else {
        setBgmDuck(false);
      }
    },

    request(entry) {
      if (muted || !entry || !entry.clean) return 0.8;
      const prio = entry.prio ?? VOICE_PRIO.ACTION;
      entry.prio = prio;

      if (entry.category && entry.cd && !this.checkCooldown(entry.speaker, entry.category, entry.cd)) {
        return 0.6;
      }

      if (!this.current) {
        this.playNow(entry);
      } else if (entry.forceInterrupt || prio > this.current.prio) {
        // Prioridad superior o interrupción por contragolpe: corta la línea anterior y gana esta
        this.cancelCurrent(prio >= VOICE_PRIO.CRITICAL);
        this.playNow(entry);
      } else if (prio >= VOICE_PRIO.CLIMAX) {
        // Solo eventos Clímax/Críticos pueden esperar en el único slot pendiente
        if (!this.pending || prio >= this.pending.prio) {
          this.pending = entry;
        }
      }
      // Si prio <= actual y < CLIMAX: no interrumpe ni encola audio obsoleto
      return Math.max(1.2, Math.min(3.2, entry.clean.length * 0.055));
    },
  };

  function clearSpeech() {
    VoiceDirector.cancelCurrent(true);
  }

  function speakText(txt, pitch = 1.0, rate = 1.05, priority = false, female = false, extra = null) {
    if (muted) return 1.2;
    const clean = String(txt || "")
      .replace(/[{#@%✦🐦🚲⚡🚬☕🥋🛌🥩🎮💸💍🤫🦘🧢😎🍔✌️🔥🩸🥤🕶️📐❄️🐧📺💋🎙️📸🍺📰🍻🎪🥐🐌✨🇫🇷🥃💨💼💵🛴✒️🚐💕😁🦷]/g, "")
      .trim();
    if (!clean) return 0.8;
    const prio = extra?.prio ?? (priority ? VOICE_PRIO.CLIMAX : VOICE_PRIO.ACTION);
    return VoiceDirector.request({
      speaker: extra?.speaker || null,
      clean,
      pitch,
      rate,
      female,
      voice: extra?.voice || null,
      lang: extra?.lang || null,
      blipFreq: extra?.blipFreq || null,
      slotIdx: extra?.slotIdx || 0,
      prio,
      audioUrl: extra?.audioUrl || null,
      category: extra?.category || null,
      cd: extra?.cd || 0,
      forceInterrupt: !!extra?.forceInterrupt,
      onDone: extra?.onDone || null,
    });
  }
  function announce(kind) {
    const MAP = {
      ann_title: "¡NIMBUS FIGHT! ¡LA MOCHA DE LOS CABROS!",
      ann_elige: "¡ELIGE A TU CABRO PA' LA MOCHA!",
      ann_r1: "ROUND UNO... ¡PONTE VÍO!",
      ann_r2: "ROUND DOS... ¡NO TE ACHUNCHES!",
      ann_rfinal: "¡ROUND FINAL! ¡A TODO O NADA!",
      ann_rf: "¡ROUND FINAL! ¡A TODO O NADA!",
      ann_pelea: "¡PELEA CONCHETUMADRE!",
      ann_peleen: "¡PELEA CONCHETUMADRE!",
      ann_ko: "¡K.O.! ¡SE LE APAGÓ LA TELE!",
      ann_perfecto: "¡VICTORIA PERFECTA! ¡LOS DEJASTE PAL LOLY!",
      ann_acaba_el: "¡ACÁBALO WN! ¡HAZLO PEBRE!",
      ann_acabaconel: "¡ACÁBALO WN! ¡HAZLO PEBRE!",
      ann_humillacion: "¡MANSO BULLYING! ¡NO TE PARAI MÁS!",
      ann_pebre: "¡QUEDÓ HECHO PEBRE!",
      ann_breaker: "¡COMBO BREAKER! ¡NO VALE PICARSE!",
      ann_furia: "¡SE PICÓ! ¡SE PICÓ!",
      ann_mareado: "¡ESTÁ CURAO O QUÉ!",
      ann_retador: "¡LLEGÓ OTRO CABRO AL CARRETE!",
    };
    const AUDIO_MAP = {
      ann_pelea: "assets/voices/announcer/pelea.mp3?v=el2",
      ann_peleen: "assets/voices/announcer/pelea.mp3?v=el2",
      ann_ko: "assets/voices/announcer/ko.mp3?v=el2",
      ann_acaba_el: "assets/voices/announcer/acabalo.mp3?v=el2",
      ann_acabaconel: "assets/voices/announcer/acabalo.mp3?v=el2",
    };
    if (MAP[kind]) {
      const audioUrl = AUDIO_MAP[kind] || null;
      speakText(MAP[kind], 0.82, 1.1, !!audioUrl, false, audioUrl ? { audioUrl, prio: VOICE_PRIO.CLIMAX } : null);
    }
  }

  /* ---------------- Utilidades matemáticas y de dibujo ---------------- */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
  const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const IMG = {};
  const SCALED = new Map();
  const TINTED = new Map();
  const MAX_SCALED_CACHE = 240;
  const MAX_TINTED_CACHE = 120;
  const MAX_SKINNED_CACHE = 120;

  function isDrawable(im) {
    if (!im) return false;
    if (typeof HTMLImageElement !== "undefined" && im instanceof HTMLImageElement) {
      return im.complete && im.naturalWidth > 0 && im.naturalHeight > 0;
    }
    return Number.isFinite(im.width) && Number.isFinite(im.height) && im.width > 0 && im.height > 0;
  }

  function cacheGet(map, key) {
    if (!map.has(key)) return null;
    const val = map.get(key);
    map.delete(key);
    map.set(key, val);
    return val;
  }

  function cacheSet(map, key, c, maxSize) {
    if (map.has(key)) map.delete(key);
    while (map.size >= maxSize) {
      const oldestKey = map.keys().next().value;
      const old = map.get(oldestKey);
      map.delete(oldestKey);
      if (old && typeof HTMLCanvasElement !== "undefined" && old instanceof HTMLCanvasElement) {
        old.width = 0;
        old.height = 0;
      }
    }
    map.set(key, c);
  }

  // Retrato 8-bit oficial de Luis Luis (#49) para carga instantánea
  const refPhotoLuis = new Image();
  refPhotoLuis._id = "ref-luisluis";
  refPhotoLuis.src = "assets/fighters/luisluis/luisluis-portrait.png";
  IMG["ref-luisluis"] = refPhotoLuis;

  function scaled(im, w, h) {
    if (!isDrawable(im) || !Number.isFinite(w) || !Number.isFinite(h)) return null;
    w = clamp(Math.round(w), 1, 2048);
    h = clamp(Math.round(h), 1, 2048);
    const key = (im._id || im.src || "c") + "|" + w + "x" + h;
    let c = cacheGet(SCALED, key);
    if (!c) {
      try {
        c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c._id = key;
        const cx = c.getContext("2d");
        if (!cx) return im;
        cx.imageSmoothingEnabled = false;
        cx.drawImage(im, 0, 0, w, h);
        cacheSet(SCALED, key, c, MAX_SCALED_CACHE);
      } catch (_) {
        return im;
      }
    }
    return c;
  }

  function tinted(im, col) {
    if (!isDrawable(im)) return null;
    const iw = clamp(Math.round(im.naturalWidth || im.width), 1, 2048);
    const ih = clamp(Math.round(im.naturalHeight || im.height), 1, 2048);
    const key = (im._id || im.src || "c") + "|tint|" + col + "|" + iw + "x" + ih;
    let c = cacheGet(TINTED, key);
    if (!c) {
      try {
        c = document.createElement("canvas");
        c.width = iw;
        c.height = ih;
        c._id = key;
        const cx = c.getContext("2d");
        if (!cx) return im;
        cx.drawImage(im, 0, 0, iw, ih);
        cx.globalCompositeOperation = "source-atop";
        cx.fillStyle = col;
        cx.fillRect(0, 0, c.width, c.height);
        cacheSet(TINTED, key, c, MAX_TINTED_CACHE);
      } catch (_) {
        return im;
      }
    }
    return c;
  }

  const SKINS = [
    { name: "ORIGINAL", h: 0 },
    { name: "MAILLOT ORO", h: 45 },
    { name: "NOCTURNO", h: 205 },
    { name: "SPRINT VERDE", h: 110 },
    { name: "GIRO ROSA", h: 300 },
  ];
  const SKIN_NAMES = SKINS.map((s) => s.name);
  const SKIN_FILTERS = SKINS;
  const SKINNED = new Map();
  function getSkinName(def, k) {
    const idx = (k || 0) % SKINS.length;
    if (def && def.altSkinKey && idx === def.altSkinIdx) return def.altSkinName || "CLÁSICO";
    return SKIN_NAMES[idx];
  }
  function skinned(c, k) {
    if (!isDrawable(c)) return null;
    if (!k) return c;
    const cw = clamp(Math.round(c.naturalWidth || c.width), 1, 2048);
    const ch = clamp(Math.round(c.naturalHeight || c.height), 1, 2048);
    const key = (c._id || c.src || "c") + "|skin|" + k + "|" + cw + "x" + ch;
    const cached = cacheGet(SKINNED, key);
    if (cached) return cached;
    try {
      const out = document.createElement("canvas");
      out.width = cw;
      out.height = ch;
      out._id = key;
      const oc = out.getContext("2d");
      if (!oc) return c;
      oc.filter = `hue-rotate(${SKINS[k % SKINS.length].h}deg)`;
      oc.drawImage(c, 0, 0, cw, ch);
      oc.filter = "none";
      cacheSet(SKINNED, key, out, MAX_SKINNED_CACHE);
      return out;
    } catch (_) {
      return c;
    }
  }

  /* ---------------- Generador de Sprites Arcade de Alta Definición + Bicicleta Gravel #49 ---------------- */
  let spriteIdSeq = 1;
  function makeCanvas(w, h, fn) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    c._id = "spr_" + spriteIdSeq++;
    const g = c.getContext("2d");
    g.imageSmoothingEnabled = false;
    fn(g, w, h);
    return c;
  }

  // Dibuja la Bicicleta Gravel Bikepacking Giant de Luis Luis #49 (con bolsos de manillar, marco, tubo superior y sillín)
  function drawGravelBike(g, cx, cy, scale = 1, wheelRot = 0, flame = false) {
    g.save();
    g.translate(cx, cy);
    g.scale(scale, scale);
    const ink = "#17143a";
    // Ruedas gravel con neumáticos anchos y rayos
    for (const wx of [-78, 78]) {
      g.save();
      g.translate(wx, -44);
      g.rotate(wheelRot);
      // Neumático gravel con calugas
      g.lineWidth = 11;
      g.strokeStyle = ink;
      g.beginPath();
      g.arc(0, 0, 40, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 6;
      g.strokeStyle = "#2b2a38";
      g.beginPath();
      g.arc(0, 0, 39, 0, Math.PI * 2);
      g.stroke();
      // Disco de freno
      g.fillStyle = "#b8c4d8";
      g.beginPath();
      g.arc(0, 0, 12, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = ink;
      g.lineWidth = 2;
      g.stroke();
      // Rayos
      g.strokeStyle = "#d8e0ef";
      g.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        g.beginPath();
        g.moveTo(Math.cos(a) * -36, Math.sin(a) * -36);
        g.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
        g.stroke();
      }
      g.restore();
    }
    // Cuadro Giant Gravel negro mate con detalles blancos
    g.lineCap = "round";
    g.lineJoin = "round";
    const drawFrame = (lw, col) => {
      g.lineWidth = lw;
      g.strokeStyle = col;
      g.beginPath();
      // Triángulo trasero
      g.moveTo(-78, -44);
      g.lineTo(-10, -44);
      g.lineTo(-32, -102);
      g.closePath();
      // Triángulo principal
      g.moveTo(-10, -44);
      g.lineTo(54, -98);
      g.lineTo(-32, -102);
      // Horquilla delantera
      g.moveTo(54, -98);
      g.lineTo(78, -44);
      // Tubo de asiento
      g.moveTo(-32, -102);
      g.lineTo(-40, -124);
      g.stroke();
    };
    drawFrame(14, ink);
    drawFrame(8, "#262836");

    // Bolso de marco (Frame bag bikepacking negro/gris)
    g.fillStyle = "#191b26";
    g.strokeStyle = ink;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-26, -96);
    g.lineTo(44, -94);
    g.lineTo(12, -56);
    g.lineTo(-12, -56);
    g.closePath();
    g.fill();
    g.stroke();

    // Bolso de tubo superior (Top-tube bag)
    g.fillStyle = "#2d3142";
    g.fillRect(10, -114, 34, 15);
    g.strokeRect(10, -114, 34, 15);

    // Bolso de sillín trasero grande (Saddle pack bikepacking)
    g.save();
    g.translate(-44, -124);
    g.rotate(-0.22);
    g.fillStyle = "#1f2230";
    g.fillRect(-42, -14, 42, 24);
    g.strokeRect(-42, -14, 42, 24);
    g.fillStyle = "#ff3b4e";
    g.fillRect(-44, -6, 6, 10); // luz trasera roja
    g.restore();

    // Sillín
    g.fillStyle = "#111";
    g.fillRect(-50, -130, 28, 7);

    // Manillar Drop-bar + Bolso delantero de manillar + Número 49
    g.strokeStyle = ink;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(50, -98);
    g.lineTo(58, -122);
    g.lineTo(74, -122);
    g.arc(74, -110, 12, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    // Rollo delantero bikepacking
    g.fillStyle = "#232738";
    g.fillRect(54, -118, 26, 24);
    g.strokeRect(54, -118, 26, 24);
    // Bidón azul
    g.fillStyle = "#39c6ff";
    g.fillRect(-2, -76, 12, 22);

    if (flame) {
      g.fillStyle = "rgba(255,106,42,0.85)";
      for (let i = 0; i < 5; i++) {
        g.fillRect(-130 - i * 18, -70 + (i % 2) * 16, 26, 10);
      }
    }
    g.restore();
  }

  // Genera un sprite de personaje con estilo arcade ConchetuFight (contorno grueso #17143a y detalles vibrantes)
  function createFighterSprite(cfg, pose) {
    return makeCanvas(280, 320, (g, w, h) => {
      const ink = "#17143a";
      const cx = 140,
        groundY = 304;
      g.save();
      g.translate(cx, groundY);

      if (pose === "ko") {
        g.translate(0, -18);
        g.rotate(-Math.PI / 2);
        g.translate(0, 110);
      } else if (pose === "crouch" || pose === "lowPunch" || pose === "lowKick" || pose === "sweep") {
        g.scale(1.06, 0.76);
      } else if (pose === "hurt") {
        g.rotate(-0.14);
      } else if (pose === "dizzy") {
        g.rotate(0.08);
      }

      // Si es Luis Luis en pose de intro/win/special/superPose, dibujamos su Bicicleta Gravel #49 detrás o junto a él
      if (cfg.isCyclist && (pose === "taunt" || pose === "win" || pose === "superPose")) {
        drawGravelBike(g, -18, 0, 0.92, pose === "superPose" ? 0.6 : 0, pose === "superPose");
      }

      // Piernas (Calzas de ciclismo negras o pantalón de combate)
      const stride = pose === "walk1" ? -18 : pose === "walk2" ? 18 : pose === "walk3" ? 10 : pose === "walk4" ? -10 : 0;
      const kickExt = pose === "kick" || pose === "hkick" ? 58 : pose === "lowKick" || pose === "sweep" ? 66 : 0;
      const kickY = pose === "kick" || pose === "hkick" ? -105 : -34;

      const drawLeg = (lx, ly, kx, ky, shoeCol) => {
        g.lineCap = "round";
        g.lineWidth = 28;
        g.strokeStyle = ink;
        g.beginPath();
        g.moveTo(lx, -108);
        g.lineTo(kx, ky);
        g.stroke();
        g.lineWidth = 20;
        g.strokeStyle = cfg.pantsCol || "#1e2030";
        g.beginPath();
        g.moveTo(lx, -108);
        g.lineTo(kx, ky);
        g.stroke();
        // Zapatilla
        g.fillStyle = ink;
        g.fillRect(kx - 14, ky - 10, 36, 20);
        g.fillStyle = shoeCol;
        g.fillRect(kx - 10, ky - 7, 28, 14);
      };

      // Pierna trasera
      drawLeg(-22, -108, -28 - stride, -12, cfg.shoeCol || "#26283a");
      // Pierna delantera (o patada)
      if (kickExt > 0) {
        drawLeg(20, -108, 34 + kickExt, kickY, "#ffd23b");
      } else {
        drawLeg(22, -108, 28 + stride, -12, cfg.shoeCol || "#26283a");
      }

      // Torso (Maillot de ciclismo Paris-Brest-Paris azul/blanco/rojo para Luis Luis)
      g.fillStyle = ink;
      g.fillRect(-46, -214, 92, 114);
      g.fillStyle = cfg.primaryCol || "#1e56d9";
      g.fillRect(-40, -208, 80, 102);

      if (cfg.isCyclist) {
        // Franja blanca y roja estilo maillot PBP de la foto de referencia
        g.fillStyle = "#ffffff";
        g.fillRect(-40, -184, 80, 32);
        g.fillStyle = "#e8384f";
        g.fillRect(-40, -152, 80, 16);
        //Texto PBP / 49 en el pecho
        g.fillStyle = "#17143a";
        g.font = "bold 16px 'Press Start 2P', monospace";
        g.textAlign = "center";
        g.fillText("PBP", 0, -162);
      } else {
        // Cinturón y emblema para otros luchadores
        g.fillStyle = cfg.secondaryCol || "#ffd23b";
        g.fillRect(-40, -130, 80, 16);
        g.fillRect(-16, -196, 32, 46);
      }

      // Brazo trasero
      g.lineCap = "round";
      g.lineWidth = 24;
      g.strokeStyle = ink;
      g.beginPath();
      g.moveTo(-40, -196);
      g.lineTo(-64, -142);
      g.stroke();
      g.lineWidth = 16;
      g.strokeStyle = cfg.sleeveCol || "#8b93a6";
      g.stroke();

      // Cabeza
      g.save();
      g.translate(0, -248);
      // Contorno cabeza
      g.fillStyle = ink;
      g.fillRect(-36, -34, 72, 68);
      // Piel
      g.fillStyle = cfg.skinCol || "#f1c29b";
      g.fillRect(-30, -28, 60, 56);

      // Barba tupida (para Luis Luis o según config)
      if (cfg.hasBeard) {
        g.fillStyle = "#2b211b";
        g.fillRect(-30, 0, 60, 28);
        g.fillRect(-22, -6, 44, 10);
        // Sonrisa en la barba
        g.fillStyle = "#ffffff";
        g.fillRect(-8, 6, 20, 6);
      } else {
        g.fillStyle = ink;
        g.fillRect(-10, 10, 24, 6);
      }

      // Ojos
      g.fillStyle = ink;
      if (pose === "hurt" || pose === "ko") {
        g.fillText("X X", 6, -6);
      } else {
        g.fillRect(-8, -14, 8, 9);
        g.fillRect(14, -14, 8, 9);
        g.fillStyle = "#ffffff";
        g.fillRect(-6, -12, 3, 3);
        g.fillRect(16, -12, 3, 3);
      }

      // Audífono blanco in-ear de Luis Luis
      if (cfg.isCyclist) {
        g.fillStyle = "#ffffff";
        g.fillRect(-26, -4, 7, 11);
      }

      // Casco de ciclismo con el número 49 (o casco/corona del luchador)
      g.fillStyle = ink;
      g.fillRect(-42, -52, 84, 30);
      g.fillStyle = cfg.helmetCol || "#222634";
      g.fillRect(-36, -46, 72, 20);
      // Ranuras de ventilación del casco
      g.fillStyle = "#11131c";
      g.fillRect(-26, -42, 10, 10);
      g.fillRect(18, -42, 10, 10);

      if (cfg.badgeNum) {
        // Sticker blanco con el "49" en la frente del casco igual a la foto
        g.fillStyle = "#ffffff";
        g.fillRect(-16, -45, 34, 18);
        g.fillStyle = "#17143a";
        g.font = "bold 13px 'Press Start 2P', monospace";
        g.textAlign = "center";
        g.fillText(cfg.badgeNum, 2, -31);
      }
      // Correas del casco
      g.strokeStyle = "#17143a";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(-26, -24);
      g.lineTo(-18, 12);
      g.stroke();
      g.restore();

      // Brazo delantero (Mangas largas grises + guantes negros + reloj GPS para Luis Luis)
      const punchExt =
        pose === "punch" || pose === "lowPunch"
          ? 74
          : pose === "hpunch" || pose === "special"
            ? 88
            : pose === "uppercut"
              ? 46
              : pose === "block"
                ? 18
                : 28;
      const punchY = pose === "uppercut" ? -265 : pose === "block" ? -215 : -184;

      g.lineWidth = 26;
      g.strokeStyle = ink;
      g.beginPath();
      g.moveTo(30, -194);
      g.lineTo(30 + punchExt, punchY);
      g.stroke();
      g.lineWidth = 18;
      g.strokeStyle = cfg.sleeveCol || "#8b93a6";
      g.stroke();

      // Reloj inteligente en la muñeca
      if (cfg.isCyclist) {
        g.fillStyle = "#39c6ff";
        g.fillRect(22 + punchExt - 14, punchY - 8, 8, 16);
      }

      // Guante negro de ciclismo / puño
      g.fillStyle = ink;
      g.beginPath();
      g.arc(34 + punchExt, punchY, 18, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = pose === "hpunch" || pose === "special" || pose === "uppercut" ? "#ff6a2a" : "#1f2230";
      g.beginPath();
      g.arc(34 + punchExt, punchY, 13, 0, Math.PI * 2);
      g.fill();

      // Efecto de golpe o bidón en pose special
      if (pose === "special" || pose === "hpunch") {
        g.fillStyle = "#ffe14a";
        g.beginPath();
        g.arc(52 + punchExt, punchY, 10, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    });
  }

  const POSES = [
    "idle",
    "walk1",
    "walk2",
    "walk3",
    "walk4",
    "crouch",
    "jump",
    "punch",
    "hpunch",
    "lowPunch",
    "kick",
    "hkick",
    "lowKick",
    "uppercut",
    "sweep",
    "throw",
    "block",
    "hurt",
    "dizzy",
    "ko",
    "taunt",
    "win",
    "special",
    "superPose",
  ];

  const POSE_HEIGHTS = {
    idle: 300,
    walk1: 300,
    walk2: 300,
    walk3: 300,
    walk4: 300,
    punch: 300,
    hpunch: 300,
    special: 300,
    kick: 308,
    hkick: 308,
    crouch: 215,
    lowPunch: 215,
    lowKick: 215,
    sweep: 215,
    uppercut: 300,
    block: 300,
    hurt: 290,
    dizzy: 290,
    ko: 155,
    win: 300,
    taunt: 300,
    jump: 300,
    superPose: 300,
  };

  // Motor de Sprites Pixel-Art 8-Bit / Digitalizados estilo ConchetuFight
  const SPRITE_CHARS = new Set(["luisluis", "benja", "ignacioflores", "nekevera", "javi", "paputo", "rodri", "inker69", "pux", "paranoia", "simone"]);
  function buildCharSprites(key, cfg) {
    const frames = {};
    for (const p of POSES) {
      const k = `${key}-${p}`;
      const dh = POSE_HEIGHTS[p] || 300;
      // 1. Fallback inmediato con motor canvas para arranque instantáneo sin pantalla negra
      IMG[k] = createFighterSprite(cfg, p);
      frames[p] = [k, dh, 1];

      // 2. Carga asíncrona del sprite PNG pixel-art 8-bit real
      if (SPRITE_CHARS.has(key)) {
        const im = new Image();
        im._id = k;
        im.onload = () => {
          IMG[k] = im;
        };
        im.src = `assets/fighters/${key}/${key}-${p}.png`;
      }
    }
    if (key === "nekevera") {
      const caKey = `${key}-callAssist`;
      const caIm = new Image();
      caIm._id = caKey;
      caIm.onload = () => {
        IMG[caKey] = caIm;
      };
      caIm.src = `assets/fighters/${key}/${caKey}.png`;
      frames.callAssist = [caKey, 300, 1];
    }
    if (key === "ignacioflores") {
      const bcKey = "ignacioflores-batineitor_charge";
      const bcIm = new Image();
      bcIm._id = bcKey;
      bcIm.onload = () => {
        IMG[bcKey] = bcIm;
      };
      bcIm.src = `assets/fighters/ignacioflores/${bcKey}.png`;
      frames.batineitor_charge = [bcKey, 312, 1];

      // Sprites exclusivos para la caminata/baile en la escena de Créditos
      for (let ci = 1; ci <= 6; ci++) {
        const ck = `ignacioflores-credits${ci}`;
        const cim = new Image();
        cim._id = ck;
        cim.onload = () => {
          IMG[ck] = cim;
        };
        cim.src = `assets/fighters/ignacioflores/${ck}.png`;
      }
    }
    frames.rise = frames.jump;
    frames.fall = frames.jump;
    frames.airKick = frames.hkick;
    frames.spin = frames.special;
    frames.stomp = frames.lowKick;
    return frames;
  }

  // Sprite de la Bicicleta Gravel #49 para asistencias, proyectiles y superataques
  IMG["bike-49"] = makeCanvas(240, 170, (g) => {
    drawGravelBike(g, 120, 158, 1.0, 0.3, false);
  });
  IMG["bike-49-flame"] = makeCanvas(240, 170, (g) => {
    drawGravelBike(g, 120, 158, 1.0, 1.1, true);
  });

  // Carga de la Bicicleta Gravel #49 real digitalizada con bolsos bikepacking
  const bikeReal = new Image();
  bikeReal._id = "bike-49";
  bikeReal.onload = () => { IMG["bike-49"] = bikeReal; };
  bikeReal.src = "assets/fighters/luisluis/bike-49.png";

  const bikeRealFlame = new Image();
  bikeRealFlame._id = "bike-49-flame";
  bikeRealFlame.onload = () => { IMG["bike-49-flame"] = bikeRealFlame; };
  bikeRealFlame.src = "assets/fighters/luisluis/bike-49-flame.png";

  // Sprite del Canguro Boxeador (Ayudante oficial de El Neke Vera)
  const canguroIm = new Image();
  canguroIm._id = "nekevera-canguro";
  canguroIm.onload = () => { IMG["nekevera-canguro"] = canguroIm; };
  canguroIm.src = "assets/fighters/nekevera/nekevera-canguro.png";

  // Sprites del Auto, Sillón/TV UC y las 2 MILFs ayudantes de Pux el Escaparates
  for (const pkExtra of ["car", "uc-tv", "milf1", "milf2", "milf3", "milf4", "milf5"]) {
    const pkKey = `pux-${pkExtra}`;
    const pkIm = new Image();
    pkIm._id = pkKey;
    pkIm.onload = () => { IMG[pkKey] = pkIm; };
    pkIm.src = `assets/fighters/pux/${pkKey}.png`;
  }

  // Sprite del Batido Gigante BATINEITOR (Ultimate de Ignacio Patricio Flores Jimenez)
  const batiOrbIm = new Image();
  batiOrbIm._id = "ignacioflores-batineitor_orb";
  batiOrbIm.onload = () => { IMG["ignacioflores-batineitor_orb"] = batiOrbIm; };
  batiOrbIm.src = "assets/fighters/ignacioflores/ignacioflores-batineitor_orb.png";

  // Carga automática opcional de los 27 sprites extra de la Ficha Excel (si el PNG aún no existe, el motor usa Canvas 8-bit)
  const OPTIONAL_FICHA_SPRITES = {
    ignacioflores: ["hug", "diploma", "batido", "whistle"],
    paranoia: ["tilikum", "condom-shield", "zampedri"],
    rodri: ["stonks", "boulder"],
    inker69: ["scooter", "inkfist", "manga"],
    benja: ["solarkick", "dunk", "solarpanel"],
    luisluis: ["wheelie", "seat"],
    pux: ["uc-ice"],
    nekevera: ["perreo", "mic"],
    javi: ["pipe-car", "scissors", "piscola"],
    paputo: ["morro", "ring", "monumental"],
    simone: ["dance", "everton"],
  };
  for (const [fk, list] of Object.entries(OPTIONAL_FICHA_SPRITES)) {
    for (const suf of list) {
      const sk = `${fk}-${suf}`;
      const im = new Image();
      im._id = sk;
      im.onload = () => { IMG[sk] = im; };
      im.onerror = () => {};
      im.src = `assets/fighters/${fk}/${sk}.png?v=16bit-v3`;
    }
  }
  // Sprites 16-bit extra de proyectiles y remates (si no cargan, se mantiene el dibujo Canvas)
  for (const [fk, suf] of [["ignacioflores", "uber"], ["paranoia", "gmaps"], ["rodri", "nest"], ["javi", "marraqueta"], ["javi", "burger-wall"]]) {
    const sk = `${fk}-${suf}`;
    const im = new Image();
    im._id = sk;
    im.onload = () => { IMG[sk] = im; };
    im.onerror = () => {};
    im.src = `assets/fighters/${fk}/${sk}.png?v=16bit-v3`;
  }

  // Retratos 8-bit oficiales para HUD, selección de luchadores y pantalla Versus
  for (const pk of ["luisluis", "luisluis_frozono", "benja", "ignacioflores", "ignacioflores_karate", "nekevera", "javi", "paputo", "rodri", "inker69", "pux", "paranoia", "simone"]) {
    const pIm = new Image();
    pIm._id = "portrait-" + pk;
    pIm.onload = () => {
      IMG["portrait-" + pk] = pIm;
      IMG["ref-" + pk] = pIm;
    };
    pIm.src = `assets/fighters/${pk}/${pk}-portrait.png`;
  }
  // Precarga de poses del Modo Frozono para Luis Luis #49
  for (const p of [...POSES, "trans1", "trans2"]) {
    const fk = `luisluis_frozono-${p}`;
    const fim = new Image();
    fim._id = fk;
    fim.onload = () => {
      IMG[fk] = fim;
    };
    fim.src = `assets/fighters/luisluis_frozono/${fk}.png`;
  }
  // Precarga de poses del Skin Karateca Clásico para Ignacio Patricio Flores Jimenez
  for (const p of POSES) {
    const ak = `ignacioflores_karate-${p}`;
    const aim = new Image();
    aim._id = ak;
    aim.onload = () => {
      IMG[ak] = aim;
    };
    aim.src = `assets/fighters/ignacioflores_karate/${ak}.png`;
  }
  // Sprite del Peaje / Obstáculo de Ruta para la Etapa de Bonus
  for (let st = 0; st < 4; st++) {
    IMG["taxi-" + st] = makeCanvas(380, 220, (g) => {
      const dmg = st * 12;
      g.fillStyle = "#17143a";
      g.fillRect(24, 52 + dmg, 332, 134 - dmg);
      g.fillStyle = st >= 2 ? "#c47d1a" : "#f4c84a";
      g.fillRect(32, 60 + dmg, 316, 118 - dmg);
      // Techo negro y amarillo de taxi/caseta de ruta
      g.fillStyle = "#222436";
      g.fillRect(72, 18 + dmg, 220, 52);
      if (st < 2) {
        g.fillStyle = "#9fe3ff";
        g.fillRect(86, 26 + dmg, 84, 38);
        g.fillRect(184, 26 + dmg, 92, 38);
      }
      g.fillStyle = "#17143a";
      g.font = "bold 18px 'Press Start 2P', monospace";
      g.fillText("PEAJE RUTA 68", 68, 125 + dmg / 2);
      // Ruedas
      for (const wx of [88, 288]) {
        g.fillStyle = "#17143a";
        g.beginPath();
        g.arc(wx, 184, 32, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#b8c4d8";
        g.beginPath();
        g.arc(wx, 184, 14, 0, Math.PI * 2);
        g.fill();
      }
    });
  }

  /* ---------------- Escenarios Oficiales y Parodias ---------------- */
  const STAGES = [
    {
      key: "sanjuan",
      name: "COLEGIO SAN JUAN EVANGELISTA",
      sky: ["#54a8e8", "#8ec6f0", "#d6eaf8"],
      ground: "#353842",
      line: "#ffffff",
      desc: "PASO DE CEBRA Y FACHADA EN AUTÉNTICO PIXEL ART 8-BIT",
      bgImage: "assets/stages/sanjuan/sanjuan.png",
    },
    {
      key: "liquidos",
      name: "LA LÍQUIDOS",
      sky: ["#0b132b", "#1c2541", "#3a506b"],
      ground: "#2a2d36",
      line: "#ffd23b",
      desc: "BOTILLERÍA CLÁSICA · PARADA OBLIGADA DE LOS CABROS",
      bgImage: "assets/stages/liquidos/liquidos.png",
    },
    {
      key: "intendencia",
      name: "INTENDENCIA",
      sky: ["#2c78b8", "#65b2e8", "#bce3ff"],
      ground: "#5c4a38",
      line: "#7dff4d",
      desc: "¡SIEMPRE PUEDES ACUDIR! CAMPAMENTO, ARAUCARIAS Y BANDERA",
      bgImage: "assets/stages/intendencia/intendencia.png",
    },
    {
      key: "gimnasio_sje",
      name: "GIMNASIO SJE",
      sky: ["#1a2a4c", "#2d4c8a", "#c97a3b"],
      ground: "#1e5c42",
      line: "#ffd23b",
      desc: "DONDE EL CUARTO A SALIÓ BICAMPEÓN DEL 2013 🏆🏀",
      bgImage: "assets/stages/gimnasio_sje/gimnasio_sje.png",
    },
    {
      key: "peragallo",
      name: "PERAGALLO",
      sky: ["#1e70d6", "#64b5f6", "#cde8ff"],
      ground: "#484c56",
      line: "#ffd23b",
      desc: "CUÁNTOS VÓMITOS VIO ESTE LUGAR",
      bgImage: "assets/stages/peragallo/peragallo.png",
    },
    {
      key: "manquehue",
      name: "EL ESPAÑOL Y LA PLACITA DE MANQUEHUE",
      sky: ["#1b6ca8", "#5ab1e8", "#bfe6ff"],
      ground: "#3d424c",
      line: "#7dff4d",
      desc: "OTRA MÍTICA BOTI Y LUGAR DE ENCUENTRO",
      bgImage: "assets/stages/manquehue/manquehue.png",
    },
  ];

  const STAGE_BGS = [];
  function buildStageBGs() {
    for (const st of STAGES) {
      st.title = st.name;
      st.sub = st.desc;
      let bgEntry = null;
      const cv = makeCanvas(W, H, (g) => {
        if (st.bgImage) {
          const bgIm = new Image();
          bgIm.onload = () => {
            g.imageSmoothingEnabled = false;
            g.drawImage(bgIm, 0, 0, W, H);
            if (bgEntry) bgEntry._ver = (bgEntry._ver || 0) + 1;
          };
          bgIm.src = st.bgImage;
        }

        const grd = g.createLinearGradient(0, 0, 0, GROUND);
        grd.addColorStop(0, st.sky[0]);
        grd.addColorStop(0.6, st.sky[1]);
        grd.addColorStop(1, st.sky[2]);
        g.fillStyle = grd;
        g.fillRect(0, 0, W, GROUND);

        // Cordillera de los Andes al fondo
        g.fillStyle = "#1d183b";
        g.beginPath();
        g.moveTo(0, GROUND);
        const peaks = [
          [0, 340],
          [160, 220],
          [310, 310],
          [490, 175],
          [680, 290],
          [860, 165],
          [1060, 270],
          [1280, 210],
        ];
        for (const [px, py] of peaks) g.lineTo(px, py);
        g.lineTo(W, GROUND);
        g.closePath();
        g.fill();

        // Nieve en las cumbres
        g.fillStyle = "rgba(255,255,255,0.22)";
        for (const [px, py] of peaks) {
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px - 45, py + 55);
          g.lineTo(px + 45, py + 55);
          g.closePath();
          g.fill();
        }

        // Cartel de ruta / arco de meta
        g.fillStyle = "#17143a";
        g.fillRect(920, GROUND - 170, 14, 170);
        g.fillRect(1130, GROUND - 170, 14, 170);
        g.fillStyle = "#1d9a69";
        g.fillRect(905, GROUND - 195, 250, 56);
        g.strokeStyle = "#ffffff";
        g.lineWidth = 4;
        g.strokeRect(905, GROUND - 195, 250, 56);
        g.fillStyle = "#ffffff";
        g.font = "bold 13px 'Press Start 2P', monospace";
        g.textAlign = "center";
        g.fillText(st.name.slice(0, 16), 1030, GROUND - 162);

        // Suelo asfaltado con perspectiva
        g.fillStyle = st.ground;
        g.fillRect(0, GROUND, W, H - GROUND);
        g.fillStyle = "#17143a";
        g.fillRect(0, GROUND - 6, W, 8);
        // Líneas discontinuas de carretera
        g.fillStyle = st.line;
        for (let x = 40; x < W; x += 120) {
          g.fillRect(x, GROUND + 36, 68, 10);
        }
      });
      IMG["bg-" + st.key] = cv;
      bgEntry = { key: st.key, canvas: cv, _ver: 0 };
      STAGE_BGS.push(bgEntry);
    }
  }
  buildStageBGs();

  // Escenario Especial de la Ultimate de Benja: Gimnasio SJE Ensangrentado
  const COURT_BG = makeCanvas(W, H, (g) => {
    const paintBloodyOverlay = (ctx2) => {
      // Atmósfera carmesí y viñeta sangrienta para distinguir incluso si ya se juega en Gimnasio SJE
      ctx2.save();
      ctx2.fillStyle = "rgba(130, 0, 16, 0.24)";
      ctx2.fillRect(0, 0, W, H);
      const vig = ctx2.createRadialGradient(W / 2, H * 0.48, H * 0.22, W / 2, H * 0.5, W * 0.68);
      vig.addColorStop(0, "rgba(120, 0, 14, 0)");
      vig.addColorStop(1, "rgba(75, 0, 10, 0.52)");
      ctx2.fillStyle = vig;
      ctx2.fillRect(0, 0, W, H);

      // Generador determinista para manchas y goteras pixeladas consistentes
      let seed = 491337;
      const nrand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const bloodCols = ["#8a0010", "#b80018", "#d41224", "#66000c"];

      // Sangre chorreando desde ambos tableros/aros del Gimnasio SJE (izq y der)
      for (const hoopX of [78, 1202]) {
        for (let i = 0; i < 16; i++) {
          const sx = hoopX + (nrand() - 0.5) * 110;
          const sy = 245 + nrand() * 125;
          const r = 6 + nrand() * 16;
          ctx2.fillStyle = bloodCols[i % bloodCols.length];
          ctx2.globalAlpha = 0.78;
          ctx2.beginPath();
          ctx2.arc(sx, sy, r, 0, Math.PI * 2);
          ctx2.fill();
          ctx2.fillRect(sx - r * 0.28, sy, r * 0.56, 32 + nrand() * 110);
        }
      }

      // Salpicaduras y chorreos en el muro naranjo y graderías
      for (let i = 0; i < 42; i++) {
        const sx = 30 + nrand() * (W - 60);
        const sy = 150 + nrand() * 340;
        const r = 4 + nrand() * 18;
        ctx2.fillStyle = bloodCols[i % bloodCols.length];
        ctx2.globalAlpha = 0.62 + nrand() * 0.25;
        ctx2.beginPath();
        ctx2.arc(sx, sy, r, 0, Math.PI * 2);
        ctx2.fill();
        if (nrand() > 0.35) {
          const dripW = Math.max(3, r * 0.42);
          ctx2.fillRect(sx - dripW / 2, sy, dripW, 18 + nrand() * 95);
        }
      }

      // Charcos y rastros de sangre en la cancha verde del Gimnasio SJE
      for (let i = 0; i < 34; i++) {
        const px = 60 + nrand() * (W - 120);
        const py = 515 + nrand() * (H - 530);
        const rx = 18 + nrand() * 68;
        const ry = 6 + nrand() * 18;
        ctx2.fillStyle = bloodCols[i % bloodCols.length];
        ctx2.globalAlpha = 0.72 + nrand() * 0.22;
        ctx2.beginPath();
        ctx2.ellipse(px, py, rx, ry, (nrand() - 0.5) * 0.25, 0, Math.PI * 2);
        ctx2.fill();
      }

      // Gotas finas salpicadas por toda la escena
      for (let i = 0; i < 90; i++) {
        const dx = nrand() * W;
        const dy = nrand() * H;
        const s = 2 + Math.floor(nrand() * 6);
        ctx2.fillStyle = bloodCols[i % bloodCols.length];
        ctx2.globalAlpha = 0.55 + nrand() * 0.35;
        ctx2.fillRect(dx, dy, s, s);
      }
      ctx2.restore();
    };

    // Fallback oscuro mientras carga la imagen del Gimnasio SJE
    g.fillStyle = "#26080c";
    g.fillRect(0, 0, W, H);
    paintBloodyOverlay(g);

    const gymIm = new Image();
    gymIm.onload = () => {
      g.clearRect(0, 0, W, H);
      g.imageSmoothingEnabled = false;
      g.drawImage(gymIm, 0, 0, W, H);
      paintBloodyOverlay(g);
    };
    gymIm.src = "assets/stages/gimnasio_sje/gimnasio_sje.png";
  });

  // Escenario Crítico Final (Modo Historia): París en Llamas + Torre Eiffel + La Combi de Simone
  const PARIS_BOSS_BG = makeCanvas(W, H, (g) => {
    // Cielo crítico rojo tormenta / apocalíptico
    const sky = g.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, "#140412");
    sky.addColorStop(0.45, "#5c0e24");
    sky.addColorStop(1, "#c4341e");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, GROUND);

    // Luna roja gigante detrás de París
    g.fillStyle = "rgba(255, 80, 60, 0.22)";
    g.beginPath();
    g.arc(930, 165, 125, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#ff4e3b";
    g.beginPath();
    g.arc(930, 165, 86, 0, Math.PI * 2);
    g.fill();

    // Torre Eiffel en el horizonte en llamas
    g.fillStyle = "#200b1e";
    g.beginPath();
    g.moveTo(W / 2 - 125, GROUND);
    g.lineTo(W / 2 - 46, 250);
    g.lineTo(W / 2 - 14, 72);
    g.lineTo(W / 2 + 14, 72);
    g.lineTo(W / 2 + 46, 250);
    g.lineTo(W / 2 + 125, GROUND);
    g.closePath();
    g.fill();
    // Arco inferior de la Torre Eiffel
    g.fillStyle = "#7d1d24";
    g.beginPath();
    g.arc(W / 2, GROUND + 10, 62, Math.PI, 0);
    g.fill();
    // Luces rojas/doradas de la torre
    g.fillStyle = "#ffd23b";
    g.fillRect(W / 2 - 36, 330, 72, 6);
    g.fillRect(W / 2 - 22, 225, 44, 5);
    g.fillStyle = "#ff3b4e";
    g.fillRect(W / 2 - 4, 52, 8, 24);

    // Silueta de edificios parisinos en brasas
    for (let x = 0; x < W; x += 95) {
      if (Math.abs(x + 45 - W / 2) < 130) continue;
      const bh = 135 + ((x * 29) % 105);
      g.fillStyle = "#190a1d";
      g.fillRect(x, GROUND - bh, 88, bh);
      g.fillStyle = "#ff782a";
      for (let wy = GROUND - bh + 18; wy < GROUND - 26; wy += 24) {
        for (let wx = x + 14; wx < x + 70; wx += 22) {
          if ((wx + wy) % 3 !== 0) g.fillRect(wx, wy, 10, 12);
        }
      }
    }

    // Combi Artística de Simone estacionada a la izquierda en París (techo con clavas y pintura multicolor)
    const cx = 195,
      cy = GROUND - 6;
    g.fillStyle = "#148f9c";
    g.fillRect(cx - 125, cy - 118, 250, 102);
    g.fillStyle = "#fff4d6";
    g.fillRect(cx - 125, cy - 118, 250, 48);
    // Franja artística arcoiris hippie + bandera francesa
    g.fillStyle = "#ff6a2a";
    g.fillRect(cx - 125, cy - 72, 250, 12);
    g.fillStyle = "#0055a4";
    g.fillRect(cx - 115, cy - 52, 20, 26);
    g.fillStyle = "#ffffff";
    g.fillRect(cx - 95, cy - 52, 20, 26);
    g.fillStyle = "#ef4135";
    g.fillRect(cx - 75, cy - 52, 20, 26);
    // Ventanas con luz cálida de artista
    g.fillStyle = "#ffe184";
    g.fillRect(cx - 108, cy - 108, 62, 30);
    g.fillRect(cx - 32, cy - 108, 62, 30);
    g.fillRect(cx + 44, cy - 108, 56, 30);
    g.strokeStyle = "#14101f";
    g.lineWidth = 4;
    g.strokeRect(cx - 125, cy - 118, 250, 102);
    // Ruedas
    for (const wx of [cx - 78, cx + 78]) {
      g.fillStyle = "#161820";
      g.beginPath();
      g.arc(wx, cy - 14, 24, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#e8eef5";
      g.beginPath();
      g.arc(wx, cy - 14, 11, 0, Math.PI * 2);
      g.fill();
    }

    // Suelo de adoquines parisinos críticos con grietas de fuego
    g.fillStyle = "#221628";
    g.fillRect(0, GROUND, W, H - GROUND);
    g.fillStyle = "#ff4e1a";
    g.fillRect(0, GROUND - 4, W, 6);
    for (let x = 20; x < W; x += 72) {
      g.fillStyle = "#35213d";
      g.fillRect(x, GROUND + 14, 54, 16);
      g.fillRect(x + 28, GROUND + 40, 54, 16);
      if (x % 144 === 20) {
        g.fillStyle = "#ff6a2a";
        g.fillRect(x + 8, GROUND + 28, 36, 3);
      }
    }
  });

  /* ---------------- Definición del Roster de Luchadores (Lenguaje Chileno · Los Cabros) ---------------- */
  const CHARS = {
    luisluis: {
      key: "luisluis",
      name: "LUIS LUIS #49",
      short: "LUIS LUIS",
      title: "EL CLETERO DE LA MADRUGADA (#49)",
      badgeNum: "49",
      isCyclist: true,
      hasBeard: true,
      primaryCol: "#1e56d9",
      secondaryCol: "#e8384f",
      sleeveCol: "#8b93a6",
      helmetCol: "#222634",
      portraitBg: "#f4c84a",
      panel: "#1e56d9",
      band: "#e8384f",
      sc1: "#1e56d9",
      sc2: "#ffd23b",
      bubble: "#fffbec",
      nameCol: "#ffd23b",
      moves: {},
      specialRange: 560,
      special: { name: "¡BIDONAZO CON MALICIA!", proj: "bottle" },
      superMove: { name: "¡LA MEDIA VOLÁ EN RUTA 68!" },
      ultraName: "ULTRA: ¡MODO FROZONO (10s · DAÑO x1.3)!",
      assistName: "¡ATROPELLO EN LA CLETA #49!",
      humilName: "¡TIRADO EN LA BERMA A LAS 3 AM!",
      fatalName: "¡HECHO PEBRE EN PLATO GRANDE!",
      taunts: [
        ["luis_1", "¡Wena cabros! ¿Quién lleva el carbón que yo vengo en cleta! 🚲"],
        ["luis_2", "¡Me pegué 1200 km con el reflectante puesto pa' no lavar los platos!"],
        ["luis_3", "¡Si no quedó en Strava no pasó ná, po wn!"],
      ],
      win: ["luis_win", "¡Meta cumplida con el #49! ¡Ahora quién me tira pa' la casa en camioneta! 🚲"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "BIDONAZO CON MALICIA"],
        ["→ ↓ ↘ + [Y]", "GANCHO DEL PEDAL (ANTIAÉREO)"],
        ["↓ ↙ ← + [B]", "DERRAPE EN LAS CALAS"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡ATROPELLO EN LA CLETA #49!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: LA MEDIA VOLÁ EN RUTA 68"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: EL MONÓLOGO DE LA CADENCIA"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡MODO FROZONO (10s · x1.3 DAÑO)!"],
        ["↓ ↓ + [RT]  (EN ¡ACABA CON ÉL!)", "HUMILLACIÓN: ¡TIRADO EN LA BERMA A LAS 3 AM!"],
        ["↓ ↓ + [Y]   (EN ¡ACABA CON ÉL!)", "REMATE: ¡HECHO PEBRE EN PLATO GRANDE!"],
      ],
    },
    benja: {
      key: "benja",
      name: "BENJA",
      short: "BENJA",
      title: "EL CLAVADOR SIN DIENTES",
      badgeNum: "🏀",
      isCyclist: false,
      hasBeard: true,
      primaryCol: "#a87642",
      secondaryCol: "#ff6a2a",
      sleeveCol: "#a87642",
      helmetCol: "#2b1d14",
      portraitBg: "#26334d",
      panel: "#5c3c1e",
      band: "#ff6a2a",
      sc1: "#a87642",
      sc2: "#ff3b4e",
      bubble: "#fff3e6",
      nameCol: "#ff8c2a",
      specialRange: 590,
      special: { name: "¡BALONAZO EN LLAMAS!", proj: "basketball" },
      superMove: { name: "¡REBOTE SANGRIENTO EN LA PINTURA!" },
      ultraName: "ULTRA: ¡CLAVADA ROMPEDIENTES EN CANCHA DE BASKET!",
      assistName: "¡PASE BOMBA DE BALÓN INCENDIARIO!",
      humilName: "¡TE DEJÓ SIN PALETAS EN EL ARO!",
      fatalName: "¡BAÑO DE SANGRE EN LA TABLA!",
      taunts: [
        ["benja_1", "¡Prepárate compadre que hoy día hay clavada con sangre y todo! 🏀🩸"],
        ["benja_2", "¡Me rompí los dientes en el aro pero igual te gané la mocha! 😁🦷"],
        ["benja_3", "¡Sáquense las chaquetas que se arma el partido en la pintura! 🔥"],
      ],
      win: ["benja_win", "¡Gané el partido, dejé la cancha llena de sangre y mis dientes en el aro! 🏀🩸"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "BALONAZO EN LLAMAS (PROYECTIL)"],
        ["→ ↓ ↘ + [Y]", "UPPERCUT DE CLAVADA"],
        ["[V / I]  (PUÑO FUERTE)", "DERECHAZO DE CHAQUETA CHIPORRO"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡PASE BOMBA INCENDIARIO!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡BALONAZO EN LLAMAS!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡REBOTE SANGRIENTO!"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡CANCHA DE BASKET + CLAVADA SANGRIENTA!"],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡SIN PALETAS EN EL ARO!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡BAÑO DE SANGRE EN LA TABLA!"],
      ],
    },
    ignacioflores: {
      key: "ignacioflores",
      name: "IGNACIO PATRICIO FLORES JIMENEZ",
      short: "IGNACIO FLORES",
      title: "EL GALÁN DEL MULLET Y EL CAFECITO",
      altSkinIdx: 1,
      altSkinKey: "ignacioflores_karate",
      altSkinName: "KARATECA CLÁSICO",
      badgeNum: "☕",
      isCyclist: false,
      hasBeard: true,
      primaryCol: "#1f5c3a",
      secondaryCol: "#ffffff",
      sleeveCol: "#1f5c3a",
      helmetCol: "#1b1714",
      portraitBg: "#1f5c3a",
      panel: "#16442b",
      band: "#ffd23b",
      sc1: "#1f5c3a",
      sc2: "#ffffff",
      bubble: "#f0fff4",
      nameCol: "#7dff9b",
      specialRange: 570,
      special: { name: "¡CAFÉ HELADO CON MALICIA!", proj: "cafe" },
      superMove: { name: "¡RAFAGA DE CAFECITOS PA' LA CAÑA!" },
      ultraName: "ULTRA: ¡BATINEITOR! (¿SALE BATIDO?)",
      assistName: "¡TERMO DE CAFÉ HIRVIENDO!",
      humilName: "¡TE DEJÓ PAGANDO CON EL PURO BIGOTE!",
      fatalName: "¡QUEMADO CON CAFÉ Y AL SUELO!",
      taunts: [
        ["ign_1", "¡Cuidado con el tazón weón, que este café me está salvando la caña! ☕"],
        ["ign_2", "¿Sale batido, cabros? ¡Prepárense pa'l BATINEITOR! 🥤⚡"],
        ["ign_3", "¿Dónde está el batido? ¡Con este mullet y bigote ya entraste perdiendo!"],
      ],
      win: ["ign_win", "¡Listo, ni se me enfrió el café y te dejé hecho pebre igual no más! ☕"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "CAFÉ HELADO CON MALICIA"],
        ["→ ↓ ↘ + [Y]", "UPPERCUT DE TAZÓN CARGADO"],
        ["↓ ↙ ← + [B]", "BARRIDA CON BUZO VERDE DE TRES TIRAS"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡TERMO DE CAFÉ HIRVIENDO!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡CORNETE SIN BOTAR EL TAZÓN!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡RÁFAGA DE CAFECITOS PA' LA CAÑA!"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡BATINEITOR! (¿SALE BATIDO?)"],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡TE DEJÓ PAGANDO CON EL BIGOTE!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡QUEMADO CON CAFÉ Y AL SUELO!"],
      ],
    },
    nekevera: {
      key: "nekevera",
      name: "EL NEKE VERA",
      short: "NEKE VERA",
      title: "EL DEL BUCKET HAT Y EL CANGURO",
      badgeNum: "🦘",
      isCyclist: false,
      hasBeard: true,
      primaryCol: "#1f2c4d",
      secondaryCol: "#e8384f",
      sleeveCol: "#1f2c4d",
      helmetCol: "#3b78b8",
      portraitBg: "#3b78b8",
      panel: "#1b2a4a",
      band: "#e8384f",
      sc1: "#1f2c4d",
      sc2: "#3ff0ff",
      bubble: "#edf6ff",
      nameCol: "#3ff0ff",
      specialRange: 580,
      special: { name: "¡LATAZO DE LOLITA AL HOCICO!", proj: "lata" },
      superMove: { name: "¡PATADA VOLADORA CON BUCKET HAT!" },
      ultraName: "ULTRA: ¡SILBIDO Y LLUVIA DEL CANGURO!",
      assistName: "¡EL CANGURO BOXEADOR!",
      humilName: "¡TE MANDÓ A LA LONA EL CANGURO!",
      fatalName: "¡NOCAUT EN EL PRIMER ROUND!",
      taunts: [
        ["neke_1", "¡No me botís la lata weón, que estoy con el bucket hat nuevo! 🧢"],
        ["neke_2", "¡Silbo dos veces y mi canguro te manda a dormir de un cornete! 🦘"],
        ["neke_3", "¡Pura facha Lolita Editores y lentes rojos pa' la caña! 😎"],
      ],
      win: ["neke_win", "¡Ni se me cayó la lata ni se me movieron los lentes! ¡Vamos canguro! 🦘"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "LATAZO DE LOLITA AL HOCICO"],
        ["→ ↓ ↘ + [Y]", "UPPERCUT CON LATA EN MANO"],
        ["↓ ↙ ← + [B]", "PATADA ALTA CON BUCKET HAT"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡EL CANGURO BOXEADOR!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡PATADA VOLADORA CON BUCKET HAT!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡COMBO DE LOLITA EDITORES!"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡SILBIDO Y LLUVIA DEL CANGURO!"],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡TE MANDÓ A LA LONA EL CANGURO!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡NOCAUT EN EL PRIMER ROUND!"],
      ],
    },
    javi: {
      key: "javi",
      name: "JAVI",
      short: "JAVI",
      title: "LA REINA DE LA HAMBURGUESA",
      badgeNum: "🍔",
      voiceFemale: true,
      isCyclist: false,
      hasBeard: false,
      primaryCol: "#f5f7fa",
      secondaryCol: "#e8384f",
      sleeveCol: "#f5f7fa",
      helmetCol: "#7a4e32",
      portraitBg: "#f06aa6",
      panel: "#6a1b4d",
      band: "#ffd23b",
      sc1: "#6a1b4d",
      sc2: "#ff9ae0",
      bubble: "#fff0f8",
      nameCol: "#ff9ae0",
      specialRange: 580,
      special: { name: "¡YO ABRO LOS PANES!", proj: "burger" },
      superMove: { name: "¡YO ABRO LOS PANES (DOBLE QUESO)!" },
      ultraName: "ULTRA: ¡YO ABRO LOS PANES Y TE HAGO HAMBURGUESA!",
      assistName: "¡PAN CALENTITO AL HOCICO!",
      humilName: "¡TE METIÓ ENTRE LOS PANES!",
      fatalName: "¡HAMBURGUESA COMPLETA PA' LA CASA!",
      taunts: [
        ["javi_1", "¡Tranqui cabros, yo abro los panes y ustedes ponen la carne! 🍔"],
        ["javi_2", "¡Ojo con el vapor que cuando yo abro los panes nadie se salva! ✌️"],
        ["javi_3", "¡Si me manchan la polera de Bad Bunny les abro los panes a cornetes! 😎"],
      ],
      win: ["javi_win", "¡Listo! ¡Yo abro los panes y cierro el combate! ¿Quién trae la mayo? 🍔"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "¡YO ABRO LOS PANES! (HAMBURGUESA)"],
        ["→ ↓ ↘ + [Y]", "UPPERCUT CON SALTO"],
        ["[V / I]  (PUÑO FUERTE)", "ATAQUE HAMBURGUESA: ¡YO ABRO LOS PANES!"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡PAN CALENTITO AL HOCICO!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡YO ABRO LOS PANES!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡YO ABRO LOS PANES (DOBLE QUESO)!"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡YO ABRO LOS PANES Y TE HAGO HAMBURGUESA!"],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡TE METIÓ ENTRE LOS PANES!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡HAMBURGUESA COMPLETA PA' LA CASA!"],
      ],
    },
    paputo: {
      key: "paputo",
      name: "EL PAPUTO",
      short: "EL PAPUTO",
      title: "EL REY DEL PISCO Y EL HUMO VERDE",
      badgeNum: "🥃",
      isCyclist: false,
      hasBeard: true,
      primaryCol: "#e84a1c",
      secondaryCol: "#39ff6a",
      sleeveCol: "#e84a1c",
      helmetCol: "#e84a1c",
      portraitBg: "#e84a1c",
      panel: "#9c2612",
      band: "#39ff6a",
      sc1: "#e84a1c",
      sc2: "#39ff6a",
      bubble: "#fff4eb",
      nameCol: "#ff8c2a",
      specialRange: 590,
      special: { name: "¡PISCO STRIKE AL HOCICO!", proj: "pisco" },
      superMove: { name: "¡BOTELLAZO DE PISCO CON MALICIA!" },
      ultraName: "ULTRA: ¡GREEN SMOKE STRIKE!",
      assistName: "¡NUBE DE HUMO VERDE!",
      humilName: "¡TE AHOGÓ CON EL COUGH VERDE!",
      fatalName: "¡GREEN SMOKE STRIKE MORTAL!",
      taunts: [
        ["paputo_1", "¡Tranqui cabros, traigo la botella de pisco y un caño pa' los nervios! 🥃"],
        ["paputo_2", "¡Si me hacen toser les tiro el Green Smoke Strike en la cara! 💨"],
        ["paputo_3", "¡Pura parka roja, pantalones cargo y pisco al seco! 😎"],
      ],
      win: ["paputo_win", "¡Salud cabros! ¡Nadie aguantó el Green Smoke Strike ni el Pisco Strike! 🥃💨"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "PISCO STRIKE (BOTELLA VOLADORA)"],
        ["→ ↓ ↘ + [Y]", "GANCHO CON BOTELLA DE PISCO"],
        ["[V / I]  (PUÑO FUERTE)", "PISCO STRIKE (GOLPE DIRECTO)"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡NUBE DE HUMO VERDE!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡GREEN SMOKE COUGH!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡BOTELLAZO DE PISCO CON MALICIA!"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡GREEN SMOKE STRIKE!"],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡TE AHOGÓ CON EL COUGH!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡GREEN SMOKE STRIKE MORTAL!"],
      ],
    },
    rodri: {
      key: "rodri",
      name: "EL RODRI",
      short: "EL RODRI",
      title: "EL BUSINESSMAN MÁS RESUELTO",
      badgeNum: "💼",
      heightScale: 1.18,
      isCyclist: false,
      hasBeard: true,
      primaryCol: "#1a2844",
      secondaryCol: "#ffd23b",
      sleeveCol: "#1a2844",
      helmetCol: "#3a281d",
      portraitBg: "#1d9a69",
      panel: "#14223d",
      band: "#ffd23b",
      sc1: "#14223d",
      sc2: "#5fd746",
      bubble: "#f2fff5",
      nameCol: "#ffd23b",
      specialRange: 610,
      special: { name: "¡LLUVIA DE DÓLARES (MONEY RAIN)!", proj: "dollar" },
      superMove: { name: "¡MALETINAZO EJECUTIVO (BRIEFCASE SLAM)!" },
      ultraName: "ULTRA: ¡CIERRE DE CONTRATO MILLONARIO!",
      assistName: "¡TRANSFERENCIA EN DÓLARES!",
      humilName: "¡TE COMPRÓ EL PASE Y PA' LA CASA!",
      fatalName: "¡LIQUIDACIÓN TOTAL CON EL MALETÍN!",
      taunts: [
        ["rodri_1", "¡Tranqui cabros, ya tengo la reserva, el estacionamiento y la cuota lista! 💼"],
        ["rodri_2", "¡Desde acá arriba sudo éxito y los veo terrible chicos! 💵"],
        ["rodri_3", "¡Si falta presupuesto tiro Money Rain y cierro el trato en 5 minutos! 😎"],
      ],
      win: ["rodri_win", "¡Negocio cerrado, factura emitida y el más resuelto invicto! 💼💵"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "LLUVIA DE DÓLARES (MONEY RAIN)"],
        ["→ ↓ ↘ + [Y]", "MALETINAZO EJECUTIVO ASCENDENTE"],
        ["[V / I]  (PUÑO FUERTE)", "BRIEFCASE SLAM"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡TRANSFERENCIA EN DÓLARES!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡MONEY RAIN!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡MALETINAZO EJECUTIVO!"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡CIERRE DE CONTRATO MILLONARIO!"],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡TE COMPRÓ EL PASE!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡LIQUIDACIÓN TOTAL CON EL MALETÍN!"],
      ],
    },
    inker69: {
      key: "inker69",
      name: "INKER.69",
      short: "INKER.69",
      title: "EL ILUSTRADOR DEL PATINETE",
      badgeNum: "✒️",
      isCyclist: false,
      hasBeard: false,
      primaryCol: "#e6dec8",
      secondaryCol: "#2e5c3a",
      sleeveCol: "#e6dec8",
      helmetCol: "#e8c454",
      portraitBg: "#2e5c3a",
      panel: "#1c3824",
      band: "#3ff0ff",
      sc1: "#141820",
      sc2: "#3ff0ff",
      bubble: "#f6f3ea",
      nameCol: "#3ff0ff",
      specialRange: 600,
      special: { name: "¡SALPICADURA DE TINTA VECTORIAL!", proj: "ink" },
      superMove: { name: "¡STYLUS SLAM CON TINTA NEGRA!" },
      ultraName: "ULTRA: ¡MODO ILLUSTRATOR · CTRL+Z!",
      assistName: "¡ATROPELLO EN PATINETE ELÉCTRICO!",
      humilName: "¡TE BORRÓ LA CAPA DE UN TRAZO!",
      fatalName: "¡EXPORTADO EN BAJA RESOLUCIÓN!",
      taunts: [
        ["ink_1", "¡Tranqui cabros, ando en scooter eléctrico y con el lápiz cargado! 🛴"],
        ["ink_2", "¡Te borro del mapa con un Ctrl+Z en Modo Illustrator! ✒️"],
        ["ink_3", "¡Cuidado con la tinta negra que mancha hasta el alma! 🕶️"],
      ],
      win: ["ink_win", "¡Trazo perfecto, archivo guardado y te fuiste exportado pa' la casa! ✒️🛴"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "TINTA VECTORIAL (PROYECTIL)"],
        ["→ ↓ ↘ + [Y]", "STYLUS SLAM ASCENDENTE"],
        ["[V / I]  (PUÑO FUERTE)", "STYLUS SLAM DE TINTA"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡PATINETE ELÉCTRICO TURBO!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡MODO ILLUSTRATOR!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡STYLUS SLAM CON TINTA NEGRA!"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡MODO ILLUSTRATOR · CTRL+Z!"],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡TE BORRÓ LA CAPA!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡EXPORTADO EN BAJA RESOLUCIÓN!"],
      ],
    },
    pux: {
      key: "pux",
      name: "PIXI",
      short: "PIXI",
      title: "ARQUITECTO · TINDER & BOMBA DE HUMO",
      badgeNum: "📐",
      isCyclist: false,
      hasBeard: true,
      primaryCol: "#1f232c",
      secondaryCol: "#e8eef5",
      sleeveCol: "#1f232c",
      helmetCol: "#3b2c20",
      portraitBg: "#1e3a5f",
      panel: "#1b2840",
      band: "#ff4e88",
      sc1: "#3b82f6",
      sc2: "#ff4e88",
      bubble: "#f2f7ff",
      nameCol: "#7fe8ff",
      specialRange: 610,
      special: { name: "¡BOMBA DE HUMO! (SE FUE SIN DESPEDIRSE)", proj: "smokecan" },
      superMove: { name: "¡PASADA DEL AUTO EN SEGUNDO PLANO!" },
      ultraName: "ULTRA: ¡PARTIDO DE LA UC EN SILLÓN POLAR + BESOS MILF!",
      assistName: "¡LAS 2 MILFs DE TINDER!",
      humilName: "¡HIZO BOMBA DE HUMO EN TU CARRETE!",
      fatalName: "¡PLANOS Y CORAZÓN CONGELADOS A -20°C!",
      taunts: [
        ["pux_1", "¿Match en Tinder? Tranqui, mis 2 MILFs arreglan todo mientras veo a la Cato ❄️🐧"],
        ["pux_2", "Soy arquitecto cabros: trazo un plano, pasa mi auto y me voy en bomba de humo 💨"],
        ["pux_3", "¡No hace frío en San Carlos, es pura mística polar con pingüinos! 🐧📺"],
      ],
      win: ["pux_win", "¡Partido visto, besos de las 2 MILFs cobrados y bomba de humo pa' la casa! 💨💋"],
      movelist: [
        ["[R]  (SIN BARRA / 1 BARRA)", "BOMBA DE HUMO (BRUMA EN TODO EL ESCENARIO)"],
        ["← + [R]  (O 2 BARRAS)", "EL AUTO EN SEGUNDO PLANO (ELEVA RIVALES)"],
        ["[V / I]  (PUÑO FUERTE)", "GOLPE DE ESCALÍMETRO ARQUITECTÓNICO"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡LAS 2 MILFs DE TINDER!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡BOMBA DE HUMO DE FIESTA!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡AUTO EN SEGUNDO PLANO POR LOS AIRES!"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡SILLÓN VIENDO LA UC + BESOS MILF!"],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡DESAPARECIÓ SIN DESPEDIRSE!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡PLANOS EN LLAMAS DE TINDER!"],
      ],
    },
    paranoia: {
      key: "paranoia",
      name: "RODRIGO PARANOIA",
      short: "R. PARANOIA",
      title: "PERIODISTA ESCÉPTICO · AMIGO DE SUS AMIGOS",
      badgeNum: "🎙️",
      isCyclist: false,
      hasBeard: true,
      primaryCol: "#7d532c",
      secondaryCol: "#1e3a5f",
      sleeveCol: "#7d532c",
      helmetCol: "#2b1d14",
      portraitBg: "#c97a2b",
      panel: "#2c3554",
      band: "#ffd23b",
      sc1: "#c97a2b",
      sc2: "#ff4e9b",
      bubble: "#fff8e8",
      nameCol: "#ffd23b",
      specialRange: 610,
      special: { name: "¡FLASH CEGADOR DE PRENSA!", proj: "flash" },
      superMove: { name: "¡CRISIS DE PARANOIA EN VIVO!" },
      ultraName: 'ULTRA: ¡LOS DEJAMOS "CONDÓN" RODRIGO PARANOIA!',
      assistName: "¡AFTER OFFICE CON LOS DEL CLINIC!",
      humilName: "¡SE FUE DE AFTER OFFICE CON LOS DEL CLINIC!",
      fatalName: "¡SAPEE! ¡ENTREVISTA CON LA MEDIA CAÑA!",
      taunts: [
        ["par_1", "¡Weón, la media caña! Pero por los cabros siempre aperro... ¡SAPEE! 🎙️"],
        ["par_2", "¡Voy al cumple de la Chofa después de esta mocha! ¿Seguro no es una trampa? 📸"],
        ["par_3", "¡Me fui de after office con los del Clinic y quedé perseguido! ¡Más bien loquita! 🍺"],
        ["par_4", "¡Tranqui compadre, somos amigos, pero igual revisemos la fuente! ¡SAPEE! 📰"],
      ],
      win: ["par_win", "¡Buena mocha cabros, puro cariño! Ahora voy al cumple de la Chofa... ¡SAPEE! 🎙️🍻"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "FLASH CEGADOR DE PRENSA (PROYECTIL)"],
        ["[F / V / G / B]", "MICROFONAZO DE PRENSA & CÁMARA"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡AFTER OFFICE CON LOS DEL CLINIC!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡NOTA EN VIVO DESDE EL CUMPLE DE LA CHOFA!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡CRISIS DE PARANOIA EN VIVO!"],
        ["[RT]  (3 BARRAS · L)", 'ULTRA: ¡LOS DEJAMOS "CONDÓN" RODRIGO PARANOIA!'],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡AFTER OFFICE CON LOS DEL CLINIC!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡SAPEE! ¡ENTREVISTA CON LA MEDIA CAÑA!"],
      ],
    },
    simone: {
      key: "simone",
      name: "SIMONE DE PARÍS",
      short: "SIMONE PARÍS",
      title: "JEFE FINAL · MALABARISTA ARTISTA EN COMBI (10 AÑOS EN FRANCIA)",
      badgeNum: "🎪",
      isBoss: true,
      isCyclist: false,
      hasBeard: true,
      primaryCol: "#1e2e4a",
      secondaryCol: "#ef4135",
      sleeveCol: "#e8eef5",
      helmetCol: "#191c28",
      portraitBg: "#7a1428",
      panel: "#4a0f22",
      band: "#ffd23b",
      sc1: "#0055a4",
      sc2: "#ef4135",
      bubble: "#fff4ec",
      nameCol: "#ffd23b",
      specialRange: 640,
      special: { name: "¡BAGUETTE & CLAVAS EN LLAMAS!", proj: "baguette" },
      superMove: { name: "¡SUPER SNAIL LICK (¡SLURP!) 🐌!" },
      ultraName: "ULTRA: ¡CIRCO DE PARÍS · MALABARES CRÍTICOS!",
      assistName: "¡LA COMBI ARTÍSTICA DE PARÍS!",
      humilName: "¡TE COBRÓ ENTRADA AL CIRCO CALLEJERO!",
      fatalName: "¡APLASTADO POR LA COMBI Y 100 BAGUETTES!",
      taunts: [
        ["sim_1", "¡Diez años en París haciendo malabares en la combi y viviendo del arte, mon ami! 🎪🥐"],
        ["sim_2", "¡Soy el Jefe Final! ¡Prueba el poder del caracol francés ¡SLURP! 🐌✨"],
        ["sim_3", "¡Torre Eiffel en llamas y clavas volando! ¿Creíste que la historia terminaba fácil? 🔥"],
      ],
      win: ["sim_win", "¡Oh là là! ¡El arte callejero y mi combi de París mandan en el torneo! 🇫🇷🎪"],
      movelist: [
        ["↓ ↘ → + [X]  (O TECLA R)", "BAGUETTE TOSS (PROYECTIL DE PAN Y CLAVA)"],
        ["[F / V / G / B]", "MALABARISMO CON CLAVAS & PARO DE MANOS EN BAGUETTE"],
        ["[RB]  (TECLA E / O)", "APOYO: ¡LA COMBI ARTÍSTICA DE PARÍS!"],
        ["[RT]  (1 BARRA · R)", "ESPECIAL: ¡ACROBACIA DE CIRCO FRANCÉS!"],
        ["← + [RT]  (2 BARRAS · ESPACIO)", "SÚPER: ¡SUPER SNAIL LICK (¡SLURP!) 🐌!"],
        ["[RT]  (3 BARRAS · L)", "ULTRA: ¡GRAN FINALE DE PARÍS EN LLAMAS!"],
        ["↓ ↓ + [RT]  (EN ¡ACÁBALO WN!)", "HUMILLACIÓN: ¡BOINA Y CARACOL EN LA CARA!"],
        ["↓ ↓ + [Y]   (EN ¡ACÁBALO WN!)", "REMATE: ¡ATROPELLO BOHEMIO EN LA COMBI!"],
      ],
    },
  };

  // Estadísticas según Estilo de Pelea (Ficha 8 Amigos · Fila 33)
  const STYLE_STATS = {
    balanced: { label: "EQUILIBRADO", hp: 100, speed: 365, dmgMult: 1.0, dashSpeed: 740, jumpVy: 1020, col: "#3ff0ff" },
    fast:     { label: "VELOZ",       hp: 92,  speed: 425, dmgMult: 0.95, dashSpeed: 840, jumpVy: 1070, col: "#3bff7a" },
    heavy:    { label: "HEAVY",       hp: 118, speed: 315, dmgMult: 1.15, dashSpeed: 660, jumpVy: 970,  col: "#ff8c2a" },
  };

  // Integración completa de la Ficha Excel ("Ficha 8 Amigos") para los 11 luchadores
  const FICHA_DATA = {
    ignacioflores: {
      name: "IGNACIO PATRICIO FLORES JIMENEZ",
      short: "IGNACIO PATRICIO FLORES JIMENEZ",
      title: '"FRED"',
      style: "balanced",
      voiceProfile: { basePitch: 1.08, baseRate: 1.05, blipFreq: 225 },
      assistPartner: "paranoia",
      assistPartnerLabel: "Yoyi",
      special: { name: "Uber a Colón con Málaga", proj: "uber", desc: "Lanza un ícono de Uber a toda velocidad" },
      dashMove: { name: "Vínculo amoroso", kind: "hug", desc: "Abraza al rival y lo empuja lejos", sprite: "ignacioflores-hug" },
      superMove: { name: "Tormenta de caspa", kind: "dandruff", desc: "Explosión dramática y nieve de caspa desde su cabeza" },
      ultraMove: { name: "Sale batido", kind: "diplomas", desc: "Combo 10 hits a puros batidos que giran a su alrededor", sprite: "ignacioflores-batido" },
      fatalMove: { name: "Silbido nazi", kind: "whistle", desc: "Duerme 2s con silbido saturado y remata con vendaval", sprite: "ignacioflores-whistle" },
      voiceLines: {
        intro: "¡Acá no hay recreo, compadre!",
        power: "Oye, ¿pa dónde vai? Aaah, yo también me puedo ir con ustedes",
        super: "Hasta el amanecer por el yoyi",
        ultra: "Sale batido",
        assist: "Yoyiiitoo",
        taunt: "Soy la raja",
        hurt: "Soy mejor compañero, no saco de boxeo",
        dizzy: "¡No si no estoy actuando!",
        ko: "No estoy de acuerdo",
        win: "Como siempre, toco y me voy",
        fatal: "Soy la raja",
      },
    },
    paranoia: {
      name: "RODRIGO PARANOIA",
      short: "RODRIGO PARANOIA",
      title: '"EL HALCÓN DE PERAGALLO"',
      style: "balanced",
      voiceProfile: { basePitch: 0.96, baseRate: 1.04, blipFreq: 195 },
      assistPartner: "benja",
      assistPartnerLabel: "Benja",
      special: { name: "Mándame la dirección", proj: "gmaps", desc: "Lanza un pin gigante de Google Maps" },
      dashMove: { name: "Modo Tilikum", kind: "tilikum", desc: "Aparece la orca Tilikum embistiendo al rival", sprite: "paranoia-tilikum" },
      superMove: { name: "Paranoia", kind: "condom", desc: "Lo cubre un condón protector (daño + defensa)", sprite: "paranoia-condom-shield" },
      ultraMove: { name: "Hasta el amanecer por mí", kind: "africano", desc: "Hace un africano imparable de 10 hits" },
      fatalMove: { name: "El toro Zampedri", kind: "zampedri", desc: "Gesto de la franja y aparece Zampedri aplastando", sprite: "paranoia-zampedri" },
      voiceLines: {
        intro: "La mansa corneta",
        power: "Mándame la dirección",
        super: "¡Modo paranoia!",
        ultra: "¡Hasta el amanecer por mí!",
        assist: "Oye, diucs",
        taunt: "Ya, pero ¿cuál es tu fuente?",
        hurt: "¡Poolooo!",
        dizzy: "¡Teereee!",
        ko: "Pero que quede en off",
        win: "¡¿Una piscola para celebrar?!",
        fatal: "¿Rares? ¿De dónde sacaste esa wea?",
      },
    },
    rodri: {
      name: "EL RODRI",
      short: "EL RODRI",
      title: '"THE MONEYMAKER"',
      style: "heavy",
      voiceProfile: { basePitch: 0.78, baseRate: 0.96, blipFreq: 155 },
      assistPartner: "simone",
      assistPartnerLabel: "Simón",
      special: { name: "Nest", proj: "nest", desc: "Lanza logos de Nest como proyectiles" },
      dashMove: { name: "Stonks (meme)", kind: "stonks", desc: "Se impulsa en flecha verde bursátil dejando billetes", sprite: "rodri-stonks" },
      superMove: { name: "Lluvia de dólares", kind: "dollars", desc: "Caen dólares del cielo golpeando por toda la arena" },
      ultraMove: { name: "Maletín de dinero", kind: "briefcase", desc: "Combo 10 hits con maletín explotado de billetes" },
      fatalMove: { name: "Escalada en búlder", kind: "boulder", desc: "Escala un muro de búlder y salta aplastando al rival", sprite: "rodri-boulder" },
      voiceLines: {
        intro: "Transformamos información en éxito empresarial",
        power: "¡Optimízate!",
        super: "¡Lluvia de dólares!",
        ultra: "¡El dinero no compra la victoria… pero sí tu derrota!",
        assist: "Ayúdame, compadre",
        taunt: "¡Weón, pussy!",
        hurt: "¡¿Eso fue un combo o un masaje?! ¡Jajaja!",
        dizzy: "¡Mis acciones… están cayendo!",
        ko: "¡Mis negocios… noooo!",
        win: "¡Negocio cerrado, rival liquidado!",
        fatal: "¡Estás despedido… de la vida!",
      },
    },
    inker69: {
      name: "INKER.69",
      short: "INKER.69",
      title: '"EL SINDICALISTA"',
      style: "fast",
      voiceProfile: { basePitch: 1.04, baseRate: 1.07, blipFreq: 235 },
      assistPartner: "rodri",
      assistPartnerLabel: "Rodri",
      special: { name: "¿Quieres ver gotas?", proj: "ink", desc: "Dispara chorros de tinta negra vectorial" },
      dashMove: { name: "Scooter hétero", kind: "scooter", desc: "Intenta atropellar al rival en su scooter eléctrico", sprite: "inker69-scooter" },
      superMove: { name: "Su brochazo", kind: "brush", desc: "Triple combo devastador con su lápiz/pincel gigante" },
      ultraMove: { name: "Tinta mortal", kind: "inkfist", desc: "Puño gigante de tinta cómic que aplasta al enemigo", sprite: "inker69-inkfist" },
      fatalMove: { name: "¡FIN DEL ARCO, NASHEEE!", kind: "manga", desc: "Manga gigante atrapa al rival y lo cierra de golpe", sprite: "inker69-manga" },
      voiceLines: {
        intro: "Estoy muy chupete inside",
        power: "¿Quieres ver gotas?",
        super: "Brochazo de manual anananashei",
        ultra: "Omae no monogatari wa, kono koma de owari da!",
        assist: "Rodri, mi amor",
        taunt: "¿Esa polera es retro?",
        hurt: "¡Ey! Me dolió, pero no tanto como ella",
        dizzy: "Nasheeee",
        ko: "¡OTRA VEZ ME DEJARON HECHO MIERDA…!",
        win: "¡Ahí tenís gordo puto! ¡Te la dedico pix!",
        fatal: "¡SE ACABÓ TU ARCO… Y NO HAY SEGUNDA TEMPORADA!",
      },
    },
    benja: {
      name: "BENJA",
      short: "BENJA",
      title: '"EL CALAVERA"',
      style: "balanced",
      voiceProfile: { basePitch: 0.92, baseRate: 1.02, blipFreq: 185 },
      assistPartner: "luisluis",
      assistPartnerLabel: "Lucho",
      special: { name: "Exploding Kittens", proj: "kittens", desc: "Lanza cajas explosivas de Exploding Kittens" },
      dashMove: { name: "Patada fotovoltaica", kind: "solarkick", desc: "Pierna amarillo eléctrico + explosión de luz y chispas", sprite: "benja-solarkick" },
      superMove: { name: "Clavada sangrienta", kind: "dunk", desc: "Aparece cancha de básquetbol, hace clavada y llueve sangre", sprite: "benja-dunk" },
      ultraMove: { name: "¡Tormenta patagona!", kind: "patagonia", desc: "Viento austral + 12 patadas consecutivas a velocidad extrema" },
      fatalMove: { name: "Energía solar", kind: "solar", desc: "Aparece un gran sol y paneles solares que explotan", sprite: "benja-solarpanel" },
      voiceLines: {
        intro: "I wanna fuck there",
        power: "¡Exploding Kittens!",
        super: "¡Clavada sangrienta!",
        ultra: "¡Tormenta patagona!",
        assist: "Dónde está frozono",
        taunt: "No estoy peliando, solo tengo razón",
        hurt: "Calmao nomá que te saco el kittens",
        dizzy: "Lléame pa la casa",
        ko: "Yo pensaba que la estaba haciendo",
        win: "¡18 PISCOLAS, CERO DERROTAS!",
        fatal: "NIVELES DE YA PARA",
      },
    },
    luisluis: {
      name: "LUISLUIS",
      short: "LUIS LUIS",
      title: '"EL HUEÓN DE LA BICI"',
      style: "fast",
      voiceProfile: { basePitch: 1.02, baseRate: 1.06, blipFreq: 215 },
      assistPartner: "inker69",
      assistPartnerLabel: "Mati",
      special: { name: "Bandada", proj: "birds", desc: "Lanza una bandada de pajaritos contra el rival" },
      dashMove: { name: "Derrape", kind: "bikedrift", desc: "Derrapa a toda velocidad con su bicicleta Gravel #49" },
      superMove: { name: "Frozono", kind: "frozono", desc: "Se transforma en Frozono (10s) y dispara ráfaga de hielo" },
      ultraMove: { name: "Boomerang", kind: "boomerang", desc: "Tira la bici/sillín como boomerang flotando mientras vuelve", sprite: "luisluis-seat" },
      fatalMove: { name: "Wheelie", kind: "wheelie", desc: "Hace un wheelie y remata aplastando con la rueda trasera", sprite: "luisluis-wheelie" },
      voiceLines: {
        intro: "¿Podí comprarme chelas y después te las pago?",
        power: "Pío pío, pío pío",
        super: "Trolín trolín",
        ultra: "¡Es más cómodo andar sin sillín!",
        assist: "Hey, Inker",
        taunt: "Gracias por las chelas, ahí te pago",
        hurt: "Cuidado con la horquilla weón",
        dizzy: "Mira como en Juan Gómez Millas",
        ko: "Todo por usar la bici sin asiento",
        win: "Te derrotó el hijo pródigo de Taltal",
        fatal: "The New York Legend is back!",
      },
    },
    pux: {
      name: "PIXI",
      short: "PIXI",
      title: '"EL SOCIALMEDIA"',
      style: "heavy",
      voiceProfile: { basePitch: 0.86, baseRate: 0.99, blipFreq: 175 },
      assistPartner: "javi",
      assistPartnerLabel: "Javi",
      special: { name: "Bomba de Humo", proj: "smokecan", desc: "Lanza una bomba de humo que humea todo el mapa" },
      dashMove: { name: "Te paso ruea'", kind: "puxcar", desc: "Viene en su auto a toda velocidad y atropella al rival" },
      superMove: { name: "Bomba de Humo", kind: "smoketp", desc: "Tira bomba de humo y se teletransporta detrás del rival" },
      ultraMove: { name: "Tinderazo", kind: "tinderazo", desc: "Hace match en Tinder con 2 MILFs que atacan en combo" },
      fatalMove: { name: "LA UC-TÁRTIDA", kind: "uctartida", desc: "Logo gigante de Católica congela al rival y lo rompe", sprite: "pux-uc-ice" },
      voiceLines: {
        intro: "Lorea como te dejo pa la cagá sin dejar de respetar a las minorías",
        power: "It's a Match!",
        super: "¿Despedirse? No lo creo",
        ultra: "¡Vengan mis reinas de Tinder!",
        assist: "¡Paridad de género activada!",
        taunt: "¿Te creí mejor que mí?",
        hurt: "Ah mi plexo",
        dizzy: "Oh no, ya no distingo micromachismos",
        ko: "Me dejé ganar",
        win: "Doy clases los jueves, no cobro mucho",
        fatal: "¡Al fin no soy segundo!",
      },
    },
    nekevera: {
      name: "EL NEKE VERA",
      short: "NEKE VERA",
      title: '"EL DE KENYA"',
      style: "balanced",
      voiceProfile: { basePitch: 0.98, baseRate: 1.03, blipFreq: 205 },
      assistPartner: "paputo",
      assistPartnerLabel: "Papo",
      special: { name: "¿Pero cómo?", proj: "qmark", desc: "Lanza signos de interrogación gigantes como proyectiles" },
      dashMove: { name: "Hasta el -1", kind: "perreo", desc: "Posición de perreo sucio arremetiendo contra el rival", sprite: "nekevera-perreo" },
      superMove: { name: "No hay remedio", kind: "cumbia", desc: "Saca micrófono cantando No hay remedio con ondas de sonido", sprite: "nekevera-mic" },
      ultraMove: { name: "Care piter inverso", kind: "carepiter", desc: "Hace que el rival apague tele dejándolo aturdido 3s + combo" },
      fatalMove: { name: "Canguro", kind: "canguro", desc: "Saca un canguro del bolsillo que masacra al rival" },
      voiceLines: {
        intro: "Démosle rápido que tengo que sacar al poroto",
        power: "¿Pero cómo?",
        super: "No hay remeeeedio",
        ultra: "¿Y ahora quién es el care piter!?",
        assist: "Cacha el papés",
        taunt: "Hasta el poroto me entretiene más",
        hurt: "¡WIPI! ¡WIPI!",
        dizzy: "Parece que fue mucha cumbia por hoy",
        ko: "Yiaa paaara",
        win: "¡Cumbia nena!",
        fatal: "¿Quería cumbia casera?",
      },
    },
    javi: {
      name: "JAVI",
      short: "JAVI",
      title: '"LA JAVI"',
      style: "fast",
      voiceProfile: { basePitch: 1.38, baseRate: 1.06, blipFreq: 320 },
      assistPartner: "ignacioflores",
      assistPartnerLabel: "Igna",
      special: { name: "Yo abro los panes", proj: "marraqueta", desc: "Lanza marraquetas abiertas como proyectiles" },
      dashMove: { name: "¡Pipe!", kind: "pipecar", desc: "Aparece el Pipe en auto y choca al rival", sprite: "javi-pipe-car" },
      superMove: { name: "Tu chasquilla está muy larga", kind: "scissors", desc: "Saca unas tijeras enormes y corta al rival", sprite: "javi-scissors" },
      ultraMove: { name: "Al seco", kind: "alseco", desc: "Se toma una piscola al seco y se vuelve loca golpeando", sprite: "javi-piscola" },
      fatalMove: { name: "Yo cierro los panes", kind: "closepanes", desc: "Los bordes izq/der de la pantalla se cierran aplastando" },
      voiceLines: {
        intro: "Aparezco solo para sacarles la chucha",
        power: "Yo abro los panes",
        super: "Tu chasquilla está muy larga",
        ultra: "Por esto ya no tomo piscola",
        assist: "¡Dónde está el igna!",
        taunt: "¿En serio le vai a pegar a una mujer?",
        hurt: "¡IIIIIIIIIIII!",
        dizzy: "¿Pipe nos vamos?",
        ko: "¡Chao! No me ven hasta el próximo año",
        win: "Soy seca",
        fatal: "Yo cierro los panes",
      },
    },
    paputo: {
      name: "PAPUTO",
      short: "PAPUTO",
      title: '"EL ROOMIE DEL BENJA"',
      style: "heavy",
      voiceProfile: { basePitch: 0.82, baseRate: 0.93, blipFreq: 165 },
      assistPartner: "pux",
      assistPartnerLabel: "Pixi (Pux)",
      special: { name: "¡TOMA, DESDE ARICA!", proj: "morro", desc: "Arranca un Morro de Arica miniatura y lo lanza con explosión", sprite: "paputo-morro" },
      dashMove: { name: "Papito tómese una piscola", kind: "piscola", desc: "Arremete contra el rival golpeándolo con botella de pisco" },
      superMove: { name: "Así como estar... estar calzado!", kind: "ring", desc: "Saca un anillo de compromiso que inmoviliza al rival", sprite: "paputo-ring" },
      ultraMove: { name: "Se atora", kind: "greensmoke", desc: "Tira nube de humo verde mareando y golpeando al rival" },
      fatalMove: { name: "El eterno", kind: "monumental", desc: "Aparece el Estadio Monumental de fondo y remata albo", sprite: "paputo-monumental" },
      voiceLines: {
        intro: "Big dick is back in town",
        power: "¡TOMA, DESDE ARICA!",
        super: "Así como estar... ¡estar calzado!",
        ultra: "Tranqui si esta wea no pega",
        assist: "Oe, pux",
        taunt: "¿Aaa te tirita la pera o eris madre?",
        hurt: "¡Calmao nomáaa!",
        dizzy: "Estaban de la deterán",
        ko: "¡PERDÍ LA PELEA… PERO EL ALBO NUNCA MUERE!",
        win: "¡MI ÚNICO DÍA LIBRE Y ME HACÍ PELEAR CON VOH!",
        fatal: "Saaaaaben que el Albo es el más popular",
      },
    },
    simone: {
      name: "SIMONE DE FRANCE",
      short: "SIMONE",
      title: '"EL FRANCHUTE"',
      style: "fast",
      voiceProfile: { basePitch: 1.12, baseRate: 1.07, blipFreq: 245, introLang: "fr-FR" },
      assistPartner: "nekevera",
      assistPartnerLabel: "Queno",
      special: { name: "Malabares", proj: "clavas", desc: "Lanza clavas de malabares girando en llamas" },
      dashMove: { name: "Baila", kind: "dance", desc: "Se mueve raro bailando mientras arremete contra el rival", sprite: "simone-dance" },
      superMove: { name: "Pan francés", kind: "baguette", desc: "Golpea en ráfaga brutal con Baguettes francesas" },
      ultraMove: { name: "Ever for ever", kind: "everton", desc: "Aparece el logo de Everton y dispara rayos láser al rival", sprite: "simone-everton" },
      fatalMove: { name: "Malabar de la muerte", kind: "jugglekill", desc: "Malabarea con clavas y con el rival hasta rematarlo" },
      voiceLines: {
        intro: "Voulez vous coucher avec moi ce soir",
        power: "¡Oh là là! ¡Clavas francesas en llamas!",
        super: "¡Pan francés recién horneado, mon ami!",
        ultra: "¡Ever for ever! ¡Rayo láser de Viña del Mar!",
        assist: "¡Queno, mon ami, entra al circo!",
        taunt: "¡Diez años en París haciendo malabares en la combi, mon ami!",
        hurt: "¡Sacré bleu! ¡Cuidado con la boina!",
        dizzy: "¿Cuál de las dos era?",
        ko: "¡Oh non! ¡Se cayó la Torre Eiffel!",
        win: "¡Oh là là! ¡El arte callejero y mi combi mandan en el torneo!",
        fatal: "¡Malabar de la muerte! ¡Au revoir, mon ami!",
      },
    },
  };

  for (const [k, fd] of Object.entries(FICHA_DATA)) {
    const ch = CHARS[k];
    if (!ch) continue;
    ch.name = fd.name;
    ch.short = fd.short;
    ch.title = fd.title;
    ch.style = fd.style;
    ch.styleInfo = STYLE_STATS[fd.style] || STYLE_STATS.balanced;
    ch.voiceProfile = fd.voiceProfile;
    ch.assistPartner = fd.assistPartner;
    ch.assistPartnerLabel = fd.assistPartnerLabel;
    ch.special = fd.special;
    ch.dashMove = fd.dashMove;
    ch.superMove = fd.superMove;
    ch.ultraMove = fd.ultraMove;
    ch.ultraName = `ULTRA: ¡${fd.ultraMove.name.toUpperCase()}!`;
    ch.assistName = `¡APOYO: ${fd.assistPartnerLabel.toUpperCase()}!`;
    ch.fatalMove = fd.fatalMove;
    ch.fatalName = fd.fatalMove.name.toUpperCase();
    ch.humilName = fd.fatalMove.name.toUpperCase();
    ch.voiceLines = fd.voiceLines;
    ch.taunts = [[`${k}_taunt`, fd.voiceLines.taunt], ...(ch.taunts || []).slice(0, 1)];
    ch.win = [`${k}_win`, fd.voiceLines.win];
    ch.movelist = [
      ["↓ ↘ → + [X]  (O / R · 1 BARRA)", `ESPECIAL: ${fd.special.name.toUpperCase()} — ${fd.special.desc}`],
      ["↓ ↙ ← + [A]  (Q / LT · CD 3.5s)", `DASH: ${fd.dashMove.name.toUpperCase()} — ${fd.dashMove.desc}`],
      ["[R] / [L] / [RT]  (2 BARRAS)", `SÚPER: ${fd.superMove.name.toUpperCase()} — ${fd.superMove.desc}`],
      ["[M] / [H] / [RT]  (3 BARRAS)", `ULTRA: ${fd.ultraMove.name.toUpperCase()} — ${fd.ultraMove.desc}`],
      ["[E] / [P] / [RB]  (CD 8s)", `APOYO: LLAMA A ${fd.assistPartnerLabel.toUpperCase()} ("${fd.voiceLines.assist}")`],
      ["[C] / ↓ ↓ + [Y]  (EN ¡ACÁBALO!)", `NIMBUSALITY: ${fd.fatalMove.name.toUpperCase()} — ${fd.fatalMove.desc}`],
      ["[T] / [LB]  (CD 2.5s)", `BURLA (+PODER): "${fd.voiceLines.taunt}"`],
      ["[X]→[X]→[Y]→[B] · →↓↘+[Y]", "COMBO CADENA · GANCHO ANTIAÉREO · ←+[X] AGARRE"],
    ];
  }

  const ROSTER = ["luisluis", "benja", "ignacioflores", "nekevera", "javi", "paputo", "rodri", "inker69", "pux", "paranoia", "simone"];
  const BASE_ROSTER_KEYS = new Set(ROSTER);
  function isBlockedCustomFighter(c) {
    if (!c) return false;
    const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
    return norm(c.name) === "mati putoi" || norm(c.short) === "mati putoi";
  }
  const BOSS = "simone";
  const SECRET = "simone";
  let bossUnlocked = (() => {
    try {
      return localStorage.getItem("nimbus_simone_unlocked") === "1";
    } catch {
      return false;
    }
  })();
  function unlockBoss() {
    bossUnlocked = true;
    try {
      localStorage.setItem("nimbus_simone_unlocked", "1");
    } catch {}
  }
  const isCharLocked = (k) => k === BOSS && !bossUnlocked;
  let secretUnlocked = false;

  // Secreto: F x 10 por los 10 años de Simón en Francia (desbloquea a Simone)
  const SIMON_FRENCH_WORDS = [
    "Bonjour!",
    "Croissant!",
    "Baguette!",
    "Oh là là!",
    "Merci beaucoup!",
    "Sacré bleu!",
    "Voulez-vous!",
    "Fromage!",
    "C'est magnifique!",
    "Vive la France!",
  ];
  const simonSecret = {
    count: 0,
    toastText: "",
    toastT: 0,
    bannerOpen: false,
    bannerT: 0,
  };
  function triggerSimonFrenchPress() {
    if (bossUnlocked || simonSecret.bannerOpen) return false;
    simonSecret.count = Math.min(10, simonSecret.count + 1);
    const word = SIMON_FRENCH_WORDS[simonSecret.count - 1] || "Oh là là!";
    simonSecret.toastText = `🇫🇷 "${word}"  (F × ${simonSecret.count}/10)`;
    simonSecret.toastT = 2.4;
    tone(420 + simonSecret.count * 52, 0.13, "triangle", 0.25);
    speakText(word, 1.0, 1.02, true, false, {
      lang: "fr-FR",
      prio: VOICE_PRIO.CRITICAL,
      forceInterrupt: true,
    });
    if (simonSecret.count >= 10) {
      unlockBoss();
      secretUnlocked = true;
      simonSecret.bannerOpen = true;
      simonSecret.bannerT = 0;
      SFX.max();
    }
    return true;
  }
  function drawSimonSecretOverlay(dt) {
    if (simonSecret.toastT > 0) {
      simonSecret.toastT = Math.max(0, simonSecret.toastT - dt);
      if (!simonSecret.bannerOpen && simonSecret.toastText) {
        const a = Math.min(1, simonSecret.toastT * 2.5);
        ctx.save();
        ctx.globalAlpha = a;
        const bw = 540,
          bh = 46;
        const bx = W / 2 - bw / 2,
          by = 12;
        ctlRoundRect(bx, by, bw, bh, 10);
        ctx.fillStyle = "rgba(12, 10, 32, 0.94)";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#ffd23b";
        ctx.stroke();
        // Mini bandera francesa a la izquierda
        ctx.fillStyle = "#0055a4";
        ctx.fillRect(bx + 12, by + 11, 10, 24);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(bx + 22, by + 11, 10, 24);
        ctx.fillStyle = "#ef4135";
        ctx.fillRect(bx + 32, by + 11, 10, 24);
        richText(simonSecret.toastText, W / 2 + 16, by + bh / 2 + 2, 22, { color: "#ffe14a" });
        ctx.restore();
      }
    }
    if (!simonSecret.bannerOpen) return false;
    simonSecret.bannerT += dt;
    ctx.save();
    ctx.fillStyle = "rgba(6, 4, 18, 0.88)";
    ctx.fillRect(0, 0, W, H);
    const mw = 860,
      mh = 460;
    const mx = W / 2 - mw / 2,
      my = H / 2 - mh / 2;
    // Borde tricolor francés
    ctlRoundRect(mx - 6, my - 6, mw + 12, mh + 12, 20);
    const tri = ctx.createLinearGradient(mx, my, mx + mw, my);
    tri.addColorStop(0, "#0055a4");
    tri.addColorStop(0.5, "#ffffff");
    tri.addColorStop(1, "#ef4135");
    ctx.fillStyle = tri;
    ctx.fill();
    ctlRoundRect(mx, my, mw, mh, 16);
    ctx.fillStyle = "#140e2e";
    ctx.fill();

    if (CHARS[BOSS]) {
      portrait(CHARS[BOSS], mx + 36, my + 86, 220, 290, false, 0);
    }
    richText("🇫🇷 ¡FELICIDADES, DESCUBRISTE EL SECRETO! 🇫🇷", W / 2, my + 48, 30, { color: "#ffd23b" });
    richText("¡SIMONE DE PARÍS DESBLOQUEADO!", mx + 555, my + 148, 30, { color: "#59ff9a" });
    richText("F × 10 POR LOS 10 AÑOS DE", mx + 555, my + 225, 26, { color: "#ffffff" });
    richText("SIMÓN EN FRANCIA", mx + 555, my + 268, 34, { color: "#3ff0ff" });
    pixelText("¡OH LÀ LÀ! YA PUEDES ELEGIRLO EN TODOS LOS MODOS", mx + 555, my + 328, 10, "#ffe14a");
    pixelText("PULSA [ENTER / ESC / CLICK] PARA CONTINUAR", W / 2, my + mh - 30, 11, "#9fe3ff");
    ctx.restore();

    if (simonSecret.bannerT > 0.45 && (anyPressed("enter", " ", "escape", "backspace") || mouse.clicked)) {
      simonSecret.bannerOpen = false;
      SFX.select();
    }
    return true;
  }

  // Construir los sprites de todos los personajes base
  for (const k of Object.keys(CHARS)) {
    CHARS[k].frames = buildCharSprites(k, CHARS[k]);
  }

  // Cargar personajes creados automáticamente desde localStorage o window.NIMBUS_CUSTOM_CHARACTERS
  function registerCustomFighter(c) {
    if (!c || !c.id) return;
    const key = c.id.toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (!key || CHARS[key]) return key;
    const def = {
      key,
      name: (c.name || "NUEVO LUCHADOR").toUpperCase(),
      short: (c.short || c.name || "CUSTOM").toUpperCase().slice(0, 12),
      title: (c.title || "RETADOR PERSONALIZADO").toUpperCase(),
      badgeNum: c.badgeNum || "99",
      isCyclist: c.style ? c.style === "cyclist" : true,
      hasBeard: c.hasBeard ?? true,
      primaryCol: c.color1 || "#1e56d9",
      secondaryCol: c.color2 || "#e8384f",
      sleeveCol: "#8b93a6",
      helmetCol: c.color1 || "#222634",
      portraitBg: c.color2 || "#ffd23b",
      panel: c.color1 || "#1e56d9",
      band: c.color2 || "#e8384f",
      sc1: c.color1 || "#1e56d9",
      sc2: c.color2 || "#ffd23b",
      bubble: "#fffbec",
      nameCol: "#ffd23b",
      moves: {},
      specialRange: 560,
      special: { name: (c.specialName || "¡PODER ESPECIAL!").toUpperCase(), proj: "bottle" },
      superMove: { name: (c.superName || "¡SUPERPODER MÁXIMO!").toUpperCase() },
      ultraName: "ULTRA: " + (c.ultraName || "¡COMBINACIÓN ULTRA!").toUpperCase(),
      assistName: (c.assistName || "BICICLETA DE APOYO").toUpperCase(),
      humilName: (c.humilName || "HUMILLACIÓN EN RUTA").toUpperCase(),
      fatalName: (c.fatalName || "REMATE FINAL (¡HECHO PEBRE!)").toUpperCase(),
      taunts: [
        ["cust_1", c.quote || "¡PREPARADO PARA LA PELEA EN NIMBUS FIGHT! ⚡"],
        ["cust_2", "¡NADIE ME GANA EN ESTA RUTA!"],
      ],
      win: ["cust_win", c.quote || "¡VICTORIA IMPECABLE!"],
      movelist: [
        ["↓ ↘ → + [X]  (O / R · 1 BARRA)", "ESPECIAL: " + (c.specialName || "PODER ESPECIAL").toUpperCase()],
        ["[RB]  (E / P · CD 8s)", "APOYO: " + (c.assistName || "ASISTENCIA").toUpperCase()],
        ["[R] / [L] / [RT]  (2 BARRAS)", "SÚPER: " + (c.superName || "SUPERPODER").toUpperCase()],
        ["[M] / [H] / [RT]  (3 BARRAS)", "ULTRA: " + (c.ultraName || "ULTRA COMBO").toUpperCase()],
        ["↓ ↓ + [RT]  (EN ¡ACABA CON ÉL!)", "HUMILLACIÓN SECRETA"],
        ["[C] / ↓ ↓ + [Y]  (EN ¡ACABA CON ÉL!)", "REMATE: " + (c.fatalName || "FATALIDAD").toUpperCase()],
      ],
    };
    def.frames = buildCharSprites(key, def);
    if (c.photoDataUrl) {
      const im = new Image();
      im.src = c.photoDataUrl;
      IMG["ref-" + key] = im;
    }
    CHARS[key] = def;
    if (!ROSTER.includes(key)) ROSTER.push(key);
    return key;
  }

  function loadStoredCustomFighters() {
    try {
      const raw = localStorage.getItem("nimbus_custom_fighters");
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          const cleaned = list.filter((c) => !isBlockedCustomFighter(c));
          if (cleaned.length !== list.length) {
            localStorage.setItem("nimbus_custom_fighters", JSON.stringify(cleaned));
          }
          cleaned.forEach(registerCustomFighter);
        }
      }
    } catch (e) {}
    try {
      const rawLegacy = localStorage.getItem("nimbus_custom_characters_v1");
      if (rawLegacy) {
        const listLegacy = JSON.parse(rawLegacy);
        if (Array.isArray(listLegacy)) {
          const cleanedLegacy = listLegacy.filter((c) => !isBlockedCustomFighter(c));
          if (cleanedLegacy.length !== listLegacy.length) {
            localStorage.setItem("nimbus_custom_characters_v1", JSON.stringify(cleanedLegacy));
          }
        }
      }
    } catch (e) {}
  }
  loadStoredCustomFighters();

  function deleteCustomFighter(key) {
    if (!key || BASE_ROSTER_KEYS.has(key)) return false;
    const idx = ROSTER.indexOf(key);
    if (idx !== -1) ROSTER.splice(idx, 1);
    delete CHARS[key];
    delete IMG["ref-" + key];
    try {
      const raw = localStorage.getItem("nimbus_custom_fighters");
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) {
          const next = list.filter((c) => {
            const ck = String((c && c.id) || "").toLowerCase().replace(/[^a-z0-9_]/g, "");
            return ck !== key && !isBlockedCustomFighter(c);
          });
          localStorage.setItem("nimbus_custom_fighters", JSON.stringify(next));
        }
      }
    } catch (e) {}
    if (typeof game !== "undefined" && ROSTER.length > 0) {
      const clampIdx = (v, fallback) => {
        const i = Number.isInteger(v) ? Math.min(Math.max(0, v), ROSTER.length - 1) : fallback;
        return isCharLocked(ROSTER[i]) ? fallback : i;
      };
      game.selP1 = clampIdx(game.selP1, 0);
      game.selP2 = clampIdx(game.selP2, Math.min(1, ROSTER.length - 1));
      game.assistP1 = clampIdx(game.assistP1, 0);
      game.assistP2 = clampIdx(game.assistP2, Math.min(1, ROSTER.length - 1));
      game.selCursorP1 = clampIdx(game.selCursorP1, game.selP1);
      game.selCursorP2 = clampIdx(game.selCursorP2, game.selP2);
    }
    return true;
  }

  /* ---------------- Renderizado de texto estilo ConchetuFight (pixelText, richText, glyphText) ---------------- */
  const GX = ["#ff3b4e", "#ffd23b", "#39c6ff", "#b45bff", "#3bff7a", "#ff8a1f"];
  const ACC = { Á: "A", É: "E", Í: "I", Ó: "O", Ú: "U", Ñ: "N" };

  function pixelText(str, x, y, size, color = "#fff", align = "center", shadow = "#1d1430") {
    str = String(str ?? "");
    ctx.save();
    ctx.font = `${size}px 'Press Start 2P', monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const base = [...str].map((c) => ACC[c] || c).join("");
    const w = ctx.measureText(base).width;
    const x0 = align === "center" ? x - w / 2 : align === "right" ? x - w : x;
    if (shadow) {
      ctx.fillStyle = shadow;
      ctx.fillText(base, x0 + Math.max(2, size / 7), y + Math.max(2, size / 7));
    }
    ctx.fillStyle = color;
    ctx.fillText(base, x0, y);
    ctx.restore();
    return w;
  }

  function richText(str, x, y, size, o = {}) {
    str = String(str ?? "");
    ctx.save();
    ctx.font = `${o.italic ? "italic " : ""}bold ${size}px ${o.font || "'Lilita One', 'Chakra Petch', sans-serif"}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    const w = ctx.measureText(str).width;
    const x0 = o.align === "left" ? x : o.align === "right" ? x - w : x - w / 2;
    ctx.lineJoin = "round";
    if (o.stroke !== false) {
      ctx.strokeStyle = o.stroke || "#1d1430";
      ctx.lineWidth = o.lw ?? Math.max(4, size * 0.2);
      ctx.strokeText(str, x0, y);
    }
    ctx.fillStyle = o.color || "#ffffff";
    ctx.fillText(str, x0, y);
    ctx.restore();
    return w;
  }

  function measureRich(str, size) {
    ctx.save();
    ctx.font = `bold ${size}px 'Lilita One', 'Chakra Petch', sans-serif`;
    const w = ctx.measureText(String(str ?? "")).width;
    ctx.restore();
    return w;
  }

  const XB = { A: "#3bb84a", B: "#e3302d", X: "#2b6fe0", Y: "#f0bd22" };
  const GLYPH_W = { A: 30, B: 30, X: 30, Y: 30, LB: 40, RB: 40, LT: 38, RT: 38, START: 54, BACK: 50, LS: 30, DP: 30 };

  function rrect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBtnGlyph(name, x, y, s = 1, lit = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (XB[name]) {
      ctx.fillStyle = "#14101f";
      ctx.beginPath();
      ctx.arc(0, 2, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lit ? "#ffffff" : XB[name];
      ctx.beginPath();
      ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "bold 14px 'Lilita One', sans-serif";
      ctx.fillStyle = lit ? "#14101f" : "#ffffff";
      ctx.fillText(name, 0, 1);
    } else {
      const w = (GLYPH_W[name] || 36) - 6,
        h = name === "LT" || name === "RT" ? 22 : 18;
      ctx.fillStyle = "#14101f";
      rrect(-w / 2, -h / 2 + 2, w, h, 6);
      ctx.fill();
      ctx.fillStyle = lit ? "#ffffff" : "#4a4a5e";
      rrect(-w / 2, -h / 2, w, h, 6);
      ctx.fill();
      ctx.strokeStyle = "#c9c4dc";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = `bold ${name.length > 2 ? 10 : 12}px 'Lilita One', sans-serif`;
      ctx.fillStyle = lit ? "#1d1430" : "#ffffff";
      ctx.fillText(name, 0, 1);
    }
    ctx.restore();
  }

  function pixelW(str, size) {
    ctx.save();
    ctx.font = `${size}px 'Press Start 2P', monospace`;
    const w = ctx.measureText([...str].map((c) => ACC[c] || c).join("")).width;
    ctx.restore();
    return w;
  }

  function glyphText(str, x, y, size, color = "#fff", align = "left") {
    const parts = String(str).split(/(\[(?:X|Y|A|B|LB|RB|LT|RT|START|BACK|LS|DP)\])/).filter((p) => p !== "");
    const s = size / 13;
    const gOf = (p) => (p[0] === "[" && GLYPH_W[p.slice(1, -1)] ? p.slice(1, -1) : null);
    const wOf = (p) => (gOf(p) ? GLYPH_W[gOf(p)] * s : pixelW(p, size));
    const total = parts.reduce((a, p) => a + wOf(p), 0);
    let cx = align === "center" ? x - total / 2 : align === "right" ? x - total : x;
    for (const p of parts) {
      const w = wOf(p),
        g = gOf(p);
      if (g) drawBtnGlyph(g, cx + w / 2, y, s);
      else pixelText(p, cx, y, size, color, "left", null);
      cx += w;
    }
    return total;
  }

  /* ---------------- Cámara 2.5D, Partículas, Globos de Diálogo y Textos de Impacto ---------------- */
  let particles = [];
  let projectiles = [];
  let texts = [];
  let bubbles = [];
  let sparks = [];
  let assists = [];
  let hitStop = 0;
  let slowmo = 1;
  let slowmoT = 0;
  let flash = 0;
  let shakeT = 0;
  let shakeAmp = 0;

  function setSlowmo(val, ms = 0) {
    slowmo = Number.isFinite(val) ? val : 1;
    slowmoT = ms > 0 ? ms / 1000 : 0;
  }

  const SMASH_SCREEN_GROUND = 545;
  const SMASH_FIGHTER_SCALE = 0.74;

  const cam = { x: W / 2, y: 0, z: 1, tilt: 0, kick: 0, focus: null };
  function camReset() {
    cam.x = W / 2;
    cam.y = 0;
    cam.z = isSmashMode() ? 0.72 : 1;
    cam.tilt = 0;
    cam.kick = 0;
    cam.focus = null;
  }
  function camUpdate(dt, fs) {
    if (!Number.isFinite(cam.x)) cam.x = W / 2;
    if (!Number.isFinite(cam.z) || cam.z < 0.2 || cam.z > 3) cam.z = isSmashMode() ? 0.72 : 1;
    if (!fs || !fs.length) return;
    let tx = W / 2,
      ty = 0,
      tz = 1.0;
    if (cam.focus && cam.focus.t > 0) {
      cam.focus.t -= dt;
      tx = Number.isFinite(cam.focus.x) ? cam.focus.x : W / 2;
      ty = Number.isFinite(cam.focus.y) ? cam.focus.y : 0;
      tz = Number.isFinite(cam.focus.z) ? cam.focus.z : 1.15;
    } else if (isSmashMode()) {
      const xs = fs.map((f) => clamp(Number.isFinite(f.x) ? f.x : W / 2, SMASH_STAGE_L - 120, SMASH_STAGE_R + 120));
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      tx = clamp((minX + maxX) / 2, W / 2 - 140, W / 2 + 140);
      const dist = maxX - minX;
      tz = clamp(0.80 - (dist / 1600) * 0.14, 0.66, 0.80);
    } else if (fs.length > 2) {
      const xs = fs.map((f) => clamp(Number.isFinite(f.x) ? f.x : W / 2, 40, W - 40));
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      tx = (minX + maxX) / 2;
      const dist = maxX - minX;
      tz = clamp(1.08 - (dist / 1150) * 0.12, 0.96, 1.08);
    } else if (fs.length >= 2) {
      const x0 = Number.isFinite(fs[0].x) ? fs[0].x : W / 2;
      const x1 = Number.isFinite(fs[1].x) ? fs[1].x : W / 2;
      tx = (x0 + x1) / 2;
      const dist = Math.abs(x0 - x1);
      tz = clamp(1.12 - (dist / 950) * 0.14, 1.0, 1.14);
    }
    const minZoom = isSmashMode() ? 0.4 : 1.0;
    const safeTz = clamp(Number.isFinite(tz) ? tz : 1, minZoom, 2.2);
    const targetCamX = isSmashMode() ? tx : clamp(tx, W / (2 * safeTz), W - W / (2 * safeTz));
    cam.x = lerp(cam.x, targetCamX, Math.min(1, dt * 7));
    cam.y = lerp(Number.isFinite(cam.y) ? cam.y : 0, ty, Math.min(1, dt * 7));
    cam.z = clamp(lerp(cam.z, safeTz + (Number.isFinite(cam.kick) ? cam.kick : 0), Math.min(1, dt * 7)), minZoom, 2.5);
    if (!isSmashMode()) {
      const halfVis = W / (2 * cam.z);
      cam.x = clamp(cam.x, halfVis, W - halfVis);
    }
    cam.kick = Math.max(0, (Number.isFinite(cam.kick) ? cam.kick : 0) - dt * 0.4);
  }
  function camApply() {
    if (!Number.isFinite(cam.x)) cam.x = W / 2;
    if (!Number.isFinite(cam.y)) cam.y = 0;
    if (!Number.isFinite(cam.z) || cam.z < 0.2 || cam.z > 3) cam.z = 1;
    const gy = isSmashMode() ? SMASH_SCREEN_GROUND : GROUND;
    ctx.translate(W / 2, gy + cam.y * cam.z);
    ctx.scale(cam.z, cam.z);
    ctx.translate(-cam.x, -GROUND);
  }
  function worldToScreen(wx, wy) {
    const gy = isSmashMode() ? SMASH_SCREEN_GROUND : GROUND;
    const cx = Number.isFinite(cam.x) ? cam.x : W / 2;
    const cy = Number.isFinite(cam.y) ? cam.y : 0;
    const cz = Number.isFinite(cam.z) && cam.z > 0.1 ? cam.z : 1;
    return {
      x: (wx - cx) * cz + W / 2,
      y: (wy - GROUND + cy) * cz + gy,
    };
  }
  function shake(dur, amp) {
    shakeT = Math.max(shakeT, dur);
    shakeAmp = Math.max(shakeAmp, amp);
  }

  function burst(x, y, n, cols, o = {}) {
    const vx = o.vx || [-280, 280],
      vy = o.vy || [-420, -60];
    const sz = o.size || [6, 12];
    for (let i = 0; i < n; i++) {
      particles.push({
        x,
        y,
        vx: rand(vx[0], vx[1]),
        vy: rand(vy[0], vy[1]),
        g: o.g ?? 900,
        c: pick(cols),
        s: rand(sz[0], sz[1]),
        t: 0,
        life: o.life || rand(0.35, 0.7),
      });
    }
    if (particles.length > 360) particles.splice(0, particles.length - 360);
  }
  function spark(x, y, size = 100, kind = "hit") {
    sparks.push({ x, y, size, kind, rot: rand(0, Math.PI * 2), t: 0, life: 0.22 });
    if (sparks.length > 80) sparks.splice(0, sparks.length - 80);
  }
  function popText(x, y, str, o = {}) {
    texts.push({
      x,
      y,
      str,
      size: o.size || 40,
      color: o.color || "#ffe14a",
      rot: o.rot ?? rand(-0.08, 0.08),
      vy: o.vy ?? -70,
      t: 0,
      life: o.life || 0.85,
    });
    if (texts.length > 32) texts.splice(0, texts.length - 32);
  }
  function say(f, text, life = 1.7, opts = {}) {
    if (!f || !text) return;
    if (!f.voiceAssign) {
      assignMatchVoices(game.fighters && game.fighters.length ? game.fighters : [f]);
    }
    const va = f.voiceAssign || {};
    const prio = opts.prio ?? VOICE_PRIO.ACTION;
    // Solo mostramos burbuja visual si tiene permiso de prioridad o es el hablante actual o no está en cooldown
    bubbles = bubbles.filter((b) => b.f !== f);
    bubbles.push({ f, text, t: 0, life });
    if (bubbles.length > 10) bubbles.splice(0, bubbles.length - 10);
    const isFem = !!f.def?.voiceFemale;
    speakText(
      text,
      va.pitch || (isFem ? 1.38 : 0.96),
      va.rate || 1.04,
      prio >= VOICE_PRIO.CLIMAX,
      isFem,
      {
        speaker: f,
        voice: va.voice || null,
        blipFreq: va.blipFreq || null,
        slotIdx: va.slotIdx || f.slot || 0,
        lang: opts.lang || null,
        prio,
        audioUrl: opts.audioUrl || null,
        category: opts.category || null,
        cd: opts.cd || 0,
        forceInterrupt: !!opts.forceInterrupt,
        onDone: opts.onDone || null,
      }
    );
  }

  function sayLine(f, lineKey, life = 1.8, opts = {}) {
    if (!f || !f.def) return;
    const lines = f.def.voiceLines || {};
    const txt = lines[lineKey];
    if (!txt) return;
    const lang = lineKey === "intro" && f.def.voiceProfile?.introLang ? f.def.voiceProfile.introLang : opts.lang || null;
    const audioUrl = BASE_ROSTER_KEYS.has(f.def.key) ? `assets/voices/${f.def.key}/${lineKey}.mp3?v=el2` : null;
    say(f, txt, life, Object.assign({ category: lineKey, lang, audioUrl }, opts));
  }

  function wrapLines(text, size, maxW) {
    if (measureRich(text, size) <= maxW) return [text];
    const words = String(text).split(" ");
    let best = [text],
      bestDiff = 1e9;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" "),
        b = words.slice(i).join(" ");
      const d = Math.abs(measureRich(a, size) - measureRich(b, size));
      if (d < bestDiff) (bestDiff = d), (best = [a, b]);
    }
    return best;
  }

  function drawBubbles() {
    for (const b of bubbles) {
      const f = b.f;
      if (!f) continue;
      const k = b.t / b.life;
      const sc = b.t < 0.14 ? ease(b.t / 0.14) : k > 0.88 ? 1 - (k - 0.88) / 0.12 : 1;
      const size = 21,
        lh = 26;
      const lines = wrapLines(b.text, size, 420);
      const tw = Math.min(500, Math.max(...lines.map((l) => measureRich(l, size))) + 30);
      const bh = 18 + lines.length * lh;
      const sp = worldToScreen(f.x, GROUND - (f.y || 0) - (isSmashMode() ? 215 : 290));
      const x = clamp(sp.x, tw / 2 + 20, W - tw / 2 - 20);
      const y = Math.max(185 + bh / 2, sp.y - bh / 2);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      ctx.rotate(-0.02);
      ctx.fillStyle = f.def?.bubble || "#fffbec";
      ctx.strokeStyle = "#1d1430";
      ctx.lineWidth = 5;
      ctx.fillRect(-tw / 2, -bh / 2, tw, bh);
      ctx.strokeRect(-tw / 2, -bh / 2, tw, bh);
      lines.forEach((l, i) => richText(l, 0, -((lines.length - 1) * lh) / 2 + i * lh + 2, size, { color: "#1d1430", stroke: false }));
      ctx.restore();
    }
  }

  function drawTexts() {
    for (const t of texts) {
      const k = t.t / t.life;
      const sp = worldToScreen(t.x, t.y);
      ctx.save();
      ctx.translate(clamp(sp.x, 160, W - 160), clamp(sp.y, 140, H - 40));
      ctx.rotate(t.rot);
      const sc = k < 0.15 ? 0.4 + ease(k / 0.15) * 0.6 : 1;
      ctx.scale(sc, sc);
      ctx.globalAlpha = k > 0.75 ? 1 - (k - 0.75) * 4 : 1;
      richText(t.str, 0, 0, t.size, { color: t.color });
      ctx.restore();
    }
  }

  function drawSparks(dt) {
    for (const s of sparks) {
      s.t += dt;
      const k = s.t / s.life;
      const r = s.size * (0.4 + ease(k) * 0.8);
      const spikes = s.kind === "big" ? 12 : 8;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = Math.max(0, 1 - k);
      const cols = s.kind === "block" ? ["#3ff0ff", "#ffffff"] : ["#ff9a1f", "#ffe14a", "#ffffff"];
      cols.forEach((c, ci) => {
        const rr = r * (1 - ci * 0.3);
        ctx.fillStyle = c;
        ctx.beginPath();
        for (let i = 0; i < spikes * 2; i++) {
          const a = (i / (spikes * 2)) * Math.PI * 2;
          const rad = i % 2 === 0 ? rr : rr * 0.38;
          ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
      });
      ctx.restore();
    }
    sparks = sparks.filter((s) => s.t < s.life);
  }

  /* ---------------- Movimientos base de cada luchador (estilo ConchetuFight) ---------------- */
  const BASE_MOVES = {
    jab: { f: "punch", st: 0.05, ac: 0.1, rc: 0.14, dmg: 4, reach: 155, kb: 90, h: "high", light: true, next: "jab2", nextH: "strong", nextK: "kick", nextHK: "hkick" },
    jab2: { f: "punch", st: 0.05, ac: 0.1, rc: 0.16, dmg: 5, reach: 165, kb: 120, h: "high", light: true, next: "strong", nextH: "uppercut", nextHK: "hkick" },
    strong: { f: "hpunch", st: 0.08, ac: 0.14, rc: 0.24, dmg: 9, reach: 190, kb: 280, h: "mid", big: true, nextHK: "hkick" },
    uppercut: { f: "uppercut", st: 0.06, ac: 0.16, rc: 0.28, dmg: 11, reach: 165, kb: 220, launch: 780, h: "high", big: true },
    lowPunch: { f: "lowPunch", st: 0.05, ac: 0.1, rc: 0.15, dmg: 4, reach: 155, kb: 80, h: "low", light: true, nextK: "lowKick", nextHK: "sweep" },
    kick: { f: "kick", st: 0.06, ac: 0.12, rc: 0.18, dmg: 6, reach: 180, kb: 140, h: "mid", light: true, nextHK: "hkick", nextH: "strong" },
    hkick: { f: "hkick", st: 0.09, ac: 0.15, rc: 0.26, dmg: 10, reach: 205, kb: 420, h: "high", knockdown: true, big: true },
    lowKick: { f: "lowKick", st: 0.05, ac: 0.11, rc: 0.16, dmg: 5, reach: 175, kb: 100, h: "low", light: true, nextHK: "sweep" },
    sweep: { f: "sweep", st: 0.08, ac: 0.14, rc: 0.28, dmg: 9, reach: 200, kb: 240, h: "low", knockdown: true, big: true },
    airKick: { f: "airKick", st: 0.05, ac: 0.22, rc: 0.15, dmg: 8, reach: 175, kb: 220, h: "overhead" },
    throwMove: { f: "throw", st: 0.06, ac: 0.12, rc: 0.28, dmg: 12, reach: 135, kb: 520, launch: 640, unblockable: true, big: true },
  };

  const FREE = ["idle", "walk", "crouch", "block"];

  const SMASH_STAGE_L = -100,
    SMASH_STAGE_R = 1380;
  const SMASH_PLATFORMS = [
    { x1: 60, x2: 360, y: 155 },
    { x1: 920, x2: 1220, y: 155 },
    { x1: 470, x2: 810, y: 295 },
  ];
  const SMASH_COLORS = ["#ff3b4e", "#3ff0ff", "#ffd23b", "#7dff4d"];
  const SMASH_TAGS = ["1P", "CPU2", "CPU3", "CPU4"];
  const NET = window.NIMBUS_NET || null;
  const FIXED_DT = 1 / 60;
  const isSmashMode = () => game.mode === 6 || game.mode === 8;
  const isOnlineMode = () => (game.mode === 7 || game.mode === 8) && !!NET;
  const isOnlineFfa = () => game.mode === 8 && !!NET;
  function simRand(a, b) {
    return isOnlineMode() ? NET.simRand(a, b) : rand(a, b);
  }
  function simRand01() {
    return isOnlineMode() ? NET.simRand(0, 1) : Math.random();
  }

  function hasSmashFloor(x, y) {
    if (Math.abs(y) < 3) return x >= SMASH_STAGE_L && x <= SMASH_STAGE_R;
    return SMASH_PLATFORMS.some((p) => x >= p.x1 && x <= p.x2 && Math.abs(y - p.y) < 3);
  }

  /* ---------------- Clase Fighter (Motor de Pelea estilo ConchetuFight + Smash) ---------------- */
  class Fighter {
    constructor(def, slot, cpu = false) {
      this.def = Object.assign({ moves: BASE_MOVES }, def);
      this.slot = slot;
      this.cpu = cpu;
      this.skin = 0;
      this.wins = 0;
      this.power = 0;
      const st = this.def.styleInfo || STYLE_STATS[this.def.style] || STYLE_STATS.balanced;
      this.maxHp = st.hp || MAX_HP;
      this.moveSpeed = st.speed || 360;
      this.dmgMult = st.dmgMult || 1.0;
      this.jumpVy = st.jumpVy || 1020;
      this.dashSpeed = st.dashSpeed || 720;
      this.assistKey = this.def.assistPartner || (slot === 0 ? "luisluis" : "benja");
      this.reset(true);
    }

    reset(keepPower = false) {
      if (isSmashMode()) {
        const spawns = [
          [170, 0, 1],
          [640, 295, -1],
          [1110, 0, -1],
          [210, 155, 1],
        ];
        const sp = spawns[this.slot % spawns.length];
        this.x = sp[0];
        this.y = sp[1];
        this.facing = sp[2];
      } else {
        this.x = this.slot === 0 ? 340 : W - 340;
        this.y = 0;
        this.facing = this.slot === 0 ? 1 : -1;
      }
      this.vx = 0;
      this.vy = 0;
      this.hp = this.maxHp || MAX_HP;
      this.lagHp = this.maxHp || MAX_HP;
      this.lagDelay = 0;
      if (!keepPower) this.power = 0;
      this.state = "idle";
      this.t = 0;
      this.mv = null;
      this.hitDone = false;
      this.hitTargets = new Set();
      this.chainOK = false;
      this.special = null;
      this.ultra = null;
      this.dashAtk = null;
      this.dashMoveCd = 0;
      this.rootT = 0;
      this.combo = 0;
      this.lastHit = -9;
      this.stun = 0;
      this.stunM = 0;
      this.dizzyT = 0;
      this.assistCd = 0;
      this.assistPoseT = 0;
      this.frozonoT = 0;
      this.condonT = 0;
      this.transformT = 0;
      this.bloodT = 0;
      this.carCd = 0;
      this.shotCd = 0;
      this.tauntCd = 0;
      this.noMeterCd = 0;
      this.lastJokeT = -9;
      this.rage = false;
      this.gone = false;
      this.humF = null;
      this.hsx = 1;
      this.hsy = 1;
      this.hs = 1;
      this.hrot = 0;
      this.stocks = 3;
      this.smashPct = 0;
      this.smashKOs = 0;
      this.airJumps = 1;
      this.dropThrough = 0;
      this.eliminated = false;
      this.ultraHeld = false;
      this.parryWin = 0;
      this.lastAttacker = null;
      this.cmdBuf = [];
      this.ai = {
        next: 0.25,
        blockT: 0,
        blockLow: false,
        threatSeen: false,
        parryCd: 0,
        comboRolledFor: -1,
        intent: "approach",
        pressT: 0,
        backT: 0,
        jumpAtkDone: false,
      };
    }

    get airborne() {
      if (isSmashMode()) return this.y > 0 && !hasSmashFloor(this.x, this.y) || this.vy > 0 || (this.y <= 0 && !hasSmashFloor(this.x, this.y));
      return this.y > 0 || this.vy > 0;
    }

    stepPos(dt, allowDrop = true) {
      if (!Number.isFinite(this.x)) this.x = W / 2;
      if (!Number.isFinite(this.y)) this.y = 0;
      if (!Number.isFinite(this.vx)) this.vx = 0;
      if (!Number.isFinite(this.vy)) this.vy = 0;
      if (!isSmashMode()) {
        this.x = clamp(this.x + this.vx * dt, LEFT, RIGHT);
        if (this.y > 0 || this.vy > 0) {
          this.vy -= GRAV * dt;
          this.y += this.vy * dt;
          if (this.y <= 0) {
            this.y = 0;
            this.vy = 0;
            if (this.state === "jump") {
              this.setState("idle");
              SFX.land();
            }
          }
        }
        return;
      }
      this.x += this.vx * dt;
      const prevY = this.y;
      if (this.airborne || !hasSmashFloor(this.x, this.y)) {
        this.vy -= GRAV * dt;
        this.y += this.vy * dt;
        if (this.vy <= 0) {
          if (this.x >= SMASH_STAGE_L && this.x <= SMASH_STAGE_R && prevY >= -4 && this.y <= 0) {
            this.y = 0;
            this.vy = 0;
            this.airJumps = 1;
            if (this.state === "jump") {
              this.setState("idle");
              SFX.land();
            }
          } else if (allowDrop && this.dropThrough <= 0) {
            for (const p of SMASH_PLATFORMS) {
              if (this.x >= p.x1 && this.x <= p.x2 && prevY >= p.y - 6 && this.y <= p.y) {
                this.y = p.y;
                this.vy = 0;
                this.airJumps = 1;
                if (this.state === "jump" || this.state === "down") {
                  this.setState("idle");
                  SFX.land();
                }
                break;
              }
            }
          }
        }
      }
    }

    setState(s) {
      this.state = s;
      this.t = 0;
    }

    startIntro() {
      this.setState("taunt");
      if (this.def.voiceLines?.intro) {
        sayLine(this, "intro", 8.0, { prio: VOICE_PRIO.CRITICAL, forceInterrupt: true });
      } else {
        const [v, txt] = pick(this.def.taunts);
        say(this, txt, 8.0, { prio: VOICE_PRIO.CRITICAL, forceInterrupt: true });
      }
    }

    endIntro() {
      this.setState("idle");
    }

    readCommands(c, now) {
      const f = this.facing;
      const fwd = f > 0 ? c.right : c.left;
      const back = f > 0 ? c.left : c.right;
      const tok = c.down ? (fwd ? "DF" : back ? "DB" : "D") : fwd ? "F" : back ? "B" : "N";
      const last = this.cmdBuf[this.cmdBuf.length - 1];
      if (!last || last.tok !== tok) {
        this.cmdBuf.push({ tok, t: now });
        if (this.cmdBuf.length > 14) this.cmdBuf.shift();
      }
      // Parada (Parry estilo SF3) al pulsar adelante justo antes del golpe
      if (fwd && (!last || last.tok !== "F")) this.parryWin = now + 0.14;
    }

    hasMotion(seq, now, windowSec = 0.55) {
      const recent = this.cmdBuf.filter((e) => now - e.t <= windowSec && e.tok !== "N");
      let idx = 0;
      for (const e of recent) {
        if (e.tok === seq[idx]) idx++;
        if (idx >= seq.length) return true;
      }
      return false;
    }

    startMove(name) {
      const m = (this.def.moves && this.def.moves[name]) || BASE_MOVES[name];
      if (!m) return;
      this.mv = m;
      this.hitDone = false;
      this.hitTargets = new Set();
      this.chainOK = false;
      this.setState("attack");
      if (this.def.key === "javi" && (name === "strong" || name === "throwMove")) {
        popText(this.x + this.facing * 50, GROUND - this.y - 315, "¡YO ABRO LOS PANES!", {
          size: 26,
          color: "#ff9ae0",
          life: 0.75,
        });
        if (game.time - (this.lastJokeT || -9) > 1.8) {
          this.lastJokeT = game.time;
          say(this, pick(["¡Yo abro los panes!", "¡Yo abro los panes, cuidado con el vapor!"]), 1.25);
        }
      }
      if (m.big) SFX.whooshH();
      else SFX.whoosh();
    }

    notifyNoMeter(bars = 1) {
      if (this.cpu || (this.noMeterCd || 0) > 0) return;
      this.noMeterCd = 0.85;
      tone(190, 0.08, "square", 0.22);
      const txt = bars === 1 ? "¡FALTA 1 BARRA!" : `¡FALTAN ${bars} BARRAS!`;
      popText(this.x, GROUND - this.y - 310, txt, { size: 22, color: "#ff7a7a", life: 0.7 });
    }

    startDashSpecial(opp) {
      if (this.dashMoveCd > 0) {
        // Fallback: dash normal rápido de movimiento (sin hitbox ni daño) mientras está en cooldown
        this.vx = this.facing * (this.dashSpeed || 680);
        SFX.whoosh();
        return;
      }
      const dm = this.def.dashMove || { name: "EMBISTIDA", kind: "default" };
      this.dashMoveCd = DASH_MOVE_CD;
      this.mv = null;
      this.setState("dashAtk");
      this.dashAtk = {
        kind: dm.kind || "default",
        name: dm.name || "DASH",
        sprite: dm.sprite || null,
        t: 0,
        dur: dm.kind === "hug" ? 0.56 : dm.kind === "tilikum" ? 1.3 : 0.48,
        hitDone: false,
        grab: null,
        grabHits: 0,
        nextGrabHit: 0,
      };
      this.vx = this.facing * ((this.dashSpeed || 740) * 1.12);
      SFX.whooshH();
      popText(this.x, GROUND - this.y - 320, `¡${dm.name.toUpperCase()}!`, {
        size: 28,
        color: this.def.nameCol || "#ffd23b",
        life: 0.9,
      });
      if (dm.kind === "puxcar" || dm.kind === "pipecar") {
        spawnPuxCar(this, false);
      } else if (dm.kind === "stonks") {
        burst(this.x, GROUND - this.y - 120, 14, ["#22c55e", "#4ade80", "#ffd23b"]);
      } else if (dm.kind === "solarkick") {
        burst(this.x, GROUND - this.y - 100, 16, ["#ffe14a", "#fff799", "#ff9a1f"]);
      } else if (dm.kind === "tilikum") {
        burst(this.x, GROUND - this.y - 90, 16, ["#38bdf8", "#ffffff", "#0f172a"]);
      } else if (dm.kind === "bikedrift") {
        SFX.bikeBell();
        burst(this.x, GROUND - 20, 12, ["#ffd23b", "#3ff0ff", "#ffffff"]);
      }
    }

    startSpecial(opp, isSuper = false) {
      // Súper único de la Ficha cuesta estrictamente 2 barras (200 poder)
      if (this.power < COST_SUPER) {
        this.notifyNoMeter(2);
        return false;
      }
      this.power = Math.max(0, this.power - COST_SUPER);
      this.mv = null;
      const sm = this.def.superMove || { name: "¡SÚPER!", kind: "default" };
      const kind = sm.kind || "default";

      // Súper: Frozono (Luis Luis)
      if (kind === "frozono") {
        this.setState("transform");
        this.transformT = 0;
        game.superFx = { who: this, isSuper: true, ultra: false, t: 0, life: 1.05 };
        SFX.max();
        SFX.boom();
        sayLine(this, "super", 1.9, { prio: VOICE_PRIO.CLIMAX });
        popText(this.x, GROUND - this.y - 340, "¡MODO FROZONO!", { size: 38, color: "#3ff0ff", life: 1.2 });
        return true;
      }
      // Súper: Clavada sangrienta (Benja)
      if (kind === "dunk") {
        this.setState("ultra");
        const goRight = this.x <= W / 2 ? 1 : -1;
        this.facing = goRight;
        const rimX = goRight > 0 ? 1140 : 140;
        this.ultra = { t: 0, phase: "court", startX: this.x, startY: this.y, rimX };
        game.courtActive = true;
        game.courtT = 5.0;
        game.courtFlash = 0.65;
        game.superFx = { who: this, isSuper: true, ultra: false, t: 0, life: 1.25 };
        game.superDark = this;
        SFX.max();
        SFX.boom();
        sayLine(this, "super", 2.0, { prio: VOICE_PRIO.CLIMAX });
        popText(W / 2, 220, "¡¡CLAVADA SANGRIENTA!! 🏀🩸", { size: 42, color: "#ff3b4e", life: 1.2, vy: 0 });
        return true;
      }
      // Súper: Paranoia / Condón (Yoyi)
      if (kind === "condom") {
        this.condonT = 8.0;
        game.condonRainT = 8.0;
        game.condonRainOwner = this;
        game.condonHitCd = 0.55;
        game.condonDrops = [];
        const cols = ["#ff9ae0", "#7fe8ff", "#ffe57f", "#f8fafc", "#a8ffba"];
        for (let i = 0; i < 28; i++) {
          game.condonDrops.push({
            kind: i % 2 === 0 ? "condom" : "sperm",
            x: simRand(24, W - 24),
            y: simRand(-H * 0.85, H * 0.65),
            vx: simRand(-42, 42),
            vy: simRand(195, 345),
            rot: simRand(-0.6, 0.6),
            vrot: simRand(-2.4, 2.4),
            phase: simRand(0, Math.PI * 2),
            s: simRand(26, 40),
            col: cols[i % cols.length],
          });
        }
        this.setState("idle");
        flash = 0.4;
        shake(0.35, 12);
        game.superFx = { who: this, isSuper: true, ultra: false, t: 0, life: 1.15 };
        SFX.max();
        sayLine(this, "super", 1.9, { prio: VOICE_PRIO.CLIMAX });
        popText(this.x, GROUND - this.y - 340, "¡MODO PARANOIA!", { size: 36, color: "#ff9ae0", life: 1.2 });
        return true;
      }
      // Súper: Bomba de Humo + Teletransporte (Pux)
      if (kind === "smoketp") {
        triggerPuxSmokeBomb(this, 6.5);
        if (opp) {
          const behindX = clamp(opp.x - opp.facing * 125, LEFT + 40, RIGHT - 40);
          burst(this.x, GROUND - this.y - 140, 20, ["#e2e8f0", "#cbd5e1", "#ffffff"]);
          this.x = behindX;
          this.facing = opp.x >= this.x ? 1 : -1;
          burst(this.x, GROUND - this.y - 140, 20, ["#3ff0ff", "#e2e8f0", "#ffffff"]);
        }
        sayLine(this, "super", 1.8, { prio: VOICE_PRIO.CLIMAX });
        popText(this.x, GROUND - this.y - 340, "¡BOMBA DE HUMO · TP!", { size: 34, color: "#7fe8ff", life: 1.1 });
        return true;
      }

      // Súper cinemático con mecánicas propias para el resto (dandruff, dollars, brush, cumbia, scissors, ring, baguette)
      this.setState("super");
      this.special = { isSuper: true, kind, t: 0, hits: 0, nextHit: 0.14 };
      game.superFx = { who: this, isSuper: true, ultra: false, t: 0, life: 0.95 };
      SFX.max();
      sayLine(this, "super", 1.8, { prio: VOICE_PRIO.CLIMAX });
      popText(this.x, GROUND - this.y - 340, `¡${sm.name.toUpperCase()}!`, {
        size: 32,
        color: this.def.nameCol || "#ffd23b",
        life: 1.1,
      });
      return true;
    }

    startUltra(opp, opts = {}) {
      // Ultra Combo cuesta estrictamente 3 barras (300 poder)
      if (!opts.rush && this.power < COST_ULTRA) {
        this.notifyNoMeter(3);
        return false;
      }
      if (!opts.rush) this.power = Math.max(0, this.power - COST_ULTRA);
      this.mv = null;
      const um = this.def.ultraMove || { name: this.def.ultraName || "ULTRA COMBO", kind: "rush" };
      const kind = um.kind || "rush";

      // Ultra: Tinderazo (Pux — 2 MILFs atacando en combo)
      if (kind === "tinderazo") {
        this.setState("ultra");
        this.facing = 1;
        this.ultra = {
          t: 0,
          phase: "uc_couch",
          kisses: 0,
          nextKiss: 0.34,
          finDone: false,
          milfX: clamp(this.x + 280, 420, W - 260),
          milfY: 0,
          milfPose: 1,
        };
        game.superFx = { who: this, isSuper: true, ultra: true, t: 0, life: 1.25 };
        SFX.max();
        SFX.boom();
        sayLine(this, "ultra", 2.2, { prio: VOICE_PRIO.CLIMAX, forceInterrupt: true });
        popText(W / 2, 200, "¡¡TINDERAZO · 2 MILFs AL ATAQUE!! 🔥💋", { size: 38, color: "#ff4e88", life: 1.5, vy: 0 });
        return true;
      }

      // Ultra Combo 10-12 hits cinematográfico personalizado por personaje
      this.setState("ultra");
      this.ultra = {
        t: 0,
        phase: "dash",
        kind,
        maxHits: kind === "patagonia" ? 12 : 10,
        hits: 0,
        nextHit: 0,
        extra: 0,
        duo: !!opts.duo,
      };
      game.superFx = { who: this, isSuper: true, ultra: true, t: 0, life: 1.2 };
      game.superDark = this;
      if (kind === "greensmoke" || this.def.key === "paputo") {
        game.greenSmokeFogT = Math.max(game.greenSmokeFogT || 0, 7.5);
      }
      SFX.max();
      SFX.boom();
      sayLine(this, "ultra", 2.2, { prio: VOICE_PRIO.CLIMAX, forceInterrupt: true });
      popText(W / 2, 210, `¡¡ULTRA: ${um.name.toUpperCase()}!!`, {
        size: 38,
        color: this.def.nameCol || "#ffd23b",
        life: 1.4,
        vy: 0,
      });
      return true;
    }

    shootProjectile() {
      // Poder Especial (Proyectil) cuesta estrictamente 1 barra (100 poder)
      if (this.shotCd > 0) return false;
      if (this.power < COST_SPECIAL) {
        this.notifyNoMeter(1);
        return false;
      }
      this.power = Math.max(0, this.power - COST_SPECIAL);
      this.shotCd = 0.65;
      this.setState("attack");
      this.mv = { f: "special", st: 0.08, ac: 0.12, rc: 0.22, dmg: 0, reach: 10, proj: true };
      this.hitDone = true;
      SFX.whooshH();
      SFX.super();
      const isFrozono = this.def.key === "luisluis" && this.frozonoT > 0;
      const pType = isFrozono ? "ice" : this.def.special?.proj || "bottle";
      const isArc = pType === "morro" || pType === "rock" || pType === "kittens";
      const smash = isSmashMode();
      projectiles.push({
        type: pType,
        owner: this,
        x: this.x + this.facing * (smash ? 70 : 95),
        y: GROUND - this.y - (smash ? 136 : 185),
        vx: this.facing * (isFrozono ? 920 : pType === "uber" || pType === "birds" ? 860 : 790),
        vy: isArc ? -190 : 0,
        g: isArc ? 440 : 0,
        rot: 0,
        dmg: isFrozono || pType === "morro" ? 16 : 13,
        big: true,
        noAttackerPower: true,
        life: 1.85,
      });
      const shout = isFrozono ? "¡RAYO FROZONO!" : `¡${(this.def.special?.name || "PODER").toUpperCase()}!`;
      popText(this.x + this.facing * (smash ? 55 : 70), GROUND - this.y - (smash ? 230 : 310), shout, {
        size: 26,
        color: this.def.nameCol || "#3ff0ff",
        life: 0.85,
      });
      sayLine(this, "power", 1.5, { prio: VOICE_PRIO.ACTION, cd: 2.4 });
      return true;
    }

    takeHit(dmg, from, kb = 160, o = {}) {
      if (this.state === "ko" || this.state === "ultra" || this.state === "transform" || (this.inv && this.inv > 0)) return false;

      // En fase "¡ACABA CON ÉL!", cualquier golpe activa o remata
      if (game.phase === "finish" && game.finish && game.finish.l === this) {
        this.hp = 0;
        this.setState("ko");
        this.vy = 680;
        this.vx = (from ? from.facing : -this.facing) * 520;
        game.onKO(this, from, true);
        return true;
      }

      // Verificar PARADA (Parry estilo SF3)
      if (!o.unblockable && this.parryWin && game.time <= this.parryWin && FREE.includes(this.state)) {
        this.parryWin = 0;
        this.power = Math.min(MAX_POWER, this.power + 18);
        hitStop = Math.max(hitStop, 0.2);
        game.parryFlash = 0.16;
        tone(1550, 0.12, "triangle", 0.4);
        tone(2280, 0.18, "triangle", 0.28);
        spark(this.x + this.facing * 45, GROUND - this.y - 170, 125, "block");
        popText(this.x, GROUND - this.y - 340, "¡PARADA!", { size: 44, color: "#7fe8ff" });
        return false;
      }

      // Verificar Bloqueo (mantener atrás)
      const holdingBack = from ? (from.x > this.x ? this.ctl?.left : this.ctl?.right) : false;
      const canBlock = !o.unblockable && FREE.includes(this.state) && !this.airborne && holdingBack;
      const lowFail = o.h === "low" && !this.ctl?.down;
      const highFail = o.h === "overhead" && this.ctl?.down;

      if (canBlock && !lowFail && !highFail) {
        const chip = o.big ? 2 : 1;
        this.hp = Math.max(1, this.hp - chip);
        this.setState("block");
        this.stun = 0.22;
        this.vx = (from ? from.facing : -this.facing) * (kb * 0.45);
        this.power = Math.min(MAX_POWER, this.power + 6);
        if (from && !o.noAttackerPower) from.power = Math.min(MAX_POWER, from.power + 5);
        SFX.block();
        spark(this.x + this.facing * 40, GROUND - this.y - 170, 85, "block");
        return false;
      }

      // Escala de daño por Estilo de Pelea, Furia, Modo Frozono (x1.3), Modo ConDon, Dificultad CPU y Jefe Final
      const styleMult = from && from.dmgMult ? from.dmgMult : 1.0;
      const mult = from && from.rage ? 1.25 : 1.0;
      const frozonoMult = from && from.frozonoT > 0 ? 1.3 : 1.0;
      const condonMult = (from && from.condonT > 0 ? 1.25 : 1.0) * (this.condonT > 0 ? 0.75 : 1.0);
      const isBossAtt = from && from.def.key === BOSS && from.cpu && (game.mode === 0 || game.isBossStage);
      const isBossDef = this.def.key === BOSS && this.cpu && (game.mode === 0 || game.isBossStage);
      const bossMult = (isBossAtt ? 1.2 : 1.0) * (isBossDef ? 0.72 : 1.0);
      const diffCfg = DIFF[diffIdx] || DIFF[1];
      const useDiffScale = game.mode !== 5 && game.mode !== 1;
      const diffMult = useDiffScale
        ? (from && from.cpu ? diffCfg.dmgMult : 1.0) * (this.cpu ? diffCfg.defMult : 1.0)
        : 1.0;
      const realDmg = Math.max(1, Math.round(dmg * styleMult * mult * frozonoMult * condonMult * bossMult * diffMult));
      if (!game.firstHit && game.phase === "fight") {
        game.firstHit = true;
        if (from) {
          from.power = Math.min(MAX_POWER, from.power + 25);
          popText(from.x, GROUND - 380, "¡PRIMER GOLPE!", { size: 38, color: "#3ff0ff", life: 1.0 });
        }
      }

      // Contragolpe si el rival estaba atacando/provocando -> cancela inmediatamente su frase en curso
      const counter = this.state === "attack" || this.state === "dashAtk" || this.state === "taunt" || this.state === "special";
      if (counter) {
        popText(this.x, GROUND - 360, "¡CONTRAGOLPE!", { size: 38, color: "#ff9a1f", life: 0.9 });
        VoiceDirector.interruptSpeaker(this, from);
      }

      this.hp = Math.max(0, this.hp - realDmg);
      this.lagDelay = 0.5;
      if (o.hold && this.hp <= 0) this.hp = 1; // Aguanta vivo hasta el remate del Ultra

      this.combo = game.time - this.lastHit < 1.05 ? this.combo + 1 : 1;
      this.lastHit = game.time;
      if (from) {
        if (!o.noAttackerPower) {
          const pGainAtt = (o.noScale ? 4 : 14) * (useDiffScale && from.cpu ? diffCfg.powerMult : 1.0);
          from.power = Math.min(MAX_POWER, from.power + pGainAtt);
        }
        from.chainOK = true;
        duoGain(from, 8);
        if (this.combo >= 2) game.comboFx = { who: from, n: this.combo, t: 0 };
        if (game.mode === 5 && game.practice && from.slot === 0) {
          game.practice.hits = this.combo;
          game.practice.dmg = this.combo === 1 ? realDmg : game.practice.dmg + realDmg;
        }
      }
      const pGainDef = 8 * (useDiffScale && this.cpu ? diffCfg.powerMult : 1.0);
      this.power = Math.min(MAX_POWER, this.power + pGainDef);
      duoGain(this, 5);

      const hx = (this.x + (from ? from.x : this.x)) / 2;
      const hy = GROUND - this.y - rand(110, 210);
      spark(hx, hy, o.big ? 135 : 90, o.big ? "big" : "hit");
      burst(hx, hy, o.big ? 14 : 7, ["#ffe14a", "#ff6a2a", "#ffffff", "#ff3b4e"], { life: 0.45 });
      popText(hx + rand(-30, 30), hy - 60, pick(["¡POW!", "¡PAF!", "¡ZAS!", "¡TOMA!", "¡PLAF!"]), {
        size: o.big ? 46 : 34,
        color: o.big ? "#ffd23b" : "#ffffff",
      });

      hitStop = Math.max(hitStop, o.big ? 0.09 : 0.05);
      shake(o.big ? 0.22 : 0.1, o.big ? 11 : 5);
      (o.big ? SFX.heavy : SFX.hit)();

      // Modo Furia al bajar de 28% de vida (solo 1v1 clásico)
      if (!isSmashMode() && this.hp > 0 && this.hp <= 28 && !this.rage) {
        this.rage = true;
        popText(this.x, GROUND - 390, "¡FURIA!", { size: 54, color: "#ff2a2a", life: 1.1 });
        announce("ann_furia");
      }

      if (isSmashMode()) {
        this.smashPct = Math.min(999, (this.smashPct || 0) + Math.round(realDmg * 1.45));
        if (from && from !== this) this.lastAttacker = from;
        const pct = this.smashPct;
        const kbMult = 0.85 + pct / 62;
        const dir = from ? from.facing : -this.facing;
        const smashKb = Math.max(200, kb * kbMult);
        const smashLaunch = o.launch ? o.launch * (0.72 + pct / 115) : (o.big || pct >= 70 ? 430 + pct * 4.3 : 0);
        if (smashLaunch > 0) {
          this.setState("launch");
          this.vy = smashLaunch;
          this.vx = dir * smashKb;
        } else {
          this.setState("hurt");
          this.stun = o.stun || (o.big ? 0.34 : 0.22);
          this.vx = dir * smashKb;
        }
        return true;
      }

      // Verificar K.O. o "¡ACABA CON ÉL!"
      if (this.hp <= 0) {
        if (finishAllowed(this, from, o)) {
          startFinish(this, from);
        } else {
          this.setState("ko");
          this.vy = o.launch || 720;
          this.vx = (from ? from.facing : -this.facing) * 520;
          game.onKO(this, from, o.big);
        }
        return true;
      }

      // Acumulación de Mareo (Stun)
      this.stunM = (this.stunM || 0) + (o.big ? 24 : 12);
      if (this.stunM >= 100 && !this.ultraHeld) {
        this.stunM = 0;
        this.setState("dizzy");
        this.dizzyT = 2.4;
        this.vx = 0;
        popText(this.x, GROUND - 380, "¡MAREADO!", { size: 44, color: "#ffe14a", life: 1.2 });
        VoiceDirector.interruptSpeaker(this, from);
        sayLine(this, "dizzy", 1.9, { prio: VOICE_PRIO.IMPACT, forceInterrupt: true });
        return true;
      }

      // Frase al recibir un combo fuerte (2+ hits o golpe fuerte)
      if ((this.combo >= 2 || o.big) && !this.ultraHeld) {
        sayLine(this, "hurt", 1.5, { prio: VOICE_PRIO.ACTION, cd: 2.8 });
      }

      if (o.launch) {
        this.setState("launch");
        this.vy = o.launch;
        this.vx = (from ? from.facing : -this.facing) * kb;
      } else if (o.knockdown) {
        this.setState("down");
        this.vy = 360;
        this.vx = (from ? from.facing : -this.facing) * kb;
      } else {
        this.setState("hurt");
        this.stun = o.stun || (o.big ? 0.36 : 0.24);
        this.vx = (from ? from.facing : -this.facing) * kb;
      }
      return true;
    }

    update(dt, opp, c) {
      if (this.eliminated) return;
      this.ctl = c || {};
      this.t += dt;
      this.assistCd = Math.max(0, (this.assistCd || 0) - dt);
      this.assistPoseT = Math.max(0, (this.assistPoseT || 0) - dt);
      this.carCd = Math.max(0, (this.carCd || 0) - dt);
      this.dashMoveCd = Math.max(0, (this.dashMoveCd || 0) - dt);
      this.rootT = Math.max(0, (this.rootT || 0) - dt);
      if (this.bloodT > 0) {
        this.bloodT = Math.max(0, this.bloodT - dt);
        if (Math.random() < dt * 18) {
          particles.push({
            x: this.x + rand(-28, 28),
            y: GROUND - this.y - rand(60, 250),
            vx: rand(-35, 35),
            vy: rand(20, 120),
            g: 760,
            c: pick(["#e01028", "#9e0014", "#ff263d"]),
            s: rand(4, 8),
            t: 0,
            life: 0.55,
          });
        }
      }
      if (this.frozonoT > 0) {
        const prevF = this.frozonoT;
        this.frozonoT = Math.max(0, this.frozonoT - dt);
        if (Math.floor(prevF * 9) !== Math.floor(this.frozonoT * 9)) {
          burst(this.x + rand(-40, 40), GROUND - this.y - rand(30, 260), 2, ["#3ff0ff", "#9fe3ff", "#ffffff"], {
            vx: [-60, 60],
            vy: [-140, -20],
            size: [4, 9],
            g: 120,
            life: 0.45,
          });
        }
        if (this.frozonoT === 0) {
          popText(this.x, GROUND - this.y - 310, "FIN MODO FROZONO", { size: 28, color: "#9fe3ff" });
        }
      }
      if (this.condonT > 0) {
        const prevC = this.condonT;
        this.condonT = Math.max(0, this.condonT - dt);
        if (Math.floor(prevC * 8) !== Math.floor(this.condonT * 8)) {
          burst(this.x + rand(-42, 42), GROUND - this.y - rand(30, 270), 2, ["#ff9ae0", "#ffffff", "#ffe57f"], {
            vx: [-55, 55],
            vy: [-130, -25],
            size: [4, 8],
            g: 90,
            life: 0.45,
          });
        }
        if (this.condonT === 0) {
          popText(this.x, GROUND - this.y - 310, "FIN MODO CONDÓN", { size: 28, color: "#ff9ae0" });
        }
      }
      this.shotCd = Math.max(0, (this.shotCd || 0) - dt);
      this.tauntCd = Math.max(0, (this.tauntCd || 0) - dt);
      this.noMeterCd = Math.max(0, (this.noMeterCd || 0) - dt);
      this.inv = Math.max(0, (this.inv || 0) - dt);
      this.dropThrough = Math.max(0, (this.dropThrough || 0) - dt);
      this.stunM = Math.max(0, (this.stunM || 0) - dt * 8);

      if (this.state === "transform") {
        this.vx = 0;
        this.transformT = (this.transformT || 0) + dt;
        if (Math.random() < dt * 28) {
          burst(this.x + rand(-50, 50), GROUND - this.y - rand(40, 280), 3, ["#3ff0ff", "#9fe3ff", "#ffffff"], {
            vx: [-160, 160],
            vy: [-260, -40],
            size: [5, 11],
            g: 80,
            life: 0.45,
          });
        }
        if (this.transformT >= 0.9) {
          this.frozonoT = 10.0;
          this.setState("idle");
          flash = 0.35;
          shake(0.3, 12);
          SFX.max();
          burst(this.x, GROUND - this.y - 160, 32, ["#3ff0ff", "#9fe3ff", "#ffffff"], {
            vx: [-380, 380],
            vy: [-420, 120],
            size: [6, 15],
            life: 0.7,
          });
          popText(this.x, GROUND - this.y - 340, "¡¡MODO FROZONO x1.3!!", { size: 42, color: "#3ff0ff", life: 1.3 });
        }
        this.stepPos(dt);
        return;
      }

      const targets = isSmashMode() ? game.activeFighters().filter((f) => f !== this) : opp ? [opp] : [];
      if (!opp && targets.length) opp = targets[0];

      if (game.phase === "fight" || game.phase === "finish") {
        this.readCommands(this.ctl, game.time);
      }

      // En fase "¡ACABA CON ÉL!": cualquier botón de remate/ataque/poder ejecuta la NIMBUSALITY propia del luchador
      if (game.phase === "finish" && game.finish && game.finish.w === this) {
        const finTarget = opp || game.finish.l;
        const soloFinishKeys = game.mode !== 1 && !this.cpu && (jp("KeyP") || jp("KeyM"));
        const anyFinishBtn =
          this.ctl.fatalKey ||
          this.ctl.ultraKey ||
          soloFinishKeys ||
          this.ctl.hpunch ||
          this.ctl.hkick ||
          this.ctl.special ||
          this.ctl.superKey ||
          this.ctl.powerKey ||
          this.ctl.kick ||
          this.ctl.punch;
        if (finTarget && anyFinishBtn) {
          startHumil(this, finTarget, "fatal");
          return;
        }
      }

      // Combo Breaker (R / RT mientras recibes combo de 2+ golpes, cuesta 1 barra)
      if ((this.state === "hurt" || this.state === "launch") && this.combo >= 2 && this.ctl.special && this.power >= COST_SPECIAL) {
        this.power = Math.max(0, this.power - COST_SPECIAL);
        this.combo = 0;
        this.inv = 0.45;
        this.setState("idle");
        if (opp) {
          opp.setState("hurt");
          opp.stun = 0.5;
          opp.vx = -opp.facing * 580;
          VoiceDirector.interruptSpeaker(opp, this);
        }
        game.breakerFx = { t: 0, who: this };
        SFX.boom();
        shake(0.4, 15);
        announce("ann_breaker");
        return;
      }

      // Estado ULTRA COMBO (3 barras) / Súper cinemático (Benja dunk)
      if (game.superDark === this && this.state !== "ultra") {
        game.superDark = null;
      }
      if (this.state === "ultra" && this.ultra) {
        const u = this.ultra;
        u.t += dt;
        if (u.phase === "uc_couch") {
          // Pux se sienta en el sillón a la izquierda viendo a Universidad Católica mientras las 2 MILFs atacan con besos
          this.x = lerp(this.x, 155, Math.min(1, dt * 10));
          this.y = 0;
          this.vx = 0;
          this.vy = 0;
          this.facing = 1;
          const focusOpp = opp || targets[0];
          const tx = focusOpp ? focusOpp.x : 820;
          u.milfX = lerp(u.milfX, clamp(tx - 150, 430, W - 210), Math.min(1, dt * 6));
          u.milfPose = Math.floor(u.t * 4) % 5 + 1;
          if (u.t >= u.nextKiss && u.kisses < 7) {
            u.nextKiss = u.t + 0.52;
            u.kisses++;
            u.milfPose = 5;
            SFX.whooshH();
            tone(1180, 0.08, "sine", 0.3);
            for (const tgt of targets) {
              const dx = tgt.x - u.milfX;
              const dy = (GROUND - tgt.y - 165) - (GROUND - 190);
              const d = Math.max(1, Math.hypot(dx, dy));
              projectiles.push({
                type: "kiss",
                owner: this,
                x: u.milfX + 35,
                y: GROUND - 195,
                vx: (dx / d) * 860,
                vy: (dy / d) * 860,
                g: 0,
                rot: 0,
                dmg: 4.5,
                noAttackerPower: true,
                life: 1.3,
              });
            }
            if (u.kisses % 2 === 1) {
              popText(u.milfX, GROUND - 350, pick(["¡MUAH! 💋", "¡BESO MILF! 💕", "¡TINDER MATCH! 💖"]), {
                size: 30,
                color: "#ff66b2",
                life: 0.75,
              });
            }
          }
          if (u.t >= 4.0 && !u.finDone) {
            u.finDone = true;
            u.milfPose = 4;
            SFX.boom();
            SFX.max();
            shake(0.55, 18);
            for (const tgt of targets) {
              tgt.takeHit(14, this, 680, { unblockable: true, noScale: true, noAttackerPower: true, launch: 900, big: true, ultraFin: true });
              burst(tgt.x, GROUND - tgt.y - 160, 22, ["#ff4e9b", "#ff9ae0", "#ffffff", "#ffd23b"], {
                vx: [-340, 340],
                vy: [-420, 80],
                size: [8, 16],
                g: 240,
                life: 0.9,
              });
            }
            popText(W / 2, 360, "¡¡DOBLE BESO + GOL DE FRÍO POLAR!! 💋❄️🐧", { size: 42, color: "#ff9ae0", life: 1.4, vy: 0 });
          }
          if (u.t >= 4.55) {
            this.ultra = null;
            this.setState("idle");
          }
          return;
        }
        if (u.phase === "court" || u.phase === "jump" || u.phase === "drop") {
          if (u.phase === "court") {
            this.vx = 0;
            cam.focus = { x: this.x, y: GROUND - this.y - 160, z: 1.24, t: 0.15 };
            if (u.t >= 0.35) {
              u.phase = "jump";
              u.t = 0;
              u.startX = this.x;
              u.startY = this.y;
              SFX.jump();
              SFX.whooshH();
            }
          } else if (u.phase === "jump") {
            const p = clamp(u.t / 0.65, 0, 1);
            this.x = lerp(u.startX, u.rimX, p);
            this.y = lerp(u.startY, 240, ease(p)) + Math.sin(p * Math.PI) * 150;
            cam.focus = { x: this.x, y: GROUND - this.y - 170, z: 1.18, t: 0.15 };
            burst(this.x - this.facing * 20, GROUND - this.y - 260, 2, ["#ff8c2a", "#ffd23b", "#ff3b4e"], {
              vx: [-140, 140],
              vy: [-80, 120],
              size: [6, 12],
              g: 120,
              life: 0.35,
            });
            if (p >= 1) {
              const rimHitX = u.rimX + this.facing * 24;
              const rimHitY = GROUND - 285;
              SFX.boom();
              SFX.max();
              tone(1850, 0.09, "square", 0.45);
              tone(920, 0.14, "sawtooth", 0.45);
              shake(0.85, 28);
              hitStop = 0.14;
              popText(this.x, rimHitY - 90, "¡¡CLANK!! ¡SE ROMPIÓ LOS DIENTES EN EL ARO! 🦷", { size: 40, color: "#ffe14a", life: 1.5, vy: -25 });
              popText(W / 2, 340, "¡¡EMPAPADOS EN SANGRE!! 🏀🩸", { size: 54, color: "#ff1e38", life: 1.7, vy: 0 });
              // Dientes blancos volando
              for (let i = 0; i < 14; i++) {
                particles.push({
                  x: rimHitX + rand(-14, 14),
                  y: rimHitY + rand(-14, 14),
                  vx: rand(-340, 340),
                  vy: rand(-520, -140),
                  g: 1250,
                  c: "#ffffff",
                  s: rand(8, 12),
                  shape: "tooth",
                  rot: rand(0, Math.PI * 2),
                  vrot: rand(-14, 14),
                  t: 0,
                  life: 1.8,
                });
              }
              // Erupción masiva de sangre por toda la cancha
              for (let i = 0; i < 130; i++) {
                particles.push({
                  x: rimHitX + rand(-24, 24),
                  y: rimHitY + rand(-24, 24),
                  vx: rand(-820, 820),
                  vy: rand(-620, 260),
                  g: 1120,
                  c: pick(["#ff142c", "#d80018", "#960010", "#ff3b52"]),
                  s: rand(6, 16),
                  t: 0,
                  life: rand(0.9, 1.9),
                });
              }
              // Charcos de sangre en el parqué y manchas en pantalla
              if (!game.floorBlood) game.floorBlood = [];
              for (let i = 0; i < 18; i++) {
                game.floorBlood.push({
                  x: rand(90, W - 90),
                  y: GROUND + rand(12, 82),
                  rx: rand(22, 62),
                  ry: rand(7, 16),
                  c: pick(["rgba(185, 8, 24, 0.82)", "rgba(135, 0, 14, 0.85)", "rgba(225, 22, 42, 0.78)"]),
                });
              }
              if (!game.bloodSplatters) game.bloodSplatters = [];
              for (let i = 0; i < 24; i++) {
                game.bloodSplatters.push({
                  x: rand(40, W - 40),
                  y: rand(50, H - 60),
                  r: rand(16, 48),
                  drip: rand(12, 55),
                  t: 0,
                  life: rand(5.0, 7.5),
                });
              }
              if (particles.length > 380) particles.splice(0, particles.length - 380);
              if (game.floorBlood.length > 45) game.floorBlood.splice(0, game.floorBlood.length - 45);
              if (game.bloodSplatters.length > 32) game.bloodSplatters.splice(0, game.bloodSplatters.length - 32);
              // Empapar en sangre y golpear a TODOS los luchadores activos en cancha
              for (const f of game.activeFighters()) {
                f.bloodT = 9.0;
                if (f !== this) {
                  f.takeHit(26, this, 640, { unblockable: true, noScale: true, noAttackerPower: true, launch: 880, big: true, ultraFin: true });
                }
              }
              u.phase = "drop";
              u.t = 0;
              this.vy = -120;
              this.vx = -this.facing * 260;
            }
          } else if (u.phase === "drop") {
            this.vy -= GRAV * dt;
            this.y += this.vy * dt;
            this.x = clamp(this.x + this.vx * dt, LEFT, RIGHT);
            if (this.y <= 0) {
              this.y = 0;
              this.vy = 0;
              this.vx = 0;
              game.superDark = null;
              this.ultra = null;
              this.setState("idle");
            }
          }
          return;
        }
        if (u.phase === "charge" || u.phase === "throw" || u.phase === "impact") {
          if (u.phase === "charge") {
            this.vx = 0;
            this.vy = 0;
            this.y = Math.max(0, this.y);
            this.x = lerp(this.x, clamp(this.x, 200, W - 200), Math.min(1, dt * 8));
            u.orbScale = lerp(0.2, 1.0, ease(clamp(u.t / 1.32, 0, 1)));
            u.orbX = clamp(this.x, 200, W - 200);
            u.orbY = GROUND - this.y - 378 - u.orbScale * 40;
            cam.focus = { x: W / 2, y: GROUND - this.y - 245, z: 1.0, t: 0.18 };
            if (particles.length < 340) {
              for (let i = 0; i < 2; i++) {
                const ang = rand(0, Math.PI * 2);
                const rad = rand(140, 260) * (0.4 + 0.6 * u.orbScale);
                const px = u.orbX + Math.cos(ang) * rad;
                const py = u.orbY + Math.sin(ang) * rad;
                particles.push({
                  x: px,
                  y: py,
                  vx: (u.orbX - px) * 3.1,
                  vy: (u.orbY - py) * 3.1,
                  g: 0,
                  c: pick(["#3ff0ff", "#fff4d8", "#a86e44", "#ffd23b", "#ffffff"]),
                  s: rand(5, 10),
                  t: 0,
                  life: 0.35,
                });
              }
            }
            if (u.t >= 0.72 && !u.asked2) {
              u.asked2 = true;
              tone(660, 0.08, "sawtooth", 0.3);
            }
            if (u.t >= 1.45) {
              u.phase = "throw";
              u.t = 0;
              const focusOpp = opp || targets[0];
              u.targetX = focusOpp ? focusOpp.x : clamp(this.x + this.facing * 440, LEFT + 80, RIGHT - 80);
              u.targetY = focusOpp ? GROUND - focusOpp.y - 135 : GROUND - 135;
              u.startOrbX = u.orbX;
              u.startOrbY = u.orbY;
              this.facing = u.targetX >= this.x ? 1 : -1;
              SFX.whooshH();
              SFX.super();
            }
          } else if (u.phase === "throw") {
            const p = clamp(u.t / 0.48, 0, 1);
            u.orbX = lerp(u.startOrbX, u.targetX, p * p * 0.35 + p * 0.65);
            u.orbY = lerp(u.startOrbY, u.targetY, p * p);
            u.orbScale = lerp(1.0, 1.24, p);
            if (particles.length < 360) {
              burst(u.orbX, u.orbY, 2, ["#fff4d8", "#a86e44", "#3ff0ff", "#ffffff"], {
                vx: [-140, 140],
                vy: [-140, 140],
                size: [6, 13],
                g: 80,
                life: 0.32,
              });
            }
            cam.focus = { x: lerp(this.x, u.orbX, 0.65), y: GROUND - 200, z: 1.06, t: 0.15 };
            if (p >= 1) {
              u.phase = "impact";
              u.t = 0;
            }
          } else if (u.phase === "impact") {
            if (!u.hitDone) {
              u.hitDone = true;
              SFX.boom();
              SFX.max();
              shake(0.8, 26);
              hitStop = 0.13;
              flash = 0.52;
              burst(u.targetX, u.targetY, 90, ["#5c3824", "#a86e44", "#fff4d8", "#3ff0ff", "#ffffff"], {
                vx: [-760, 760],
                vy: [-680, 220],
                size: [7, 17],
                g: 980,
                life: 1.15,
              });
              if (particles.length > 380) particles.splice(0, particles.length - 380);
              popText(clamp(u.targetX, 240, W - 240), 220, "¡¡BATINEITOR!! 🥤⚡", { size: 52, color: "#ffd23b", life: 1.35, vy: -18 });
              for (const tgt of targets) {
                if (!isSmashMode() || Math.abs(tgt.x - u.targetX) < 360) {
                  tgt.takeHit(28, this, 720, { unblockable: true, noScale: true, noAttackerPower: true, launch: 980, big: true, ultraFin: true });
                }
              }
            }
            u.orbScale = lerp(1.24, 1.82, clamp(u.t / 0.72, 0, 1));
            if (u.t >= 0.72) {
              game.superDark = null;
              this.ultra = null;
              this.setState("idle");
            }
          }
          return;
        }
        if (!opp) {
          game.superDark = null;
          this.ultra = null;
          this.setState("idle");
          return;
        }
        this.facing = opp.x >= this.x ? 1 : -1;
        if (u.phase === "dash") {
          this.vx = this.facing * 1050;
          if (Math.abs(opp.x - this.x) < 155) {
            u.phase = "combo";
            u.t = 0;
            this.vx = 0;
            opp.ultraHeld = true;
          } else if (u.t > 0.65) {
            popText(this.x, GROUND - this.y - 340, "¡FALLÓ!", { size: 38, color: "#9fe3ff" });
            game.superDark = null;
            this.ultra = null;
            this.setState("idle");
          }
        } else if (u.phase === "combo") {
          this.vx = 0;
          opp.x = clamp(this.x + this.facing * 125, LEFT, RIGHT);
          opp.y = this.y;
          cam.focus = { x: (this.x + opp.x) / 2, z: 1.16, t: 0.15 };
          if (u.t >= u.nextHit && u.hits < 12) {
            u.nextHit = u.t + 0.1;
            u.hits++;
            opp.takeHit(2.5, this, 10, { unblockable: true, noScale: true, noAttackerPower: true, big: u.hits % 3 === 0, hold: true });
            if (this.def.isCyclist && u.hits % 4 === 0) SFX.bikeBell();
            if (this.def.key === "paputo") {
              burst(this.x + this.facing * 95, GROUND - this.y - 190, 12, ["#39ff6a", "#7dff4d", "#1d9a69", "#c8ffb8"], {
                vx: [this.facing * 90, this.facing * 420],
                vy: [-180, 90],
                size: [8, 18],
                g: -120,
                life: 0.65,
              });
              if (u.hits % 4 === 1) {
                popText(this.x + this.facing * 120, GROUND - this.y - 290, "¡COUGH!", { size: 32, color: "#39ff6a", life: 0.65 });
              }
            }
          }
          if (u.hits >= 12 && u.t > 1.35) {
            u.phase = "finish";
            opp.ultraHeld = false;
            opp.takeHit(14, this, 780, { unblockable: true, noScale: true, noAttackerPower: true, launch: 1050, big: true, ultraFin: true });
            SFX.boom();
            SFX.max();
            shake(0.55, 20);
            if (u.kind === "greensmoke" || this.def.key === "paputo") {
              game.greenSmokeFogT = Math.max(game.greenSmokeFogT || 0, 6.5);
              burst(opp.x, GROUND - opp.y - 170, 36, ["#39ff6a", "#7dff4d", "#1d9a69", "#ffffff"], {
                vx: [-420, 420],
                vy: [-480, 120],
                size: [10, 22],
                g: -80,
                life: 0.9,
              });
              if (opp && opp.hp > 0 && !isSmashMode()) {
                opp.setState("dizzy");
                opp.dizzyT = 2.4;
                sayLine(opp, "dizzy", 1.8, { prio: VOICE_PRIO.IMPACT });
              }
            } else if (u.kind === "carepiter" && opp && opp.hp > 0 && !isSmashMode()) {
              opp.setState("dizzy");
              opp.dizzyT = 3.0;
              popText(opp.x, GROUND - 370, "¡APAGÓ TELE (3s)!", { size: 38, color: "#3ff0ff", life: 1.4 });
              sayLine(opp, "dizzy", 1.8, { prio: VOICE_PRIO.IMPACT });
            } else if (u.kind === "everton") {
              burst(opp.x, GROUND - opp.y - 170, 36, ["#ffd23b", "#1e56d9", "#ffffff"], { vx: [-500, 500], vy: [-500, 120], size: [8, 18], life: 0.85 });
            } else if (u.kind === "inkfist") {
              burst(opp.x, GROUND - opp.y - 160, 36, ["#111827", "#3ff0ff", "#ffffff"], { vx: [-460, 460], vy: [-440, 100], size: [9, 20], life: 0.85 });
            } else if (u.kind === "patagonia") {
              burst(opp.x, GROUND - opp.y - 160, 36, ["#7fe8ff", "#ffe14a", "#4ade80", "#ffffff"], { vx: [-520, 520], vy: [-480, 120], size: [8, 16], life: 0.9 });
            } else if (u.kind === "diplomas") {
              burst(opp.x, GROUND - opp.y - 180, 32, ["#7a4624", "#fffcf0", "#a86838", "#dc1e28"], { vx: [-420, 420], vy: [-460, 80], size: [9, 17], life: 0.9 });
            }
            const umName = (this.def.ultraMove?.name || "ULTRA COMBO").toUpperCase();
            popText(
              W / 2,
              440,
              `¡¡${umName}!! (${u.maxHits || u.hits + (u.extra || 0) + 1} GOLPES)`,
              {
                size: 46,
                color: this.def.nameCol || "#3ff0ff",
                life: 1.4,
                vy: 0,
              }
            );
            game.superDark = null;
            this.ultra = null;
            this.setState("idle");
          }
        }
        this.stepPos(dt);
        return;
      }

      // Estado DASH ESPECIAL (↓↙← + Patada / Q / LT)
      if (this.state === "dashAtk" && this.dashAtk) {
        const d = this.dashAtk;
        d.t += dt;
        this.vx = this.facing * ((this.dashSpeed || 740) * (d.kind === "hug" ? 0.95 : d.kind === "tilikum" ? 0.72 : 1.15));
        // Modo Tilikum: la orca atrapa al rival y lo arrastra hacia atrás durante toda la embestida
        if (d.kind === "tilikum") {
          if (!d.grab && d.t >= 0.06 && d.t <= d.dur - 0.25) {
            for (const tgt of targets) {
              const dx = (tgt.x - this.x) * this.facing;
              if (dx > -40 && dx < 175 && Math.abs(tgt.y - this.y) < 150 && tgt.state !== "ko") {
                d.grab = tgt;
                d.hitDone = true;
                d.nextGrabHit = d.t;
                popText(tgt.x, GROUND - tgt.y - 300, "¡ARRASTRADO POR TILIKUM! 🐋", { size: 26, color: "#38bdf8", life: 1.0 });
                shake(0.25, 8);
                break;
              }
            }
          }
          const g = d.grab;
          if (g) {
            if (g.state === "ko" || g.hp <= 0) {
              d.grab = null;
            } else {
              g.x = this.x + this.facing * 120;
              g.y = 0;
              g.vx = this.vx;
              g.vy = 0;
              // 6 mordiscos cortos (mantienen al rival aturdido mientras lo arrastra) + golpe final = daño ~9 como antes
              if (d.t >= d.nextGrabHit && d.grabHits < 6) {
                d.grabHits++;
                d.nextGrabHit = d.t + 0.2;
                g.takeHit(1.2, this, 20, { big: d.grabHits % 3 === 0 });
              }
              if (Math.random() < 0.6) burst(g.x, GROUND - 20, 3, ["#38bdf8", "#ffffff", "#bae6fd"], { vx: [-180, 180], vy: [-260, -60], size: [6, 12], life: 0.4 });
              if (d.t >= d.dur - 0.06) {
                g.takeHit(3, this, 440, { big: true, launch: 560 });
                d.grab = null;
              }
            }
          }
        }
        if (Math.random() < 0.45) {
          const pCols = d.kind === "stonks" ? ["#22c55e", "#ffd23b"] : d.kind === "solarkick" ? ["#ffe14a", "#ff9a1f"] : d.kind === "tilikum" ? ["#38bdf8", "#ffffff"] : [this.def.sc2 || "#ffd23b", "#ffffff"];
          burst(this.x - this.facing * 35, GROUND - this.y - 95, 2, pCols, { vx: [-140, 140], vy: [-140, 20], size: [6, 12], life: 0.35 });
        }
        if (d.kind !== "tilikum" && !d.hitDone && d.t >= 0.06 && d.t <= d.dur - 0.08) {
          for (const tgt of targets) {
            const dx = (tgt.x - this.x) * this.facing;
            if (dx > -40 && dx < 165 && Math.abs(tgt.y - this.y) < 150) {
              d.hitDone = true;
              const kb = d.kind === "hug" ? 560 : d.kind === "solarkick" || d.kind === "tilikum" ? 440 : 340;
              tgt.takeHit(d.kind === "solarkick" ? 11 : 9, this, kb, {
                big: true,
                knockdown: d.kind === "bikedrift" || d.kind === "scooter" || d.kind === "perreo",
                launch: d.kind === "tilikum" || d.kind === "hug" ? 560 : 0,
              });
              break;
            }
          }
        }
        if (d.t >= d.dur) {
          this.dashAtk = null;
          this.vx = 0;
          this.setState("idle");
        }
        this.stepPos(dt);
        return;
      }

      // Estado SÚPER (1 barra — Ficha Excel)
      if ((this.state === "special" || this.state === "super") && this.special) {
        const s = this.special;
        s.t += dt;
        if (s.puxSmoke) {
          this.vx = -this.facing * 260;
          if (s.t > 0.65) {
            this.special = null;
            this.vx = 0;
            this.setState("idle");
          }
          this.stepPos(dt);
          return;
        }
        if (s.puxCar) {
          this.vx = 0;
          if (s.t > 0.45) {
            this.special = null;
            this.setState("idle");
          }
          this.stepPos(dt);
          return;
        }
        // Partículas temáticas por Súper
        if (Math.random() < 0.55) {
          if (s.kind === "dandruff") burst(this.x + rand(-180, 180), GROUND - 360, 3, ["#ffffff", "#e2e8f0"], { vx: [-60, 60], vy: [60, 180], g: 120, size: [6, 12], life: 0.7 });
          else if (s.kind === "dollars") burst(rand(120, W - 120), 90, 3, ["#22c55e", "#4ade80", "#ffd23b"], { vx: [-80, 80], vy: [90, 220], g: 140, size: [8, 14], life: 0.8 });
          else if (s.kind === "cumbia") burst(this.x + this.facing * 80, GROUND - 170, 3, ["#3ff0ff", "#ffd23b", "#ff4e88"], { vx: [-260, 260], vy: [-180, 180], g: 0, size: [7, 13], life: 0.45 });
          else if (s.kind === "ring") burst(this.x + this.facing * 120, GROUND - 160, 3, ["#ffd23b", "#7fe8ff", "#ffffff"], { vx: [-180, 180], vy: [-200, 60], size: [6, 12], life: 0.5 });
        }
        const maxHits = s.kind === "brush" ? 3 : s.kind === "ring" ? 2 : 5;
        const perHitDmg = s.kind === "brush" ? 7 : s.kind === "ring" ? 8 : 4.6;
        this.vx = s.kind === "cumbia" || s.kind === "dandruff" || s.kind === "dollars" ? 0 : this.facing * 560;
        if (s.t >= s.nextHit && s.hits < maxHits) {
          s.nextHit = s.t + 0.14;
          s.hits++;
          if (s.hits === 1 && this.def.isCyclist) SFX.bikeBell();
          const reachX = s.kind === "dandruff" || s.kind === "dollars" || s.kind === "cumbia" ? 520 : 240;
          for (const tgt of targets) {
            if (Math.abs(tgt.x - this.x) < reachX && Math.abs(tgt.y - this.y) < 220) {
              const last = s.hits === maxHits;
              tgt.takeHit(perHitDmg, this, last ? 460 : 110, {
                unblockable: true,
                noScale: true,
                noAttackerPower: true,
                launch: last && s.kind !== "ring" ? 680 : 0,
                big: last,
              });
              if (s.kind === "ring" && last && tgt.hp > 0) {
                tgt.rootT = 2.2;
                popText(tgt.x, GROUND - 350, "💍 ¡INMOVILIZADO!", { size: 34, color: "#ffd23b", life: 1.2 });
              }
            }
          }
        }
        if (s.t > 0.88) {
          this.special = null;
          this.vx = 0;
          this.setState("idle");
        }
        this.stepPos(dt);
        return;
      }

      // Estados pasivos (hurt, dizzy, down, ko, finish, humil)
      if (this.state === "finish" || this.state === "dizzy") {
        this.vx *= 0.85;
        if (this.state === "dizzy") {
          this.dizzyT -= dt;
          if (this.dizzyT <= 0) this.setState("idle");
        }
        this.stepPos(dt);
        return;
      }
      if (this.state === "humil" || this.state === "humilVic") return;
      if (this.state === "ko") {
        this.vy -= GRAV * dt;
        this.y = Math.max(0, this.y + this.vy * dt);
        if (this.y === 0) this.vx *= 0.82;
        this.x = clamp(this.x + this.vx * dt, LEFT, RIGHT);
        return;
      }
      if (this.state === "launch" || this.state === "down") {
        if (isSmashMode()) {
          this.stepPos(dt, this.state === "down");
          if (this.state === "launch" && this.vy <= 0 && hasSmashFloor(this.x, this.y)) {
            this.setState("down");
            SFX.land();
          } else if (this.state === "down" && this.t > 0.35) {
            this.setState("idle");
          }
          // Permitir recuperar con salto en modo Smash cuando cae después del golpe inicial
          if (this.state === "launch" && this.t > 0.42 && this.ctl.up && this.airJumps > 0) {
            this.airJumps--;
            this.vy = 980;
            this.setState("jump");
            SFX.jump();
            burst(this.x, GROUND - this.y, 7, ["#ffffff", "#3ff0ff"]);
          }
          return;
        }
        this.vy -= GRAV * dt;
        this.y += this.vy * dt;
        this.x = clamp(this.x + this.vx * dt, LEFT, RIGHT);
        // Rebote contra el borde de la pantalla (solo 1v1)
        if ((this.x <= LEFT + 4 || this.x >= RIGHT - 4) && Math.abs(this.vx) > 380) {
          this.vx = -this.vx * 0.55;
          shake(0.25, 10);
          SFX.heavy();
          popText(this.x, GROUND - 260, "¡CONTRA LA VALLA!", { size: 30, color: "#ffd23b" });
        }
        if (this.y <= 0) {
          this.y = 0;
          this.vy = 0;
          this.vx = 0;
          if (this.state === "launch") {
            this.setState("down");
            SFX.land();
          } else if (this.t > 0.55) {
            this.setState("idle");
          }
        }
        return;
      }
      if (this.state === "hurt" || this.state === "block") {
        this.stun -= dt;
        this.vx *= 0.84;
        this.stepPos(dt);
        if (this.stun <= 0) this.setState(this.airborne ? "jump" : "idle");
        return;
      }
      if (this.state === "taunt") {
        this.vx = 0;
        if (this.t > 0.85 && game.phase === "fight") {
          this.power = Math.min(MAX_POWER, this.power + 22);
          popText(this.x, GROUND - this.y - 330, "+PODER", { size: 28, color: "#ffd23b" });
          this.setState("idle");
        }
        return;
      }

      // Ataque normal en curso
      if (this.state === "attack" && this.mv) {
        const m = this.mv;
        this.vx *= 0.8;
        if (this.t >= m.st && this.t <= m.st + m.ac) {
          for (const tgt of targets) {
            if (this.hitTargets.has(tgt) || (this.hitDone && !isSmashMode())) continue;
            const dx = (tgt.x - this.x) * this.facing;
            const reach = isSmashMode() ? m.reach * 0.78 : m.reach;
            const yTol = isSmashMode() ? 120 : 165;
            if (dx > -26 && dx < reach && Math.abs(tgt.y - this.y) < yTol) {
              this.hitDone = true;
              this.hitTargets.add(tgt);
              tgt.takeHit(m.dmg, this, m.kb, { h: m.h, launch: m.launch, knockdown: m.knockdown, unblockable: m.unblockable, big: m.big });
            }
          }
        }
        // Cancelación en cadena (Chain Combo estilo KOF / ConchetuFight)
        if (this.chainOK) {
          if (this.ctl.ultraKey && this.power >= COST_ULTRA && opp) return this.startUltra(opp);
          if (this.ctl.superKey && this.power >= COST_SUPER && opp) return this.startSpecial(opp, false);
          if (this.ctl.powerKey && this.power >= COST_SPECIAL) return this.shootProjectile();
          if (this.ctl.special) {
            const holdingBack = this.facing > 0 ? this.ctl.left : this.ctl.right;
            if (this.power >= COST_ULTRA && !holdingBack && opp) return this.startUltra(opp);
            if (this.power >= COST_SUPER && opp) return this.startSpecial(opp, false);
            if (this.power >= COST_SPECIAL) return this.shootProjectile();
          }
          if (this.ctl.punch && m.next) return this.startMove(m.next);
          if (this.ctl.hpunch && m.nextH) return this.startMove(m.nextH);
          if (this.ctl.kick && m.nextK) return this.startMove(m.nextK);
          if (this.ctl.hkick && m.nextHK) return this.startMove(m.nextHK);
        }
        if (this.t >= m.st + m.ac + m.rc) {
          this.mv = null;
          this.setState(this.airborne ? "jump" : "idle");
        }
        this.stepPos(dt);
        return;
      }

      // Mirar siempre al oponente más cercano cuando está libre
      if (opp && !this.airborne) this.facing = opp.x >= this.x ? 1 : -1;

      // Asistencia (Tecla E / P / RB): Llama al compañero asignado en la Ficha Excel
      if (this.ctl.assist && canAssist(this) && opp) {
        callAssist(this, opp);
      }

      // Poder Especial directo (Tecla O / X en 2P-P1 / I en 2P-P2 — cuesta estrictamente 1 barra)
      if (this.ctl.powerKey) {
        if (this.shootProjectile()) return;
      }

      // Botón directo de Súper (Tecla L — cuesta estrictamente 2 barras, nunca quema 3 en Ultra)
      if (this.ctl.superKey) {
        if (opp && this.startSpecial(opp, false)) return;
        else if (!opp && this.power < COST_SUPER) this.notifyNoMeter(2);
      }

      // Botón directo de Ultra (M / H / 6 — cuesta estrictamente 3 barras)
      if (this.ctl.ultraKey) {
        if (opp && this.startUltra(opp)) return;
        else if (!opp && this.power < COST_ULTRA) this.notifyNoMeter(3);
      }

      // Botón unificado de Poderes (R / Espacio / RT): escala según barras (1B Especial, 2B Súper, 3B Ultra; ←+R/RT fuerza Súper)
      if (this.ctl.special) {
        const holdingBack = this.facing > 0 ? this.ctl.left : this.ctl.right;
        if (this.power >= COST_ULTRA && !holdingBack && opp) {
          if (this.startUltra(opp)) return;
        }
        if (this.power >= COST_SUPER && opp) {
          if (this.startSpecial(opp, false)) return;
        }
        if (this.power >= COST_SPECIAL) {
          if (this.shootProjectile()) return;
        } else {
          this.notifyNoMeter(1);
        }
      }

      // Comandos direccionales (→↓↘ + Puño = Gancho primero para no chocar con ↓↘→; ↓↘→ + Puño = Especial 1B; ↓↙← + Patada = Dash)
      if ((this.ctl.punch || this.ctl.hpunch) && this.hasMotion(["F", "D", "DF"], game.time)) {
        this.startMove("uppercut");
        return;
      }
      if ((this.ctl.punch || this.ctl.hpunch) && this.hasMotion(["D", "DF", "F"], game.time)) {
        if (this.power >= COST_SPECIAL && this.shootProjectile()) return;
      }
      if ((this.ctl.kick || this.ctl.hkick) && !this.airborne && this.hasMotion(["D", "DB", "B"], game.time)) {
        this.startDashSpecial(opp);
        return;
      }

      // Burla / Provocación (T / LB — cooldown 2.5s para evitar farmeo infinito de barra)
      if (this.ctl.taunt && !this.airborne && (this.tauntCd || 0) <= 0) {
        this.tauntCd = TAUNT_CD;
        this.setState("taunt");
        if (this.def.voiceLines?.taunt) {
          sayLine(this, "taunt", 1.6, { prio: VOICE_PRIO.AMBIENT, cd: 2.2 });
        } else {
          const [v, txt] = pick(this.def.taunts);
          say(this, txt, 1.5, { prio: VOICE_PRIO.AMBIENT });
        }
        return;
      }

      // Dash Especial personalizado (Q / LT)
      if (this.ctl.dash && !this.airborne) {
        this.startDashSpecial(opp);
        return;
      }

      // Botones de ataque normal
      if (this.airborne) {
        if (this.ctl.punch || this.ctl.hpunch || this.ctl.kick || this.ctl.hkick) {
          this.startMove(this.ctl.hpunch && isSmashMode() ? "strong" : "airKick");
        }
      } else {
        const holdingBack = this.facing > 0 ? this.ctl.left : this.ctl.right;
        if (this.ctl.punch) {
          if (holdingBack && opp && Math.abs(opp.x - this.x) < 135) this.startMove("throwMove");
          else if (this.ctl.down) this.startMove("lowPunch");
          else this.startMove("jab");
          return;
        }
        if (this.ctl.hpunch) {
          if (this.ctl.down) this.startMove("uppercut");
          else this.startMove("strong");
          return;
        }
        if (this.ctl.kick) {
          if (this.ctl.down) this.startMove("lowKick");
          else this.startMove("kick");
          return;
        }
        if (this.ctl.hkick) {
          if (this.ctl.down) this.startMove("sweep");
          else this.startMove("hkick");
          return;
        }
      }

      // Movimiento horizontal, salto y doble salto Smash (respetando Estilo de Pelea e inmovilización por anillo)
      const spd = this.moveSpeed || 360;
      if (this.rootT > 0) {
        this.vx = 0;
        if (!this.airborne) this.setState("idle");
      } else if (!this.airborne) {
        if (this.ctl.up) {
          this.vy = this.jumpVy || 1020;
          this.setState("jump");
          SFX.jump();
        } else if (isSmashMode() && this.y > 0 && this.ctl.down) {
          // Bajar a través de la plataforma flotante en modo Smash
          this.y -= 8;
          this.vy = -140;
          this.dropThrough = 0.26;
          this.setState("jump");
        } else if (this.ctl.down) {
          this.vx = 0;
          this.setState("crouch");
        } else if (this.ctl.left) {
          this.vx = -spd;
          this.setState("walk");
        } else if (this.ctl.right) {
          this.vx = spd;
          this.setState("walk");
        } else {
          this.vx *= 0.7;
          if (Math.abs(this.vx) < 15) this.vx = 0;
          this.setState("idle");
        }
      } else {
        if (isSmashMode() && this.ctl.up && this.airJumps > 0) {
          this.airJumps--;
          this.vy = (this.jumpVy || 1020) * 0.94;
          SFX.jump();
          burst(this.x, GROUND - this.y, 7, ["#ffffff", "#3ff0ff"]);
        }
        if (this.ctl.left) this.vx = lerp(this.vx, -spd, dt * 6);
        if (this.ctl.right) this.vx = lerp(this.vx, spd, dt * 6);
      }

      this.stepPos(dt);
    }

    startSuper(opp) {
      this.startSpecial(opp, true);
    }

    frameName() {
      if (this.humF) return this.humF;
      if (this.state === "transform") return this.transformT < 0.32 ? "trans1" : this.transformT < 0.65 ? "trans2" : "idle";
      if (this.assistPoseT > 0 && FREE.includes(this.state) && this.def.frames.callAssist) return "callAssist";
      if (this.state === "attack" && this.mv) return this.mv.f;
      if (this.state === "dashAtk") return this.dashAtk?.kind === "hug" ? "throw" : this.dashAtk?.kind === "solarkick" ? "hkick" : "special";
      if (this.state === "walk") return "walk" + ((Math.floor(game.time * 10) % 4) + 1);
      if (this.state === "special") return this.special?.puxSmoke ? "superPose" : "special";
      if (this.state === "super" || this.state === "ultra") {
        if (this.def.key === "benja") return "superPose";
        if (this.def.key === "ignacioflores" && this.state === "ultra" && this.ultra) {
          const useAlt = this.def.altSkinKey && (this.skin % SKINS.length) === this.def.altSkinIdx;
          if (this.ultra.phase === "charge") return useAlt ? "superPose" : "batineitor_charge";
          return "special";
        }
        if (this.def.key === "paputo" && this.state === "ultra") {
          return Math.floor(game.time * 10) % 2 === 0 ? "special" : "superPose";
        }
        const seq = ["hpunch", "superPose", "hkick", "special"];
        return seq[Math.floor(game.time * 10) % seq.length];
      }
      if (this.state === "launch" || this.state === "down") return "ko";
      if (this.state === "finish") return "dizzy";
      return this.def.frames[this.state] ? this.state : "idle";
    }

    draw() {
      if (this.gone || this.eliminated) return;
      if (this.def.key === "pux" && this.state === "ultra") return;
      const fn = this.frameName();
      const fr = this.def.frames[fn] || this.def.frames.idle;
      const useFrozono = this.def.key === "luisluis" && (this.frozonoT > 0 || this.state === "transform");
      const useAlt = this.def.altSkinKey && (this.skin % SKINS.length) === this.def.altSkinIdx;
      const frozIm = useFrozono ? (IMG[`luisluis_frozono-${fn}`] || IMG["luisluis_frozono-idle"]) : null;
      const altIm = !frozIm && useAlt ? (IMG[`${this.def.altSkinKey}-${fn}`] || IMG[`${this.def.altSkinKey}-idle`]) : null;
      const frozOk = isDrawable(frozIm);
      const altOk = !frozOk && isDrawable(altIm);
      const im = frozOk ? frozIm : altOk ? altIm : IMG[fr[0]];
      if (!isDrawable(im)) return;

      const iw = im.naturalWidth || im.width;
      const ih = im.naturalHeight || im.height;
      const modeScale = isSmashMode() ? SMASH_FIGHTER_SCALE : 1;
      const dh = fr[1] * (this.def.heightScale || 1) * modeScale;
      const dw = (dh * iw) / ih;
      const baseScaled = scaled(im, dw, dh);
      let spr = frozOk || altOk ? baseScaled : skinned(baseScaled, this.skin);
      if (!isDrawable(spr)) spr = isDrawable(baseScaled) ? baseScaled : im;

      ctx.save();
      if (this.inv > 0 && Math.floor(game.time * 18) % 2 === 0) ctx.globalAlpha = 0.52;
      const bob = this.state === "idle" ? Math.sin(game.time * 5 + this.slot) * 4 : 0;
      ctx.translate(this.x, GROUND - this.y + bob);
      if (this.hrot) ctx.rotate(this.hrot);
      ctx.scale(this.facing * (this.hsx || 1) * (this.hs || 1), (this.hsy || 1) * (this.hs || 1));

      // Aura de Furia, Ultra, Modo Frozono o Modo ConDon
      const useCondon = this.def.key === "paranoia" && this.condonT > 0;
      if (this.rage || this.state === "super" || this.state === "ultra" || useFrozono || useCondon) {
        const glowCol =
          useCondon ? "#ff9ae0" : this.def.key === "benja" && this.state === "ultra" ? "#ff3b1a" : this.state === "ultra" || useFrozono ? "#3ff0ff" : "#ff2a2a";
        const auraSpr = tinted(spr, glowCol);
        if (isDrawable(auraSpr)) ctx.drawImage(auraSpr, -dw / 2 - 6, -dh - 4, dw + 12, dh + 8);
      }
      ctx.drawImage(spr, -dw / 2, -dh, dw, dh);
      // Traje caricaturesco traslúcido de preservativo cuando Rodrigo Paranoia está en Modo ConDon
      const condomPng = useCondon ? fichaPng("paranoia-condom-shield") : null;
      if (condomPng) {
        // Traje de látex 16-bit (PNG) estirado sobre el luchador, translúcido
        const sw = Math.max(96, dw * 0.86);
        const prevA = ctx.globalAlpha;
        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.globalAlpha = prevA * 0.55;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(condomPng, -sw / 2, -dh * 1.12, sw, dh * 1.12 + 8);
        ctx.imageSmoothingEnabled = prevSmooth;
        ctx.globalAlpha = prevA;
      } else if (useCondon) {
        const sw = Math.max(88, dw * 0.78);
        const topY = -dh * 1.05;
        const botY = -10;
        const rimR = sw * 0.42;
        const grd = ctx.createLinearGradient(-sw / 2, 0, sw / 2, 0);
        grd.addColorStop(0, "rgba(255, 165, 220, 0.56)");
        grd.addColorStop(0.32, "rgba(255, 245, 252, 0.24)");
        grd.addColorStop(0.75, "rgba(255, 195, 232, 0.44)");
        grd.addColorStop(1, "rgba(255, 140, 210, 0.58)");
        ctx.fillStyle = grd;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-sw * 0.5, botY);
        ctx.lineTo(-sw * 0.48, topY + rimR);
        ctx.quadraticCurveTo(-sw * 0.48, topY, -sw * 0.12, topY - 2);
        ctx.quadraticCurveTo(-sw * 0.12, topY - 22, 0, topY - 24);
        ctx.quadraticCurveTo(sw * 0.12, topY - 22, sw * 0.12, topY - 2);
        ctx.quadraticCurveTo(sw * 0.48, topY, sw * 0.48, topY + rimR);
        ctx.lineTo(sw * 0.5, botY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Contorno exterior rosa cartoon + brillo vertical de látex
        ctx.strokeStyle = "#ff4e9b";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.52)";
        rrect(-sw * 0.34, topY + rimR * 0.75, 11, dh * 0.62, 5);
        ctx.fill();
        // Aro enrollado en la base
        ctx.fillStyle = "rgba(255, 200, 235, 0.92)";
        ctx.strokeStyle = "#ff4e9b";
        ctx.lineWidth = 3;
        rrect(-sw * 0.54, botY - 8, sw * 1.08, 16, 8);
        ctx.fill();
        ctx.stroke();
      }
      // Empapado en sangre tras la Clavada Rompedientes de Benja
      if (this.bloodT > 0) {
        const prevA = ctx.globalAlpha;
        ctx.globalAlpha = prevA * (0.28 + 0.25 * clamp(this.bloodT / 9, 0, 1));
        const bloodSpr = tinted(spr, "#c80016");
        if (isDrawable(bloodSpr)) ctx.drawImage(bloodSpr, -dw / 2, -dh, dw, dh);
        ctx.globalAlpha = prevA;
        ctx.fillStyle = "#b80014";
        for (let d = 0; d < 5; d++) {
          const sx = Math.sin(d * 7.3 + this.slot) * dw * 0.28;
          const sy = -dh * (0.22 + d * 0.14);
          ctx.fillRect(sx - 4, sy, 7, 14);
        }
      }
      ctx.restore();

      // Indicador Smash sobre la cabeza en Free For All (1P / CPU2 / CPU3 / CPU4 + %)
      if (isSmashMode()) {
        const col = SMASH_COLORS[this.slot % SMASH_COLORS.length];
        const tag = SMASH_TAGS[this.slot % SMASH_TAGS.length];
        const ty = GROUND - this.y - dh - 16;
        ctx.save();
        ctx.fillStyle = col;
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(this.x, ty + 10);
        ctx.lineTo(this.x - 10, ty - 2);
        ctx.lineTo(this.x + 10, ty - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        richText(`${tag} · ${this.smashPct || 0}%`, this.x, ty - 18, 19, { color: col, stroke: "#14101f", lw: 4 });
        ctx.restore();
      }

      // Si está realizando Especial/Súper y es ciclista (fuera de Modo Frozono), dibujar su bicicleta gravel embistiendo junto a él
      if (!useFrozono && this.def.isCyclist && (this.state === "special" || this.state === "super" || this.state === "ultra")) {
        const bk = IMG["bike-49-flame"];
        if (isDrawable(bk)) {
          ctx.save();
          ctx.translate(this.x + this.facing * 45 * modeScale, GROUND - this.y - 80 * modeScale);
          ctx.scale(this.facing * modeScale, modeScale);
          ctx.drawImage(bk, -120, -85, 240, 170);
          ctx.restore();
        }
      }

      // Estrellitas y pajaritos girando cuando está MAREADO o en ¡ACABA CON ÉL!
      if (this.state === "dizzy" || this.state === "finish") {
        for (let i = 0; i < 4; i++) {
          const a = game.time * 5 + (i * Math.PI) / 2;
          const sx = this.x + Math.cos(a) * 58 * modeScale;
          const sy = GROUND - this.y - 295 * modeScale + Math.sin(a) * 16;
          richText(i % 2 ? "★" : "🐦", sx, sy, 22, { color: i % 2 ? "#ffd23b" : "#3ff0ff" });
        }
      }
    }
  }

  /* ---------------- Proyectiles (Bidones, Ráfagas, Conos, Rocas, Migueletos, Faros LED) ---------------- */
  function updateProjectiles(dt, fs) {
    for (const p of projectiles) {
      p.t = (p.t || 0) + dt;
      p.x += p.vx * dt;
      p.vy = (p.vy || 0) + (p.g || 0) * dt;
      p.y += p.vy * dt;
      p.rot = (p.rot || 0) + dt * 11;
      const smash = isSmashMode();
      for (const f of fs) {
        if (!f || f === p.owner || f.state === "ko" || f.gone) continue;
        const fy = GROUND - f.y - (smash ? 122 : 165);
        if (Math.abs(p.x - f.x) < (smash ? 55 : 75) && Math.abs(p.y - fy) < (smash ? 90 : 120)) {
          f.takeHit(p.dmg || 13, p.owner, 240, { h: "mid", big: !!p.big, noAttackerPower: !!p.noAttackerPower });
          p.life = 0;
          break;
        }
      }
      const minX = smash ? SMASH_STAGE_L - 260 : -80;
      const maxX = smash ? SMASH_STAGE_R + 260 : W + 80;
      const maxY = smash ? GROUND + 180 : GROUND + 20;
      if (p.x < minX || p.x > maxX || p.y > maxY) p.life = 0;
    }
    projectiles = projectiles.filter((p) => (p.life -= dt) > 0);
  }

  const PROJ_SPRITES = { uber: "ignacioflores-uber", gmaps: "paranoia-gmaps", nest: "rodri-nest" };

  // Dibuja un sprite pixel-art centrado en (cx, cy) a escala entera, sin suavizado (look 16-bit nítido)
  function drawPxSprite(im, cx, cy, sc = 2, flip = false, anchor = "center") {
    if (!isDrawable(im)) return false;
    const iw = (im.naturalWidth || im.width) * sc;
    const ih = (im.naturalHeight || im.height) * sc;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(cx, cy);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -iw / 2, anchor === "bottom" ? -ih : -ih / 2, iw, ih);
    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
    return true;
  }

  function drawProjectiles() {
    for (const p of projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      if ((p.type === "uber" || p.type === "gmaps" || p.type === "nest") && isDrawable(IMG[PROJ_SPRITES[p.type]])) {
        // Ícono 16-bit en PNG: se mantiene derecho con un leve bamboleo en vez de girar
        ctx.rotate(-(p.rot || 0) + Math.sin((p.t || 0) * 14) * 0.14);
        drawPxSprite(IMG[PROJ_SPRITES[p.type]], 0, 0, 2);
      } else if (p.type === "marraqueta" && isDrawable(IMG["javi-marraqueta"])) {
        drawPxSprite(IMG["javi-marraqueta"], 0, 0, 2, p.vx < 0);
      } else if (p.type === "uber") {
        // Ícono de Uber (Ignacio Flores: Uber a Colón con Málaga)
        ctx.fillStyle = "#0b0b0f";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 4;
        rrect(-28, -22, 56, 44, 10);
        ctx.fill();
        ctx.stroke();
        pixelText("Uber", 0, 2, 13, "#ffffff", "center", null);
      } else if (p.type === "gmaps") {
        // Pin de Google Maps (Paranoia: Mándame la dirección)
        ctx.fillStyle = "#ea4335";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -10, 20, Math.PI, 0);
        ctx.lineTo(0, 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, -10, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "nest") {
        // Logo Nest (Rodri: Nest)
        ctx.fillStyle = "#0f172a";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        pixelText("NEST", 0, 1, 10, "#7fe8ff", "center", null);
      } else if (p.type === "kittens") {
        // Caja de Exploding Kittens (Benja: Exploding Kittens)
        ctx.fillStyle = "#dc2626";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        rrect(-24, -22, 48, 44, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffd23b";
        ctx.fillRect(-16, -12, 32, 12);
        pixelText("🐱💥", 0, 8, 16, "#ffffff", "center", null);
      } else if (p.type === "birds") {
        // Bandada de pajaritos (Luis Luis: Bandada)
        for (let bi = -1; bi <= 1; bi++) {
          const bx = bi * 16, by = (bi % 2) * 12;
          ctx.fillStyle = bi === 0 ? "#38bdf8" : "#ffd23b";
          ctx.strokeStyle = "#14101f";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(bx, by, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ff6a2a";
          ctx.fillRect(bx + 8, by - 2, 7, 5);
        }
      } else if (p.type === "tinder") {
        // Logos Tinder & Bumble (Pux: Match)
        ctx.fillStyle = "#ff4e88";
        ctx.strokeStyle = "#ffd23b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(-8, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        pixelText("🔥", -8, 2, 18, "#ffffff", "center", null);
        ctx.fillStyle = "#ffd23b";
        ctx.beginPath();
        ctx.arc(14, -6, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#14101f";
        ctx.stroke();
      } else if (p.type === "qmark") {
        // Signo de interrogación (Neke Vera: ¿Pero cómo?)
        ctx.fillStyle = "#3ff0ff";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        pixelText("?", 0, 4, 28, "#14101f", "center", null);
      } else if (p.type === "marraqueta") {
        // Marraqueta abierta (Javi: Yo abro los panes)
        ctx.fillStyle = "#d9913b";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        rrect(-26, -18, 24, 36, 10);
        ctx.fill();
        ctx.stroke();
        rrect(2, -18, 24, 36, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff8dc";
        ctx.fillRect(-20, -10, 12, 20);
        ctx.fillRect(8, -10, 12, 20);
      } else if (p.type === "morro") {
        // Morro de Arica miniatura (Paputo: ¡TOMA, DESDE ARICA!)
        if (isDrawable(IMG["paputo-morro"])) {
          drawPxSprite(IMG["paputo-morro"], 0, 0, 2);
        } else {
          ctx.fillStyle = "#a16207";
          ctx.strokeStyle = "#14101f";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-32, 20);
          ctx.lineTo(-14, -18);
          ctx.lineTo(18, -22);
          ctx.lineTo(30, 20);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Bandera chilena en la cima
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(4, -36, 2, 16);
          ctx.fillStyle = "#dc2626";
          ctx.fillRect(6, -30, 14, 5);
          ctx.fillStyle = "#1e56d9";
          ctx.fillRect(6, -35, 6, 5);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(12, -35, 8, 5);
        }
      } else if (p.type === "clavas") {
        // Clava de malabares (Simone: Malabares)
        ctx.fillStyle = "#ef4135";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, -10, 11, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffd23b";
        ctx.fillRect(-5, 10, 10, 18);
        ctx.strokeRect(-5, 10, 10, 18);
      } else if (p.type === "bottle") {
        // Bidón isotónico de ciclismo
        ctx.fillStyle = "#3ff0ff";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        rrect(-14, -24, 28, 48, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e8384f";
        ctx.fillRect(-10, -30, 20, 8);
      } else if (p.type === "cone") {
        // Cono caminero naranja
        ctx.fillStyle = "#ff6a1a";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.lineTo(22, 24);
        ctx.lineTo(-22, 24);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-12, -4, 24, 9);
      } else if (p.type === "gust") {
        // Ráfaga de viento patagónico
        ctx.strokeStyle = "#9fe3ff";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 1.5);
        ctx.stroke();
      } else if (p.type === "spikes") {
        // Migueleto metálico
        ctx.strokeStyle = "#ffd23b";
        ctx.lineWidth = 5;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
          ctx.stroke();
        }
      } else if (p.type === "pucho") {
        // Cigarro prendido con filtro naranjo, brasa y humo
        ctx.fillStyle = "#d97a26";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 3;
        ctx.fillRect(-26, -6, 14, 12);
        ctx.strokeRect(-26, -6, 14, 12);
        ctx.fillStyle = "#f5f5f0";
        ctx.fillRect(-12, -6, 30, 12);
        ctx.strokeRect(-12, -6, 30, 12);
        ctx.fillStyle = "#ff2a2a";
        ctx.fillRect(18, -6, 8, 12);
        ctx.fillStyle = "#ffd23b";
        ctx.fillRect(21, -3, 4, 6);
        ctx.strokeStyle = "rgba(220, 225, 235, 0.7)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(26, -12, 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.type === "cafe") {
        // Vaso de café helado con bombilla y brillo azul (como el ataque combo de Ignacio)
        ctx.fillStyle = "#b87a52";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        rrect(-13, -18, 26, 36, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e6edf5";
        ctx.fillRect(-13, -18, 26, 9);
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 3;
        ctx.strokeRect(-13, -18, 26, 9);
        // Bombilla
        ctx.strokeStyle = "#f0f4ff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(2, -16);
        ctx.lineTo(6, -32);
        ctx.lineTo(14, -36);
        ctx.stroke();
      } else if (p.type === "lata") {
        // Lata roja de bebida/chela de El Neke Vera
        ctx.fillStyle = "#d62828";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        rrect(-13, -21, 26, 42, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e8edf5";
        ctx.fillRect(-11, -21, 22, 6);
        ctx.fillRect(-11, 15, 22, 6);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-9, -6, 18, 10);
      } else if (p.type === "burger") {
        // Panes de hamburguesa calientes de Javi ("¡Yo abro los panes!")
        ctx.fillStyle = "#e09a48";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        // Pan superior e inferior abiertos con vapor
        rrect(-22, -22, 44, 15, 8);
        ctx.fill();
        ctx.stroke();
        rrect(-22, 7, 44, 13, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#fff6d6";
        ctx.fillRect(-10, -17, 4, 3);
        ctx.fillRect(4, -18, 4, 3);
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 2;
        for (const sx of [-9, 0, 9]) {
          ctx.beginPath();
          ctx.moveTo(sx, -5);
          ctx.lineTo(sx + 2, 5);
          ctx.stroke();
        }
      } else if (p.type === "pisco") {
        // Botella de Pisco de El Paputo
        ctx.fillStyle = "#c96a1b";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        rrect(-12, -16, 24, 38, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-6, -28, 12, 14);
        ctx.strokeRect(-6, -28, 12, 14);
        ctx.fillStyle = "#ffd23b";
        ctx.fillRect(-6, -32, 12, 6);
        ctx.fillStyle = "#fff4d6";
        ctx.fillRect(-9, -6, 18, 16);
      } else if (p.type === "dollar") {
        // Billete verde girando del Money Rain de El Rodri
        ctx.fillStyle = "#48c754";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 3;
        rrect(-20, -11, 40, 22, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e8ffdf";
        ctx.font = "bold 14px 'Press Start 2P', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("$", 0, 1);
      } else if (p.type === "ink") {
        // Mancha de tinta negra vectorial + punta de lápiz stylus de Inker.69
        ctx.fillStyle = "#14161f";
        ctx.strokeStyle = "#3ff0ff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#14161f";
        ctx.fillRect(-24, -4, 48, 8);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(10, -2, 8, 4);
      } else if (p.type === "baguette") {
        // Baguette francesa dorada girando (Simone de París)
        ctx.fillStyle = "#d9842b";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 3.5;
        rrect(-28, -9, 56, 18, 8);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#fff1c2";
        ctx.lineWidth = 2.5;
        for (const bx of [-14, -2, 10]) {
          ctx.beginPath();
          ctx.moveTo(bx, -5);
          ctx.lineTo(bx + 6, 5);
          ctx.stroke();
        }
      } else if (p.type === "smokecan") {
        // Cápsula azul de Bomba de Humo de Pux
        ctx.fillStyle = "#3b82f6";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 3;
        rrect(-11, -18, 22, 36, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath();
        ctx.arc(0, -18, 12, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "kiss") {
        // Beso / Corazón de las 2 MILFs de Pux
        ctx.fillStyle = "#ff4e9b";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(-7, -4, 9, 0, Math.PI * 2);
        ctx.arc(7, -4, 9, 0, Math.PI * 2);
        ctx.moveTo(-15, 0);
        ctx.lineTo(0, 16);
        ctx.lineTo(15, 0);
        ctx.fill();
        ctx.stroke();
      } else if (p.type === "basketball") {
        // Balón de básquetbol en llamas de Benja
        ctx.fillStyle = "#ff5a1f";
        ctx.beginPath();
        ctx.arc(-6, 0, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffd23b";
        ctx.beginPath();
        ctx.arc(-14, -4, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e86a18";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-17, 0);
        ctx.lineTo(17, 0);
        ctx.moveTo(0, -17);
        ctx.lineTo(0, 17);
        ctx.stroke();
      } else if (p.type === "flash") {
        // Destello fotográfico cegador de prensa (Rodrigo Paranoia)
        ctx.fillStyle = "rgba(255, 245, 160, 0.45)";
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff8b8";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8;
          const r = i % 2 === 0 ? 30 : 10;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === "ice") {
        // Rayo / cristal de hielo del Modo Frozono
        ctx.fillStyle = "#3ff0ff";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(32, 0);
        ctx.lineTo(6, -13);
        ctx.lineTo(-28, -5);
        ctx.lineTo(-18, 0);
        ctx.lineTo(-28, 5);
        ctx.lineTo(6, 13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-10, -3, 28, 6);
      } else if (p.type === "beam") {
        // Destello LED de 4000 lúmenes
        ctx.fillStyle = "#3ff0ff";
        ctx.fillRect(-34, -10, 68, 20);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-28, -4, 56, 8);
      } else {
        // Roca de quebrada
        ctx.fillStyle = "#8b7d7b";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ---------------- Sistema de Apoyo / Tercero (Bicicleta Gravel #49 de Luis Luis y Compañeros) ---------------- */
  const ASSIST_CD = 8;

  function canAssist(f) {
    return (
      game.phase === "fight" &&
      !game.bonus &&
      f.assistKey &&
      (f.assistCd || 0) <= 0 &&
      !assists.some((a) => a.owner === f) &&
      FREE.includes(f.state)
    );
  }

  function callAssist(f, opp) {
    const partnerKey = f.def.assistPartner || f.assistKey;
    const key = partnerKey && CHARS[partnerKey] ? partnerKey : "luisluis";
    const def = CHARS[key];
    f.assistCd = ASSIST_CD;
    if (f.def.frames?.callAssist) {
      f.assistPoseT = 0.55;
    }
    const dir = opp.x >= f.x ? 1 : -1;
    const startX = dir > 0 ? LEFT - 130 : RIGHT + 130;
    const targetX = clamp(opp.x - dir * 90, LEFT + 60, RIGHT - 60);

    assists.push({
      owner: f,
      target: opp,
      def,
      isCombi: false,
      isMilfs: false,
      isBike: false,
      isKangaroo: false,
      x: startX,
      y: 220,
      vy: 0,
      targetX,
      dir,
      phase: "in",
      t: 0,
      hitDone: false,
    });

    SFX.super();
    const label = f.def.assistPartnerLabel || def.short;
    popText(f.x, GROUND - 360, `¡APOYO: ${label.toUpperCase()}!`, { size: 34, color: def.nameCol || "#ffd23b", life: 1.0 });
    sayLine(f, "assist", 1.5, { prio: VOICE_PRIO.IMPACT });
    shake(0.2, 7);
    duoGain(f, 18);
  }

  function updateAssists(dt) {
    for (const a of assists) {
      a.t += dt;
      if (a.phase === "in") {
        a.x = lerp(a.x, a.targetX, Math.min(1, dt * 11));
        a.y = Math.max(0, a.y - 920 * dt);
        if (a.y <= 0 && Math.abs(a.x - a.targetX) < 60) {
          a.y = 0;
          a.phase = "strike";
          a.t = 0;
          SFX.land();
          if (a.isBike) SFX.bikeBell();
          burst(a.x, GROUND - 10, 12, a.isMilfs ? ["#ff4e9b", "#ff9ae0", "#ffffff"] : ["#ffd23b", "#3ff0ff", "#ffffff"], {
            vx: [-220, 220],
            vy: [-260, -40],
            size: [5, 11],
          });
        }
      } else if (a.phase === "strike") {
        a.x += a.dir * (a.isCombi ? 760 : a.isBike ? 820 : a.isMilfs || a.isKangaroo ? 540 : 420) * dt;
        if (!a.hitDone && a.t > 0.05) {
          const candidates = isSmashMode() ? game.activeFighters().filter((f) => f !== a.owner) : [a.target];
          for (const opp of candidates) {
            if (opp && Math.abs(opp.x - a.x) < (a.isCombi ? 260 : 235) && Math.abs(opp.y - a.y) < 185) {
              a.hitDone = true;
              const dmg = a.isCombi ? 16 : a.isBike ? 14 : a.isMilfs || a.isKangaroo ? 14 : 11;
              const ok = opp.takeHit(dmg, a.owner, 520, {
                launch: a.isCombi ? 820 : a.isMilfs || a.isKangaroo ? 740 : 680,
                big: true,
                noAttackerPower: true,
              });
              if (ok) {
                const hitTxt = a.isCombi
                  ? "¡ATROPELLO DE LA COMBI PARISINA! 🚐"
                  : a.isMilfs
                    ? "¡DOBLE CACHETADA MILF! 💋"
                    : a.isBike
                      ? "¡ATROPELLO GRAVEL #49!"
                      : a.isKangaroo
                        ? "¡CORNETE DEL CANGURO!"
                        : `¡ASISTENCIA ${a.def.short}!`;
                popText(opp.x, GROUND - opp.y - 300, hitTxt, {
                  size: 34,
                  color: a.isCombi ? "#ffd23b" : a.isMilfs ? "#ff66b2" : a.isKangaroo ? "#ff3b4e" : "#3ff0ff",
                });
              }
            }
          }
        }
        if (a.t > (a.isCombi ? 0.9 : 0.56)) {
          a.phase = "out";
          a.t = 0;
          a.vy = a.isCombi ? 0 : 620;
        }
      } else if (a.phase === "out") {
        a.x += a.dir * 680 * dt;
        a.y += a.vy * dt;
        if (a.t > 0.45) a.done = true;
      }
    }
    assists = assists.filter((a) => !a.done);
  }

  function drawAssists() {
    for (const a of assists) {
      ctx.save();
      ctx.translate(a.x, GROUND - a.y);
      if (a.phase === "out") ctx.globalAlpha = Math.max(0, 1 - a.t / 0.45);
      const asc = isSmashMode() ? SMASH_FIGHTER_SCALE : 1;
      ctx.scale(a.dir * asc, asc);

      if (a.isCombi) {
        // Combi VW artística multicolor de Simone con clavas y bandera francesa
        ctx.fillStyle = "#148f9c";
        ctx.fillRect(-130, -124, 260, 108);
        ctx.fillStyle = "#fff4d6";
        ctx.fillRect(-130, -124, 260, 48);
        ctx.fillStyle = "#ff6a2a";
        ctx.fillRect(-130, -76, 260, 12);
        // Bandera de Francia + foco amarillo
        ctx.fillStyle = "#0055a4";
        ctx.fillRect(-118, -56, 22, 28);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-96, -56, 22, 28);
        ctx.fillStyle = "#ef4135";
        ctx.fillRect(-74, -56, 22, 28);
        ctx.fillStyle = "#ffd23b";
        ctx.fillRect(114, -64, 18, 22);
        ctx.fillStyle = "#9fe3ff";
        ctx.fillRect(-108, -112, 66, 30);
        ctx.fillRect(-26, -112, 66, 30);
        ctx.fillRect(54, -112, 62, 30);
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        ctx.strokeRect(-130, -124, 260, 108);
        for (const wx of [-80, 80]) {
          ctx.fillStyle = "#161820";
          ctx.beginPath();
          ctx.arc(wx, -16, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(wx, -16, 11, 0, Math.PI * 2);
          ctx.fill();
        }
        richText("COMBI DE PARÍS", 0, -142, 20, { color: "#ffd23b" });
      } else if (a.isMilfs && isDrawable(IMG["pux-milf1"])) {
        const mPose = a.phase === "in" ? "milf1" : a.phase === "strike" ? (a.t < 0.25 ? "milf3" : "milf4") : "milf5";
        const mim = isDrawable(IMG[`pux-${mPose}`]) ? IMG[`pux-${mPose}`] : IMG["pux-milf1"];
        const dh = 310;
        const mw = mim.naturalWidth || mim.width;
        const mh = mim.naturalHeight || mim.height;
        const dw = (dh * mw) / mh;
        const tMim = tinted(mim, "#ff4e9b");
        if (isDrawable(tMim)) ctx.drawImage(tMim, -dw / 2 - 4, -dh - 2, dw + 8, dh + 4);
        ctx.drawImage(mim, -dw / 2, -dh, dw, dh);
        richText("2 MILFs DE TINDER", 0, -dh - 18, 20, { color: "#ff9ae0" });
      } else if (a.isKangaroo && isDrawable(IMG["nekevera-canguro"])) {
        const kim = IMG["nekevera-canguro"];
        const dh = 290;
        const kw = kim.naturalWidth || kim.width;
        const kh = kim.naturalHeight || kim.height;
        const dw = (dh * kw) / kh;
        const tKim = tinted(kim, "#ff3b4e");
        if (isDrawable(tKim)) ctx.drawImage(tKim, -dw / 2 - 4, -dh - 2, dw + 8, dh + 4);
        ctx.drawImage(kim, -dw / 2, -dh, dw, dh);
        richText("CANGURO BOXEADOR", 0, -dh - 18, 20, { color: "#ffd23b" });
      } else if (a.isBike) {
        // Dibuja la Bicicleta Gravel #49 con alforjas y llamas embistiendo a toda velocidad
        const bk = isDrawable(IMG["bike-49-flame"]) ? IMG["bike-49-flame"] : IMG["bike-49"];
        if (isDrawable(bk)) {
          ctx.drawImage(bk, -145, -195, 290, 200);
        }
        richText("#49 GRAVEL ASSIST", 0, -215, 20, { color: "#ffd23b" });
      } else {
        const fn = a.phase === "in" ? "jump" : a.phase === "strike" ? "hkick" : "jump";
        const fr = a.def.frames[fn] || a.def.frames.idle;
        const im = IMG[fr[0]];
        if (isDrawable(im)) {
          const dh = fr[1] * 0.92;
          const iw = im.naturalWidth || im.width;
          const ih = im.naturalHeight || im.height;
          const dw = (dh * iw) / ih;
          const tIm = tinted(im, "#3ff0ff");
          if (isDrawable(tIm)) ctx.drawImage(tIm, -dw / 2 - 4, -dh - 2, dw + 8, dh + 4);
          ctx.drawImage(im, -dw / 2, -dh, dw, dh);
        }
      }
      ctx.restore();
    }
  }

  function duoGain(f, amt) {
    if (!f || !f.assistKey || game.bonus) return;
    f.duo = Math.min(100, (f.duo || 0) + amt);
  }

  function drawAssistHUD(f, x, y, flip) {
    if (!f || !f.assistKey || game.bonus) return;
    const isCombi = f.def.key === "simone" || f.assistKey === "simone";
    const isMilfs = !isCombi && (f.def.key === "pux" || f.assistKey === "pux");
    const isKangaroo = !isCombi && !isMilfs && (f.def.key === "nekevera" || f.assistKey === "nekevera");
    const isBike = !isCombi && !isMilfs && !isKangaroo && (f.def.key === "luisluis" || f.assistKey === "luisluis");
    const ready = (f.assistCd || 0) <= 0;
    const sz = 44;
    ctx.save();
    ctx.fillStyle = ready ? "#1e56d9" : "#221a38";
    ctx.fillRect(x, y, sz, sz);
    if (isCombi) {
      ctx.fillStyle = "#148f9c";
      ctx.fillRect(x + 6, y + 14, sz - 12, 18);
      ctx.fillStyle = "#fff4d6";
      ctx.fillRect(x + 6, y + 10, sz - 12, 8);
      ctx.fillStyle = "#14101f";
      ctx.fillRect(x + 10, y + 30, 7, 7);
      ctx.fillRect(x + sz - 17, y + 30, 7, 7);
    } else if (isMilfs && isDrawable(IMG["pux-milf5"])) {
      const mim = IMG["pux-milf5"];
      const mw = mim.naturalWidth || mim.width;
      const mh = mim.naturalHeight || mim.height;
      const sc = Math.min((sz - 4) / mw, (sz - 4) / mh);
      const dw = mw * sc;
      const dh = mh * sc;
      ctx.drawImage(mim, x + (sz - dw) / 2, y + (sz - dh) / 2, dw, dh);
    } else if (isKangaroo && isDrawable(IMG["nekevera-canguro"])) {
      const kim = IMG["nekevera-canguro"];
      const kw = kim.naturalWidth || kim.width;
      const kh = kim.naturalHeight || kim.height;
      const sc = Math.min((sz - 4) / kw, (sz - 4) / kh);
      const dw = kw * sc;
      const dh = kh * sc;
      ctx.drawImage(kim, x + (sz - dw) / 2, y + (sz - dh) / 2, dw, dh);
    } else if (isBike && isDrawable(IMG["bike-49"])) {
      ctx.drawImage(IMG["bike-49"], x + 2, y + 6, sz - 4, sz - 12);
    } else {
      portrait(CHARS[f.assistKey] || CHARS.luisluis, x + 2, y + 2, sz - 4, sz - 4, flip, 0);
    }
    if (!ready) {
      ctx.fillStyle = "rgba(10,6,22,0.72)";
      ctx.fillRect(x, y, sz, sz);
      const pct = clamp(1 - f.assistCd / ASSIST_CD, 0, 1);
      ctx.fillStyle = "#3ff0ff";
      ctx.fillRect(x, y + sz - 5, sz * pct, 5);
      pixelText(String(Math.ceil(f.assistCd)), x + sz / 2, y + sz / 2 + 2, 13, "#ffd23b");
    } else {
      const pulse = 0.6 + Math.sin(game.time * 8) * 0.4;
      ctx.strokeStyle = `rgba(63,240,255,${pulse})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 1, y - 1, sz + 2, sz + 2);
      drawBtnGlyph("RB", x + sz / 2, y + sz + 11, 0.72);
    }
    ctx.strokeStyle = "#1d1430";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, sz, sz);
    ctx.restore();
  }

  /* ---------------- Peligros Críticos del Escenario Final (París en Llamas) ---------------- */
  function updateBossHazards(dt, fighters) {
    if (!game.isBossStage || game.courtActive) return;
    game.bossHazardCd = (game.bossHazardCd ?? 3.6) - dt;
    // Brasas constantes subiendo desde París
    if (particles.length < 320 && Math.random() < dt * 22) {
      particles.push({
        x: rand(60, W - 60),
        y: GROUND + rand(0, 30),
        vx: rand(-45, 45),
        vy: rand(-180, -80),
        g: -40,
        c: pick(["#ff4e1a", "#ffd23b", "#ff2038"]),
        s: rand(4, 9),
        t: 0,
        life: 1.2,
      });
    }
    if (!game.bossStrikes) game.bossStrikes = [];
    if (game.bossHazardCd <= 0) {
      game.bossHazardCd = 4.4;
      const target = fighters.find((f) => !f.cpu) || fighters[0];
      const sx = target ? clamp(target.x + simRand(-70, 70), LEFT + 60, RIGHT - 60) : simRand(260, W - 260);
      game.bossStrikes.push({ x: sx, t: 0, warn: 1.05, hit: false });
      popText(sx, GROUND - 380, "⚡ ¡RAYO CRÍTICO!", { size: 28, color: "#ff4e3b", life: 0.9 });
    }
    for (const st of game.bossStrikes) {
      st.t += dt;
      if (!st.hit && st.t >= st.warn) {
        st.hit = true;
        SFX.boom();
        shake(0.45, 16);
        burst(st.x, GROUND - 20, 26, ["#ffd23b", "#ff4e1a", "#ffffff"], {
          vx: [-340, 340],
          vy: [-480, -60],
          size: [7, 14],
          life: 0.75,
        });
        const bossFighter = fighters.find((f) => f.def.key === BOSS) || null;
        for (const f of fighters) {
          if (f === bossFighter) continue;
          if (Math.abs(f.x - st.x) < 95 && f.y < 260) {
            f.takeHit(9, bossFighter, 240, { unblockable: true, launch: 760, big: true });
          }
        }
      }
    }
    game.bossStrikes = game.bossStrikes.filter((st) => st.t < st.warn + 0.45);
  }

  function drawBossHazards() {
    if (!game.isBossStage || game.courtActive || !game.bossStrikes) return;
    for (const st of game.bossStrikes) {
      ctx.save();
      if (st.t < st.warn) {
        const pulse = 0.4 + 0.4 * Math.sin(game.time * 24);
        ctx.fillStyle = `rgba(255, 50, 40, ${pulse})`;
        ctx.fillRect(st.x - 55, GROUND - 10, 110, 18);
        ctx.strokeStyle = "#ffd23b";
        ctx.lineWidth = 3;
        ctx.strokeRect(st.x - 55, 0, 110, GROUND);
      } else {
        const a = clamp(1 - (st.t - st.warn) / 0.4, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = "#fff6b8";
        ctx.fillRect(st.x - 24, 0, 48, GROUND);
        ctx.fillStyle = "#ff4e1a";
        ctx.fillRect(st.x - 42, 0, 18, GROUND);
        ctx.fillRect(st.x + 24, 0, 18, GROUND);
      }
      ctx.restore();
    }
  }

  /* ---------------- Poderes Especiales y Ultimate de Pux el Escaparates ---------------- */
  function spawnPuxCar(owner, isSuper = false) {
    if (!game.puxCars) game.puxCars = [];
    const dir = owner.facing >= 0 ? 1 : -1;
    game.puxCars.push({
      owner,
      isSuper: !!isSuper,
      x: dir > 0 ? -240 : W + 240,
      vx: dir * (isSuper ? 1260 : 1040),
      dir,
      dmg: isSuper ? 19 : 11,
      launch: isSuper ? 1050 : 720,
      hit: new Set(),
      t: 0,
    });
    tone(440, 0.14, "sawtooth", 0.36);
    setTimeout(() => tone(554, 0.22, "sawtooth", 0.36), 85);
    shake(0.28, 10);
    if (owner.def?.key === "javi") {
      popText(owner.x, GROUND - owner.y - 310, "¡LLEGÓ EL PIPE! 🚗💨", { size: 34, color: "#ff9ae0", life: 1.0 });
    } else {
      popText(owner.x, GROUND - owner.y - 310, "¡PASÓ EL AUTO DE PUX! 🚗💨", { size: 34, color: "#ffd23b", life: 1.0 });
      say(owner, "¡Cuidado cabros que vengo apurado en el auto! 🚗🔑", 1.5);
    }
  }

  function triggerPuxSmokeBomb(owner, dur = 8.5) {
    game.smokeFogT = Math.max(game.smokeFogT || 0, dur);
    owner.setState("special");
    owner.special = { isSuper: true, puxSmoke: true, t: 0, hits: 0, nextHit: 0.1 };
    owner.inv = 0.65;
    game.superFx = { who: owner, isSuper: true, ultra: false, t: 0, life: 0.7 };
    SFX.boom();
    burst(owner.x, GROUND - owner.y - 140, 34, ["#e2e8f0", "#cbd5e1", "#94a3b8", "#ffffff"], {
      vx: [-420, 420],
      vy: [-340, 80],
      size: [16, 36],
      g: -35,
      life: 1.0,
    });
    popText(W / 2, 240, "¡¡BOMBA DE HUMO!! ¡SE FUE SIN DESPEDIRSE! 💨", { size: 38, color: "#e2e8f0", life: 1.4, vy: -15 });
    say(owner, "¡Nos vimos en otra fiesta, bomba de humo! 💨👻", 1.8);
  }

  function updatePuxCars(dt, targets) {
    if (!game.puxCars || !game.puxCars.length) return;
    for (const c of game.puxCars) {
      c.t += dt;
      c.x += c.vx * dt;
      if (Math.random() < dt * 32) {
        burst(c.x - c.dir * 125, GROUND - 38, 2, ["#cbd5e1", "#94a3b8", "#e2e8f0"], {
          vx: [-c.dir * 160, -c.dir * 40],
          vy: [-110, -20],
          size: [10, 22],
          g: -20,
          life: 0.45,
        });
      }
      for (const f of targets) {
        if (f === c.owner || c.hit.has(f)) continue;
        if (Math.abs(f.x - c.x) < 165 && f.y < 230) {
          c.hit.add(f);
          const ok = f.takeHit(c.dmg, c.owner, c.dir * 260, { unblockable: !!c.isSuper, launch: c.launch, big: true, noAttackerPower: true });
          if (ok) {
            SFX.boom();
            shake(0.35, 14);
            popText(f.x, GROUND - f.y - 290, "¡VOLÓ POR EL AUTO! 🚗", { size: 36, color: "#ffd23b", life: 1.0 });
          }
        }
      }
    }
    game.puxCars = game.puxCars.filter((c) => c.x > -340 && c.x < W + 340);
  }

  function drawPuxCars() {
    if (!game.puxCars || !game.puxCars.length) return;
    for (const c of game.puxCars) {
      // Javi: el auto rojo del Pipe (sprite 16-bit); resto: auto de Pux
      const pipeIm = c.owner?.def?.key === "javi" ? IMG["javi-pipe-car"] : null;
      if (isDrawable(pipeIm)) {
        ctx.save();
        ctx.translate(c.x, GROUND - 8);
        ctx.scale(c.dir, 1);
        const pw = (pipeIm.naturalWidth || pipeIm.width) * 3;
        const ph = (pipeIm.naturalHeight || pipeIm.height) * 3;
        ctx.fillStyle = "rgba(255, 232, 115, 0.26)";
        ctx.beginPath();
        ctx.moveTo(pw * 0.44, -ph * 0.45);
        ctx.lineTo(pw * 0.44 + 210, -ph * 0.62);
        ctx.lineTo(pw * 0.44 + 210, -ph * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(10, 8, 20, 0.35)";
        ctx.fillRect(-pw * 0.42, -6, pw * 0.84, 10);
        ctx.restore();
        drawPxSprite(pipeIm, c.x, GROUND - 4 + (Math.floor(c.t * 30) % 2), 3, c.dir < 0, "bottom");
        continue;
      }
      const carIm = IMG["pux-car"];
      ctx.save();
      // Dibujo en segundo plano (justo sobre la línea de suelo de atrás)
      ctx.translate(c.x, GROUND - 8);
      ctx.scale(c.dir, 1);
      // Haz de luz amarilla de los focos
      ctx.fillStyle = "rgba(255, 232, 115, 0.28)";
      ctx.beginPath();
      ctx.moveTo(115, -75);
      ctx.lineTo(310, -110);
      ctx.lineTo(310, -10);
      ctx.closePath();
      ctx.fill();
      if (isDrawable(carIm)) {
        const dh = 188;
        const cw = carIm.naturalWidth || carIm.width;
        const ch = carIm.naturalHeight || carIm.height;
        const dw = (dh * cw) / ch;
        ctx.drawImage(carIm, -dw / 2, -dh, dw, dh);
      } else {
        ctx.fillStyle = "#222634";
        ctx.fillRect(-130, -105, 260, 88);
      }
      ctx.restore();
    }
  }

  function drawPuxUltraWorld(fighters) {
    const pux = fighters.find((f) => f.state === "ultra" && f.ultra && f.ultra.phase === "uc_couch");
    if (!pux) return;
    const u = pux.ultra;

    // 1. Rincón izquierdo: TV con partido de Universidad Católica (club frío/polar), pingüinos adornos y Pux sentado de espaldas en el sillón
    ctx.save();
    // Alfombra y aura helada polar a la izquierda
    const iceGrd = ctx.createRadialGradient(215, GROUND - 150, 20, 215, GROUND - 150, 240);
    iceGrd.addColorStop(0, "rgba(130, 225, 255, 0.36)");
    iceGrd.addColorStop(1, "rgba(130, 225, 255, 0)");
    ctx.fillStyle = iceGrd;
    ctx.fillRect(20, GROUND - 420, 410, 430);

    // Adornos de Pingüinos con bufanda azul/blanca UC
    const drawPenguin = (px, py, sc = 1) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(sc, sc);
      ctx.fillStyle = "#161a24";
      ctx.fillRect(-14, -34, 28, 34);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-9, -24, 18, 22);
      ctx.fillStyle = "#0b57b7";
      ctx.fillRect(-15, -24, 30, 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-6, -24, 12, 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-8, -31, 4, 4);
      ctx.fillRect(4, -31, 4, 4);
      ctx.fillStyle = "#ff8c2a";
      ctx.fillRect(-4, -27, 8, 4);
      ctx.fillRect(-12, 0, 9, 4);
      ctx.fillRect(3, 0, 9, 4);
      ctx.restore();
    };

    const uctvIm = IMG["pux-uc-tv"];
    if (isDrawable(uctvIm)) {
      const sx = 232;
      const dh = 310;
      const uw = uctvIm.naturalWidth || uctvIm.width;
      const uh = uctvIm.naturalHeight || uctvIm.height;
      const dw = (dh * uw) / uh;
      ctx.drawImage(uctvIm, sx - dw / 2, GROUND + 18 - dh, dw, dh);
      // Pingüinos adornando encima de la TV y al lado del sillón congelado
      drawPenguin(sx + dw * 0.24, GROUND + 18 - dh + 8, 1.05);
      drawPenguin(sx + dw * 0.41, GROUND + 18 - dh + 12, 0.95);
      drawPenguin(sx - dw * 0.46, GROUND + 6, 1.15);
      ctx.fillStyle = "#e0f7ff";
      for (let i = 0; i < 14; i++) {
        const fx = 36 + ((i * 31 + Math.floor(game.time * 32)) % 390);
        const fy = GROUND - 380 + ((i * 53 + Math.floor(game.time * 68)) % 375);
        ctx.fillRect(fx, fy, 5, 5);
      }
      pixelText("❄️ -20°C CLUB POLAR · PECHO FRÍO 🐧", sx, GROUND - dh - 14, 9, "#7fe8ff");
    } else {
      // Fallback dibujado si aún está cargando la imagen
      const tvX = 95,
        tvY = GROUND - 355,
        tvW = 248,
        tvH = 160;
      ctx.fillStyle = "#3b2c20";
      ctx.fillRect(tvX + 22, tvY + tvH, tvW - 44, 48);
      ctx.fillStyle = "#161926";
      ctx.fillRect(tvX - 8, tvY - 8, tvW + 16, tvH + 16);
      ctx.strokeStyle = "#7fe8ff";
      ctx.lineWidth = 4;
      ctx.strokeRect(tvX - 8, tvY - 8, tvW + 16, tvH + 16);
      ctx.fillStyle = "#226b44";
      ctx.fillRect(tvX, tvY, tvW, tvH);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(tvX, tvY, tvW, 28);
      ctx.fillStyle = "#0b57b7";
      ctx.fillRect(tvX, tvY + 10, tvW, 8);
      ctx.fillText("UC 1-0 · ESTADIO POLAR", tvX + tvW / 2, tvY + 23);
      drawPenguin(tvX + 24, tvY - 8, 1.05);
      drawPenguin(62, GROUND, 1.25);
      const sx = 210,
        sy = GROUND;
    // Sombra bajo sillón
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(sx, sy + 6, 86, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Espalda y hombros de Pux vistos desde atrás (abrigo negro, beatle blanco, pelo castaño)
    ctx.fillStyle = "#1b1f28";
    rrect(sx - 34, sy - 168, 68, 86, 10);
    ctx.fill();
    ctx.strokeStyle = "#0e1016";
    ctx.lineWidth = 3;
    ctx.stroke();
    // Cuello de beatle blanco y tubo de planos cruzado en la espalda
    ctx.fillStyle = "#ece9e2";
    ctx.fillRect(sx - 15, sy - 174, 30, 12);
    ctx.fillStyle = "#2f3644";
    ctx.save();
    ctx.translate(sx, sy - 130);
    ctx.rotate(-0.55);
    ctx.fillRect(-8, -55, 16, 105);
    ctx.restore();
    // Cabeza vista de espalda (nuca, orejas, pelo castaño)
    ctx.fillStyle = "#dca072";
    ctx.fillRect(sx - 22, sy - 208, 44, 34);
    ctx.fillStyle = "#3a2518";
    ctx.fillRect(sx - 23, sy - 216, 46, 30);
    ctx.fillRect(sx - 18, sy - 190, 36, 12);
    // Respaldo del sillón tapando piernas/cintura de frente
    ctx.fillStyle = "#7a2e3a";
    ctx.strokeStyle = "#14101f";
    ctx.lineWidth = 4;
    rrect(sx - 74, sy - 122, 148, 122, 12);
    ctx.fill();
    ctx.stroke();
    // Apoyabrazos del sillón
    ctx.fillStyle = "#5c1f2a";
    rrect(sx - 84, sy - 86, 26, 86, 8);
    ctx.fill();
    ctx.stroke();
    rrect(sx + 58, sy - 86, 26, 86, 8);
    ctx.fill();
    ctx.stroke();

    // Copos de nieve cayendo en la esquina fría + termómetro -20°C
    ctx.fillStyle = "#e0f7ff";
    for (let i = 0; i < 12; i++) {
      const fx = 55 + ((i * 31 + Math.floor(game.time * 32)) % 310);
      const fy = GROUND - 380 + ((i * 53 + Math.floor(game.time * 68)) % 375);
      ctx.fillRect(fx, fy, 5, 5);
    }
      pixelText("❄️ -20°C CLUB POLAR · PECHO FRÍO 🐧", sx, tvY - 56, 9, "#7fe8ff");
    }
    ctx.restore();

    // 2. Las 2 MILFs atacando con besos en el resto de la pantalla
    const mKey = `pux-milf${u.milfPose || 5}`;
    const mim = isDrawable(IMG[mKey]) ? IMG[mKey] : isDrawable(IMG["pux-milf5"]) ? IMG["pux-milf5"] : IMG["pux-milf1"];
    if (isDrawable(mim)) {
      ctx.save();
      const bob = Math.sin(game.time * 12) * 8;
      ctx.translate(u.milfX, GROUND - (u.milfY || 0) + bob);
      const sc = isSmashMode() ? SMASH_FIGHTER_SCALE : 1;
      ctx.scale(sc, sc);
      const dh = 325;
      const mw = mim.naturalWidth || mim.width;
      const mh = mim.naturalHeight || mim.height;
      const dw = (dh * mw) / mh;
      const tMim = tinted(mim, "#ff4e9b");
      if (isDrawable(tMim)) ctx.drawImage(tMim, -dw / 2 - 5, -dh - 3, dw + 10, dh + 6);
      ctx.drawImage(mim, -dw / 2, -dh, dw, dh);
      richText("2 MILFs · ¡ATAQUE DE BESOS! 💋", 0, -dh - 20, 20, { color: "#ff9ae0" });
      ctx.restore();
    }
  }

  function drawIgnacioUltraWorld(fighters) {
    const ign = fighters.find(
      (f) => f.state === "ultra" && f.ultra && (f.ultra.phase === "charge" || f.ultra.phase === "throw" || f.ultra.phase === "impact")
    );
    if (!ign) return;
    const u = ign.ultra;
    const modeScale = isSmashMode() ? SMASH_FIGHTER_SCALE : 1;

    ctx.save();
    // Rayos eléctricos conectando ambas manos levantadas con la esfera BATINEITOR durante la carga
    if (u.phase === "charge") {
      const handY = GROUND - ign.y - 295 * modeScale;
      for (const side of [-1, 1]) {
        const hx = ign.x + side * 52 * modeScale;
        ctx.strokeStyle = "#3ff0ff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(hx, handY);
        ctx.lineTo(lerp(hx, u.orbX + side * 42, 0.45) + rand(-12, 12), lerp(handY, u.orbY + 55, 0.45) + rand(-10, 10));
        ctx.lineTo(u.orbX + side * 54 * u.orbScale, u.orbY + 55 * u.orbScale);
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    // Aura radial eléctrica detrás de la esfera BATINEITOR
    const rAura = 195 * u.orbScale * modeScale;
    const grd = ctx.createRadialGradient(u.orbX, u.orbY, rAura * 0.15, u.orbX, u.orbY, rAura);
    grd.addColorStop(0, "rgba(255, 245, 210, 0.52)");
    grd.addColorStop(0.55, "rgba(63, 240, 255, 0.34)");
    grd.addColorStop(1, "rgba(63, 240, 255, 0)");
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(u.orbX, u.orbY, rAura, 0, Math.PI * 2);
    ctx.fill();

    // Onda expansiva y desvanecimiento en impacto
    let fade = 1;
    if (u.phase === "impact") {
      const pImp = clamp(u.t / 0.72, 0, 1);
      fade = clamp(1 - pImp, 0, 1);
      ctx.strokeStyle = `rgba(255, 244, 216, ${(0.85 * fade).toFixed(3)})`;
      ctx.lineWidth = 12 * (1 - pImp * 0.6);
      ctx.beginPath();
      ctx.arc(u.orbX, u.orbY, 70 + pImp * 320, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(63, 240, 255, ${(0.9 * fade).toFixed(3)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(u.orbX, u.orbY, 40 + pImp * 370, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalAlpha = fade;
    const orbIm = IMG["ignacioflores-batineitor_orb"];
    const wobX = u.phase === "charge" ? Math.sin(game.time * 42) * 3 : 0;
    const wobY = u.phase === "charge" ? Math.cos(game.time * 36) * 2.5 : 0;
    if (isDrawable(orbIm)) {
      const iw = orbIm.naturalWidth || orbIm.width;
      const ih = orbIm.naturalHeight || orbIm.height;
      const dw = 292 * u.orbScale * modeScale;
      const dh = (dw * ih) / iw;
      ctx.drawImage(orbIm, u.orbX - dw / 2 + wobX, u.orbY - dh / 2 + wobY, dw, dh);
    } else {
      const r = 110 * u.orbScale * modeScale;
      ctx.fillStyle = "#8a5a3c";
      ctx.beginPath();
      ctx.arc(u.orbX + wobX, u.orbY + wobY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3ff0ff";
      ctx.lineWidth = 6;
      ctx.stroke();
      richText("BATINEITOR", u.orbX + wobX, u.orbY + wobY, Math.max(18, 34 * u.orbScale), { color: "#ffd23b" });
    }
    ctx.restore();
  }

  function drawIgnacioUltraHud(fighters) {
    const ign = fighters.find((f) => f.state === "ultra" && f.ultra && (f.ultra.phase === "charge" || f.ultra.phase === "throw"));
    if (!ign) return;
    const u = ign.ultra;
    let txt = "";
    let col = "#ffd23b";
    if (u.phase === "charge") {
      if (u.t < 0.72) {
        txt = "¿SALE BATIDO? 🥤";
        col = "#ffd23b";
      } else {
        txt = "¿DÓNDE ESTÁ EL BATIDO? ⚡";
        col = "#3ff0ff";
      }
    } else if (u.phase === "throw") {
      txt = "¡¡TOMA BATINEITOR!! 🥤⚡";
      col = "#ffd23b";
    }
    if (!txt) return;
    ctx.save();
    const pw = clamp(measureRich(txt, 30) + 68, 340, W - 120);
    ctx.fillStyle = "rgba(10, 6, 28, 0.86)";
    ctx.strokeStyle = "#3ff0ff";
    ctx.lineWidth = 3;
    rrect(W / 2 - pw / 2, 641, pw, 48, 14);
    ctx.fill();
    ctx.stroke();
    richText(txt, W / 2, 666, 30, { color: col, stroke: "#14101f", lw: 6 });
    ctx.restore();
  }

  function drawSmokeFog(dt) {
    // Humo blanco/gris de Pux el Escaparates (Bomba de Humo)
    if (game.smokeFogT && game.smokeFogT > 0) {
      game.smokeFogT = Math.max(0, game.smokeFogT - dt);
      const fade = Math.min(1, game.smokeFogT / 1.8);
      ctx.save();
      // Velo general de bruma dificultando parcialmente la visión en todo el escenario
      ctx.fillStyle = `rgba(205, 216, 228, ${(0.44 * fade).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      // Nubes densas de humo desplazándose por todo el escenario
      for (let i = 0; i < 18; i++) {
        const cx = ((i * 173 + game.time * (55 + (i % 4) * 22)) % (W + 320)) - 160;
        const cy = 90 + ((i * 97) % (H - 140)) + Math.sin(game.time * 1.8 + i) * 18;
        const rad = 115 + (i % 5) * 34;
        const grd = ctx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
        grd.addColorStop(0, `rgba(235, 242, 248, ${(0.52 * fade).toFixed(3)})`);
        grd.addColorStop(0.6, `rgba(180, 195, 210, ${(0.34 * fade).toFixed(3)})`);
        grd.addColorStop(1, "rgba(180, 195, 210, 0)");
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Humo verde de Paputo (Green Smoke Strike / Se atora)
    if (game.greenSmokeFogT && game.greenSmokeFogT > 0) {
      game.greenSmokeFogT = Math.max(0, game.greenSmokeFogT - dt);
      const fade = Math.min(1, game.greenSmokeFogT / 1.8);
      ctx.save();
      ctx.fillStyle = `rgba(42, 185, 82, ${(0.40 * fade).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 18; i++) {
        const cx = ((i * 191 + 90 + game.time * (58 + (i % 4) * 22)) % (W + 320)) - 160;
        const cy = 85 + ((i * 103) % (H - 140)) + Math.sin(game.time * 1.9 + i * 1.3) * 18;
        const rad = 118 + (i % 5) * 34;
        const grd = ctx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
        grd.addColorStop(0, `rgba(115, 255, 130, ${(0.54 * fade).toFixed(3)})`);
        grd.addColorStop(0.6, `rgba(34, 175, 78, ${(0.36 * fade).toFixed(3)})`);
        grd.addColorStop(1, "rgba(22, 130, 58, 0)");
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /* ---------------- Lluvia de Preservativos y Espermatozoides: Ultimate "Modo ConDon" de Rodrigo Paranoia ---------------- */
  function updateCondonRain(dt, targets) {
    if (!game.condonDrops) game.condonDrops = [];
    const active = game.condonRainT && game.condonRainT > 0;
    if (!active && !game.condonDrops.length) return;
    if (active) {
      game.condonRainT = Math.max(0, game.condonRainT - dt);
      const cols = ["#ff9ae0", "#7fe8ff", "#ffe57f", "#f8fafc", "#a8ffba"];
      while (game.condonDrops.length < 46) {
        game.condonDrops.push({
          kind: game.condonDrops.length % 2 === 0 ? "condom" : "sperm",
          x: simRand(24, W - 24),
          y: simRand(-140, -15),
          vx: simRand(-42, 42),
          vy: simRand(195, 355),
          rot: simRand(-0.6, 0.6),
          vrot: simRand(-2.4, 2.4),
          phase: simRand(0, Math.PI * 2),
          s: simRand(26, 40),
          col: cols[game.condonDrops.length % cols.length],
        });
      }
      if (game.condonDrops.length > 65) game.condonDrops.splice(0, game.condonDrops.length - 65);
      game.condonHitCd = (game.condonHitCd ?? 0.75) - dt;
      if (game.condonHitCd <= 0 && game.phase === "fight" && targets && targets.length) {
        game.condonHitCd = 0.75;
        const owner = game.condonRainOwner;
        const opps = targets.filter((f) => f && f !== owner && f.state !== "ko" && !f.eliminated);
        if (opps.length) {
          const tgt = pick(opps);
          const ok = tgt.takeHit(3.5, owner, 120, { unblockable: true, noScale: true, noAttackerPower: true });
          if (ok) {
            burst(tgt.x, GROUND - tgt.y - 170, 8, ["#ff9ae0", "#ffffff", "#ffe57f"], {
              vx: [-180, 180],
              vy: [-260, -40],
              size: [5, 11],
              life: 0.55,
            });
            if (Math.random() < 0.75) {
              popText(tgt.x, GROUND - tgt.y - 295, pick(["¡SAPEE! 🎙️", "¡CON-DON!", "¡MÁS BIEN LOQUITA!", "¡PROTEGIDO!"]), {
                size: 28,
                color: "#ff9ae0",
                life: 0.75,
              });
            }
          }
        }
      }
    }
    for (const d of game.condonDrops) {
      d.phase += dt * 7;
      d.x += (d.vx + Math.sin(d.phase) * 38) * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      if (active && d.y > H + 55) {
        d.y = simRand(-110, -20);
        d.x = simRand(24, W - 24);
      }
    }
    if (!active) {
      game.condonDrops = game.condonDrops.filter((d) => d.y <= H + 55);
      if (!game.condonDrops.length) game.condonRainOwner = null;
    }
  }

  function drawCondonRain() {
    if ((!game.condonRainT || game.condonRainT <= 0) && (!game.condonDrops || !game.condonDrops.length)) return;
    const fade = game.condonRainT > 0 ? Math.min(1, game.condonRainT / 1.2) : 0.65;
    ctx.save();
    if (game.condonRainT > 0) {
      ctx.fillStyle = `rgba(255, 140, 210, ${(0.12 * fade).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    for (const d of game.condonDrops || []) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.globalAlpha = 0.88 * fade;
      if (d.kind === "condom") {
        ctx.rotate(d.rot);
        const w = d.s * 0.56;
        const h = d.s;
        ctx.fillStyle = d.col || "#ff9ae0";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-w * 0.45, h * 0.42);
        ctx.lineTo(-w * 0.45, -h * 0.16);
        ctx.quadraticCurveTo(-w * 0.45, -h * 0.42, -w * 0.14, -h * 0.44);
        ctx.quadraticCurveTo(-w * 0.14, -h * 0.6, 0, -h * 0.62);
        ctx.quadraticCurveTo(w * 0.14, -h * 0.6, w * 0.14, -h * 0.44);
        ctx.quadraticCurveTo(w * 0.45, -h * 0.42, w * 0.45, -h * 0.16);
        ctx.lineTo(w * 0.45, h * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Brillo blanco y anillo enrollado inferior
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        ctx.fillRect(-w * 0.24, -h * 0.2, Math.max(2, w * 0.14), h * 0.45);
        ctx.fillStyle = "#ffffff";
        rrect(-w * 0.55, h * 0.34, w * 1.1, Math.max(5, h * 0.18), 3);
        ctx.fill();
        ctx.stroke();
      } else {
        // Espermatozoide caricaturesco 8-bit cayendo con colita ondulante y ojitos
        const ang = Math.atan2(d.vy, d.vx + Math.sin(d.phase) * 38);
        ctx.rotate(ang);
        const tailLen = d.s * 0.9;
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        for (let i = 1; i <= 5; i++) {
          const tx = -4 - (i / 5) * tailLen;
          const ty = Math.sin(d.phase * 1.8 + i * 1.35) * 4.5;
          ctx.lineTo(tx, ty);
        }
        ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.6;
        ctx.stroke();
        // Cabecita oval blanca con ojitos cómicos
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(2, 0, 8.5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#14101f";
        ctx.fillRect(3, -3, 2.2, 2.2);
        ctx.fillRect(3, 1, 2.2, 2.2);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /* ---------------- ¡ACABA CON ÉL!, Humillaciones y Remates Brutales (¡HECHO PEBRE!) ---------------- */
  const FINISH_WINDOW = 4.2;

  function finishAllowed(loser, winner, o = {}) {
    if (!winner || game.bonus || game.phase !== "fight" || game.finish) return false;
    const need = Math.ceil(ROUNDS_TO_WIN / 2);
    return winner.wins + 1 >= need && !o.ultraFin;
  }

  function startFinish(loser, winner) {
    if (!loser || !winner) return;
    loser.hp = 1;
    loser.vx = 0;
    loser.vy = 0;
    loser.y = 0;
    loser.setState("finish");
    game.phase = "finish";
    game.finish = { w: winner, l: loser, t: 0 };
    setSlowmo(0.45, 320);
    flash = 0.45;
    shake(0.35, 12);
    SFX.boom();
    announce("ann_acabaconel");
    popText(W / 2, 230, "¡ACABA CON ÉL!", { size: 70, color: "#ff2a2a", life: 1.5, vy: 0 });
  }

  function startHumil(winner, loser, mode = "fatal") {
    if (!winner || !loser) return;
    // Cada luchador ejecuta siempre su propia NIMBUSALITY personalizada (sin pelotón genérico de bicis)
    const isFatal = true;
    const name = winner.def?.fatalName || winner.def?.fatalMove?.name?.toUpperCase() || "¡REMATE FINAL!";
    game.finish = null;
    game.phase = "humil";
    game.humil = {
      w: winner,
      l: loser,
      name,
      t: 0,
      stage: 0,
      kind: winner.def?.key || "luisluis",
      fatal: isFatal,
      stampT: 0,
    };
    winner.vx = 0;
    winner.vy = 0;
    winner.y = 0;
    winner.setState("humil");
    loser.vx = 0;
    loser.vy = 0;
    loser.y = 0;
    loser.setState("humilVic");
    cam.focus = { x: (winner.x + loser.x) / 2, z: 1.18, t: 4.5 };
    flash = 0.65;
    shake(0.5, 16);
    SFX.max();
    SFX.boom();
    announce(isFatal ? "ann_pebre" : "ann_humillacion");
  }

  function resetHumilProps(f) {
    if (!f) return;
    f.humF = null;
    f.hsx = 1;
    f.hsy = 1;
    f.hs = 1;
    f.hrot = 0;
    f.gone = false;
  }

  function updateHumil(dt) {
    const h = game.humil;
    if (!h || !h.w || !h.l) {
      game.humil = null;
      if (game.phase === "humil") {
        game.phase = "ko";
        game.phaseT = 0;
      }
      return;
    }
    const prev = h.t;
    h.t += dt;
    const { w, l } = h;
    const pass = (t0) => prev < t0 && h.t >= t0;
    if (h.stampT > 0) h.stampT += dt;

    w.facing = l.x >= w.x ? 1 : -1;
    cam.focus = { x: (w.x + l.x) / 2, z: 1.2, t: 0.2 };
    cuecaStep(h.t, prev, h.fatal ? 2.6 : 2.3);

    if (h.fatal) {
      // NIMBUSALITY / FATALITY PERSONALIZADA DE LA FICHA EXCEL
      const fm = w.def?.fatalMove || { name: h.name, kind: "default" };
      if (pass(0.18)) {
        if (fm.kind === "whistle") {
          h.whistleAudioOk = false;
          if (!muted) {
            try {
              const wa = new Audio("assets/voices/ignacioflores/whistle.ogg");
              wa.volume = 0.92;
              h.whistleAudioOk = true;
              wa.play().catch(() => {
                h.whistleAudioOk = false;
              });
            } catch (_) {
              h.whistleAudioOk = false;
            }
          }
        } else if (w.def?.voiceLines?.fatal) {
          sayLine(w, "fatal", 2.2, { prio: VOICE_PRIO.CRITICAL, forceInterrupt: true });
        } else {
          say(w, h.name, 1.8, { prio: VOICE_PRIO.CRITICAL, forceInterrupt: true });
        }
        SFX.max();
        popText(W / 2, 180, `¡¡NIMBUSALITY: ${fm.name.toUpperCase()}!!`, { size: 42, color: "#ff3b4e", life: 1.8, vy: 0 });
      }
      if (h.t < 1.85) {
        if (fm.kind === "whistle") {
          l.humF = "dizzy";
          l.hrot = Math.sin(h.t * 8) * 0.14;
          if (!h.whistleAudioOk && Math.floor(prev * 5) !== Math.floor(h.t * 5)) tone(1850 + rand(-250, 250), 0.14, "square", 0.12);
        } else if (fm.kind === "jugglekill") {
          l.y = Math.abs(Math.sin(h.t * 7)) * 180;
          l.hrot = h.t * 10;
        } else if (Math.floor(prev * 11) !== Math.floor(h.t * 11)) {
          SFX.heavy();
          shake(0.14, 12);
          spark(l.x + rand(-40, 40), GROUND - 160 + rand(-50, 40), 115, "big");
          l.hrot = Math.sin(h.t * 28) * 0.25;
        }
      }
      if (pass(1.9)) {
        SFX.boom();
        SFX.max();
        flash = 0.85;
        shake(0.75, 26);
        l.hp = 0;
        l.y = 0;
        l.hsy = fm.kind === "closepanes" ? 1.15 : 0.18;
        l.hsx = fm.kind === "closepanes" ? 0.18 : 1.65;
        l.hrot = 0;
        h.stampT = 0.001;
        burst(l.x, GROUND - 120, 48, [w.def?.nameCol || "#ff2a2a", "#ffd23b", "#3ff0ff", "#ffffff"], {
          vx: [-560, 560],
          vy: [-780, -120],
          size: [8, 18],
          life: 1.1,
        });
        popText(l.x, GROUND - 260, `¡${fm.name.toUpperCase()}!`, { size: 52, color: "#ff2a2a", life: 1.4 });
      }
    } else {
      // HUMILLACIÓN: ¡LA PÁJARA DEL KM 900 CON PELOTÓN DE CICLISTAS Y CUECA!
      if (pass(0.2)) {
        say(w, `¡${h.name}!`, 1.8);
        SFX.bikeBell();
      }
      w.humF = Math.floor(h.t * 8) % 2 ? "taunt" : "win";
      l.humF = "dizzy";
      l.hs = Math.max(0.55, 1 - h.t * 0.18);
      l.hrot = Math.sin(h.t * 14) * 0.18;
      if (Math.floor(prev * 7) !== Math.floor(h.t * 7) && h.t < 2.1) {
        SFX.laugh();
        popText(l.x + rand(-90, 90), GROUND - 250 + rand(-40, 20), pick(["¡JAJAJA!", "¡ACALAMBRADO!", "¡PÁJARA!", "¡SIN PIERNAS!"]), {
          size: 34,
          color: "#ffd23b",
          life: 0.7,
        });
      }
      if (pass(2.1)) {
        l.hp = 0;
        h.stampT = 0.001;
        SFX.boom();
        shake(0.45, 16);
      }
    }

    if (h.t >= 3.6) {
      resetHumilProps(w);
      resetHumilProps(l);
      l.setState("ko");
      game.humil = null;
      game.onKO(l, w, true);
    }
  }

  /* ---------------- Pixel-Art 16-bit procedural (sprites de ataques con sombreado de 3-4 tonos y contorno) ---------------- */
  const PX_CACHE = new Map();
  const PX_INK = "#14101f";
  function pxHex(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  // Construye (una sola vez) un sprite de w×h píxeles: fn(x, y) devuelve un índice de paleta (0 = transparente)
  function pxArt(key, w, h, pal, fn, outline = PX_INK) {
    if (PX_CACHE.has(key)) return PX_CACHE.get(key);
    const cw = w + 2;
    const ch = h + 2;
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    c._id = "px_" + key;
    const g = c.getContext("2d");
    const img = g.createImageData(cw, ch);
    const cols = pal.map((p) => (p ? pxHex(p) : null));
    const idx = new Uint8Array(cw * ch);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = fn(x, y) | 0;
        if (v > 0 && cols[v]) idx[(y + 1) * cw + x + 1] = v;
      }
    }
    const ol = outline ? pxHex(outline) : null;
    const on = (x, y) => x >= 0 && y >= 0 && x < cw && y < ch && idx[y * cw + x] > 0;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const i = y * cw + x;
        let rgb = idx[i] ? cols[idx[i]] : null;
        if (!rgb && ol && (on(x + 1, y) || on(x - 1, y) || on(x, y + 1) || on(x, y - 1))) rgb = ol;
        if (rgb) {
          img.data[i * 4] = rgb[0];
          img.data[i * 4 + 1] = rgb[1];
          img.data[i * 4 + 2] = rgb[2];
          img.data[i * 4 + 3] = 255;
        }
      }
    }
    g.putImageData(img, 0, 0);
    PX_CACHE.set(key, c);
    return c;
  }
  // Sprite desde un mapa de caracteres ('.' = transparente)
  function pxMap(key, rows, colors, outline = PX_INK) {
    const keys = Object.keys(colors);
    const pal = [null, ...keys.map((k) => colors[k])];
    return pxArt(key, rows[0].length, rows.length, pal, (x, y) => keys.indexOf(rows[y][x]) + 1, outline);
  }
  function pxSegDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }

  // Hamburguesa 16-bit (pan con sésamo, lechuga, tomate, queso derretido, carne y pan inferior)
  function pxBurger() {
    const pal = [null, "#ffd994", "#eba24c", "#bd6c2b", "#7a3f1c", "#fff6d8", "#9be35a", "#43a830", "#1f6b26", "#ff6a4e", "#d0262e", "#ffe14a", "#f0a018", "#8a4a2a", "#5c2e18", "#3a1a10"];
    const seeds = [[20, 13], [33, 7], [46, 5], [60, 7], [73, 13], [27, 21], [41, 15], [54, 15], [67, 21], [14, 26], [48, 24], [81, 26], [35, 27], [62, 28]];
    const drips = [[13, 17, 57], [40, 42, 60], [69, 72, 56], [84, 85, 54]];
    return pxArt("burger", 96, 80, pal, (x, y) => {
      if (y < 34) {
        const nx = (x - 47.5) / 46.5;
        const ny = (y - 34) / 34;
        if (nx * nx + ny * ny > 1) return 0;
        for (const [sx, sy] of seeds) {
          if ((x === sx || x === sx + 1) && y === sy) return 5;
          if ((x === sx || x === sx + 1) && y === sy + 1) return 3;
        }
        if (y >= 31) return 4;
        const lx = (x - 30) / 40;
        const ly = (y - 6) / 26;
        const d = lx * lx + ly * ly;
        return d < 0.16 ? 1 : d < 0.8 ? 2 : 3;
      }
      const lb = 39 + Math.round(Math.sin(x * 0.9) * 1.4 + Math.sin(x * 0.37));
      if (y < lb) return x < 1 || x > 94 ? 0 : y < 35 ? 6 : y < lb - 1 ? 7 : 8;
      for (const [a, b, e] of drips) if (x >= a && x <= b && y < e - Math.abs(x - (a + b) / 2)) return y < 50 ? 11 : 12;
      if (y < 46) return x < 4 || x > 91 ? 0 : x % 22 === 3 ? 10 : y < lb + 2 ? 9 : 10;
      if (y < 50) return x < 2 || x > 93 ? 0 : y < 47 ? 11 : 12;
      if (y < 62) {
        const ex = y < 52 || y > 59 ? 4 : 2;
        if (x < ex || x > 95 - ex) return 0;
        if ((x * 13 + y * 7) % 11 === 0) return 15;
        return y < 52 ? 13 : y > 59 ? 15 : 14;
      }
      const inset = y > 73 ? Math.round((y - 73) * 1.6) : 0;
      if (x < 2 + inset || x > 93 - inset) return 0;
      return y < 64 ? 1 : y < 73 ? 2 : y < 78 ? 3 : 4;
    });
  }

  function pxHeart() {
    return pxMap(
      "heart",
      [".aa...aa.", "awaa.aaab", "aaaaaaaab", "aaaaaaabb", ".aaaaabb.", "..aaabb..", "...abb...", "....b...."],
      { a: "#ff4e88", w: "#ffffff", b: "#b8125a" }
    );
  }
  function pxNote(col) {
    return pxMap(
      "note" + col,
      ["....kkk.", "....kwkk", "....k..k", "....k...", "....k...", "....k...", "..kkk...", ".kwkk...", ".kkkd...", "..kd...."],
      { k: col, w: "#ffffff", d: "#3a2a5a" }
    );
  }
  function pxBolt() {
    return pxMap(
      "bolt",
      ["....yyyy.", "...ywyy..", "...yyy...", "..ywy....", "..yyyyyy.", ".yyyyyo..", "....yyo..", "...yyo...", "...yo....", "..yo.....", "..o......"],
      { y: "#ffe14a", w: "#ffffff", o: "#ff9a1f" }
    );
  }
  function pxStonks() {
    const pal = [null, "#4ade80", "#16a34a", "#bbf7d0"];
    const pts = [[2, 20], [11, 11], [16, 15], [27, 4]];
    return pxArt("stonks", 32, 23, pal, (x, y) => {
      if (x >= 21 && y <= 9 && x - 21 + (9 - y) >= 6 && x <= 31 && y >= 0) return x + y < 31 ? 3 : 1;
      for (let i = 0; i < pts.length - 1; i++) {
        const d = pxSegDist(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
        if (d < 1.2) return 3;
        if (d < 2.4) return y % 2 ? 2 : 1;
      }
      return 0;
    });
  }
  function pxScooter() {
    const pal = [null, "#1f2937", "#9ca3af", "#e5e7eb", "#3ff0ff", "#0e7490"];
    return pxArt("scooter", 34, 26, pal, (x, y) => {
      for (const wx of [6, 27]) {
        const d = Math.hypot(x - wx, y - 22);
        if (d < 1.5) return 3;
        if (d < 3.6) return 1;
      }
      if (y >= 19 && y <= 20 && x >= 5 && x <= 28) return y === 19 ? 4 : 5;
      if (pxSegDist(x, y, 27, 19, 24, 2) < 1.2) return 2;
      if (y >= 1 && y <= 2 && x >= 19 && x <= 29) return y === 1 ? 3 : 2;
      return 0;
    });
  }
  function pxRing() {
    const pal = [null, "#fff3b0", "#ffd23b", "#c98a12", "#ffffff", "#7fe8ff", "#2b8fbf"];
    return pxArt("ring", 18, 20, pal, (x, y) => {
      if (y <= 5) {
        const w = y < 2 ? 2 + y : 5 - (y - 2);
        if (Math.abs(x - 8.5) <= w) return x < 8 ? (y < 2 ? 4 : 5) : y < 3 ? 5 : 6;
        return 0;
      }
      const d = Math.hypot(x - 8.5, y - 12.5);
      if (d > 7.4 || d < 4.6) return 0;
      return x + y < 16 ? 1 : x + y < 24 ? 2 : 3;
    });
  }
  function pxMic() {
    const pal = [null, "#e5e7eb", "#9ca3af", "#4b5563", "#111827", "#374151", "#ff4e88"];
    return pxArt("mic", 10, 26, pal, (x, y) => {
      const d = Math.hypot(x - 4.5, y - 4.5);
      if (y < 9) return d > 4.8 ? 0 : (x + y) % 3 === 0 ? 3 : d < 2.6 && x < 5 ? 1 : 2;
      if (y < 11) return x >= 2 && x <= 7 ? 6 : 0;
      return x >= 3 && x <= 6 ? (x === 3 ? 5 : 4) : 0;
    });
  }
  function pxSeat() {
    const pal = [null, "#9ca3af", "#374151", "#111827", "#e5e7eb", "#6b7280"];
    return pxArt("seat", 32, 16, pal, (x, y) => {
      const half = x < 12 ? 4 : Math.max(1.5, 4 - (x - 12) * 0.14);
      const cy = 5 + (x < 4 ? (4 - x) * 0.4 : 0);
      if (Math.abs(y - cy) <= half && x >= 1 && x <= 31) return y < cy - half + 1 ? 4 : y < cy ? 1 : y < cy + half - 1 ? 2 : 3;
      if (y >= 10 && y <= 11 && x >= 8 && x <= 24) return 5;
      if (y > 11 && x >= 14 && x <= 16) return x === 14 ? 1 : 2;
      return 0;
    });
  }

  function pxEverton() {
    const pal = [null, "#fff3b0", "#ffd23b", "#b7791f", "#1e56d9", "#173e9e", "#ffffff"];
    return pxArt("everton", 30, 34, pal, (x, y) => {
      const half = y < 19 ? 14 : 14 * (1 - (y - 19) / 15);
      const dx = Math.abs(x - 14.5);
      if (dx > half) return 0;
      if (dx > half - 2 || y < 2) return x < 15 ? 1 : 3;
      if (dx < 3) return 6;
      return y < 9 ? 4 : (x + y) % 6 === 0 ? 4 : 5;
    });
  }
  function pxInkFist() {
    const pal = [null, "#7fe8ff", "#334155", "#1e293b", "#0b1020", "#ffffff", "#475569"];
    const fingers = [[3, 8], [9, 14], [15, 20]];
    return pxArt("inkfist", 40, 30, pal, (x, y) => {
      // Pulgar cruzando por delante (abajo)
      if (y >= 20 && y <= 26 && x >= 13 && x <= 33 - (y > 24 ? 2 : 0)) {
        if (x >= 30 && y <= 22) return 5;
        return y === 20 ? 1 : y > 24 ? 4 : 6;
      }
      // Dedos doblados con nudillos redondeados a la derecha
      for (const [a, b] of fingers) {
        if (y >= a && y <= b) {
          const r = (b - a) / 2;
          const cyF = a + r;
          const endX = 33 + Math.sqrt(Math.max(0, r * r - (y - cyF) * (y - cyF)));
          if (x >= 17 && x <= endX) {
            if (y === a) return 1;
            if (y === b) return 4;
            if (x > endX - 2 && y < cyF) return 5;
            return y < cyF ? 2 : 3;
          }
        }
      }
      // Dorso de la mano y muñeca
      if (x >= 7 && x <= 19 && y >= 2 && y <= 26) return x === 7 || y === 2 ? 1 : (x + y) % 9 === 0 ? 4 : 3;
      if (x < 7 && y >= 7 && y <= 21) return (x * 2 + y) % 7 === 0 ? 4 : 3;
      if (x < 6 && y > 21 && y < 29 && x % 3 === 1) return 3;
      return 0;
    });
  }

  function pxSun() {
    const pal = [null, "#fffbd0", "#ffe14a", "#ffb31f", "#ff7a1a", "#ffd23b"];
    return pxArt("sun", 56, 56, pal, (x, y) => {
      const dx = x - 27.5;
      const dy = y - 27.5;
      const r = Math.hypot(dx, dy);
      if (r <= 17) {
        const l = Math.hypot(x - 21, y - 21);
        return l < 6 ? 1 : l < 13 ? 2 : r < 15.5 ? 3 : 4;
      }
      if (r <= 27) {
        const a = Math.atan2(dy, dx);
        const k = Math.abs(((a / (Math.PI / 6)) % 1 + 1) % 1 - 0.5);
        if (k > 0.5 - (27 - r) / 40) return r < 22 ? 5 : 3;
      }
      return 0;
    });
  }
  function pxSolarPanel() {
    const pal = [null, "#9fe3ff", "#2563eb", "#1e3a8a", "#cbd5e1", "#64748b"];
    return pxArt("solarpanel", 34, 26, pal, (x, y) => {
      if (y < 18) {
        const sk = Math.floor((17 - y) / 3);
        const xx = x - sk;
        if (xx < 0 || xx > 27) return 0;
        if (xx === 0 || xx === 27 || y === 0 || y === 17) return 4;
        if (xx % 7 === 0 || y % 6 === 0) return 5;
        return (xx + y) % 9 === 0 ? 1 : y < 6 ? 2 : 3;
      }
      return x >= 12 && x <= 14 ? 5 : 0;
    });
  }
  function pxIce() {
    const pal = [null, "#ffffff", "#cff6ff", "#7fe8ff", "#38bdf8", "#1e6fa8"];
    return pxArt("iceblock", 50, 64, pal, (x, y) => {
      const ch = 5;
      if (x + y < ch || 49 - x + y < ch || x + 63 - y < ch || 49 - x + 63 - y < ch) return 0;
      if (x < 2 || y < 2) return 1;
      if (x > 47 || y > 61) return 5;
      const diag = (x + y * 0.6) % 22;
      if (diag < 2) return 1;
      if ((x === 30 && y > 10 && y < 26) || (y === 26 && x > 22 && x < 31) || (x === 22 && y > 26 && y < 40)) return 5;
      return y < 18 ? 2 : y < 46 ? 3 : 4;
    });
  }
  function pxStadium() {
    const pal = [null, "#f8fafc", "#cbd5e1", "#64748b", "#1e293b", "#0b0f19", "#fff3b0", "#ffd23b"];
    return pxArt("monumental", 170, 56, pal, (x, y) => {
      // Torres de iluminación en los extremos
      for (const tx of [6, 163]) {
        if (y <= 6 && Math.abs(x - tx) <= 5) return y === 0 || Math.abs(x - tx) === 5 ? 3 : (x + y) % 2 ? 6 : 7;
        if (y > 6 && Math.abs(x - tx) <= 1) return x === tx - 1 ? 2 : 3;
      }
      if (x < 14 || x > 155) return 0;
      const ex = Math.abs(x - 84.5) / 70.5;
      const top = 10 + Math.round(ex * ex * -6 + 6);
      if (y < top) return 0;
      if (y === top) return 1;
      if (y < top + 3) return 4;
      // Galerías con hinchada alba (blanco y negro)
      if (y < 34) {
        const tier = Math.floor((y - top - 3) / 4);
        if ((y - top - 3) % 4 === 3) return 3;
        const h = (x * 7 + y * 13 + tier * 5) % 5;
        return h === 0 ? 5 : h === 1 ? 1 : tier % 2 ? 2 : 1;
      }
      if (y === 34) return 4;
      // Fachada con arcos
      if (y < 52) {
        const ax = (x - 14) % 10;
        if (y > 39 && ax >= 3 && ax <= 7 && !(y === 40 && (ax === 3 || ax === 7))) return 5;
        return y < 37 ? 1 : 2;
      }
      return 4;
    });
  }

  function pxWhistle() {
    const pal = [null, "#ffffff", "#d1d5db", "#9ca3af", "#4b5563", "#ff4e88"];
    return pxArt("whistle", 24, 14, pal, (x, y) => {
      const d = Math.hypot(x - 15, y - 8);
      if (d < 6) return d < 2 ? 4 : x + y < 20 ? 1 : x + y < 26 ? 2 : 3;
      if (x < 12 && y >= 3 && y <= 7) return y === 3 ? 1 : y < 6 ? 2 : 3;
      if (x >= 19 && x <= 22 && y < 3) return 5;
      return 0;
    });
  }
  function pxBoulderWall() {
    const pal = [null, "#c8b08a", "#a68b62", "#7b6343", "#ff4e88", "#3ff0ff", "#ffd23b", "#4ade80", "#a855f7"];
    const holds = [];
    let sd = 7;
    const rnd = () => ((sd = (sd * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 26; i++) holds.push([2 + Math.floor(rnd() * 40), 2 + Math.floor(rnd() * 84), 4 + Math.floor(rnd() * 5), 1 + Math.floor(rnd() * 2)]);
    return pxArt("boulderwall", 46, 90, pal, (x, y) => {
      for (const [hx, hy, c, r] of holds) if (Math.abs(x - hx) <= r && Math.abs(y - hy) <= r - (Math.abs(x - hx) === r ? 1 : 0)) return c;
      if (x % 15 === 0 || y % 18 === 0) return 3;
      return (x * 3 + y * 5) % 17 === 0 ? 2 : x < 3 ? 1 : 2 - ((x + y) % 23 === 0 ? 1 : 0);
    });
  }
  function pxMangaPage() {
    const pal = [null, "#ffffff", "#e5e7eb", "#111827", "#9ca3af", "#e8384f"];
    return pxArt("mangapage", 30, 42, pal, (x, y) => {
      if (x < 1 || y < 1 || y > 40) return 5;
      if (x === 2 || y === 2 || y === 39 || x === 28 || y === 15 || y === 27 || (x === 15 && y < 15) || (x === 10 && y > 27)) return 3;
      if (y > 15 && y < 27 && (x * 2 + y) % 7 === 0) return 4;
      return (x + y) % 13 === 0 ? 2 : 1;
    });
  }
  function pxGlass() {
    return pxMap(
      "glass",
      ["wcccccw.", "wbbbbbw.", "wbiibbw.", "wbbibbw.", "wbbbbbw.", "wbbbbbw.", ".wbbbw..", ".wbbbw..", ".wwwww.."],
      { w: "#e0f2fe", c: "#fff7d6", b: "#8a4a1a", i: "#dff7ff" }
    );
  }

  // PNG 16-bit opcional de la Ficha (null si no cargó: se usa el pixel-art procedural)
  function fichaPng(key) {
    return isDrawable(IMG[key]) ? IMG[key] : null;
  }

  // Dibuja un sprite pixel-art rotado alrededor de su centro
  function drawPxRot(im, x, y, sc, rot, flip = false) {
    if (!isDrawable(im)) return;
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    drawPxSprite(im, 0, 0, sc, flip);
    ctx.restore();
  }

  // Props visibles de los ataques de la Ficha (dash, súper y ultra). Usa el PNG opcional si existe, sino pixel-art procedural.
  function drawFichaProps(f, ms = 1) {
    const fc = f.facing >= 0 ? 1 : -1;
    const bx = f.x;
    const by = GROUND - f.y;
    const tt = game.time;
    if (f.state === "dashAtk" && f.dashAtk) {
      const d = f.dashAtk;
      const p = clamp(d.t / (d.dur || 0.5), 0, 1);
      if (d.kind === "tilikum") {
        // Orca grande que nada junto a Yoyi y muerde/arrastra al rival
        const ox = bx + fc * (95 + Math.sin(p * Math.PI) * 25) * ms;
        const oy = by - (95 + Math.sin(tt * 10) * 14) * ms;
        const im = IMG["paranoia-tilikum"];
        if (isDrawable(im)) drawPxRot(im, ox, oy, 3.2 * ms, fc * Math.sin(tt * 8) * 0.12, fc < 0);
        else drawPxRot(pxBolt(), ox, oy, 4 * ms, 0, fc < 0);
      } else if (d.kind === "hug") {
        const heart = fichaPng("ignacioflores-hug");
        for (let i = 0; i < 4; i++) {
          const a = tt * 4 + i * 1.6;
          drawPxSprite(heart || pxHeart(), bx + fc * 40 * ms + Math.cos(a) * 70 * ms, by - (180 + Math.sin(a * 1.3) * 60 + i * 12) * ms, (heart ? 1 : 4) * ms);
        }
      } else if (d.kind === "stonks") {
        const stonks = fichaPng("rodri-stonks");
        drawPxSprite(stonks || pxStonks(), bx - fc * 40 * ms, by - (120 + p * 70) * ms, (stonks ? 2 : 4) * ms, fc < 0);
      } else if (d.kind === "scooter") {
        const scooter = fichaPng("inker69-scooter");
        drawPxSprite(scooter || pxScooter(), bx + fc * 10 * ms, by + 4, (scooter ? 2 : 4) * ms, fc < 0, "bottom");
      } else if (d.kind === "solarkick") {
        const flare = fichaPng("benja-solarkick");
        if (flare) drawPxRot(flare, bx + fc * 105 * ms, by - 115 * ms, 2 * ms, tt * 5 * fc, fc < 0);
        for (let i = 0; i < 3; i++) {
          drawPxRot(pxBolt(), bx + fc * (90 + i * 30) * ms, by - (120 + ((i * 37 + Math.floor(tt * 20) * 13) % 60)) * ms, 3 * ms, fc * (i - 1) * 0.4, fc < 0);
        }
      } else if (d.kind === "perreo" || d.kind === "dance") {
        // Perreo: parlante reggaetonero detrás; Baila: bola disco colgando sobre Simone
        const prop = fichaPng(d.kind === "perreo" ? "nekevera-perreo" : "simone-dance");
        if (prop && d.kind === "perreo") {
          const pump = Math.floor(tt * 12) % 2;
          drawPxSprite(prop, bx - fc * 95 * ms, by + 4 - pump * 4 * ms, 2 * ms, fc < 0, "bottom");
        } else if (prop) {
          drawPxRot(prop, bx, by - (365 + Math.sin(tt * 6) * 8) * ms, 2 * ms, Math.sin(tt * 5) * 0.12);
        }
        const cols = ["#3ff0ff", "#ffd23b", "#ff4e88"];
        for (let i = 0; i < 3; i++) {
          drawPxSprite(pxNote(cols[i]), bx + (i - 1) * 70 * ms, by - (300 + Math.sin(tt * 9 + i * 2) * 22) * ms, 3 * ms);
        }
      } else if (d.kind === "bikedrift") {
        // LuisLuis: Derrape en bicicleta Gravel #49 con llamas
        const bk = isDrawable(IMG["bike-49-flame"]) ? IMG["bike-49-flame"] : IMG["bike-49"];
        if (isDrawable(bk)) {
          ctx.save();
          ctx.translate(bx + fc * 18 * ms, by - 82 * ms);
          ctx.scale(fc * ms, ms);
          ctx.rotate(-0.18 + Math.sin(tt * 24) * 0.05);
          ctx.drawImage(bk, -125, -88, 250, 176);
          ctx.restore();
        }
      } else if (d.kind === "piscola") {
        // Paputo: Papito tómese una piscola (botella/vaso embistiendo)
        const pIm = fichaPng("javi-piscola") || pxGlass();
        drawPxRot(pIm, bx + fc * 92 * ms, by - 165 * ms, (fichaPng("javi-piscola") ? 2 : 5) * ms, fc * (0.5 + Math.sin(tt * 22) * 0.35), fc < 0);
      }
      return;
    }
    if (f.state === "super" && f.special && !f.special.puxSmoke && !f.special.puxCar) {
      const s = f.special;
      const st = s.t || 0;
      if (s.kind === "scissors") {
        const im = IMG["javi-scissors"];
        const snap = Math.sin(st * 34) * 0.22;
        if (isDrawable(im)) drawPxRot(im, bx + fc * 105 * ms, by - 250 * ms, 2 * ms, fc * (snap - 0.15), fc < 0);
      } else if (s.kind === "cumbia") {
        const mic = fichaPng("nekevera-mic");
        drawPxRot(mic || pxMic(), bx + fc * 62 * ms, by - 200 * ms, (mic ? 2 : 3) * ms, fc * 0.5);
        ctx.save();
        ctx.lineWidth = 6 * ms;
        const cols = ["#3ff0ff", "#ffd23b", "#ff4e88"];
        for (let i = 0; i < 3; i++) {
          const r = ((st * 260 + i * 70) % 210) + 30;
          ctx.strokeStyle = cols[i];
          ctx.globalAlpha = clamp(1 - r / 240, 0, 1);
          ctx.beginPath();
          ctx.arc(bx + fc * 80 * ms, by - 205 * ms, r * ms, fc > 0 ? -0.7 : Math.PI - 0.7, fc > 0 ? 0.7 : Math.PI + 0.7);
          ctx.stroke();
        }
        ctx.restore();
        drawPxSprite(pxNote(cols[Math.floor(st * 6) % 3]), bx + fc * (150 + st * 120) * ms, by - (240 + Math.sin(st * 12) * 20) * ms, 3 * ms);
      } else if (s.kind === "ring") {
        const ry = by - (200 + Math.sin(st * 10) * 10) * ms;
        const ring = fichaPng("paputo-ring");
        drawPxSprite(ring || pxRing(), bx + fc * 120 * ms, ry, (ring ? 2 : 4) * ms);
        if (Math.floor(st * 12) % 2 === 0) drawPxSprite(pxMap("spark4", [".w.", "www", ".w."], { w: "#ffffff" }, null), bx + fc * 104 * ms, ry - 44 * ms, 4 * ms);
      } else if (s.kind === "brush") {
        // Inker.69: Su brochazo (trazos caligráficos de tinta negra y cian + lápiz gigante)
        ctx.save();
        const sw = Math.sin(st * 22);
        ctx.translate(bx + fc * 95 * ms, by - 175 * ms);
        ctx.scale(fc * ms, ms);
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 22;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, 118, -1.2 + sw * 0.3, 1.1 + sw * 0.3);
        ctx.stroke();
        ctx.strokeStyle = "#3ff0ff";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 126, -1.1 + sw * 0.3, 1.0 + sw * 0.3);
        ctx.stroke();
        // Lápiz stylus gigante
        ctx.rotate(sw * 0.9 - 0.3);
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 3;
        ctx.fillRect(-10, -90, 20, 110);
        ctx.strokeRect(-10, -90, 20, 110);
        ctx.fillStyle = "#3ff0ff";
        ctx.fillRect(-10, -68, 20, 12);
        ctx.fillStyle = "#111827";
        ctx.beginPath();
        ctx.moveTo(-10, -90);
        ctx.lineTo(0, -122);
        ctx.lineTo(10, -90);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (s.kind === "baguette") {
        // Simone: Pan francés (ráfaga de baguettes doradas cruzando)
        for (let i = 0; i < 3; i++) {
          const ang = fc * (Math.sin(st * 24 + i * 2.1) * 0.95 - 0.25);
          ctx.save();
          ctx.translate(bx + fc * (88 + i * 24) * ms, by - (140 + i * 38) * ms);
          ctx.rotate(ang);
          ctx.scale(ms, ms);
          ctx.fillStyle = "#d9842b";
          ctx.strokeStyle = "#14101f";
          ctx.lineWidth = 4;
          rrect(-52, -13, 104, 26, 12);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = "#fff1c2";
          ctx.lineWidth = 3;
          for (const gx of [-28, -6, 16]) {
            ctx.beginPath();
            ctx.moveTo(gx, -8);
            ctx.lineTo(gx + 10, 8);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      return;
    }
    // Benja: Clavada sangrienta (balón en llamas sobre la cabeza durante la carrera y el salto al aro)
    if (f.state === "ultra" && f.def?.key === "benja" && f.ultra && f.ultra.rimX !== undefined && (f.ultra.phase === "court" || f.ultra.phase === "jump")) {
      const ball = fichaPng("benja-dunk");
      if (ball) drawPxRot(ball, bx + fc * 30 * ms, by - 330 * ms, 2 * ms, Math.sin(tt * 10) * 0.15, fc < 0);
      return;
    }
    if (f.state === "ultra" && f.ultra && f.ultra.kind) {
      const u = f.ultra;
      const ut = u.t || 0;
      if (u.kind === "alseco") {
        const im = isDrawable(IMG["javi-piscola"]) ? IMG["javi-piscola"] : pxGlass();
        const sc = isDrawable(IMG["javi-piscola"]) ? 2 : 6;
        if (u.phase === "dash" || ut < 0.45) {
          drawPxRot(im, bx + fc * 34 * ms, by - 250 * ms, sc * ms, fc * -0.9);
        } else {
          const a = ut * 9;
          drawPxRot(im, bx + fc * (60 + Math.cos(a) * 40) * ms, by - (200 + Math.sin(a) * 60) * ms, sc * ms, a * fc);
          if (Math.random() < 0.5) burst(bx + fc * 60 * ms, by - 200 * ms, 2, ["#8a4a1a", "#c97a2a", "#fff7d6"], { vx: [-200, 200], vy: [-260, 40], size: [5, 9], life: 0.45 });
        }
      } else if (u.kind === "diplomas") {
        const im = isDrawable(IMG["ignacioflores-batido"]) ? IMG["ignacioflores-batido"] : IMG["ignacioflores-diploma"];
        if (isDrawable(im)) {
          for (let i = 0; i < 3; i++) {
            const a = ut * 7 + (i * Math.PI * 2) / 3;
            drawPxRot(im, bx + fc * (110 + Math.cos(a) * 70) * ms, by - (190 + Math.sin(a) * 70) * ms, 0.75 * ms, a * fc);
          }
        }
      } else if (u.kind === "inkfist" && u.phase !== "dash") {
        const pump = Math.abs(Math.sin(ut * 11));
        const fist = fichaPng("inker69-inkfist");
        drawPxSprite(fist || pxInkFist(), bx + fc * (110 + pump * 60) * ms, by - 190 * ms, (fist ? 2 : 5) * ms, fc < 0);
      } else if (u.kind === "everton") {
        const ex = bx - fc * 40 * ms;
        const ey = by - 380 * ms;
        const crest = fichaPng("simone-everton");
        drawPxSprite(crest || pxEverton(), ex, ey + Math.sin(ut * 4) * 6, (crest ? 2 : 4) * ms);
        if (u.phase !== "dash") {
          ctx.save();
          for (let i = 0; i < 2; i++) {
            const tx = bx + fc * (200 + i * 40) * ms;
            const ty = by - (160 + i * 50) * ms;
            ctx.strokeStyle = i ? "#ffd23b" : "#7fe8ff";
            ctx.lineWidth = (Math.floor(ut * 30) % 2 ? 10 : 6) * ms;
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(tx, ty);
            ctx.stroke();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2 * ms;
            ctx.stroke();
          }
          ctx.restore();
        }
      } else if (u.kind === "boomerang") {
        const im = isDrawable(IMG["luisluis-seat"]) ? IMG["luisluis-seat"] : pxSeat();
        drawPxRot(im, bx + fc * (60 + Math.abs(Math.sin(ut * 2.6)) * 300) * ms, by - (210 + Math.sin(ut * 5.2) * 40) * ms, (isDrawable(IMG["luisluis-seat"]) ? 2 : 4) * ms, ut * 16);
      } else if (u.kind === "briefcase" && u.phase !== "dash") {
        // Rodri: Maletín de dinero explotando en billetes durante el combo
        ctx.save();
        const sw = Math.sin(ut * 22);
        ctx.translate(bx + fc * (105 + Math.abs(sw) * 30) * ms, by - (185 + sw * 28) * ms);
        ctx.rotate(sw * 0.5);
        ctx.scale(ms, ms);
        ctx.fillStyle = "#5c3317";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 4;
        rrect(-42, -30, 84, 60, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffd23b";
        ctx.fillRect(-14, -40, 28, 12);
        ctx.strokeRect(-14, -40, 28, 12);
        ctx.fillRect(-26, -6, 12, 12);
        ctx.fillRect(14, -6, 12, 12);
        ctx.restore();
        for (let i = 0; i < 4; i++) {
          const a = ut * 8 + i * 1.57;
          ctx.save();
          ctx.translate(bx + fc * 115 * ms + Math.cos(a) * 85 * ms, by - 190 * ms + Math.sin(a) * 75 * ms);
          ctx.rotate(a);
          ctx.fillStyle = "#48c754";
          ctx.strokeStyle = "#14101f";
          ctx.lineWidth = 2;
          ctx.fillRect(-14, -8, 28, 16);
          ctx.strokeRect(-14, -8, 28, 16);
          ctx.restore();
        }
      } else if (u.kind === "patagonia") {
        // Benja: ¡Tormenta patagona! (remolinos de viento austral + chispas + hojas)
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const ry = by - (60 + ((ut * 260 + i * 65) % 240)) * ms;
          const rw = (95 + Math.sin(ut * 12 + i) * 35) * ms;
          ctx.strokeStyle = i % 2 ? "#7fe8ff" : "#ffffff";
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 5 * ms;
          ctx.beginPath();
          ctx.ellipse(bx + fc * 65 * ms, ry, rw, 16 * ms, 0, 0, Math.PI * 1.45);
          ctx.stroke();
        }
        ctx.restore();
        drawPxRot(pxBolt(), bx + fc * 125 * ms, by - (150 + Math.sin(ut * 20) * 60) * ms, 3 * ms, ut * 9, fc < 0);
      } else if (u.kind === "africano" && u.phase !== "dash") {
        // Paranoia: Hasta el amanecer por mí (rayos dorados de amanecer y destellos)
        ctx.save();
        ctx.translate(bx + fc * 70 * ms, by - 190 * ms);
        for (let i = 0; i < 8; i++) {
          const a = ut * 5 + (i * Math.PI) / 4;
          ctx.fillStyle = i % 2 ? "rgba(255, 225, 74, 0.28)" : "rgba(255, 110, 180, 0.25)";
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 230 * ms, Math.sin(a) * 230 * ms);
          ctx.lineTo(Math.cos(a + 0.18) * 230 * ms, Math.sin(a + 0.18) * 230 * ms);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (u.kind === "carepiter" && u.phase !== "dash") {
        // Neke Vera: Care piter inverso (efecto TV apagándose sobre el rival)
        ctx.save();
        const tx = bx + fc * 125 * ms;
        const ty = by - 175 * ms;
        const barH = Math.max(4, (1 - clamp(ut / 1.1, 0, 1)) * 120) * ms;
        ctx.fillStyle = "rgba(10, 12, 24, 0.55)";
        ctx.fillRect(tx - 80 * ms, ty - 90 * ms, 160 * ms, 180 * ms);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(tx - 85 * ms, ty - barH / 2, 170 * ms, barH);
        ctx.fillStyle = "#3ff0ff";
        ctx.fillRect(tx - 70 * ms, ty - 3 * ms, 140 * ms, 6 * ms);
        ctx.restore();
      }
    }
  }

  // Javi: "Yo cierro los panes" — dos hamburguesas gigantes que se cierran como muros sobre el rival
  function drawBurgerWalls(h) {
    const { l, t } = h;
    const im = IMG["javi-burger-wall"];
    const useImg = isDrawable(im);
    const spr = useImg ? im : pxBurger();
    const sc = useImg ? 3 : 6;
    const bw = (spr.naturalWidth || spr.width) * sc;
    const bh = (spr.naturalHeight || spr.height) * sc;
    const raw = clamp((t - 0.3) / 1.6, 0, 1);
    const p = raw * raw;
    const gap = raw >= 1 ? 18 : 120 * (1 - p) + 18;
    const mx = clamp(l.x, 200, W - 200);
    const leftEdge = lerp(-40, mx - gap, p);
    const rightEdge = lerp(W + 40, mx + gap, p);
    const slam = raw >= 1 ? Math.max(0, 1 - (t - 1.9) * 3) : 0;
    const wob = Math.sin(t * 40) * 10 * slam;
    const baseY = GROUND + 30;
    ctx.save();
    ctx.fillStyle = "rgba(10, 6, 20, 0.35)";
    ctx.fillRect(leftEdge - bw, GROUND - 6, bw, 16);
    ctx.fillRect(rightEdge, GROUND - 6, bw, 16);
    ctx.restore();
    drawPxRot(spr, leftEdge - bw / 2, baseY - bh / 2 + wob, sc, (1 - raw) * -0.12, false);
    drawPxRot(spr, rightEdge + bw / 2, baseY - bh / 2 - wob, sc, (1 - raw) * 0.12, true);
    if (raw >= 1 && t < 2.6) {
      const cols = ["#ffd994", "#9be35a", "#ffe14a", "#ff6a4e"];
      for (let i = 0; i < 6; i++) {
        const k = (t * 3 + i * 0.37) % 1;
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(mx + (i - 2.5) * 34 * k, baseY - bh * 0.55 - 140 * k + 220 * k * k, 10, 10);
      }
    }
  }

  // Capa frontal de remates que "atrapan" al rival (hamburguesas de Javi, hielo UC, manga de Inker)
  function drawHumilFront(h) {
    if (!h || !h.fatal) return;
    const fm = h.w?.def?.fatalMove || {};
    const { l, t } = h;
    if (fm.kind === "closepanes") {
      drawBurgerWalls(h);
    } else if (fm.kind === "uctartida" && t > 0.25) {
      const opt = isDrawable(IMG["pux-uc-ice"]) ? IMG["pux-uc-ice"] : null;
      const grow = clamp((t - 0.25) / 0.35, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.78;
      if (opt) {
        const ih = opt.naturalHeight || opt.height;
        drawPxSprite(opt, l.x, GROUND + 10, (ih >= 300 ? 300 / ih : Math.max(1, Math.floor(300 / ih))) * grow, false, "bottom");
      }
      else drawPxSprite(pxIce(), l.x, GROUND + 8, Math.max(1, Math.round(5 * grow)), false, "bottom");
      ctx.restore();
      if (grow >= 1) pixelText("UC", l.x, GROUND - 170, 44, "#1e3a8a", "center", "#ffffff");
    } else if (fm.kind === "manga" && t > 0.2) {
      // Manga gigante: dos páginas (PNG 16-bit si existe) que se cierran de golpe sobre el rival
      const opt = fichaPng("inker69-manga");
      const close = clamp((t - 0.3) / 1.5, 0, 1);
      const pg = opt || pxMangaPage();
      const pgs = opt ? Math.max(1, Math.round(210 / (opt.naturalHeight || opt.height))) : 5;
      const pw = (pg.naturalWidth || pg.width) * pgs;
      const ph = (pg.naturalHeight || pg.height) * pgs;
      const k = Math.max(0.04, Math.cos(close * close * (Math.PI / 2)));
      const top = GROUND - ph + 10;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(l.x, top);
      ctx.save();
      ctx.scale(-k, 1);
      ctx.drawImage(pg, 0, 0, pw, ph);
      ctx.restore();
      ctx.scale(k, 1);
      ctx.drawImage(pg, 0, 0, pw, ph);
      ctx.restore();
      ctx.fillStyle = "#e8384f";
      ctx.fillRect(l.x - 6, top - 6, 12, ph + 6);
      if (close >= 1) pixelText("FIN DEL ARCO", l.x, top - 30, 26, "#ffffff", "center", "#14101f");
    }
  }

  function drawHumilWorld(h) {
    if (!h) return;
    const { w, l, t } = h;
    const fm = w?.def?.fatalMove || { kind: "default" };
    // Reflector de estadio sobre el perdedor
    const sp = ctx.createRadialGradient(l.x, GROUND - 150, 20, l.x, GROUND - 150, 250);
    sp.addColorStop(0, h.fatal ? "rgba(255,60,60,0.42)" : "rgba(255,235,110,0.42)");
    sp.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sp;
    ctx.fillRect(l.x - 260, GROUND - 420, 520, 440);

    // Visual específico por Fatality de la Ficha Excel (usa PNG opcional si existe, sino Canvas 8-bit)
    if (h.fatal) {
      const optIm = fm.sprite && isDrawable(IMG[fm.sprite]) ? IMG[fm.sprite] : null;
      if (fm.kind === "closepanes" || fm.kind === "uctartida" || fm.kind === "manga") {
        // Se dibujan en primer plano (sobre los luchadores) en drawHumilFront
      } else if (optIm && t > 0.2 && t < 2.6 && !["whistle", "boulder", "solar", "wheelie", "monumental"].includes(fm.kind)) {
        if (fm.kind === "zampedri") {
          // Paranoia: Gesto de La Franja (banda azul y blanca cruzando el estadio) + El Toro Zampedri
          ctx.save();
          ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
          ctx.fillRect(0, 120, W, 170);
          ctx.fillStyle = "rgba(11, 87, 183, 0.45)";
          ctx.fillRect(0, 170, W, 70);
          ctx.restore();
        }
        const iw = optIm.naturalWidth || optIm.width;
        const ih = optIm.naturalHeight || optIm.height;
        const big = Math.max(iw, ih);
        const sc = big > 280 ? 280 / big : Math.max(1, Math.floor(280 / big));
        const bottomY = fm.kind === "zampedri" ? lerp(-20, GROUND + 10, clamp((t - 0.3) / 1.5, 0, 1)) : GROUND + 10;
        drawPxSprite(optIm, l.x, bottomY, sc, false, "bottom");
      } else if (fm.kind === "solar") {
        // Benja: Energía solar (gran sol pixel-art + paneles solares que explotan)
        const sunIn = clamp(t / 0.8, 0, 1);
        drawPxRot(pxSun(), W / 2, lerp(-120, 175, sunIn), 6, t * 0.4);
        const panel = fichaPng("benja-solarpanel");
        const boom = t >= 1.9;
        for (let i = -2; i <= 2; i++) {
          if (i === 0) continue;
          const px = l.x + i * 120;
          if (!boom) {
            drawPxSprite(panel || pxSolarPanel(), px, GROUND + 6, panel ? 2 : 4, i < 0, "bottom");
            if (Math.floor(t * 14 + i) % 3 === 0) drawPxSprite(pxBolt(), px, GROUND - 120, 3);
          } else if (t < 2.4) {
            ctx.fillStyle = Math.floor(t * 24) % 2 ? "#ffffff" : "#ffe14a";
            ctx.fillRect(px - 60, GROUND - 120 - (t - 1.9) * 220, 40, 24);
            ctx.fillRect(px + 10, GROUND - 90 - (t - 1.9) * 300, 28, 18);
          }
        }
      } else if (fm.kind === "canguro" && isDrawable(IMG["nekevera-canguro"])) {
        ctx.drawImage(IMG["nekevera-canguro"], l.x - 120 + Math.sin(t * 20) * 30, GROUND - 230, 220, 220);
      } else if (fm.kind === "monumental") {
        // Paputo: El eterno (Estadio Monumental pixel-art de fondo con focos)
        const rise = clamp(t / 0.7, 0, 1);
        const stadium = fichaPng("paputo-monumental");
        drawPxSprite(stadium || pxStadium(), W / 2, lerp(GROUND + 260, GROUND - 120, rise), stadium ? 4 : 5, false, "bottom");
        if (Math.floor(t * 6) % 2 === 0) {
          ctx.fillStyle = "rgba(255, 240, 160, 0.16)";
          ctx.fillRect(W / 2 - 410, 0, 120, GROUND);
          ctx.fillRect(W / 2 + 290, 0, 120, GROUND);
        }
        pixelText("ESTADIO MONUMENTAL · EL ETERNO", W / 2, lerp(GROUND + 120, 150, rise), 24, "#ffffff", "center", "#14101f");
      } else if (fm.kind === "whistle") {
        // Ignacio: Silbido nazi (silbato pixel-art + ondas que duermen al rival)
        const dir = l.x >= w.x ? 1 : -1;
        const wx = w.x + dir * 70;
        const wy = GROUND - 240;
        const whistle = fichaPng("ignacioflores-whistle");
        drawPxSprite(whistle || pxWhistle(), wx, wy, whistle ? 2 : 4, dir < 0);
        if (t < 1.9) {
          ctx.save();
          ctx.lineWidth = 6;
          for (let i = 0; i < 3; i++) {
            const r = ((t * 300 + i * 60) % 180) + 30;
            ctx.strokeStyle = i % 2 ? "#ffffff" : "#ff4e88";
            ctx.globalAlpha = clamp(1 - r / 210, 0, 1);
            ctx.beginPath();
            ctx.arc(wx, wy, r, dir > 0 ? -0.6 : Math.PI - 0.6, dir > 0 ? 0.6 : Math.PI + 0.6);
            ctx.stroke();
          }
          ctx.restore();
          pixelText("Zzz", l.x + 40, GROUND - 330 - (t * 40) % 40, 26, "#7fe8ff", "center", "#14101f");
        }
      } else if (fm.kind === "boulder") {
        // Rodri: Escalada en búlder (muro con presas de colores que aparece detrás del rival)
        const wall = fichaPng("rodri-boulder");
        drawPxSprite(wall || pxBoulderWall(), l.x, lerp(GROUND + 380, GROUND + 6, clamp(t / 0.6, 0, 1)), wall ? 3 : 4, false, "bottom");
      } else if (fm.kind === "wheelie" && fichaPng("luisluis-wheelie")) {
        // Luis Luis: la bici en wheelie cae y aplasta al rival con la rueda trasera
        const dir = l.x >= w.x ? 1 : -1;
        const drop = clamp((t - 0.2) / 0.5, 0, 1);
        const bounce = t < 1.9 ? Math.abs(Math.sin(t * 9)) * 26 : 0;
        drawPxSprite(fichaPng("luisluis-wheelie"), l.x - dir * 30, lerp(-60, GROUND + 8, drop * drop) - bounce, 2, dir < 0, "bottom");
      } else if (fm.kind === "wheelie" && isDrawable(IMG["bike-49-flame"])) {
        ctx.save();
        ctx.translate(l.x, GROUND - 120);
        ctx.rotate(-0.45);
        ctx.drawImage(IMG["bike-49-flame"], -120, -85, 240, 170);
        ctx.restore();
      } else if (fm.kind === "jugglekill") {
        // Simone: Malabar de la muerte (4 clavas en llamas orbitando junto al rival malabareado)
        for (let i = 0; i < 4; i++) {
          const a = t * 6.5 + (i * Math.PI) / 2;
          const cx = l.x + Math.cos(a) * 145;
          const cy = GROUND - 205 + Math.sin(a * 2) * 75;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * 14 + i);
          ctx.fillStyle = "#ef4135";
          ctx.strokeStyle = "#14101f";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.ellipse(0, -10, 11, 22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffd23b";
          ctx.fillRect(-5, 10, 10, 18);
          ctx.strokeRect(-5, 10, 10, 18);
          ctx.fillStyle = "#ff6a1a";
          ctx.beginPath();
          ctx.arc(0, -34, 9 + Math.sin(t * 25 + i) * 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      return;
    }

    // Pelotón de bicicletas gravel pasando a toda velocidad durante la Humillación/Remate
    const bk = isDrawable(IMG["bike-49-flame"]) ? IMG["bike-49-flame"] : IMG["bike-49"];
    if (isDrawable(bk) && t > 0.3 && t < 2.4) {
      for (let i = 0; i < 3; i++) {
        const bx = ((t * 950 + i * 340) % (W + 360)) - 180;
        ctx.save();
        ctx.translate(bx, GROUND - 75 - (i % 2) * 20);
        ctx.drawImage(bk, -100, -70, 200, 140);
        ctx.restore();
      }
    }
  }

  function drawHumilOverlay(h) {
    if (!h) return;
    // Barras de cine (letterbox) estilo ConchetuFight
    const bar = Math.min(1, h.t / 0.22) * 66;
    ctx.fillStyle = "#08040f";
    ctx.fillRect(0, 0, W, bar);
    ctx.fillRect(0, H - bar, W, bar);
    ctx.fillStyle = h.fatal ? "#ff2a2a" : "#ffd23b";
    ctx.fillRect(0, bar - 4, W, 4);
    ctx.fillRect(0, H - bar, W, 4);

    richText(h.fatal ? "¡REMATE BRUTAL!" : "¡HUMILLACIÓN CICLISTA!", W / 2, bar / 2 + 2, 26, {
      color: h.fatal ? "#ff5252" : "#ffd23b",
    });
    richText(h.name, W / 2, H - bar / 2, 26, { color: "#ffffff" });

    // Sello gigante final: ¡HECHO PEBRE! o ¡HUMILLADO!
    if (h.stampT > 0) {
      const k = Math.min(1, h.stampT / 0.22);
      const sc = 2.2 - ease(k) * 1.2;
      ctx.save();
      ctx.translate(W / 2, H / 2 - 20);
      ctx.rotate(-0.08);
      ctx.scale(sc, sc);
      ctx.fillStyle = h.fatal ? "rgba(180,12,28,0.92)" : "rgba(24,16,48,0.92)";
      ctx.strokeStyle = h.fatal ? "#ffd23b" : "#3ff0ff";
      ctx.lineWidth = 8;
      ctx.fillRect(-310, -64, 620, 128);
      ctx.strokeRect(-310, -64, 620, 128);
      richText(h.fatal ? "¡HECHO PEBRE!" : "¡HUMILLADO!", 0, 4, 68, {
        color: h.fatal ? "#ffd23b" : "#3ff0ff",
      });
      ctx.restore();
    }
  }

  /* ---------------- Cut-In de Súper / Ultra y HUD estilo ConchetuFight ---------------- */
  function portrait(def, x, y, w, h, flip = false, skin = 0, altOverride = null) {
    ctx.save();
    ctx.fillStyle = def.portraitBg || "#ffd23b";
    ctx.fillRect(x, y, w, h);
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Si tiene retrato digitalizado, transformación activa (Frozono) o skin alternativo
    const overridePort = altOverride ? IMG["portrait-" + altOverride] : null;
    const useAltPort = !isDrawable(overridePort) && def.altSkinKey && (skin % SKINS.length) === def.altSkinIdx;
    const altPort = useAltPort ? IMG["portrait-" + def.altSkinKey] : null;
    const port = isDrawable(overridePort)
      ? overridePort
      : isDrawable(altPort)
        ? altPort
        : isDrawable(IMG["portrait-" + def.key])
          ? IMG["portrait-" + def.key]
          : def.key === "luisluis" && isDrawable(IMG["ref-luisluis"])
            ? IMG["ref-luisluis"]
            : null;
    if (isDrawable(port)) {
      const pw = port.naturalWidth || port.width;
      const ph = port.naturalHeight || port.height;
      const rawSpr = isDrawable(overridePort) || (useAltPort && isDrawable(altPort)) ? port : skin ? skinned(port, skin) : port;
      const spr = isDrawable(rawSpr) ? rawSpr : port;
      const sc = Math.max(w / pw, h / ph) * 1.08;
      const dw = pw * sc,
        dh = ph * sc;
      ctx.translate(x + w / 2, y + h / 2);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(spr, -dw / 2, -dh / 2, dw, dh);
    } else {
      const im = IMG[def.frames.idle[0]];
      if (isDrawable(im)) {
        const iw = im.naturalWidth || im.width;
        const ih = im.naturalHeight || im.height;
        const spr = skinned(im, skin) || im;
        const sc = (h * 1.55) / ih;
        const dw = iw * sc,
          dh = ih * sc;
        ctx.translate(x + w / 2, y + h * 0.12);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, -dw / 2, 0, dw, dh);
      }
    }
    ctx.restore();
    ctx.strokeStyle = "#1d1430";
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, w, h);
  }

  function drawSuperFx(fx) {
    const def = fx.who.def;
    const bandY = 160;
    const bandH = fx.ultra ? 88 : 74;
    ctx.save();
    // Sombra suave solo en la parte superior para NO tapar a los luchadores en pantalla
    const topVignette = ctx.createLinearGradient(0, 0, 0, 240);
    topVignette.addColorStop(0, "rgba(8,4,20,0.65)");
    topVignette.addColorStop(1, "rgba(8,4,20,0)");
    ctx.fillStyle = topVignette;
    ctx.fillRect(0, 0, W, 240);

    ctx.translate(W / 2, bandY);
    ctx.rotate(-0.015);
    const grad = ctx.createLinearGradient(-W, 0, W, 0);
    grad.addColorStop(0, def.sc1 || "#1e56d9");
    grad.addColorStop(0.5, def.sc2 || "#ffd23b");
    grad.addColorStop(1, def.sc1 || "#e8384f");
    ctx.fillStyle = grad;
    ctx.fillRect(-W, -bandH / 2, W * 2, bandH);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.strokeRect(-W, -bandH / 2, W * 2, bandH);

    // Líneas de velocidad
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const ly = -bandH / 2 + 8 + i * (bandH / 10);
      const lx = ((fx.t * 2400 + i * 190) % (W * 1.6)) - W * 0.8;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + 220, ly);
      ctx.stroke();
    }

    const title = fx.ultra ? def.ultraName : fx.isSuper ? def.superMove.name : def.special.name;
    richText(fx.ultra ? "¡¡COMBINACIÓN ULTRA!!" : fx.isSuper ? "¡SUPERPODER!" : "¡PODER ESPECIAL!", 0, -18, 20, {
      color: "#ffffff",
    });
    richText(title, 0, 15, fx.ultra ? 32 : 28, { color: "#ffe14a" });
    ctx.restore();
  }

  function drawHeart(x, y, r, full) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = full ? "#ff2e4c" : "#2a2038";
    ctx.strokeStyle = "#1d1430";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.65);
    ctx.bezierCurveTo(-r * 1.2, -r * 0.2, -r * 0.6, -r * 1.05, 0, -r * 0.35);
    ctx.bezierCurveTo(r * 0.6, -r * 1.05, r * 1.2, -r * 0.2, 0, r * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHUD(p1, p2, timer) {
    // Retratos P1 y P2
    portrait(p1.def, 22, 18, 84, 84, false, p1.skin, p1.frozonoT > 0 ? "luisluis_frozono" : null);
    portrait(p2.def, W - 106, 18, 84, 84, true, p2.skin, p2.frozonoT > 0 ? "luisluis_frozono" : null);

    // Icono de Asistencia (Bicicleta Gravel #49 / Compañero)
    drawAssistHUD(p1, 22, 108, false);
    drawAssistHUD(p2, W - 66, 108, true);

    const bw = 445,
      bh = 30,
      by = 48;
    const p1x = 116,
      p2x = W - 116 - bw;

    // Nombres y Corazones de Rondas Ganadas
    // Nombres largos (ej. IGNACIO PATRICIO FLORES JIMENEZ) se achican para no chocar con los corazones
    const hudNameSize = (s) => {
      const n = String(s || "").length;
      return n > 18 ? Math.max(14, Math.round((25 * 18) / n)) : 25;
    };
    richText(p1.def.short, p1x + 4, 28, hudNameSize(p1.def.short), { color: p1.def.nameCol, align: "left", stroke: "#1d1430", lw: 5 });
    richText(p2.def.short, p2x + bw - 4, 28, hudNameSize(p2.def.short), { color: p2.def.nameCol, align: "right", stroke: "#1d1430", lw: 5 });

    const need = Math.ceil(ROUNDS_TO_WIN / 2);
    for (let i = 0; i < need; i++) {
      drawHeart(p1x + bw - 14 - i * 28, 26, 11, i < p1.wins);
      drawHeart(p2x + 14 + i * 28, 26, 11, i < p2.wins);
    }

    // Barras de Vida con daño diferido (lagHp) y parpadeo en peligro
    const bar = (x, hp, lag, flip, f) => {
      const mhp = (f && f.maxHp) || MAX_HP;
      const pct = clamp(hp / mhp, 0, 1);
      const lpct = clamp(lag / mhp, 0, 1);
      ctx.fillStyle = "#1a1430";
      ctx.fillRect(x - 4, by - 4, bw + 8, bh + 8);
      ctx.fillStyle = "#3a1d2e";
      ctx.fillRect(x, by, bw, bh);

      const lw = bw * lpct;
      ctx.fillStyle = "#ff8c2a";
      ctx.fillRect(flip ? x + bw - lw : x, by, lw, bh);

      const w = bw * pct;
      const g = ctx.createLinearGradient(0, by, 0, by + bh);
      if (pct > 0.35) {
        g.addColorStop(0, "#7dff4d");
        g.addColorStop(0.55, "#28d040");
        g.addColorStop(1, "#12882b");
      } else {
        const pulse = Math.sin(game.time * 16) > 0;
        g.addColorStop(0, pulse ? "#ff9a3b" : "#ff4b3b");
        g.addColorStop(1, "#a81420");
      }
      ctx.fillStyle = g;
      ctx.fillRect(flip ? x + bw - w : x, by, w, bh);

      ctx.fillStyle = "rgba(255,255,255,0.26)";
      ctx.fillRect(flip ? x + bw - w : x, by + 2, w, 6);

      ctx.strokeStyle = f.rage ? "#ff2a2a" : "#fff6d6";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, by, bw, bh);

      // Barra de Mareo (Stun) debajo de la vida
      const sm = clamp((f.stunM || 0) / 100, 0, 1);
      if (sm > 0 || f.state === "dizzy") {
        const sw = bw * 0.55,
          sh = 6,
          sy = by + bh + 5;
        const sx = flip ? x + bw - sw : x;
        ctx.fillStyle = "#18102a";
        ctx.fillRect(sx - 2, sy - 2, sw + 4, sh + 4);
        ctx.fillStyle = f.state === "dizzy" ? "#ff3b5c" : "#ffd23b";
        ctx.fillRect(flip ? sx + sw * (1 - (f.state === "dizzy" ? 1 : sm)) : sx, sy, sw * (f.state === "dizzy" ? 1 : sm), sh);
      }
    };
    bar(p1x, p1.hp, p1.lagHp, false, p1);
    bar(p2x, p2.hp, p2.lagHp, true, p2);

    // Barras de Poder de 3 Niveles (1: ESPECIAL, 2: SÚPER, 3: ULTRA)
    const pw = 330,
      ph = 18,
      py = 96;
    const pBar = (x, p, flip) => {
      const tiers = Math.floor(p / 100);
      const segW = (pw - 8) / 3;
      ctx.fillStyle = "#1a1430";
      ctx.fillRect(x - 3, py - 3, pw + 6, ph + 6);
      const tierCol = ["#26b8ff", "#ffae1f", "#ff2e7e"];
      for (let i = 0; i < 3; i++) {
        const sx = flip ? x + pw - (i + 1) * segW - i * 4 : x + i * (segW + 4);
        ctx.fillStyle = "#1a2040";
        ctx.fillRect(sx, py, segW, ph);
        const segFill = clamp((p - i * 100) / 100, 0, 1);
        if (segFill > 0) {
          const full = segFill >= 1;
          ctx.fillStyle = full ? tierCol[i] : "#1f78c8";
          const fw = segW * segFill;
          ctx.fillRect(flip ? sx + segW - fw : sx, py, fw, ph);
        }
        ctx.strokeStyle = i < tiers ? "#fff6d6" : "#3a3460";
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, py, segW, ph);
      }
      const lbl =
        tiers >= 3
          ? "3B: ¡¡ULTRA!! [M/H/RT]"
          : tiers === 2
            ? "2B: ¡SÚPER! [R / RT]"
            : tiers === 1
              ? "1B: ESPECIAL [R / O / RT]"
              : "CARGA 1 BARRA";
      const col = tiers >= 3 ? (Math.sin(game.time * 18) > 0 ? "#ffffff" : "#3ff0ff") : tiers === 2 ? "#ffd23b" : tiers === 1 ? "#7fe8ff" : "#8d88a8";
      glyphText(lbl, x + pw / 2, py + ph / 2 + 1, 9, col, "center");
    };
    pBar(p1x, p1.power, false);
    pBar(p2x + bw - pw, p2.power, true);

    // Indicador de Modo Frozono activo (10s · Daño x1.3)
    const drawFrozBadge = (f, bx, alignRight) => {
      if (!(f.frozonoT > 0)) return;
      const bw2 = 228,
        bh2 = 18,
        by2 = 120;
      const rx = alignRight ? bx - bw2 : bx;
      const pct = clamp(f.frozonoT / 10, 0, 1);
      ctx.save();
      ctx.fillStyle = "rgba(10, 26, 52, 0.92)";
      ctx.fillRect(rx, by2, bw2, bh2);
      ctx.fillStyle = "#3ff0ff";
      ctx.fillRect(alignRight ? rx + bw2 * (1 - pct) : rx, by2, bw2 * pct, bh2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, by2, bw2, bh2);
      glyphText(`FROZONO x1.3 · ${f.frozonoT.toFixed(1)}s`, rx + bw2 / 2, by2 + bh2 / 2 + 1, 9, "#0c1b33", "center");
      ctx.restore();
    };
    drawFrozBadge(p1, p1x, false);
    drawFrozBadge(p2, p2x + bw, true);

    // Indicador de Modo ConDon activo (Rodrigo Paranoia · 10s)
    const drawCondonBadge = (f, bx, alignRight) => {
      if (!(f.condonT > 0)) return;
      const bw2 = 228,
        bh2 = 18,
        by2 = f.frozonoT > 0 ? 142 : 120;
      const rx = alignRight ? bx - bw2 : bx;
      const pct = clamp(f.condonT / 10, 0, 1);
      ctx.save();
      ctx.fillStyle = "rgba(42, 12, 34, 0.92)";
      ctx.fillRect(rx, by2, bw2, bh2);
      ctx.fillStyle = "#ff9ae0";
      ctx.fillRect(alignRight ? rx + bw2 * (1 - pct) : rx, by2, bw2 * pct, bh2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, by2, bw2, bh2);
      glyphText(`MODO CONDÓN · ${f.condonT.toFixed(1)}s`, rx + bw2 / 2, by2 + bh2 / 2 + 1, 9, "#24081c", "center");
      ctx.restore();
    };
    drawCondonBadge(p1, p1x, false);
    drawCondonBadge(p2, p2x + bw, true);

    // Reloj Central de Ronda
    ctx.fillStyle = "#1d1430";
    ctx.fillRect(W / 2 - 48, 16, 96, 68);
    ctx.fillStyle = "#2b1d48";
    ctx.fillRect(W / 2 - 44, 20, 88, 60);
    ctx.strokeStyle = "#ffd23b";
    ctx.lineWidth = 4;
    ctx.strokeRect(W / 2 - 44, 20, 88, 60);
    const tNum = Math.max(0, Math.ceil(timer));
    richText(String(tNum).padStart(2, "0"), W / 2, 52, 46, {
      color: tNum <= 10 ? "#ff3b3b" : "#ffe14a",
    });

    if (p2.cpu && game.mode !== 5) {
      const dCfg = DIFF[diffIdx] || DIFF[1];
      const lbl = `CPU · ${DIFF_SHORT_NAMES[diffIdx] || "NORMAL"}`;
      ctx.save();
      ctx.fillStyle = "rgba(18, 12, 34, 0.88)";
      ctx.fillRect(W / 2 - 58, 88, 116, 18);
      ctx.strokeStyle = dCfg.col;
      ctx.lineWidth = 2;
      ctx.strokeRect(W / 2 - 58, 88, 116, 18);
      pixelText(lbl, W / 2, 98, 8, dCfg.col, "center");
      ctx.restore();
    }

    // Contador de Combos (bien arriba bajo las barras de poder)
    if (game.comboFx && game.comboFx.t < 1.3) {
      const c = game.comboFx;
      const side = c.who.slot === 0 ? 195 : W - 195;
      const sc = c.t < 0.12 ? 0.5 + ease(c.t / 0.12) * 0.65 : 1;
      ctx.save();
      ctx.translate(side, 146);
      ctx.scale(sc, sc);
      richText(`${c.n} GOLPES`, 0, 0, 32, { color: "#ffe14a", italic: true });
      const tag = c.n >= 8 ? "¡¡IMPARABLE EN RUTA!!" : c.n >= 5 ? "¡A PLATO GRANDE!" : c.n >= 3 ? "¡BUEN SPRINT!" : "¡COMBO!";
      richText(tag, 0, 26, 17, { color: "#ff5436" });
      ctx.restore();
    }
  }

  /* ---------------- Inteligencia Artificial (CPU) ---------------- */
  function aiChainFollowUp(f, comboRate, aggMult) {
    const c = {};
    if (!f.chainOK || !f.mv) {
      f.ai.chainAttempted = false;
      return null;
    }
    if (f.ai.chainAttempted) return null;
    f.ai.chainAttempted = true;
    if (simRand01() > comboRate) return null;

    const m = f.mv;
    const isEndOfChain = !m.next && !m.nextH && !m.nextK && !m.nextHK;
    // Cancelar a Ultra (3 barras = 300), Súper (2 barras = 200) o Especial (1 barra = 100)
    if (f.power >= COST_ULTRA && simRand01() < 0.55 * comboRate) {
      c.ultraKey = true;
      return c;
    }
    if (f.power >= COST_SUPER && (isEndOfChain || simRand01() < 0.35 * comboRate * aggMult)) {
      c.special = true;
      return c;
    }
    if (f.power >= COST_SPECIAL && isEndOfChain && f.shotCd <= 0 && simRand01() < 0.25 * comboRate) {
      c.powerKey = true;
      return c;
    }
    // Seguir ruta real de cadena (BASE_MOVES)
    const opts = [];
    if (m.next) opts.push("punch");
    if (m.nextK) opts.push("kick");
    if (m.nextH) opts.push("hpunch");
    if (m.nextHK) opts.push("hkick");
    if (opts.length) {
      c[opts[Math.floor(simRand01() * opts.length)]] = true;
      return c;
    }
    return null;
  }

  function aiControl(f, opp, dt) {
    const c = {};
    if (game.phase !== "fight" && game.phase !== "finish") return c;

    // En "¡ACABA CON ÉL!", la CPU ejecuta su Humillación o Remate
    if (game.phase === "finish" && game.finish && game.finish.w === f) {
      if (game.finish.t > 0.65) {
        c.down = true;
        if (Math.random() < 0.55) c.fatalKey = true;
        else c.special = true;
      }
      return c;
    }

    const d = DIFF[diffIdx] || DIFF[1];
    const isBossAI = f.def.key === BOSS && (game.mode === 0 || game.isBossStage);
    // El Jefe escala sobre la dificultad elegida para que en Fácil sea ganable y en Pesadilla brutal
    const aggMult = isBossAI ? Math.min(1.85, d.agg * 1.2 + 0.12) : d.agg;
    const blockRate = isBossAI ? Math.min(0.95, d.block + 0.14) : d.block;
    const lowBlockRate = isBossAI ? Math.min(0.98, d.lowBlock + 0.12) : d.lowBlock;
    const parryRate = isBossAI ? Math.min(0.42, d.parry + 0.08) : d.parry;
    const comboRate = isBossAI ? Math.min(0.98, d.combo + 0.18) : d.combo;
    const mixupRate = isBossAI ? Math.min(0.95, d.mixup + 0.15) : d.mixup;
    const antiAirRate = isBossAI ? Math.min(0.96, d.antiAir + 0.15) : d.antiAir;
    const punishRate = isBossAI ? Math.min(0.98, d.punish + 0.15) : d.punish;
    const dashRate = isBossAI ? Math.min(0.95, d.dash + 0.15) : d.dash;
    const projReact = isBossAI ? Math.min(0.98, d.projReact + 0.12) : d.projReact;
    const reactMin = isBossAI ? Math.max(0.025, d.react[0] * 0.72) : d.react[0];
    const reactMax = isBossAI ? Math.max(0.06, d.react[1] * 0.72) : d.react[1];

    const dx = opp.x - f.x;
    const adx = Math.abs(dx);
    const dir = dx >= 0 ? 1 : -1;

    if (f.ai.parryCd > 0) f.ai.parryCd -= dt;
    if (f.ai.backT > 0) f.ai.backT -= dt;

    // 0. Combo Breaker táctico si está recibiendo un combo de 3+ golpes y tiene >= 1 barra (100)
    if ((f.state === "hurt" || f.state === "launch") && f.combo >= 3 && f.power >= COST_SPECIAL) {
      if (diffIdx >= 2 && Math.random() < dt * (diffIdx === 3 ? 2.4 : 1.1)) {
        c.special = true;
        return c;
      }
      return c;
    }

    // 1. Continuación de Chain Combos cuando un golpe conecta
    if (f.state === "attack") {
      const chainCtl = aiChainFollowUp(f, comboRate, aggMult);
      if (chainCtl) return chainCtl;
      return c;
    } else {
      f.ai.chainAttempted = false;
    }

    // 2. Ataque aéreo si la CPU saltó hacia el jugador
    if (f.airborne) {
      if (dir > 0) c.right = true;
      else c.left = true;
      if (!f.ai.jumpAtkDone && adx < 185 && f.vy < 200 && f.y > 25) {
        f.ai.jumpAtkDone = true;
        c.kick = true;
      }
      return c;
    } else {
      f.ai.jumpAtkDone = false;
    }

    // 3. Castigar si el oponente está MAREADO (Dizzy)
    if (opp.state === "dizzy") {
      if (adx > 145) {
        if (dir > 0) c.right = true;
        else c.left = true;
        if (f.dashMoveCd <= 0 && adx < 340 && Math.random() < dashRate) c.dash = true;
        return c;
      }
      if (f.power >= COST_ULTRA && Math.random() < 0.8 * aggMult) c.ultraKey = true;
      else if (f.power >= COST_SUPER && Math.random() < 0.65 * aggMult) c.special = true;
      else c.hpunch = true;
      return c;
    }

    // 4. Reacción a proyectiles entrantes (saltar por encima o bloquear)
    for (const p of projectiles) {
      if (p.owner === opp && !p._aiHandled) {
        const pdx = f.x - p.x;
        const movingToward = pdx * p.vx > 0;
        const distP = Math.abs(pdx);
        if (movingToward && distP < 340 && distP > 55) {
          p._aiHandled = true;
          if (Math.random() < projReact) {
            if (distP > 135 && Math.random() < 0.52 + d.jumpIn * 0.4) {
              c.up = true;
              if (dir > 0) c.right = true;
              else c.left = true;
              return c;
            } else {
              f.ai.blockT = 0.28;
              f.ai.blockLow = false;
            }
          }
        }
      }
    }

    // 5. Defensa reactiva (evalúa UNA vez por ataque enemigo, no 60 veces/seg)
    const oppAttacking = opp.state === "attack" || opp.state === "dashAtk" || opp.state === "special";
    const oppInRecovery = opp.state === "attack" && opp.mv && opp.t > opp.mv.st + opp.mv.ac;
    const oppThreat = oppAttacking && !oppInRecovery;

    if (oppThreat && adx < 255) {
      if (!f.ai.threatSeen) {
        f.ai.threatSeen = true;
        // Intento de Parada (Parry estilo SF3) en niveles altos
        if (parryRate > 0 && f.ai.parryCd <= 0 && adx < 210 && Math.random() < parryRate) {
          f.ai.parryCd = 0.7;
          f.parryWin = game.time + 0.14;
          if (dir > 0) c.right = true;
          else c.left = true;
          return c;
        }
        // Bloqueo según dificultad y lectura de golpe bajo/alto
        if (Math.random() < blockRate) {
          f.ai.blockT = isBossAI ? 0.34 : 0.28;
          const isLow = opp.mv && opp.mv.h === "low";
          const isOver = opp.mv && opp.mv.h === "overhead";
          if (isLow) f.ai.blockLow = Math.random() < lowBlockRate;
          else if (isOver) f.ai.blockLow = Math.random() > lowBlockRate;
          else f.ai.blockLow = false;
        }
      }
    } else {
      f.ai.threatSeen = false;
      // En Difícil/Pesadilla soltar bloqueo apenas el rival entra en recuperación para castigar
      if (oppInRecovery && f.ai.blockT > 0 && Math.random() < punishRate) {
        f.ai.blockT = 0;
      }
    }

    if (f.ai.blockT > 0) {
      f.ai.blockT -= dt;
      if (dir > 0) c.left = true;
      else c.right = true;
      if (f.ai.blockLow) c.down = true;
      return c;
    }

    // 6. Anti-aéreo cuando el jugador salta encima
    if (opp.airborne && opp.y > 45 && adx < 195 && f.ai.next <= reactMax * 0.65) {
      if (Math.random() < antiAirRate * dt * 12) {
        f.ai.next = rand(reactMin, reactMax);
        c.down = true;
        c.hpunch = true; // Gancho / Uppercut anti-aéreo
        return c;
      }
    }

    // 7. Castigo inmediato (Whiff / Recovery / Taunt Punish)
    if ((oppInRecovery || opp.state === "taunt") && adx < 215 && f.ai.next <= reactMax * 0.5) {
      if (Math.random() < punishRate) {
        f.ai.next = rand(reactMin, reactMax);
        if (f.power >= COST_ULTRA && Math.random() < 0.72) c.ultraKey = true;
        else if (f.power >= COST_SUPER && Math.random() < 0.58) c.special = true;
        else if (adx < 155) c.punch = true; // Inicia combo rápido
        else if (f.dashMoveCd <= 0 && Math.random() < dashRate) c.dash = true;
        else c.hpunch = true;
        return c;
      }
    }

    // 8. Footsies / micro-retroceso táctico en niveles medios/altos
    if (f.ai.backT > 0 && adx < 260) {
      if (dir > 0) c.left = true;
      else c.right = true;
      return c;
    }

    // 9. Combate a media y larga distancia
    if (adx > 175) {
      if (dir > 0) c.right = true;
      else c.left = true;

      // Dash Especial sorpresivo a media distancia (cooldown 3.5s)
      if (adx < 390 && f.dashMoveCd <= 0 && Math.random() < dt * 1.15 * dashRate) {
        c.dash = true;
        return c;
      }
      // Salto ofensivo (jump-in overhead)
      if (adx > 185 && adx < 330 && Math.random() < dt * 1.1 * d.jumpIn) {
        c.up = true;
        return c;
      }
      // Proyectil Especial a distancia — requiere estrictamente 1 barra (COST_SPECIAL = 100)
      if (adx > 310 && f.power >= COST_SPECIAL && f.shotCd <= 0 && Math.random() < dt * 1.35 * aggMult) {
        c.powerKey = true;
        return c;
      }
      // Asistencia en rango medio/largo
      if (canAssist(f) && Math.random() < dt * (isBossAI ? 1.5 : 0.95) * aggMult) {
        c.assist = true;
      }
    } else {
      // 10. Combate cuerpo a cuerpo (presión, mixups, agarres, combos, súper/ultra)
      f.ai.next -= dt;
      if (f.ai.next <= 0) {
        f.ai.next = rand(reactMin, reactMax);

        // Si el jugador está bloqueando de cerca -> romper guardia con Agarre o Barrida baja
        if (opp.state === "block" && adx < 140 && Math.random() < mixupRate) {
          if (adx < 125 && Math.random() < 0.58) {
            if (dir > 0) c.left = true;
            else c.right = true;
            c.punch = true; // Agarre (imbloqueable)
          } else {
            c.down = true;
            c.hkick = true; // Barrida baja
          }
          return c;
        }

        // Ultra (estrictamente 3 barras = 300 poder)
        if (f.power >= COST_ULTRA && Math.random() < 0.48 * aggMult) {
          c.ultraKey = true;
          return c;
        }
        // Súper (estrictamente 2 barras = 200 poder)
        if (f.power >= COST_SUPER && Math.random() < 0.36 * aggMult) {
          c.special = true;
          return c;
        }
        // Asistencia en presión cercana
        if (canAssist(f) && Math.random() < 0.22 * aggMult) {
          c.assist = true;
          return c;
        }

        // Mezcla de ataques: bajos, agarres, starters de combo, golpes fuertes y footsies
        const r = Math.random();
        if (adx < 122 && r < 0.16 * mixupRate) {
          if (dir > 0) c.left = true;
          else c.right = true;
          c.punch = true; // Agarre sorpresivo
        } else if (r < 0.34 * mixupRate) {
          c.down = true;
          if (Math.random() < 0.48) c.punch = true; // lowPunch (inicia cadena baja)
          else if (Math.random() < 0.72) c.kick = true; // lowKick
          else c.hkick = true; // sweep
        } else if (r < 0.58) {
          c.punch = true; // jab (rápido, inicia chain combo)
        } else if (r < 0.76) {
          c.kick = true; // kick (inicia chain combo)
        } else if (r < 0.9) {
          c.hpunch = true; // strong
        } else {
          c.hkick = true; // hkick
        }
      } else if (Math.random() < dt * 1.2 * d.footsies && adx < 115) {
        f.ai.backT = rand(0.12, 0.24);
      }
    }
    return c;
  }

  /* ---------------- HUD, Plataformas y IA del Modo FREE FOR ALL (ESTILO SMASH) ---------------- */
  function drawSmashPlatforms() {
    // Plataforma principal flotante estilo Battlefield (abismo a los costados < -100 y > 1380)
    const st = STAGES[game.stageIdx] || STAGES[0];
    const stageW = SMASH_STAGE_R - SMASH_STAGE_L;
    ctx.save();

    // Estructura inferior de la isla/plataforma suspendida sobre el abismo
    ctx.fillStyle = "#171130";
    ctx.beginPath();
    ctx.moveTo(SMASH_STAGE_L, GROUND + 14);
    ctx.lineTo(SMASH_STAGE_R, GROUND + 14);
    ctx.lineTo(SMASH_STAGE_R - 70, GROUND + 64);
    ctx.lineTo(SMASH_STAGE_L + 70, GROUND + 64);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#2e2458";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Superficie asfaltada de combate
    ctx.fillStyle = st.ground || "#353842";
    ctx.fillRect(SMASH_STAGE_L, GROUND, stageW, 18);
    ctx.fillStyle = st.line || "#ffffff";
    for (let x = SMASH_STAGE_L + 40; x < SMASH_STAGE_R - 60; x += 120) {
      ctx.fillRect(x, GROUND + 7, 64, 4);
    }

    // Borde superior luminoso y topes dorados en los precipicios
    ctx.strokeStyle = "#3ff0ff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(SMASH_STAGE_L, GROUND);
    ctx.lineTo(SMASH_STAGE_R, GROUND);
    ctx.stroke();
    ctx.fillStyle = "#ffd23b";
    ctx.fillRect(SMASH_STAGE_L - 7, GROUND - 8, 14, 22);
    ctx.fillRect(SMASH_STAGE_R - 7, GROUND - 8, 14, 22);

    // 3 plataformas flotantes estilo Battlefield
    for (const p of SMASH_PLATFORMS) {
      const py = GROUND - p.y;
      const pw = p.x2 - p.x1;
      ctx.fillStyle = "#171130";
      ctx.fillRect(p.x1, py, pw, 16);
      ctx.fillStyle = "#3ff0ff";
      ctx.fillRect(p.x1, py, pw, 5);
      ctx.strokeStyle = "#ffd23b";
      ctx.lineWidth = 3;
      ctx.strokeRect(p.x1, py, pw, 16);
    }
    ctx.restore();
  }

  function drawSmashHUD(fighters, timer) {
    // Reloj superior central
    ctx.fillStyle = "#1d1430";
    ctx.fillRect(W / 2 - 48, 12, 96, 56);
    ctx.strokeStyle = "#ffd23b";
    ctx.lineWidth = 3;
    ctx.strokeRect(W / 2 - 48, 12, 96, 56);
    const tNum = Math.max(0, Math.ceil(timer));
    richText(String(tNum).padStart(2, "0"), W / 2, 42, 38, { color: tNum <= 10 ? "#ff3b3b" : "#ffe14a" });
    const dCfg = DIFF[diffIdx] || DIFF[1];
    pixelText(`FREE FOR ALL · CPU ${DIFF_SHORT_NAMES[diffIdx] || "NORMAL"}`, W / 2, 82, 10, dCfg.col);

    // 4 Tarjetas Smash en la parte inferior
    const n = fighters.length;
    const cw = 278,
      ch = 96,
      gap = 18;
    const totalW = n * cw + (n - 1) * gap;
    const x0 = (W - totalW) / 2;
    const cy = H - ch - 26;

    for (let i = 0; i < n; i++) {
      const f = fighters[i];
      const cx = x0 + i * (cw + gap);
      const col = SMASH_COLORS[i % SMASH_COLORS.length];
      ctx.save();
      ctx.fillStyle = f.eliminated ? "rgba(18,12,28,0.65)" : "rgba(22,15,44,0.92)";
      ctx.fillRect(cx, cy, cw, ch);
      ctx.strokeStyle = f.eliminated ? "#4b4464" : col;
      ctx.lineWidth = 4;
      ctx.strokeRect(cx, cy, cw, ch);

      portrait(f.def, cx + 8, cy + 8, 66, 66, false, f.skin, f.frozonoT > 0 ? "luisluis_frozono" : null);
      if (f.frozonoT > 0) {
        ctx.fillStyle = "#3ff0ff";
        ctx.fillRect(cx + 8, cy - 16, cw - 16, 14);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.strokeRect(cx + 8, cy - 16, cw - 16, 14);
        pixelText(`FROZONO x1.3 · ${f.frozonoT.toFixed(1)}s`, cx + cw / 2, cy - 8, 8, "#0c1b33", "center");
      }
      pixelText(`${SMASH_TAGS[i]} · ${f.def.short}`, cx + 84, cy + 20, 9, col, "left");

      // Stocks (vidas)
      for (let s = 0; s < 3; s++) {
        drawHeart(cx + 94 + s * 22, cy + 42, 8, s < (f.stocks || 0));
      }
      pixelText(`KO:${f.smashKOs || 0}`, cx + 172, cy + 44, 9, "#ffe14a", "left");

      // Porcentaje gigante estilo Smash
      const pct = f.smashPct || 0;
      const pctCol = pct >= 120 ? "#ff2a2a" : pct >= 75 ? "#ff8c2a" : pct >= 35 ? "#ffd23b" : "#ffffff";
      richText(f.eliminated ? "OUT" : `${pct}%`, cx + cw - 14, cy + 68, 34, { color: pctCol, align: "right" });

      // Barra de poder debajo
      ctx.fillStyle = "#120c22";
      ctx.fillRect(cx + 8, cy + ch - 13, cw - 16, 7);
      ctx.fillStyle = f.power >= 300 ? "#3ff0ff" : f.power >= 200 ? "#ffae1f" : "#26b8ff";
      ctx.fillRect(cx + 8, cy + ch - 13, (cw - 16) * clamp(f.power / MAX_POWER, 0, 1), 7);
      ctx.restore();
    }
  }

  function aiControlSmash(f, opps, dt) {
    const c = {};
    if (game.phase !== "fight" || !opps.length) return c;
    const d = DIFF[diffIdx] || DIFF[1];

    // Prioridad 1: Recuperación si está fuera del borde o cayendo al vacío
    if (f.x < SMASH_STAGE_L + 15 || f.x > SMASH_STAGE_R - 15 || f.y < -10) {
      if (f.x < W / 2) c.right = true;
      else c.left = true;
      if (f.vy < 120 && (f.airJumps > 0 || !f.airborne)) c.up = true;
      return c;
    }

    // Buscar al oponente vivo más cercano (en Difícil/Pesadilla prioriza rematar a quien tiene % alto cerca)
    let nearest = opps[0];
    let bestScore = 1e9;
    for (const o of opps) {
      const dist = Math.hypot(o.x - f.x, o.y - f.y);
      const pctBonus = diffIdx >= 2 ? (o.smashPct || 0) * 1.4 : 0;
      const score = dist - pctBonus;
      if (score < bestScore) {
        bestScore = score;
        nearest = o;
      }
    }
    const dx = nearest.x - f.x;
    const dy = nearest.y - f.y;
    const adx = Math.abs(dx);
    const dir = dx >= 0 ? 1 : -1;

    // Chain combos en Smash
    if (f.state === "attack") {
      const chainCtl = aiChainFollowUp(f, d.combo, d.agg);
      if (chainCtl) return chainCtl;
      return c;
    } else {
      f.ai.chainAttempted = false;
    }

    // Bloqueo reactivo en tierra
    const oppThreat = (nearest.state === "attack" || nearest.state === "dashAtk") && adx < 210 && Math.abs(dy) < 110;
    if (oppThreat && !f.airborne) {
      if (!f.ai.threatSeen) {
        f.ai.threatSeen = true;
        if (simRand01() < d.block * 0.85) {
          f.ai.blockT = 0.24;
          f.ai.blockLow = !!(nearest.mv && nearest.mv.h === "low" && simRand01() < d.lowBlock);
        }
      }
    } else {
      f.ai.threatSeen = false;
    }
    if (f.ai.blockT > 0 && !f.airborne) {
      f.ai.blockT -= dt;
      if (dir > 0) c.left = true;
      else c.right = true;
      if (f.ai.blockLow) c.down = true;
      return c;
    }

    // Ataque aéreo si está en el aire cerca del rival
    if (f.airborne) {
      if (dir > 0) c.right = true;
      else c.left = true;
      if (adx < 155 && Math.abs(dy) < 110 && simRand01() < dt * 8 * d.agg) {
        if ((nearest.smashPct || 0) >= 65 && simRand01() < 0.65) c.hpunch = true;
        else c.kick = true;
      }
      return c;
    }

    if (dy > 85 && !f.airborne && simRand01() < dt * (2.5 + d.agg * 1.4)) c.up = true;
    else if (dy < -95 && f.y > 0 && !f.airborne && simRand01() < dt * (2.2 + d.agg * 1.2)) c.down = true;

    if (adx > 165) {
      if (dir > 0) c.right = true;
      else c.left = true;
      if (adx < 370 && f.dashMoveCd <= 0 && Math.abs(dy) < 80 && simRand01() < dt * 1.05 * d.dash) {
        c.dash = true;
        return c;
      }
      if (adx > 310 && f.power >= COST_SPECIAL && f.shotCd <= 0 && simRand01() < dt * 1.15 * d.agg) c.powerKey = true;
      if (canAssist(f) && simRand01() < dt * 0.7 * d.agg) c.assist = true;
    } else {
      f.ai.next -= dt;
      if (f.ai.next <= 0) {
        f.ai.next = simRand(d.react[0], d.react[1]);
        if (f.power >= COST_ULTRA && simRand01() < 0.46 * d.agg) c.ultraKey = true;
        else if (f.power >= COST_SUPER && simRand01() < 0.34 * d.agg) c.special = true;
        else if ((nearest.smashPct || 0) >= 85 && simRand01() < 0.55 * d.agg) {
          // Buscar KO fuerte (strong / hkick / uppercut) cuando el rival tiene % alto
          const r = simRand01();
          if (r < 0.4) c.hpunch = true;
          else if (r < 0.75) c.hkick = true;
          else {
            c.down = true;
            c.hpunch = true;
          }
        } else {
          const r = simRand01();
          if (r < 0.3) c.punch = true;
          else if (r < 0.56) c.kick = true;
          else if (r < 0.82) c.hpunch = true;
          else c.hkick = true;
        }
      }
    }
    return c;
  }

  function checkSmashBlast(f) {
    if (!isSmashMode() || f.eliminated) return;
    if (f.x < -340 || f.x > W + 340 || f.y < -310 || f.y > 760) {
      SFX.boom();
      SFX.ko();
      shake(0.45, 16);
      flash = 0.32;
      const bx = clamp(f.x, SMASH_STAGE_L - 120, SMASH_STAGE_R + 120);
      const by = clamp(GROUND - f.y, 60, H - 60);
      burst(bx, by, 28, ["#ffd23b", "#ff3b4e", "#3ff0ff", "#ffffff"], { vx: [-420, 420], vy: [-420, 200], size: [7, 16], life: 0.75 });
      popText(bx, clamp(by - 40, 120, 520), "¡¡PA' LA CASA!!", { size: 46, color: "#ff3b4e", life: 1.0 });

      if (f.lastAttacker && f.lastAttacker !== f) {
        f.lastAttacker.smashKOs = (f.lastAttacker.smashKOs || 0) + 1;
      }
      f.stocks = Math.max(0, (f.stocks || 0) - 1);
      if (f.stocks <= 0) {
        f.eliminated = true;
        f.gone = true;
        f.setState("ko");
        popText(W / 2, 220, `¡${f.def.short} ELIMINADO!`, { size: 48, color: "#ff2a2a", life: 1.2 });
      } else {
        f.x = W / 2 + simRand(-110, 110);
        f.y = 390;
        f.vx = 0;
        f.vy = 0;
        f.smashPct = 0;
        f.inv = 2.0;
        f.airJumps = 1;
        f.lastAttacker = null;
        f.setState("jump");
      }

      const alive = game.fighters.filter((x) => !x.eliminated);
      if (alive.length <= 1) {
        game.phase = "ko";
        game.phaseT = 0;
        game.winner = alive[0] || f;
        announce("ann_ko");
      }
    }
  }

  /* ---------------- Estado Global del Juego y Escenas (100% estilo ConchetuFight) ---------------- */
  const MODES = {
    0: "HISTORIA ARCADE",
    1: "VERSUS 2 JUGADORES",
    2: "VERSUS CPU",
    5: "ENTRENAMIENTO",
    6: "FREE FOR ALL (SMASH)",
    7: "VERSUS ONLINE (1v1)",
    8: "FREE FOR ALL ONLINE (SMASH)",
  };
  const MENU_ITEMS = [
    { label: "HISTORIA ARCADE", mode: 0 },
    { label: "VERSUS 2 JUGADORES", mode: 1 },
    { label: "🌐 JUGAR ONLINE (1v1 / SMASH FFA)", mode: 7, online: true },
    { label: "VERSUS CPU", mode: 2 },
    { label: "ENTRENAMIENTO", mode: 5 },
    { label: "FREE FOR ALL (SMASH)", mode: 6 },
    { label: "🏎️ NIMBUS KART (MODO 7)", kart: true },
    { label: "🔒 NIMBUS SPORTS (PRÓXIMAMENTE)", locked: true },
    { label: "CONTROLES Y TECLADO", scene: "controls" },
    { label: "MANDOS GAMEPAD", scene: "pad" },
    { label: "SECRETOS Y LOGROS", scene: "secrets" },
    { label: "CRÉDITOS", scene: "credits" },
  ];

  const game = {
    scene: "title",
    t: 0,
    time: 0,
    mode: 0,
    menuIdx: 0,
    selP1: 0,
    selP2: 1,
    selCursorP1: 0,
    selCursorP2: 1,
    selHoverIdx: -1,
    skinP1: 0,
    skinP2: 0,
    assistP1: 0,
    assistP2: 1,
    selStep: 0,
    p1Ready: false,
    p2Ready: false,
    ffaSel: [0, 1, 2, 3],
    ffaSkin: [0, 0, 0, 0],
    ffaReady: [false, false, false, false],
    ffaRematch: [false, false, false, false],
    stageIdx: 0,
    ladder: [],
    ladderPos: 0,
    storyRenewalsLeft: 5,
    storyRenewalsUsed: 0,
    renewChoice: 0,
    round: 1,
    timer: ROUND_TIME,
    phase: "intro",
    phaseT: 0,
    p1: null,
    p2: null,
    fighters: [],
    smashContenders: [],
    activeFighters() {
      return isSmashMode() ? this.fighters.filter((f) => !f.eliminated) : [this.p1, this.p2].filter(Boolean);
    },
    winner: null,
    paused: false,
    pauseIdx: 0,
    movesChar: 0,
    movesReturn: "fight",
    ctrlTab: 0,
    ctrlIdx: 0,
    rebinding: false,
    bonus: null,
    quake: null,
    ticker: null,
    comboFx: null,
    superFx: null,
    superDark: null,
    finish: null,
    humil: null,
    onKO(loser, winner, big = false) {
      if (this.phase === "ko") return;
      this.phase = "ko";
      this.phaseT = 0;
      this.winner = winner;
      this.superDark = null;
      this.finish = null;
      if (winner) winner.wins++;
      setSlowmo(0.28, 450);
      SFX.ko();
      shake(0.5, 18);
      if (loser) {
        VoiceDirector.interruptSpeaker(loser, winner);
        sayLine(loser, "ko", 2.1, { prio: VOICE_PRIO.CRITICAL, forceInterrupt: true });
      }
      if (winner && winner.def?.voiceLines?.win) {
        setTimeout(() => {
          if (game.scene === "fight" && game.phase === "ko") {
            sayLine(winner, "win", 2.4, { prio: VOICE_PRIO.CLIMAX });
          }
        }, 1250);
      }
      announce("ann_ko");
    },
  };

  function setScene(s) {
    const prev = game.scene;
    game.scene = s;
    game.t = 0;
    if (s === "select") {
      const maxIdx = Math.max(0, ROSTER.length - 1);
      const safeIdx = (v, fb) => {
        const i = Number.isInteger(v) && v >= 0 && v <= maxIdx ? v : fb;
        return isCharLocked(ROSTER[i]) ? 0 : i;
      };
      game.selP1 = safeIdx(game.selP1, 0);
      game.selP2 = safeIdx(game.selP2, Math.min(1, maxIdx));
      game.selStep = 0;
      game.p1Ready = false;
      game.p2Ready = false;
      game.selCursorP1 = game.selP1;
      game.selCursorP2 = game.selP2;
      game.selHoverIdx = -1;
    }
    if (s === "menu" || s === "title") {
      setSlowmo(1);
      hitStop = 0;
      flash = 0;
      shakeT = 0;
      shakeAmp = 0;
      game.paused = false;
      if (NET && NET.status !== "idle") NET.disconnect(false);
      if (s === "menu" && (prev === "fight" || prev === "result")) clearSpeech();
    }
    if (s === "onlineLobby") {
      game.mode = NET && NET.isFfa() ? 8 : 7;
      game.paused = false;
      game.onlinePausedBy = null;
    }
    if (prev === "credits" && s !== "credits") {
      stopCreditsAudio();
    }
    if (s === "credits") {
      clearSpeech();
      setMusic(null);
      resetCreditsState();
      startCreditsAudio();
    }
    if (prev === "controls" && s !== "controls") {
      clearControlsState();
    }
    if (s === "controls") {
      resetControlsState();
    }
    if (s === "result") {
      game.renewChoice = 0;
      game.onlineRematchLocal = false;
      game.onlineRematchRemote = false;
      game.ffaRematch = [false, false, false, false];
    }
    if (s === "title") {
      startMusic("title");
    } else if (s === "menu" || s === "onlineLobby" || s === "select" || s === "stage" || s === "ladder" || s === "controls" || s === "pad" || s === "secrets") {
      startMusic("menu");
    }
    if (typeof window.NIMBUS_SYNC_ONLINE_UI === "function") {
      window.NIMBUS_SYNC_ONLINE_UI(s);
    }
  }

  function buildSmashContenders(p1Key) {
    const preferred = ["javi", "nekevera", "benja", "ignacioflores", "luisluis", ...ROSTER];
    const unique = [];
    for (const k of preferred) {
      if (k !== p1Key && CHARS[k] && !unique.includes(k)) unique.push(k);
      if (unique.length >= 3) break;
    }
    return unique;
  }

  function startMatch() {
    clearSpeech();
    const k1 = ROSTER[game.selP1] || "luisluis";
    const k2 = game.mode === 0 ? game.ladder[game.ladderPos] || "benja" : ROSTER[game.selP2] || "benja";
    const def1 = CHARS[k1] || CHARS.luisluis;
    const def2 = CHARS[k2] || CHARS.benja;
    game.isBossStage = !isSmashMode() && ((game.mode === 0 && k2 === BOSS) || k2 === BOSS);
    if (game.mode === 0 && k2 === BOSS) unlockBoss();

    if (isSmashMode()) {
      if (isOnlineFfa()) {
        const humans = NET.getHumanSlots();
        const ffaIdx = game.ffaSel && game.ffaSel.length === 4 ? game.ffaSel : [0, 1, 2, 3];
        const ffaSk = game.ffaSkin && game.ffaSkin.length === 4 ? game.ffaSkin : [0, 0, 0, 0];
        game.fighters = [];
        for (let slot = 0; slot < 4; slot++) {
          const ck = ROSTER[ffaIdx[slot]] || ROSTER[slot % ROSTER.length] || "luisluis";
          const isCpu = !humans.includes(slot);
          const f = new Fighter(CHARS[ck] || CHARS.luisluis, slot, isCpu);
          f.skin = ffaSk[slot] || 0;
          f.assistKey = ck;
          game.fighters.push(f);
        }
        game.p1 = game.fighters[0];
        game.p2 = game.fighters[1];
      } else {
        const contenders = game.smashContenders && game.smashContenders.length === 3 ? game.smashContenders : buildSmashContenders(k1);
        game.smashContenders = contenders;
        game.p1 = new Fighter(def1, 0, false);
        game.p1.skin = game.skinP1;
        game.p1.assistKey = k1;
        game.fighters = [game.p1];
        contenders.forEach((ck, idx) => {
          const f = new Fighter(CHARS[ck] || CHARS.benja, idx + 1, true);
          f.assistKey = ck;
          game.fighters.push(f);
        });
        game.p2 = game.fighters[1];
      }
    } else {
      game.p1 = new Fighter(def1, 0, false);
      game.p2 = new Fighter(def2, 1, game.mode !== 1 && game.mode !== 7);
      game.p1.skin = game.skinP1;
      game.p2.skin = game.skinP2;
      game.p1.assistKey = ROSTER[game.assistP1] || "luisluis";
      game.p2.assistKey = ROSTER[(game.selP2 + 1) % ROSTER.length] || "ignacioflores";
      game.fighters = [game.p1, game.p2];
    }

    netAcc = 0;
    game.onlinePausedBy = null;
    game.onlineRematchLocal = false;
    game.onlineRematchRemote = false;
    game.round = 1;
    startRound();
    setScene("fight");
    const fightStage = STAGES[game.stageIdx] || STAGES[0];
    const stageTrack = fightStage && BGM_TRACKS["stage_" + fightStage.key] ? "stage_" + fightStage.key : (k2 === BOSS && !isSmashMode() ? "boss" : "fight");
    startMusic(stageTrack);
  }

  function startRound() {
    setSlowmo(1);
    hitStop = 0;
    flash = 0;
    shakeT = 0;
    shakeAmp = 0;
    game.paused = false;
    game.timer = game.mode === 5 ? 99 : ROUND_TIME;
    game.phase = "intro";
    game.phaseT = 0;
    game.firstHit = false;
    game.finish = null;
    game.humil = null;
    game.superFx = null;
    game.superDark = null;
    game.courtActive = false;
    game.courtT = 0;
    game.courtFlash = 0;
    game.bloodSplatters = [];
    game.floorBlood = [];
    game.puxCars = [];
    game.smokeFogT = 0;
    game.greenSmokeFogT = 0;
    game.condonRainT = 0;
    game.condonDrops = [];
    game.condonRainOwner = null;
    game.condonHitCd = 0;
    game.bossHazardCd = 3.2;
    game.bossStrikes = [];
    projectiles = [];
    assists = [];
    bubbles = [];
    texts = [];
    sparks = [];
    camReset();
    clearSpeech();
    for (const f of game.fighters) f.reset(game.round > 1);
    assignMatchVoices(game.fighters);
    if (game.mode === 5) {
      game.p1.power = MAX_POWER;
      game.practice = { hits: 0, dmg: 0 };
    }
    if (game.round === 1) {
      game.introSeq = {
        stage: "present",
        order: game.fighters.slice(),
        step: 0,
        stepT: 0,
        spoken: false,
        cdNum: 3,
        cdT: 0,
        cdSpoken: 0,
      };
      // Empezar la cámara ya enfocando hacia el primer luchador (Local)
      if (game.fighters[0]) {
        const f0 = game.fighters[0];
        cam.focus = { x: f0.x, y: isSmashMode() ? (f0.y || 0) * 0.9 : 0, z: isSmashMode() ? 1.04 : 1.32, t: 0.3 };
      }
    } else {
      game.introSeq = {
        stage: "countdown",
        order: [],
        step: 0,
        stepT: 0,
        spoken: true,
        cdNum: 3,
        cdT: 0,
        cdSpoken: 0,
      };
      announce(game.round === 2 ? "ann_r2" : "ann_rf");
    }
  }

  /* ---------------- Escena 1: TÍTULO ARCADE (con los 3 Nuevos Personajes 8-Bit Chilenos) ---------------- */
  function sceneTitle(dt) {
    const bg = STAGE_BGS[0]?.canvas;
    if (isDrawable(bg)) ctx.drawImage(bg, 0, 0);
    else {
      ctx.fillStyle = "#120c26";
      ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = "rgba(12, 8, 28, 0.56)";
    ctx.fillRect(0, 0, W, H);

    // Rayos de sol arcade girando
    ctx.save();
    ctx.translate(W / 2, 235);
    ctx.rotate(game.t * 0.25);
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16);
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,210,59,0.14)" : "rgba(63,240,255,0.08)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(900, -90);
      ctx.lineTo(900, 90);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const drawTitleSpr = (key, cx, bottomY, targetH, flipX = false) => {
      const spr = IMG[CHARS[key]?.frames?.idle?.[0]];
      if (!isDrawable(spr)) return;
      const sw = spr.naturalWidth || spr.width;
      const sh = spr.naturalHeight || spr.height;
      const dw = (targetH * sw) / sh;
      ctx.save();
      ctx.translate(cx, bottomY);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(spr, -dw / 2, -targetH, dw, targetH);
      ctx.restore();
    };

    // Plano profundo (casi oculto asomándose por detrás del edificio izquierdo): Jefe Final Simone de París
    const simSpr = IMG[CHARS.simone?.frames?.idle?.[0]];
    if (isDrawable(simSpr)) {
      const roofY = 251;
      const sH = 205;
      const sw = simSpr.naturalWidth || simSpr.width;
      const sh = simSpr.naturalHeight || simSpr.height;
      const sW = (sH * sw) / sh;
      const sx = 182;
      const peek = Math.sin(game.t * 1.6) * 5;
      const sy = roofY + sH * 0.44 + peek;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, roofY);
      ctx.clip();
      const simGlow = ctx.createRadialGradient(sx, roofY - 45, 8, sx, roofY - 45, sH * 0.65);
      simGlow.addColorStop(0, "rgba(170, 20, 45, 0.2)");
      simGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = simGlow;
      ctx.fillRect(sx - sH, roofY - sH, sH * 2, sH);
      ctx.globalAlpha = 0.68;
      ctx.filter = "brightness(0.55) contrast(1.12) saturate(0.55)";
      ctx.drawImage(simSpr, sx - sW / 2, sy - sH, sW, sH);
      ctx.filter = "none";
      ctx.restore();
    }

    // Showcase frontal de los luchadores pixel-art (El Rodri es el más alto)
    const bob = Math.sin(game.t * 3.5) * 4;
    drawTitleSpr("luisluis", 75, H - 52 + bob, 315, false);
    drawTitleSpr("nekevera", 168, H - 46 - bob, 295, false);
    drawTitleSpr("paputo", 262, H - 46 + bob, 295, false);
    drawTitleSpr("rodri", 358, H - 46 - bob, 355, false);
    drawTitleSpr("pux", 460, H - 46 + bob, 295, false);
    drawTitleSpr("paranoia", 795, H - 46 + bob, 295, true);
    drawTitleSpr("inker69", 895, H - 46 - bob, 295, true);
    drawTitleSpr("javi", 990, H - 46 + bob, 295, true);
    drawTitleSpr("benja", 1090, H - 52 - bob, 295, true);
    drawTitleSpr("ignacioflores", 1200, H - 46 + bob, 305, true);

    // Logo principal estilo ConchetuFight
    const bounce = Math.sin(game.t * 4) * 6;
    richText("NIMBUS FIGHT", W / 2, 175 + bounce, 108, {
      color: "#ffd23b",
      stroke: "#1d1430",
      lw: 18,
      italic: true,
    });
    richText("EDICIÓN CHILENA · LA MOCHA DE LOS CABROS", W / 2, 265, 34, {
      color: "#3ff0ff",
      stroke: "#1d1430",
      lw: 8,
    });

    if (Math.floor(game.t * 2.2) % 2 === 0) {
      richText("PULSA [ENTER] O [ESPACIO] PA' METER FICHA", W / 2, 465, 32, {
        color: "#ffffff",
        stroke: "#e8384f",
        lw: 8,
      });
    }

    pixelText("TECLAS: WASD/FLECHAS + F,V,G,B,R,E (O GENERADOR: U,I,J,K,O,L,ESPACIO)", W / 2, 565, 11, "#ffe14a");
    pixelText("VERSIÓN 3.5 · LUIS LUIS #49, BENJA, IGNACIO, NEKE VERA, JAVI, PAPUTO, RODRI, INKER.69, PUX & RODRIGO PARANOIA", W / 2, H - 28, 9, "#9fe3ff");

    if (uiConfirm() || anyAction(0) || anyAction(1) || mouse.clicked) {
      SFX.coin();
      announce("ann_title");
      setScene("menu");
    }
  }

  /* ---------------- Escena 2: MENÚ PRINCIPAL ---------------- */
  const DIFF_SHORT_NAMES = ["FÁCIL", "NORMAL", "DIFÍCIL", "PESADILLA"];

  function sceneMenu(dt) {
    const mBg = STAGE_BGS[1]?.canvas || STAGE_BGS[0]?.canvas;
    if (isDrawable(mBg)) ctx.drawImage(mBg, 0, 0);
    ctx.fillStyle = "rgba(14, 10, 34, 0.78)";
    ctx.fillRect(0, 0, W, H);

    richText("MODO DE JUEGO", W / 2, 46, 50, { color: "#ffd23b" });

    // Selector amigable de dificultad CPU (clickeable, ←/→, A/D, TAB o LB/RB)
    const barW = 640;
    const barX = W / 2 - barW / 2;
    const barY = 82;
    const pillGap = 10;
    const pillW = (barW - pillGap * 3) / 4;
    const pillH = 30;

    if (uiLeft()) {
      diffIdx = (diffIdx + DIFF.length - 1) % DIFF.length;
      SFX.move();
    }
    if (uiRight() || jp("Tab")) {
      diffIdx = (diffIdx + 1) % DIFF.length;
      SFX.move();
    }

    for (let i = 0; i < DIFF.length; i++) {
      const px = barX + i * (pillW + pillGap);
      const active = i === diffIdx;
      const hover = mouseIn(px, barY, pillW, pillH);
      ctx.save();
      ctlRoundRect(px, barY, pillW, pillH, 8);
      ctx.fillStyle = active ? DIFF[i].col : hover ? "rgba(52, 38, 96, 0.95)" : "rgba(24, 18, 52, 0.9)";
      ctx.fill();
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.strokeStyle = active ? "#ffffff" : DIFF[i].col;
      ctx.stroke();
      ctx.restore();
      pixelText(DIFF_SHORT_NAMES[i], px + pillW / 2, barY + pillH / 2 + 1, 10, active ? "#120c24" : DIFF[i].col, "center", null);
      if (mouse.clicked && hover) {
        if (diffIdx !== i) {
          diffIdx = i;
          SFX.select();
        }
      }
    }

    pixelText(
      `DIFICULTAD CPU (← → / TAB): ${DIFF[diffIdx].name}`,
      W / 2,
      barY + pillH + 16,
      10,
      DIFF[diffIdx].col
    );

    if (uiUp()) {
      game.menuIdx = (game.menuIdx + MENU_ITEMS.length - 1) % MENU_ITEMS.length;
      SFX.move();
    }
    if (uiDown()) {
      game.menuIdx = (game.menuIdx + 1) % MENU_ITEMS.length;
      SFX.move();
    }

    const startY = 166,
      rowH = 44;
    for (let i = 0; i < MENU_ITEMS.length; i++) {
      const item = MENU_ITEMS[i];
      const y = startY + i * rowH;
      const sel = i === game.menuIdx;
      const isSmash = item.mode === 6;
      const isOnlineItem = !!item.online;
      const isLocked = !!item.locked;
      const bx = W / 2 - 290,
        bw = 580,
        bh = 36;
      if (mouseIn(bx, y - bh / 2, bw, bh) && mouse.moved) {
        game.menuIdx = i;
      }
      ctx.fillStyle = isLocked
        ? sel ? "rgba(44, 38, 66, 0.9)" : "rgba(22, 18, 38, 0.78)"
        : sel ? "#e8384f" : isOnlineItem ? "rgba(12, 62, 56, 0.94)" : isSmash ? "rgba(42, 24, 82, 0.92)" : "rgba(28, 20, 56, 0.88)";
      ctx.strokeStyle = isLocked
        ? sel ? "#9c94b8" : "#3a3454"
        : sel ? "#ffd23b" : isOnlineItem ? "#3bff7a" : isSmash ? "#3ff0ff" : "#3a2d66";
      ctx.lineWidth = sel ? 4 : 2;
      ctx.fillRect(bx, y - bh / 2, bw, bh);
      ctx.strokeRect(bx, y - bh / 2, bw, bh);
      richText(item.label, W / 2, y + 1, sel ? 23 : 20, {
        color: isLocked ? (sel ? "#cfc8e8" : "#7e7699") : sel ? "#ffe14a" : isOnlineItem ? "#59ff9a" : isSmash ? "#3ff0ff" : "#ffffff",
      });
    }

    const footerHint =
      touch.active && MENU_ITEMS[game.menuIdx] && MENU_ITEMS[game.menuIdx].mode === 1 && !hasConnectedGamepad()
        ? "⚠️ VERSUS 2P LOCAL EN MÓVIL REQUIERE MANDO BLUETOOTH O TECLADO PARA J2"
        : "↑ ↓ O MOUSE: ELEGIR  ·  ← → / TAB: DIFICULTAD CPU  ·  ENTER / A: ENTRAR";
    pixelText(footerHint, W / 2, H - 22, 10, touch.active && MENU_ITEMS[game.menuIdx] && MENU_ITEMS[game.menuIdx].mode === 1 && !hasConnectedGamepad() ? "#ffd23b" : "#9fe3ff");

    if (drawSimonSecretOverlay(dt)) return;

    const pressedFForSecret = !bossUnlocked && jp("KeyF");
    if (pressedFForSecret) {
      triggerSimonFrenchPress();
      return;
    }

    const menuConfirm = anyPressed("enter", " ", "u") || (bossUnlocked && anyPressed("f"));
    if (menuConfirm || (mouse.clicked && mouseIn(W / 2 - 290, startY - 22, 580, MENU_ITEMS.length * rowH))) {
      const item = MENU_ITEMS[game.menuIdx] || MENU_ITEMS[0];
      if (item.locked) {
        SFX.back();
      } else if (item.kart) {
        if (window.NIMBUS_KART) {
          SFX.select();
          setScene("kart");
          window.NIMBUS_KART.enter();
        } else SFX.back();
      } else if (item.mode === 7) {
        SFX.select();
        game.mode = 7;
        game.onlineNotice = "";
        setScene("onlineLobby");
      } else if (item.mode !== undefined) {
        SFX.select();
        game.mode = item.mode;
        game.selStep = 0;
        setScene("select");
      } else if (item.scene) {
        SFX.select();
        setScene(item.scene);
      }
    }
    if (uiBack()) {
      SFX.back();
      setScene("title");
    }
  }

  /* ---------------- Escena 2B: LOBBY ONLINE P2P (WebRTC) ---------------- */
  let netAcc = 0;
  let netWaitT = 0;

  function netSendSelectState() {
    if (!isOnlineMode() || !NET.isConnected()) return;
    if (isOnlineFfa()) {
      const s = NET.localSlot;
      NET.send({ t: "sel", slot: s, sel: game.ffaSel[s], skin: game.ffaSkin[s], ready: game.ffaReady[s] });
      return;
    }
    if (NET.isHost()) {
      NET.send({ t: "sel", slot: 0, cur: game.selCursorP1, sel: game.selP1, skin: game.skinP1, ready: game.p1Ready });
    } else {
      NET.send({ t: "sel", slot: 1, cur: game.selCursorP2, sel: game.selP2, skin: game.skinP2, ready: game.p2Ready });
    }
  }

  function netFillFfaCpuSlots() {
    const humans = NET.getHumanSlots();
    const used = new Set(humans.map((s) => game.ffaSel[s]));
    for (let slot = 0; slot < 4; slot++) {
      if (humans.includes(slot)) continue;
      let pickIdx = slot % ROSTER.length;
      for (let i = 0; i < ROSTER.length; i++) {
        if (!used.has(i) && !isCharLocked(ROSTER[i])) {
          pickIdx = i;
          break;
        }
      }
      game.ffaSel[slot] = pickIdx;
      game.ffaSkin[slot] = 0;
      used.add(pickIdx);
    }
  }

  function netHostStartVS() {
    if (!isOnlineMode() || !NET.isHost() || !NET.isConnected()) return;
    const seed = ((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0 || 1337;
    const delay = NET.computeRecommendedDelay();
    const humanSlots = NET.getHumanSlots();
    NET.resetMatch(seed, delay, humanSlots);
    if (isOnlineFfa()) {
      netFillFfaCpuSlots();
      NET.send({
        t: "start_vs",
        stageIdx: game.stageIdx,
        ffaSel: game.ffaSel.slice(),
        ffaSkin: game.ffaSkin.slice(),
        humanSlots,
        seed,
        delay,
      });
    } else {
      NET.send({
        t: "start_vs",
        stageIdx: game.stageIdx,
        selP1: game.selP1,
        selP2: game.selP2,
        skinP1: game.skinP1,
        skinP2: game.skinP2,
        humanSlots,
        seed,
        delay,
      });
    }
    setScene("vs");
  }

  function computeOnlineChecksum() {
    let h = 2166136261 >>> 0;
    const mix = (v) => {
      h ^= (v | 0) & 0xffffffff;
      h = Math.imul(h, 16777619) >>> 0;
    };
    if (isOnlineFfa()) {
      for (const f of game.fighters) {
        if (!f) continue;
        mix(Math.round(f.x * 10));
        mix(Math.round(f.y * 10));
        mix(f.stocks || 0);
        mix(Math.round((f.smashPct || 0) * 10));
        mix(Math.round(f.power * 10));
        mix(f.eliminated ? 1 : 0);
      }
      mix(Math.round(game.timer * 10));
      return h | 0;
    }
    const p1 = game.p1;
    const p2 = game.p2;
    if (!p1 || !p2) return 0;
    mix(Math.round(p1.x * 10));
    mix(Math.round(p1.y * 10));
    mix(Math.round(p1.hp * 10));
    mix(Math.round(p1.power * 10));
    mix(p1.facing);
    mix(Math.round(p2.x * 10));
    mix(Math.round(p2.y * 10));
    mix(Math.round(p2.hp * 10));
    mix(Math.round(p2.power * 10));
    mix(p2.facing);
    mix(Math.round(game.timer * 10));
    return h | 0;
  }

  if (NET) {
    NET.onMessage((msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.t === "connected") {
        game.onlineNotice = "";
        if (msg.roomType === "ffa") {
          game.mode = 8;
          SFX.select();
          if (typeof window.NIMBUS_SYNC_ONLINE_UI === "function") window.NIMBUS_SYNC_ONLINE_UI(game.scene);
        } else {
          game.mode = 7;
          SFX.select();
          setScene("select");
          netSendSelectState();
        }
      } else if (msg.t === "ffa_enter_select") {
        game.mode = 8;
        game.onlineNotice = "";
        const maxR = Math.max(1, ROSTER.length);
        game.ffaSel = [0 % maxR, 1 % maxR, 2 % maxR, 3 % maxR];
        game.ffaSkin = [0, 0, 0, 0];
        game.ffaReady = [false, false, false, false];
        game.selCursorP1 = game.ffaSel[NET.localSlot];
        game.selP1 = game.ffaSel[NET.localSlot];
        game.skinP1 = 0;
        SFX.select();
        setScene("select");
        netSendSelectState();
      } else if (msg.t === "sel" && isOnlineMode()) {
        if (isOnlineFfa()) {
          const s = msg.slot | 0;
          if (s >= 0 && s < 4) {
            game.ffaSel[s] = msg.sel | 0;
            game.ffaSkin[s] = msg.skin || 0;
            game.ffaReady[s] = !!msg.ready;
          }
        } else if (msg.slot === 0) {
          game.selCursorP1 = msg.cur;
          game.selP1 = msg.sel;
          game.skinP1 = msg.skin || 0;
          game.p1Ready = !!msg.ready;
        } else if (msg.slot === 1) {
          game.selCursorP2 = msg.cur;
          game.selP2 = msg.sel;
          game.skinP2 = msg.skin || 0;
          game.p2Ready = !!msg.ready;
        }
      } else if (msg.t === "go_stage" && isOnlineMode()) {
        if (isOnlineFfa() && Array.isArray(msg.ffaSel)) {
          game.ffaSel = msg.ffaSel.slice(0, 4);
          game.ffaSkin = Array.isArray(msg.ffaSkin) ? msg.ffaSkin.slice(0, 4) : [0, 0, 0, 0];
        } else {
          game.selP1 = msg.selP1;
          game.selP2 = msg.selP2;
          game.skinP1 = msg.skinP1 || 0;
          game.skinP2 = msg.skinP2 || 0;
          game.assistP1 = game.selP1;
        }
        SFX.select();
        setScene("stage");
      } else if (msg.t === "stage" && isOnlineMode()) {
        game.stageIdx = Math.max(0, Math.min(STAGES.length - 1, msg.idx | 0));
        SFX.move();
      } else if (msg.t === "start_vs" && isOnlineMode()) {
        game.stageIdx = Math.max(0, Math.min(STAGES.length - 1, msg.stageIdx | 0));
        if (isOnlineFfa() && Array.isArray(msg.ffaSel)) {
          game.ffaSel = msg.ffaSel.slice(0, 4);
          game.ffaSkin = Array.isArray(msg.ffaSkin) ? msg.ffaSkin.slice(0, 4) : [0, 0, 0, 0];
        } else {
          if (typeof msg.selP1 === "number") game.selP1 = msg.selP1;
          if (typeof msg.selP2 === "number") game.selP2 = msg.selP2;
          if (typeof msg.skinP1 === "number") game.skinP1 = msg.skinP1;
          if (typeof msg.skinP2 === "number") game.skinP2 = msg.skinP2;
        }
        NET.resetMatch(msg.seed, msg.delay, msg.humanSlots);
        SFX.select();
        setScene("vs");
      } else if (msg.t === "start_fight" && isOnlineMode()) {
        NET.resetMatch(msg.seed, msg.delay, msg.humanSlots);
        startMatch();
      } else if (msg.t === "pause" && isOnlineMode()) {
        game.paused = !!msg.paused;
        game.onlinePausedBy = msg.paused ? (msg.by ?? 0) : null;
        netAcc = 0;
        NET.waitingRemote = false;
        SFX.select();
      } else if (msg.t === "rematch" && isOnlineMode()) {
        if (isOnlineFfa()) {
          const s = typeof msg.slot === "number" ? msg.slot : 1;
          game.ffaRematch[s] = true;
          if (NET.isHost() && NET.getHumanSlots().every((sl) => game.ffaRematch[sl])) {
            netHostStartVS();
          }
        } else {
          game.onlineRematchRemote = true;
          if (NET.isHost() && game.onlineRematchLocal) {
            netHostStartVS();
          }
        }
      } else if (msg.t === "to_select" && isOnlineMode()) {
        SFX.back();
        if (isOnlineFfa()) {
          game.ffaReady = [false, false, false, false];
          game.selCursorP1 = game.ffaSel[NET.localSlot] || 0;
          game.selP1 = game.selCursorP1;
        }
        setScene("select");
        netSendSelectState();
      } else if (msg.t === "peer_left") {
        if (game.scene !== "onlineLobby" && isOnlineMode()) {
          game.onlineNotice = msg.reason || "UN JUGADOR SALIÓ DE LA SALA";
          SFX.back();
          setScene("onlineLobby");
        }
      } else if (msg.t === "disconnected") {
        game.onlineNotice = msg.reason || "EL RIVAL SE DESCONECTÓ";
        if (isOnlineMode() && game.scene !== "menu" && game.scene !== "title") {
          SFX.back();
          setScene("onlineLobby");
        }
      }
    });
  }

  function sceneOnlineLobby(dt) {
    const mBg = STAGE_BGS[1]?.canvas || STAGE_BGS[0]?.canvas;
    if (isDrawable(mBg)) ctx.drawImage(mBg, 0, 0);
    ctx.fillStyle = "rgba(10, 8, 28, 0.86)";
    ctx.fillRect(0, 0, W, H);
    const typing = document.activeElement && document.activeElement.tagName === "INPUT";
    if (!typing && typeof window.NIMBUS_ONLINE_LOBBY_PAD === "function") {
      const e0 = pads.edge[0] || {};
      const act = window.NIMBUS_ONLINE_LOBBY_PAD({
        up: uiUp() || !!e0.up,
        down: uiDown() || !!e0.down,
        left: uiLeft() || !!e0.left,
        right: uiRight() || !!e0.right,
        confirm: uiConfirm() || !!(e0.a || e0.start),
        back: uiBack() || !!(e0.b || e0.back),
      });
      if (act === "move") SFX.move();
      else if (act === "confirm") SFX.select();
      else if (act === "back") SFX.back();
    }
  }

  /* ---------------- Escena 3: SELECCIÓN DE LUCHADOR ESTILO SMASH ---------------- */
  const SMASH_PLAY_MODES = [0, 1, 2, 5, 6];
  const SMASH_MODE_LABELS = {
    0: "Solo Battle · Historia",
    1: "Versus · 2 Jugadores",
    2: "Solo Battle · VS CPU",
    5: "Entrenamiento",
    6: "Free For All · Smash",
    7: "Versus Online · 1v1 P2P",
    8: "Free For All Online · Smash P2P",
  };
  const SMASH_DIFF_SHORT = ["FÁCIL", "NORMAL", "DIFÍCIL", "PRO"];
  const SMASH_CARD_THEMES = {
    red: { base: "#93122a", s1: "#c91f27", s2: "#e83038", hi: "#ff4f5a", tag: "#e62429", bar: "#f5b8bc" },
    blue: { base: "#0e3585", s1: "#1758cb", s2: "#2b80ff", hi: "#5ea2ff", tag: "#1f6be8", bar: "#b8d6ff" },
    gray: { base: "#626770", s1: "#858a94", s2: "#a8adb8", hi: "#cfd4de", tag: "#6e737d", bar: "#d0d5df" },
    gold: { base: "#6e5c1f", s1: "#957e2d", s2: "#bd9f3c", hi: "#e1c45c", tag: "#877125", bar: "#f2de9b" },
    green: { base: "#195835", s1: "#247d4b", s2: "#34a666", hi: "#57cb8a", tag: "#237345", bar: "#a6f0c6" },
  };

  function chamferPath(x, y, w, h, cutTL = 0, cutTR = 0, cutBR = 0, cutBL = 0) {
    ctx.beginPath();
    ctx.moveTo(x + cutTL, y);
    ctx.lineTo(x + w - cutTR, y);
    if (cutTR > 0) ctx.lineTo(x + w, y + cutTR);
    ctx.lineTo(x + w, y + h - cutBR);
    if (cutBR > 0) ctx.lineTo(x + w - cutBR, y + h);
    ctx.lineTo(x + cutBL, y + h);
    if (cutBL > 0) ctx.lineTo(x, y + h - cutBL);
    ctx.lineTo(x, y + cutTL);
    ctx.closePath();
  }

  function drawSmashText(str, x, y, maxW, baseSize, opts = {}) {
    const txt = String(str ?? "");
    let size = baseSize;
    const weight = opts.weight || "700";
    const fontFamily = opts.font || "'Chakra Petch', sans-serif";
    ctx.save();
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    let w = ctx.measureText(txt).width;
    while (size > 8 && w > maxW) {
      size -= 1;
      ctx.font = `${weight} ${size}px ${fontFamily}`;
      w = ctx.measureText(txt).width;
    }
    const align = opts.align || "center";
    const x0 = align === "left" ? x : align === "right" ? x - w : x - w / 2;
    ctx.lineJoin = "round";
    if (opts.stroke !== false) {
      ctx.strokeStyle = opts.stroke || "#0b0c12";
      ctx.lineWidth = opts.lw ?? Math.max(2.5, size * 0.22);
      ctx.strokeText(txt, x0, y);
    }
    ctx.fillStyle = opts.color || "#ffffff";
    ctx.fillText(txt, x0, y);
    ctx.restore();
    return { w, size };
  }

  function pickRandomUnlocked(excludeIdx = -1) {
    const pool = [];
    for (let i = 0; i < ROSTER.length; i++) {
      if (!isCharLocked(ROSTER[i])) pool.push(i);
    }
    if (!pool.length) return 0;
    const filtered = pool.length > 1 && excludeIdx >= 0 ? pool.filter((i) => i !== excludeIdx) : pool;
    const list = filtered.length ? filtered : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  function drawSmashPortraitImg(def, x, y, w, h, flip = false, skin = 0) {
    if (!def) return;
    const useAltPort = def.altSkinKey && (skin % SKINS.length) === def.altSkinIdx;
    const altPort = useAltPort ? IMG["portrait-" + def.altSkinKey] : null;
    const port = isDrawable(altPort)
      ? altPort
      : isDrawable(IMG["portrait-" + def.key])
        ? IMG["portrait-" + def.key]
        : isDrawable(IMG["ref-" + def.key])
          ? IMG["ref-" + def.key]
          : null;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (isDrawable(port)) {
      const pw = port.naturalWidth || port.width;
      const ph = port.naturalHeight || port.height;
      const rawSpr = useAltPort && isDrawable(altPort) ? port : skin ? skinned(port, skin) : port;
      const spr = isDrawable(rawSpr) ? rawSpr : port;
      const sc = Math.max(w / pw, h / ph) * 1.03;
      const dw = pw * sc;
      const dh = ph * sc;
      ctx.translate(x + w / 2, y + h * 0.52);
      if (flip) ctx.scale(-1, 1);
      ctx.drawImage(spr, -dw / 2, -dh / 2, dw, dh);
    } else {
      const im = IMG[def.frames?.idle?.[0]];
      if (isDrawable(im)) {
        const iw = im.naturalWidth || im.width;
        const ih = im.naturalHeight || im.height;
        const spr = skinned(im, skin) || im;
        const sc = (h * 1.45) / ih;
        const dw = iw * sc;
        const dh = ih * sc;
        ctx.translate(x + w / 2, y + h * 0.08);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(spr, -dw / 2, 0, dw, dh);
      }
    }
    ctx.restore();
  }

  function drawSmashPuck(x, y, label, fillCol) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0b0c12";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 12.2, 0, Math.PI * 2);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.stroke();
    drawSmashText(label, x, y + 0.5, 24, label.length > 2 ? 10 : 12, {
      color: "#ffffff",
      stroke: "#0b0c12",
      lw: 3,
    });
    ctx.restore();
  }

  function drawSmashGlove(x, y, tag, badgeCol) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.beginPath();
    ctx.ellipse(2, 16, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#101218";
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-12, 12);
    ctx.lineTo(-15, -3);
    ctx.quadraticCurveTo(-18, -11, -11, -12);
    ctx.lineTo(-9, -20);
    ctx.quadraticCurveTo(-5, -24, -2, -17);
    ctx.lineTo(0, -21);
    ctx.quadraticCurveTo(5, -24, 6, -16);
    ctx.lineTo(9, -18);
    ctx.quadraticCurveTo(13, -19, 13, -10);
    ctx.lineTo(17, -4);
    ctx.quadraticCurveTo(21, 0, 15, 6);
    ctx.lineTo(12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#d9dde6";
    ctx.fillRect(-11, 10, 22, 6);
    ctx.strokeRect(-11, 10, 22, 6);

    ctx.beginPath();
    ctx.arc(0, -1, 9, 0, Math.PI * 2);
    ctx.fillStyle = badgeCol;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#101218";
    ctx.stroke();
    drawSmashText(tag, 0, 0, 16, tag.length > 2 ? 7 : 9, {
      color: "#ffffff",
      stroke: "#101218",
      lw: 2.5,
    });
    ctx.restore();
  }

  function drawMiniPadIcon(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#11131a";
    rrect(-15, -10, 12, 20, 4);
    ctx.fill();
    rrect(3, -10, 12, 20, 4);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-13, -8, 8, 16);
    ctx.fillRect(5, -8, 8, 16);
    ctx.fillStyle = "#11131a";
    ctx.beginPath();
    ctx.arc(-9, -3, 2.2, 0, Math.PI * 2);
    ctx.arc(9, 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCpuLvSplitBar(x, y, w, h, diffIdx, hovered = false) {
    const splitX = x + Math.floor(w * 0.54);
    ctx.save();
    ctx.fillStyle = hovered ? "#252935" : "#181a22";
    ctx.fillRect(x, y, splitX - x, h);
    ctx.fillStyle = hovered ? "#cfd5e0" : "#b8bec9";
    ctx.fillRect(splitX, y, x + w - splitX, h);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(splitX, y, x + w - splitX, Math.floor(h * 0.42));
    ctx.strokeStyle = hovered ? "#ffffff" : "#0b0c12";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(splitX, y);
    ctx.lineTo(splitX, y + h);
    ctx.stroke();

    drawSmashText("CPU Lv.", x + (splitX - x) / 2, y + h / 2 + 1, splitX - x - 10, h < 34 ? 13 : 16, {
      color: "#ffffff",
      stroke: "#0b0c12",
      lw: 3,
    });
    const lvText = `${diffIdx + 1} ${SMASH_DIFF_SHORT[diffIdx] || ""}`.trim();
    drawSmashText(lvText, splitX + (x + w - splitX) / 2, y + h / 2 + 1, x + w - splitX - 10, h < 34 ? 14 : 18, {
      color: DIFF[diffIdx]?.col || "#38f0ff",
      stroke: "#0b0c12",
      lw: 4,
    });
    ctx.restore();
  }

  function drawSmashCard(opts) {
    const {
      x,
      y,
      w,
      h,
      cutTL = 34,
      theme = "red",
      def,
      skin = 0,
      flip = false,
      isRandom = false,
      randomTitle = "ALEATORIO",
      randomSub = "SELECCIÓN AL AZAR",
      tagText = "P1",
      showPadIcon = false,
      isReady = false,
      isCompact = false,
      showCpuLv = false,
      diffIdxNow = 1,
      showSkinPill = false,
      skinHint = "C",
      showReadyStrip = false,
      readyLabel = "Jugador 1",
    } = opts;
    const pal = SMASH_CARD_THEMES[theme] || SMASH_CARD_THEMES.gray;
    const tagH = isCompact ? 34 : 40;
    const bodyH = h - tagH;

    let skinRect = null;
    let readyRect = null;
    let cpuLvRect = null;

    ctx.save();
    chamferPath(x, y, w, h, cutTL, 6, 6, 6);
    ctx.clip();

    // Fondo geométrico en fragmentos diagonales estilo Smash
    ctx.fillStyle = pal.base;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = pal.s1;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.14, y);
    ctx.lineTo(x + w * 0.72, y);
    ctx.lineTo(x + w * 0.44, y + bodyH);
    ctx.lineTo(x - w * 0.05, y + bodyH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.s2;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.46, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + bodyH);
    ctx.lineTo(x + w * 0.28, y + bodyH);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.hi;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.46, y);
    ctx.lineTo(x + w * 0.54, y);
    ctx.lineTo(x + w * 0.36, y + bodyH);
    ctx.lineTo(x + w * 0.28, y + bodyH);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    if (isCompact) {
      if (isRandom) {
        drawSmashText("?", x + w / 2, y + 76, 120, 92, {
          font: "'Lilita One', sans-serif",
          color: "#ffffff",
          stroke: "#11131a",
          lw: 10,
        });
      } else if (def) {
        const glow = ctx.createRadialGradient(x + w / 2, y + 78, 12, x + w / 2, y + 78, 105);
        glow.addColorStop(0, "rgba(255,255,255,0.28)");
        glow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(x, y, w, 152);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, 150);
        ctx.clip();
        drawSmashPortraitImg(def, x + 54, y + 4, w - 108, 146, flip, skin);
        ctx.restore();
      }

      const nameStr = isRandom ? randomTitle : def?.short || def?.name || "LUCHADOR";
      drawSmashText(nameStr, x + w / 2, y + 158, w - 24, 22, {
        color: "#ffffff",
        stroke: "#0b0c12",
        lw: 5,
      });

      if (showSkinPill && !isRandom && def) {
        skinRect = { x: x + 16, y: y + 175, w: w - 32, h: 22 };
        const hov = mouseIn(skinRect.x, skinRect.y, skinRect.w, skinRect.h);
        ctx.fillStyle = hov ? "rgba(20, 24, 38, 0.92)" : "rgba(12, 14, 22, 0.72)";
        ctx.fillRect(skinRect.x, skinRect.y, skinRect.w, skinRect.h);
        ctx.strokeStyle = hov ? "#ffd23b" : "rgba(255,255,255,0.45)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(skinRect.x, skinRect.y, skinRect.w, skinRect.h);
        drawSmashText(`◀ TRAJE: ${getSkinName(def, skin)} ▶ [${skinHint}]`, skinRect.x + skinRect.w / 2, skinRect.y + 11, skinRect.w - 10, 11, {
          color: "#7ef4ff",
          stroke: "#0b0c12",
          lw: 2.5,
        });
      }

      if (showCpuLv) {
        cpuLvRect = { x: x + 18, y: y + 186, w: w - 36, h: 32 };
        drawCpuLvSplitBar(cpuLvRect.x, cpuLvRect.y, cpuLvRect.w, cpuLvRect.h, diffIdxNow, mouseIn(cpuLvRect.x, cpuLvRect.y, cpuLvRect.w, cpuLvRect.h));
      } else if (showReadyStrip) {
        readyRect = { x: x + 16, y: y + 201, w: w - 32, h: 24 };
        const hov = mouseIn(readyRect.x, readyRect.y, readyRect.w, readyRect.h);
        ctx.fillStyle = isReady ? "#78f0a3" : hov ? "#ffe694" : pal.bar;
        ctx.fillRect(readyRect.x, readyRect.y, readyRect.w, readyRect.h);
        ctx.strokeStyle = "#0b0c12";
        ctx.lineWidth = 2;
        ctx.strokeRect(readyRect.x, readyRect.y, readyRect.w, readyRect.h);
        drawSmashText(readyLabel, readyRect.x + readyRect.w / 2, readyRect.y + 12, readyRect.w - 12, 13, {
          color: "#0b0c12",
          stroke: false,
        });
      }
    } else {
      // Tarjeta ancha 2P / Solo Battle
      const portW = 248;
      if (isRandom) {
        drawSmashText("?", x + 132, y + bodyH / 2 + 4, 180, 138, {
          font: "'Lilita One', sans-serif",
          color: "#ffffff",
          stroke: "#11131a",
          lw: 12,
        });
      } else if (def) {
        const glow = ctx.createRadialGradient(x + 132, y + 116, 16, x + 132, y + 116, 150);
        glow.addColorStop(0, "rgba(255,255,255,0.32)");
        glow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(x, y, portW + 20, bodyH);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 4, y + 2, portW + 8, bodyH - 2);
        ctx.clip();
        drawSmashPortraitImg(def, x + 8, y + 4, portW, bodyH - 4, flip, skin);
        ctx.restore();
      }

      const rx = x + 266;
      const rw = w - 282;
      const rc = rx + rw / 2;
      const titleStr = isRandom ? randomTitle : def?.name || "LUCHADOR";
      const subStr = isRandom ? randomSub : def?.title || "";

      drawSmashText(titleStr, rc, y + 34, rw, 32, {
        color: "#ffffff",
        stroke: "#0b0c12",
        lw: 6,
      });
      drawSmashText(subStr, rc, y + 63, rw, 12, {
        color: "#ffe76b",
        stroke: "#0b0c12",
        lw: 3.5,
      });

      if (!isRandom && def) {
        drawSmashText(`PODER: ${def.special?.name || ""}`, rc, y + 92, rw, 12, {
          color: "#ffffff",
          stroke: "#0b0c12",
          lw: 3,
        });
        const uClean = String(def.ultraName || "").replace(/^ULTRA:\s*/i, "");
        drawSmashText(`ULTRA: ${uClean}`, rc, y + 113, rw, 12, {
          color: "#7ef4ff",
          stroke: "#0b0c12",
          lw: 3,
        });
      } else {
        drawSmashText("SELECCIÓN SORPRESA DEL ROSTER", rc, y + 102, rw, 13, {
          color: "#ffffff",
          stroke: "#0b0c12",
          lw: 3,
        });
      }

      if (showSkinPill && !isRandom && def) {
        skinRect = { x: rx + 12, y: y + 132, w: rw - 24, h: 28 };
        const hov = mouseIn(skinRect.x, skinRect.y, skinRect.w, skinRect.h);
        ctx.fillStyle = hov ? "rgba(22, 26, 42, 0.92)" : "rgba(12, 14, 22, 0.72)";
        ctx.fillRect(skinRect.x, skinRect.y, skinRect.w, skinRect.h);
        ctx.strokeStyle = hov ? "#ffd23b" : "rgba(255,255,255,0.5)";
        ctx.lineWidth = 2;
        ctx.strokeRect(skinRect.x, skinRect.y, skinRect.w, skinRect.h);
        drawSmashText(`◀ TRAJE: ${getSkinName(def, skin)} ▶ [${skinHint}]`, rc, skinRect.y + 14, skinRect.w - 14, 12, {
          color: "#7ef4ff",
          stroke: "#0b0c12",
          lw: 3,
        });
      }

      if (showCpuLv) {
        cpuLvRect = { x: rx + 10, y: y + 172, w: rw - 20, h: 36 };
        drawCpuLvSplitBar(cpuLvRect.x, cpuLvRect.y, cpuLvRect.w, cpuLvRect.h, diffIdxNow, mouseIn(cpuLvRect.x, cpuLvRect.y, cpuLvRect.w, cpuLvRect.h));
      } else if (showReadyStrip) {
        readyRect = { x: rx + 10, y: y + 172, w: rw - 20, h: 36 };
        const hov = mouseIn(readyRect.x, readyRect.y, readyRect.w, readyRect.h);
        ctx.fillStyle = isReady ? "#78f0a3" : hov ? "#ffe694" : pal.bar;
        ctx.fillRect(readyRect.x, readyRect.y, readyRect.w, readyRect.h);
        ctx.strokeStyle = "#0b0c12";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(readyRect.x, readyRect.y, readyRect.w, readyRect.h);
        drawSmashText(readyLabel, rc, readyRect.y + 18, readyRect.w - 16, 17, {
          color: "#0b0c12",
          stroke: false,
        });
      }
    }

    // Barra inferior de etiqueta (P1 / P2 / CPU)
    const tagY = y + bodyH;
    ctx.fillStyle = pal.tag;
    ctx.fillRect(x, tagY, w, tagH);
    ctx.fillStyle = "#0b0c12";
    ctx.fillRect(x, tagY, w, 3);
    if (showPadIcon) {
      const iconOffset = isCompact ? 34 : 52;
      drawMiniPadIcon(x + w / 2 - iconOffset, tagY + tagH / 2 + 1);
      drawSmashText(tagText, x + w / 2 + (isCompact ? 16 : 22), tagY + tagH / 2 + 2, w - 40, isCompact ? 22 : 26, {
        color: "#ffffff",
        stroke: "#0b0c12",
        lw: 5,
      });
    } else {
      drawSmashText(tagText, x + w / 2, tagY + tagH / 2 + 2, w - 24, isCompact ? 22 : 26, {
        color: "#ffffff",
        stroke: "#0b0c12",
        lw: 5,
      });
    }
    ctx.restore();

    // Borde exterior biselado fuerte
    ctx.save();
    chamferPath(x, y, w, h, cutTL, 6, 6, 6);
    ctx.strokeStyle = isReady ? "#3bff7a" : "#0b0c12";
    ctx.lineWidth = isReady ? 5 : 4.5;
    ctx.stroke();
    ctx.restore();

    return { skinRect, readyRect, cpuLvRect };
  }

  function sceneSelect(dt) {
    const e0 = pads.edge[0] || {};
    const e1 = pads.edge[1] || {};
    const isOnline = isOnlineMode();
    const isFfaOnline = isOnlineFfa();
    const is2P = game.mode === 1 || (isOnline && !isFfaOnline);
    const hasPad2 = !!pads[1]?.connected;

    const totalTiles = ROSTER.length + 1;
    const RANDOM_IDX = ROSTER.length;
    const clampCursor = (v, fb = 0) => {
      if (!Number.isInteger(v) || v < 0 || v >= totalTiles) return fb;
      if (v < ROSTER.length && isCharLocked(ROSTER[v])) return 0;
      return v;
    };
    game.selCursorP1 = clampCursor(game.selCursorP1, clampCursor(game.selP1, 0));
    game.selCursorP2 = clampCursor(game.selCursorP2, clampCursor(game.selP2, Math.min(1, Math.max(0, ROSTER.length - 1))));

    // 1. Fondos Smash (oscuro carbon arriba, banda metálica, azul-violeta abajo)
    const topGrad = ctx.createRadialGradient(W / 2, 220, 60, W / 2, 220, 700);
    topGrad.addColorStop(0, "#191c26");
    topGrad.addColorStop(1, "#090a0f");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, 424);

    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.024)";
    ctx.lineWidth = 2;
    for (let lx = -240; lx < W + 240; lx += 56) {
      ctx.beginPath();
      ctx.moveTo(lx, 52);
      ctx.lineTo(lx - 180, 424);
      ctx.stroke();
    }
    ctx.restore();

    const botGrad = ctx.createLinearGradient(0, 430, W, H);
    botGrad.addColorStop(0, "#141d54");
    botGrad.addColorStop(0.5, "#281b68");
    botGrad.addColorStop(1, "#0d1132");
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, 424, W, H - 424);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 430, W, H - 430);
    ctx.clip();
    ctx.fillStyle = "rgba(95, 130, 255, 0.16)";
    ctx.beginPath();
    ctx.moveTo(0, 430);
    ctx.lineTo(160, 430);
    ctx.lineTo(40, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255, 80, 145, 0.12)";
    ctx.beginPath();
    ctx.moveTo(580, 430);
    ctx.lineTo(740, 430);
    ctx.lineTo(630, H);
    ctx.lineTo(470, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Banda divisoria metálica
    ctx.fillStyle = "#090a0f";
    ctx.fillRect(0, 422, W, 9);
    ctx.fillStyle = "#d6dce8";
    ctx.fillRect(0, 424, W, 4);

    // 2. Barra superior estilo Smash
    const hdrGrad = ctx.createLinearGradient(0, 0, W, 0);
    hdrGrad.addColorStop(0, "#b8141a");
    hdrGrad.addColorStop(0.6, "#e5242b");
    hdrGrad.addColorStop(1, "#a8141a");
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(0, 0, W, 50);

    ctx.fillStyle = "#f4d826";
    ctx.beginPath();
    ctx.moveTo(520, 0);
    ctx.lineTo(940, 0);
    ctx.lineTo(916, 12);
    ctx.lineTo(500, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#0a0b10";
    ctx.fillRect(0, 49, W, 3);

    // Botón Volver izquierda
    const backRect = { x: 12, y: 6, w: 66, h: 38 };
    const backHov = mouseIn(backRect.x, backRect.y, backRect.w, backRect.h);
    ctx.save();
    chamferPath(backRect.x, backRect.y, backRect.w, backRect.h, 4, 10, 4, 4);
    ctx.fillStyle = backHov ? "#e5343c" : "#9c1218";
    ctx.fill();
    ctx.strokeStyle = backHov ? "#ffffff" : "#101218";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Flecha de retorno blanca
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(34, 31);
    ctx.lineTo(48, 31);
    ctx.arc(48, 25, 6, Math.PI / 2, -Math.PI / 2, true);
    ctx.lineTo(35, 19);
    ctx.moveTo(41, 14);
    ctx.lineTo(34, 19);
    ctx.lineTo(41, 24);
    ctx.stroke();
    ctx.restore();

    // Banner amarillo de modo de combate
    const modeRect = { x: 108, y: 6, w: 460, h: 38 };
    const modeHov = mouseIn(modeRect.x, modeRect.y, modeRect.w, modeRect.h);
    ctx.save();
    chamferPath(modeRect.x, modeRect.y, modeRect.w, modeRect.h, 12, 12, 12, 12);
    ctx.fillStyle = modeHov ? "#ffea61" : "#f4d826";
    ctx.fill();
    ctx.strokeStyle = "#101218";
    ctx.lineWidth = 3;
    ctx.stroke();
    const modeTitle = SMASH_MODE_LABELS[game.mode] || MODES[game.mode] || "Solo Battle";
    drawSmashText(modeTitle, modeRect.x + modeRect.w / 2 - 12, modeRect.y + modeRect.h / 2 + 1, modeRect.w - 58, 21, {
      color: "#101218",
      stroke: false,
    });
    ctx.fillStyle = "#101218";
    ctx.beginPath();
    ctx.moveTo(modeRect.x + modeRect.w - 30, modeRect.y + 14);
    ctx.lineTo(modeRect.x + modeRect.w - 16, modeRect.y + 14);
    ctx.lineTo(modeRect.x + modeRect.w - 23, modeRect.y + 25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Sub-línea informativa discreta arriba de la grilla
    let topSubMsg = "";
    let topSubCol = "#9ca8c9";
    if (isFfaOnline) {
      const humans = NET.getHumanSlots();
      const mySlot = NET.localSlot;
      const summary = [0, 1, 2, 3]
        .map((s) => {
          if (!humans.includes(s)) return `P${s + 1}:CPU`;
          const nm = (CHARS[ROSTER[game.ffaSel[s]]] || {}).short || "???";
          return `P${s + 1}:${nm}${game.ffaReady[s] ? "✅" : "⏳"}`;
        })
        .join("  ·  ");
      topSubMsg = `🌐 FFA SALA ${NET.roomCode} (TÚ: P${mySlot + 1})  ·  ${summary}`;
      topSubCol = "#59ff9a";
    } else if (isOnline) {
      const roleLbl = NET.isHost() ? "TÚ ERES P1 (HOST)" : "TÚ ERES P2 (INVITADO)";
      topSubMsg = `🌐 SALA ${NET.roomCode}  ·  ${roleLbl}  ·  PING: ${NET.rttMs || "--"}ms  ·  ELIGE TU LUCHADOR Y CONFIRMA`;
      topSubCol = "#59ff9a";
    } else if (is2P) {
      topSubMsg = `MANDO 1: ${pads[0].connected ? "CONECTADO" : "TECLADO"}   ·   MANDO 2: ${
        hasPad2 ? "CONECTADO" : "TECLADO (o 2° paso con 1P)"
      }`;
      topSubCol = hasPad2 ? "#59ff9a" : "#ffe66d";
    } else if (isSmashMode()) {
      topSubMsg = "FREE FOR ALL · 3 VIDAS · DOBLE SALTO · PLATAFORMAS · KNOCKBACK %";
      topSubCol = "#5ce8ff";
    } else if (game.selStep === 1) {
      topSubMsg = "PASO 2 · ELIGE AL RIVAL CPU (O ALEATORIO '?')";
      topSubCol = "#ffd23b";
    } else {
      topSubMsg = bossUnlocked ? "JEFE FINAL DESBLOQUEADO · SIMONE DE PARÍS DISPONIBLE" : "ELIGE A TU LUCHADOR · GANA LA HISTORIA PARA DESBLOQUEAR A SIMONE";
      topSubCol = bossUnlocked ? "#7dff8a" : "#9aa4bf";
    }
    drawSmashText(topSubMsg, W / 2, 64, W - 80, 12, { color: topSubCol, stroke: "#090a0f", lw: 3 });

    // 3. Cálculo geométrico de la grilla centrada (2 filas x 6 por defecto, hasta 3 filas si hay muchos custom)
    const rowCount = totalTiles > 16 ? 3 : 2;
    const rows = [];
    let offset = 0;
    const baseCols = Math.floor(totalTiles / rowCount);
    const extra = totalTiles % rowCount;
    for (let r = 0; r < rowCount; r++) {
      const count = baseCols + (r < extra ? 1 : 0);
      rows.push({ row: r, count, startIdx: offset });
      offset += count;
    }
    const maxCols = Math.max(...rows.map((r) => r.count));
    const gapX = 5;
    const gapY = 5;
    const tileH = rowCount === 3 ? 98 : 148;
    const tileW = Math.min(176, Math.floor((W - 110 - (maxCols - 1) * gapX) / maxCols));
    const gridTopY = rowCount === 3 ? 74 : 78;

    const tiles = [];
    for (const r of rows) {
      const rowW = r.count * tileW + (r.count - 1) * gapX;
      const rx0 = Math.floor((W - rowW) / 2);
      const ry = gridTopY + r.row * (tileH + gapY);
      for (let c = 0; c < r.count; c++) {
        tiles.push({
          idx: r.startIdx + c,
          row: r.row,
          col: c,
          x: rx0 + c * (tileW + gapX),
          y: ry,
          w: tileW,
          h: tileH,
        });
      }
    }

    // Hover y detección de botones X de personajes custom
    game.selHoverIdx = -1;
    const customDelRects = [];
    for (const t of tiles) {
      if (mouseIn(t.x, t.y, t.w, t.h)) game.selHoverIdx = t.idx;
      const isRand = t.idx === RANDOM_IDX;
      const k = !isRand ? ROSTER[t.idx] : null;
      const cd = k ? CHARS[k] : null;
      const locked = k ? isCharLocked(k) : false;
      const isHovered = game.selHoverIdx === t.idx;

      ctx.save();
      ctx.beginPath();
      ctx.rect(t.x, t.y, t.w, t.h);
      ctx.clip();

      if (isRand) {
        const rg = ctx.createRadialGradient(t.x + t.w / 2, t.y + t.h / 2, 10, t.x + t.w / 2, t.y + t.h / 2, t.w * 0.75);
        rg.addColorStop(0, "#fff29e");
        rg.addColorStop(1, "#dcc04c");
        ctx.fillStyle = rg;
        ctx.fillRect(t.x, t.y, t.w, t.h);
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 10;
        ctx.strokeRect(t.x + 6, t.y + 6, t.w - 12, t.h - 12);
        drawSmashText("?", t.x + t.w / 2, t.y + t.h * 0.44, t.w - 20, rowCount === 3 ? 58 : 88, {
          font: "'Lilita One', sans-serif",
          color: "#ffffff",
          stroke: "#181a22",
          lw: 8,
        });
        drawSmashText("ALEATORIO", t.x + t.w / 2, t.y + t.h - 16, t.w - 14, rowCount === 3 ? 13 : 16, {
          color: "#ffffff",
          stroke: "#000000",
          lw: 5,
        });
      } else if (locked) {
        ctx.filter = "grayscale(100%) brightness(0.28)";
        drawSmashPortraitImg(cd, t.x, t.y, t.w, t.h, false, 0);
        ctx.filter = "none";
        ctx.fillStyle = "rgba(12, 14, 22, 0.55)";
        ctx.fillRect(t.x, t.y, t.w, t.h);
        drawSmashText("?", t.x + t.w / 2, t.y + t.h * 0.43, t.w - 20, rowCount === 3 ? 40 : 54, {
          font: "'Lilita One', sans-serif",
          color: "#b4bac9",
          stroke: "#0b0c12",
          lw: 6,
        });
        drawSmashText("SECRETO", t.x + t.w / 2, t.y + t.h - 16, t.w - 14, rowCount === 3 ? 13 : 16, {
          color: "#d1d5db",
          stroke: "#000000",
          lw: 5,
        });
      } else if (cd) {
        const bgGrad = ctx.createLinearGradient(t.x, t.y, t.x + t.w, t.y + t.h);
        bgGrad.addColorStop(0, cd.portraitBg || cd.sc1 || "#2b6fe0");
        bgGrad.addColorStop(1, cd.sc2 || cd.panel || "#141c3a");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(t.x, t.y, t.w, t.h);

        // Rayo diagonal suave estilo retrato Smash
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.beginPath();
        ctx.moveTo(t.x + t.w * 0.25, t.y);
        ctx.lineTo(t.x + t.w * 0.72, t.y);
        ctx.lineTo(t.x + t.w * 0.42, t.y + t.h);
        ctx.lineTo(t.x, t.y + t.h);
        ctx.closePath();
        ctx.fill();

        drawSmashPortraitImg(cd, t.x, t.y, t.w, t.h, false, 0);

        const vig = ctx.createLinearGradient(0, t.y + t.h * 0.58, 0, t.y + t.h);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(0,0,0,0.86)");
        ctx.fillStyle = vig;
        ctx.fillRect(t.x, t.y + t.h * 0.58, t.w, t.h * 0.42);

        drawSmashText(cd.short || cd.name, t.x + t.w / 2, t.y + t.h - 15, t.w - 14, rowCount === 3 ? 14 : 18, {
          color: "#ffffff",
          stroke: "#000000",
          lw: 5.5,
        });
      }
      ctx.restore();

      // Borde del mosaico
      ctx.save();
      if (isRand) {
        ctx.strokeStyle = isHovered ? "#ffffff" : "#bfc4cf";
        ctx.lineWidth = isHovered ? 4 : 3.5;
        ctx.strokeRect(t.x + 1.5, t.y + 1.5, t.w - 3, t.h - 3);
        ctx.strokeStyle = "#101218";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(t.x + 4, t.y + 4, t.w - 8, t.h - 8);
      } else {
        ctx.strokeStyle = isHovered ? "#ffd23b" : "#0b0c12";
        ctx.lineWidth = isHovered ? 3 : 2;
        ctx.strokeRect(t.x, t.y, t.w, t.h);
      }
      ctx.restore();

      // Botón X para eliminar luchadores custom desde la grilla
      if (!isRand && k && !BASE_ROSTER_KEYS.has(k)) {
        const delRect = { key: k, x: t.x + t.w - 22, y: t.y + 4, w: 18, h: 18 };
        customDelRects.push(delRect);
        const delHov = mouseIn(delRect.x, delRect.y, delRect.w, delRect.h);
        ctx.save();
        ctx.fillStyle = delHov ? "#ff3b4e" : "rgba(180, 24, 38, 0.85)";
        ctx.fillRect(delRect.x, delRect.y, delRect.w, delRect.h);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(delRect.x, delRect.y, delRect.w, delRect.h);
        drawSmashText("×", delRect.x + delRect.w / 2, delRect.y + delRect.h / 2, 14, 14, {
          color: "#ffffff",
          stroke: false,
        });
        ctx.restore();
      }
    }

    // Fichas circulares P1 / P2 / CPU sobre los mosaicos
    const showCpuPuck = !is2P && !isSmashMode();
    const cpuPuckIdx = game.mode === 0 ? RANDOM_IDX : game.selCursorP2;
    const p1Tile = tiles[game.selCursorP1];
    const p2Tile = tiles[is2P ? game.selCursorP2 : cpuPuckIdx];

    if (p1Tile) {
      const sameTile = p2Tile && (is2P || showCpuPuck) && p2Tile.idx === p1Tile.idx;
      drawSmashPuck(p1Tile.x + 22, p1Tile.y + 22, "P1", "#e62429");
      if (sameTile) {
        drawSmashPuck(p2Tile.x + p2Tile.w - 22, p2Tile.y + 22, is2P ? "P2" : "CPU", is2P ? "#1f6be8" : "#6e737d");
      }
    }
    if (p2Tile && (is2P || showCpuPuck) && (!p1Tile || p2Tile.idx !== p1Tile.idx)) {
      const px = p2Tile.idx === RANDOM_IDX ? p2Tile.x + p2Tile.w / 2 : p2Tile.x + p2Tile.w - 22;
      const py = p2Tile.idx === RANDOM_IDX ? p2Tile.y + p2Tile.h * 0.44 : p2Tile.y + 22;
      drawSmashPuck(px, py, is2P ? "P2" : "CPU", is2P ? "#1f6be8" : "#6e737d");
    }

    // Mano enguantada animada sobre el cursor activo
    const gloveBob = Math.sin(game.t * 5.2) * 3.5;
    if (is2P) {
      if (!game.p1Ready && tiles[game.selCursorP1]) {
        const gt = tiles[game.selCursorP1];
        drawSmashGlove(gt.x + gt.w * 0.56, gt.y + gt.h * 0.46 + gloveBob, "P1", "#e62429");
      }
      if (!game.p2Ready && tiles[game.selCursorP2]) {
        const gt = tiles[game.selCursorP2];
        const offsetX = !game.p1Ready && game.selCursorP1 === game.selCursorP2 ? 0.78 : 0.56;
        drawSmashGlove(gt.x + gt.w * offsetX, gt.y + gt.h * 0.5 + gloveBob, "P2", "#1f6be8");
      }
    } else {
      const activeIdx = game.selStep === 0 ? game.selCursorP1 : game.selCursorP2;
      const gt = tiles[activeIdx];
      if (gt) {
        drawSmashGlove(
          gt.x + gt.w * 0.56,
          gt.y + gt.h * 0.46 + gloveBob,
          game.selStep === 0 ? "P1" : "CPU",
          game.selStep === 0 ? "#e62429" : "#6e737d"
        );
      }
    }

    // Guía inferior debajo de la grilla
    const guideText = is2P
      ? "1P: [WASD/CLIC] · [F/ENTER] LISTO · [C] TRAJE   |   2P: [FLECHAS] · [K/1] LISTO · [L] TRAJE   |   [ESC] VOLVER"
      : "[WASD / FLECHAS / CLIC] ELEGIR   ·   [ENTER / ESPACIO] CONFIRMAR   ·   [C] TRAJE   ·   [TAB] CPU Lv.   ·   [ESC] VOLVER";
    drawSmashText(guideText, W / 2, 403, W - 64, 12, { color: "#b6d8ff", stroke: "#090a0f", lw: 3 });

    // 4. Tarjetas inferiores biseladas estilo Smash
    let skinP1Rect = null;
    let skinP2Rect = null;
    let readyP1Rect = null;
    let readyP2Rect = null;
    let cpuLvRects = [];

    if (isSmashMode()) {
      const p1IsRand = game.selCursorP1 === RANDOM_IDX;
      const p1Key = p1IsRand ? "luisluis" : ROSTER[game.selCursorP1] || "luisluis";
      const d1 = CHARS[p1Key] || CHARS.luisluis;
      const smashOps = buildSmashContenders(p1Key);
      const cw = 296;
      const ch = 266;
      const cgap = 16;

      const c0 = drawSmashCard({
        x: 24,
        y: 440,
        w: cw,
        h: ch,
        cutTL: 26,
        theme: "red",
        def: d1,
        skin: game.skinP1,
        isRandom: p1IsRand,
        randomTitle: "ALEATORIO",
        tagText: "P1",
        showPadIcon: true,
        isCompact: true,
        showSkinPill: true,
        skinHint: "C",
        showReadyStrip: true,
        readyLabel: "¡PELEAR! ▶",
      });
      skinP1Rect = c0.skinRect;
      readyP1Rect = c0.readyRect;

      const smashThemes = ["blue", "gold", "green"];
      for (let i = 0; i < 3; i++) {
        const ck = smashOps[i] || "benja";
        const cd = CHARS[ck] || CHARS.benja;
        const cx = 24 + (i + 1) * (cw + cgap);
        const cardRes = drawSmashCard({
          x: cx,
          y: 440,
          w: cw,
          h: ch,
          cutTL: 26,
          theme: smashThemes[i],
          def: cd,
          flip: true,
          isRandom: p1IsRand,
          randomTitle: "RIVAL ?",
          tagText: `CPU ${i + 2}`,
          isCompact: true,
          showCpuLv: true,
          diffIdxNow: diffIdx,
        });
        if (cardRes.cpuLvRect) cpuLvRects.push(cardRes.cpuLvRect);
      }
    } else {
      const p1IsRand = game.selCursorP1 === RANDOM_IDX;
      const d1 = CHARS[ROSTER[p1IsRand ? game.selP1 : game.selCursorP1]] || CHARS.luisluis;
      const p1Res = drawSmashCard({
        x: 24,
        y: 440,
        w: 604,
        h: 266,
        cutTL: 34,
        theme: "red",
        def: d1,
        skin: game.skinP1,
        flip: false,
        isRandom: p1IsRand,
        randomTitle: "ALEATORIO",
        randomSub: "LUCHADOR AL AZAR",
        tagText: "P1",
        showPadIcon: true,
        isReady: is2P ? game.p1Ready : game.selStep === 1,
        isCompact: false,
        showSkinPill: true,
        skinHint: "C",
        showReadyStrip: true,
        readyLabel: is2P
          ? game.p1Ready
            ? "✓ JUGADOR 1 LISTO"
            : "Jugador 1 · ¡LISTO! ▶"
          : game.selStep === 1
            ? "✓ JUGADOR 1 LISTO"
            : "Jugador 1 · CONFIRMAR ▶",
      });
      skinP1Rect = p1Res.skinRect;
      readyP1Rect = p1Res.readyRect;

      const cpuIsArcade = !is2P && game.mode === 0;
      const p2IsRand = cpuIsArcade || game.selCursorP2 === RANDOM_IDX;
      const d2 = CHARS[ROSTER[p2IsRand ? game.selP2 : game.selCursorP2]] || CHARS.benja;
      const p2Res = drawSmashCard({
        x: 652,
        y: 440,
        w: 604,
        h: 266,
        cutTL: 34,
        theme: is2P ? "blue" : "gray",
        def: d2,
        skin: game.skinP2,
        flip: true,
        isRandom: p2IsRand,
        randomTitle: cpuIsArcade ? "RIVAL DEL ASADO" : "ALEATORIO",
        randomSub: cpuIsArcade ? "ESCALERA ARCADE + JEFE FINAL" : "RIVAL AL AZAR",
        tagText: is2P ? "P2" : "CPU",
        showPadIcon: is2P,
        isReady: is2P && game.p2Ready,
        isCompact: false,
        showCpuLv: !is2P,
        diffIdxNow: diffIdx,
        showSkinPill: is2P || (!cpuIsArcade && !p2IsRand),
        skinHint: is2P ? "L" : "C",
        showReadyStrip: is2P,
        readyLabel: game.p2Ready ? "✓ JUGADOR 2 LISTO" : "Jugador 2 · ¡LISTO! ▶",
      });
      skinP2Rect = p2Res.skinRect;
      readyP2Rect = p2Res.readyRect;
      if (p2Res.cpuLvRect) cpuLvRects.push(p2Res.cpuLvRect);
    }

    // 5. Funciones de navegación 2D y confirmación
    const stepHorizontal = (cur, dir) => {
      for (let t = 1; t <= totalTiles; t++) {
        const nxt = (cur + t * dir + totalTiles) % totalTiles;
        if (nxt === RANDOM_IDX || !isCharLocked(ROSTER[nxt])) return nxt;
      }
      return cur;
    };

    const stepVertical = (cur, dy) => {
      const curTile = tiles[cur];
      if (!curTile) return cur;
      const cx = curTile.x + curTile.w / 2;
      for (let rStep = 1; rStep <= rowCount; rStep++) {
        const targetRow = (curTile.row + dy * rStep + rowCount) % rowCount;
        const cands = tiles.filter((t) => t.row === targetRow && (t.idx === RANDOM_IDX || !isCharLocked(ROSTER[t.idx])));
        if (cands.length) {
          cands.sort((a, b) => Math.abs(a.x + a.w / 2 - cx) - Math.abs(b.x + b.w / 2 - cx));
          return cands[0].idx;
        }
      }
      return cur;
    };

    const resolveSelection = (cursorVal, excludeIdx = -1) => {
      if (cursorVal === RANDOM_IDX) return pickRandomUnlocked(excludeIdx);
      if (cursorVal >= 0 && cursorVal < ROSTER.length && !isCharLocked(ROSTER[cursorVal])) return cursorVal;
      return pickRandomUnlocked(excludeIdx);
    };

    const confirmSolo = () => {
      SFX.select();
      if (game.selStep === 0) {
        game.selP1 = resolveSelection(game.selCursorP1);
        game.selCursorP1 = game.selP1;
        game.assistP1 = game.selP1;
        if (isSmashMode()) {
          game.smashContenders = buildSmashContenders(ROSTER[game.selP1] || "luisluis");
          setScene("stage");
        } else if (game.mode === 0) {
          const others = ROSTER.filter((k, idx) => k !== BOSS && !isCharLocked(k) && idx !== game.selP1);
          game.ladder = [...others, BOSS];
          game.ladderPos = 0;
          game.storyRenewalsLeft = 5;
          game.storyRenewalsUsed = 0;
          game.renewChoice = 0;
          game.selP2 = others.length ? ROSTER.indexOf(others[0]) : game.selP1;
          setScene("stage");
        } else {
          game.selStep = 1;
        }
      } else {
        game.selP2 = resolveSelection(game.selCursorP2, game.selP1);
        game.selCursorP2 = game.selP2;
        setScene("stage");
      }
    };

    const confirmP1_2P = () => {
      game.selP1 = resolveSelection(game.selCursorP1);
      game.selCursorP1 = game.selP1;
      game.p1Ready = true;
      SFX.select();
    };

    const confirmP2_2P = () => {
      game.selP2 = resolveSelection(game.selCursorP2, game.selP1);
      game.selCursorP2 = game.selP2;
      game.p2Ready = true;
      SFX.select();
    };

    // 6. Eventos de ratón (un único clickHandled por frame)
    let clickHandled = false;
    if (mouse.clicked) {
      for (const dr of customDelRects) {
        if (mouseIn(dr.x, dr.y, dr.w, dr.h)) {
          deleteCustomFighter(dr.key);
          SFX.back();
          clickHandled = true;
          break;
        }
      }
      if (!clickHandled && mouseIn(backRect.x, backRect.y, backRect.w, backRect.h)) {
        SFX.back();
        if (isFfaOnline) {
          const ms = NET.localSlot;
          if (game.ffaReady[ms]) {
            game.ffaReady[ms] = false;
            netSendSelectState();
          } else {
            setScene("menu");
          }
        } else if (isOnline) {
          if (NET.isHost() && game.p1Ready) {
            game.p1Ready = false;
            netSendSelectState();
          } else if (NET.isGuest() && game.p2Ready) {
            game.p2Ready = false;
            netSendSelectState();
          } else {
            setScene("menu");
          }
        } else if (is2P) {
          if (game.p2Ready) game.p2Ready = false;
          else if (game.p1Ready) game.p1Ready = false;
          else setScene("menu");
        } else if (game.selStep === 1) {
          game.selStep = 0;
        } else {
          setScene("menu");
        }
        clickHandled = true;
      }
      if (!clickHandled && !isOnline && mouseIn(modeRect.x, modeRect.y, modeRect.w, modeRect.h)) {
        const curPos = SMASH_PLAY_MODES.indexOf(game.mode);
        game.mode = SMASH_PLAY_MODES[(curPos + 1) % SMASH_PLAY_MODES.length];
        game.selStep = 0;
        game.p1Ready = false;
        game.p2Ready = false;
        game.selCursorP1 = clampCursor(game.selP1, 0);
        game.selCursorP2 = clampCursor(game.selP2, Math.min(1, Math.max(0, ROSTER.length - 1)));
        SFX.move();
        clickHandled = true;
      }
      if (!clickHandled && skinP1Rect && (!isOnline || NET.isHost() || isFfaOnline) && mouseIn(skinP1Rect.x, skinP1Rect.y, skinP1Rect.w, skinP1Rect.h)) {
        game.skinP1 = (game.skinP1 + 1) % SKIN_FILTERS.length;
        if (isFfaOnline) game.ffaSkin[NET.localSlot] = game.skinP1;
        SFX.Bell ? SFX.bikeBell() : SFX.move();
        if (isOnline) netSendSelectState();
        clickHandled = true;
      }
      if (!clickHandled && skinP2Rect && (!isOnline || NET.isGuest()) && mouseIn(skinP2Rect.x, skinP2Rect.y, skinP2Rect.w, skinP2Rect.h)) {
        game.skinP2 = (game.skinP2 + 1) % SKIN_FILTERS.length;
        SFX.Bell ? SFX.bikeBell() : SFX.move();
        if (isOnline) netSendSelectState();
        clickHandled = true;
      }
      if (!clickHandled) {
        for (const r of cpuLvRects) {
          if (mouseIn(r.x, r.y, r.w, r.h)) {
            diffIdx = (diffIdx + 1) % DIFF.length;
            SFX.move();
            clickHandled = true;
            break;
          }
        }
      }
      if (!clickHandled && readyP1Rect && (!isOnline || NET.isHost() || isFfaOnline) && mouseIn(readyP1Rect.x, readyP1Rect.y, readyP1Rect.w, readyP1Rect.h)) {
        if (isFfaOnline) {
          const ms = NET.localSlot;
          if (game.ffaReady[ms]) {
            game.ffaReady[ms] = false;
            SFX.back();
          } else {
            game.selP1 = resolveSelection(game.selCursorP1);
            game.selCursorP1 = game.selP1;
            game.ffaSel[ms] = game.selP1;
            game.ffaSkin[ms] = game.skinP1;
            game.ffaReady[ms] = true;
            SFX.select();
          }
          netSendSelectState();
        } else if (is2P) {
          if (game.p1Ready) {
            game.p1Ready = false;
            SFX.back();
          } else {
            confirmP1_2P();
          }
          if (isOnline) netSendSelectState();
        } else {
          confirmSolo();
        }
        clickHandled = true;
      }
      if (!clickHandled && readyP2Rect && (!isOnline || NET.isGuest()) && mouseIn(readyP2Rect.x, readyP2Rect.y, readyP2Rect.w, readyP2Rect.h)) {
        if (is2P) {
          if (game.p2Ready) {
            game.p2Ready = false;
            SFX.back();
          } else {
            confirmP2_2P();
          }
          if (isOnline) netSendSelectState();
        }
        clickHandled = true;
      }
      if (!clickHandled) {
        for (const t of tiles) {
          if (mouseIn(t.x, t.y, t.w, t.h)) {
            const locked = t.idx < ROSTER.length && isCharLocked(ROSTER[t.idx]);
            if (locked) {
              SFX.back();
            } else if (isFfaOnline) {
              const ms = NET.localSlot;
              if (!game.ffaReady[ms]) {
                if (game.selCursorP1 === t.idx) {
                  game.selP1 = resolveSelection(game.selCursorP1);
                  game.selCursorP1 = game.selP1;
                  game.ffaSel[ms] = game.selP1;
                  game.ffaSkin[ms] = game.skinP1;
                  game.ffaReady[ms] = true;
                  SFX.select();
                } else {
                  game.selCursorP1 = t.idx;
                  if (t.idx < ROSTER.length) {
                    game.selP1 = t.idx;
                    game.ffaSel[ms] = t.idx;
                  }
                  SFX.move();
                }
                netSendSelectState();
              }
            } else if (isOnline) {
              if (NET.isHost() && !game.p1Ready) {
                if (game.selCursorP1 === t.idx) {
                  confirmP1_2P();
                } else {
                  game.selCursorP1 = t.idx;
                  if (t.idx < ROSTER.length) game.selP1 = t.idx;
                  SFX.move();
                }
                netSendSelectState();
              } else if (NET.isGuest() && !game.p2Ready) {
                if (game.selCursorP2 === t.idx) {
                  confirmP2_2P();
                } else {
                  game.selCursorP2 = t.idx;
                  if (t.idx < ROSTER.length) game.selP2 = t.idx;
                  SFX.move();
                }
                netSendSelectState();
              }
            } else if (is2P) {
              if (!game.p1Ready) {
                if (game.selCursorP1 === t.idx) {
                  confirmP1_2P();
                } else {
                  game.selCursorP1 = t.idx;
                  if (t.idx < ROSTER.length) game.selP1 = t.idx;
                  SFX.move();
                }
              } else if (!game.p2Ready) {
                if (game.selCursorP2 === t.idx) {
                  confirmP2_2P();
                } else {
                  game.selCursorP2 = t.idx;
                  if (t.idx < ROSTER.length) game.selP2 = t.idx;
                  SFX.move();
                }
              }
            } else if (game.selStep === 0) {
              if (game.selCursorP1 === t.idx) {
                confirmSolo();
              } else {
                game.selCursorP1 = t.idx;
                if (t.idx < ROSTER.length) game.selP1 = t.idx;
                SFX.move();
              }
            } else {
              if (game.selCursorP2 === t.idx) {
                confirmSolo();
              } else {
                game.selCursorP2 = t.idx;
                if (t.idx < ROSTER.length) game.selP2 = t.idx;
                SFX.move();
              }
            }
            clickHandled = true;
            break;
          }
        }
      }
    }

    // 7. Controles de teclado / gamepad (2D + confirmar + volver + dificultad)
    let p1Back = false;
    let p2Back = false;
    if (isFfaOnline) {
      const ms = NET.localSlot;
      let changed = false;
      if (!game.ffaReady[ms]) {
        if (uiLeft() || !!e0.left) {
          game.selCursorP1 = stepHorizontal(game.selCursorP1, -1);
          if (game.selCursorP1 < ROSTER.length) {
            game.selP1 = game.selCursorP1;
            game.ffaSel[ms] = game.selP1;
          }
          SFX.move();
          changed = true;
        }
        if (uiRight() || !!e0.right) {
          game.selCursorP1 = stepHorizontal(game.selCursorP1, 1);
          if (game.selCursorP1 < ROSTER.length) {
            game.selP1 = game.selCursorP1;
            game.ffaSel[ms] = game.selP1;
          }
          SFX.move();
          changed = true;
        }
        if (uiUp() || !!e0.up) {
          game.selCursorP1 = stepVertical(game.selCursorP1, -1);
          if (game.selCursorP1 < ROSTER.length) {
            game.selP1 = game.selCursorP1;
            game.ffaSel[ms] = game.selP1;
          }
          SFX.move();
          changed = true;
        }
        if (uiDown() || !!e0.down) {
          game.selCursorP1 = stepVertical(game.selCursorP1, 1);
          if (game.selCursorP1 < ROSTER.length) {
            game.selP1 = game.selCursorP1;
            game.ffaSel[ms] = game.selP1;
          }
          SFX.move();
          changed = true;
        }
        if (jp("KeyC") || !!(e0.x || e0.y || e0.lb || e0.rb)) {
          game.skinP1 = (game.skinP1 + 1) % SKIN_FILTERS.length;
          game.ffaSkin[ms] = game.skinP1;
          SFX.Bell ? SFX.bikeBell() : SFX.move();
          changed = true;
        }
        if (!clickHandled && (uiConfirm() || !!(e0.a || e0.start))) {
          game.selP1 = resolveSelection(game.selCursorP1);
          game.selCursorP1 = game.selP1;
          game.ffaSel[ms] = game.selP1;
          game.ffaSkin[ms] = game.skinP1;
          game.ffaReady[ms] = true;
          SFX.select();
          changed = true;
        }
      }
      if (uiBack() || !!(e0.b || e0.back)) {
        SFX.back();
        if (game.ffaReady[ms]) {
          game.ffaReady[ms] = false;
          changed = true;
        } else {
          setScene("menu");
          return;
        }
      }
      if (changed) netSendSelectState();

      if (NET.isHost() && NET.getHumanSlots().every((s) => game.ffaReady[s])) {
        netFillFfaCpuSlots();
        NET.send({
          t: "go_stage",
          ffaSel: game.ffaSel.slice(),
          ffaSkin: game.ffaSkin.slice(),
        });
        setScene("stage");
      }
    } else if (isOnline) {
      const myIsP1 = NET.isHost();
      const myReadyKey = myIsP1 ? "p1Ready" : "p2Ready";
      const myCurKey = myIsP1 ? "selCursorP1" : "selCursorP2";
      const mySelKey = myIsP1 ? "selP1" : "selP2";
      const mySkinKey = myIsP1 ? "skinP1" : "skinP2";
      let changed = false;

      if (!game[myReadyKey]) {
        if (uiLeft() || !!e0.left) {
          game[myCurKey] = stepHorizontal(game[myCurKey], -1);
          if (game[myCurKey] < ROSTER.length) game[mySelKey] = game[myCurKey];
          SFX.move();
          changed = true;
        }
        if (uiRight() || !!e0.right) {
          game[myCurKey] = stepHorizontal(game[myCurKey], 1);
          if (game[myCurKey] < ROSTER.length) game[mySelKey] = game[myCurKey];
          SFX.move();
          changed = true;
        }
        if (uiUp() || !!e0.up) {
          game[myCurKey] = stepVertical(game[myCurKey], -1);
          if (game[myCurKey] < ROSTER.length) game[mySelKey] = game[myCurKey];
          SFX.move();
          changed = true;
        }
        if (uiDown() || !!e0.down) {
          game[myCurKey] = stepVertical(game[myCurKey], 1);
          if (game[myCurKey] < ROSTER.length) game[mySelKey] = game[myCurKey];
          SFX.move();
          changed = true;
        }
        if (jp("KeyC") || !!(e0.x || e0.y || e0.lb || e0.rb)) {
          game[mySkinKey] = (game[mySkinKey] + 1) % SKIN_FILTERS.length;
          SFX.Bell ? SFX.bikeBell() : SFX.move();
          changed = true;
        }
        if (!clickHandled && (uiConfirm() || !!(e0.a || e0.start))) {
          if (myIsP1) confirmP1_2P();
          else confirmP2_2P();
          changed = true;
        }
      }
      if (uiBack() || !!(e0.b || e0.back)) {
        SFX.back();
        if (game[myReadyKey]) {
          game[myReadyKey] = false;
          changed = true;
        } else {
          setScene("menu");
          return;
        }
      }
      if (changed) netSendSelectState();

      if (game.p1Ready && game.p2Ready && NET.isHost()) {
        game.assistP1 = game.selP1;
        NET.send({
          t: "go_stage",
          selP1: game.selP1,
          selP2: game.selP2,
          skinP1: game.skinP1,
          skinP2: game.skinP2,
        });
        setScene("stage");
      }
    } else if (is2P) {
      const wasP1Ready = game.p1Ready;
      const p1Left = anyPressed("a") || !!e0.left;
      const p1Right = anyPressed("d") || !!e0.right;
      const p1Up = anyPressed("w") || !!e0.up;
      const p1Down = anyPressed("s") || !!e0.down;
      const p1Skin = jp("KeyC") || !!(e0.x || e0.y || e0.lb || e0.rb);
      const p1Confirm = anyPressed("f", " ", "enter") || !!(e0.a || e0.start);
      p1Back = anyPressed("escape", "backspace") || !!(e0.b || e0.back);

      const p2Left = anyPressed("arrowleft") || !!e1.left || (!hasPad2 && wasP1Ready && p1Left);
      const p2Right = anyPressed("arrowright") || !!e1.right || (!hasPad2 && wasP1Ready && p1Right);
      const p2Up = anyPressed("arrowup") || !!e1.up || (!hasPad2 && wasP1Ready && p1Up);
      const p2Down = anyPressed("arrowdown") || !!e1.down || (!hasPad2 && wasP1Ready && p1Down);
      const p2Skin = anyPressed("l", "m", "3") || !!(e1.x || e1.y || e1.lb || e1.rb) || (!hasPad2 && wasP1Ready && p1Skin);
      const p2Confirm = anyPressed("k", "1") || !!(e1.a || e1.start) || (!hasPad2 && wasP1Ready && p1Confirm);
      p2Back = !!(e1.b || e1.back);

      if (!game.p1Ready) {
        if (p1Left) {
          game.selCursorP1 = stepHorizontal(game.selCursorP1, -1);
          if (game.selCursorP1 < ROSTER.length) game.selP1 = game.selCursorP1;
          SFX.move();
        }
        if (p1Right) {
          game.selCursorP1 = stepHorizontal(game.selCursorP1, 1);
          if (game.selCursorP1 < ROSTER.length) game.selP1 = game.selCursorP1;
          SFX.move();
        }
        if (p1Up) {
          game.selCursorP1 = stepVertical(game.selCursorP1, -1);
          if (game.selCursorP1 < ROSTER.length) game.selP1 = game.selCursorP1;
          SFX.move();
        }
        if (p1Down) {
          game.selCursorP1 = stepVertical(game.selCursorP1, 1);
          if (game.selCursorP1 < ROSTER.length) game.selP1 = game.selCursorP1;
          SFX.move();
        }
        if (p1Skin) {
          game.skinP1 = (game.skinP1 + 1) % SKIN_FILTERS.length;
          SFX.Bell ? SFX.bikeBell() : SFX.move();
        }
        if (p1Confirm && !clickHandled) confirmP1_2P();
      }
      if (!game.p2Ready) {
        if (p2Left) {
          game.selCursorP2 = stepHorizontal(game.selCursorP2, -1);
          if (game.selCursorP2 < ROSTER.length) game.selP2 = game.selCursorP2;
          SFX.move();
        }
        if (p2Right) {
          game.selCursorP2 = stepHorizontal(game.selCursorP2, 1);
          if (game.selCursorP2 < ROSTER.length) game.selP2 = game.selCursorP2;
          SFX.move();
        }
        if (p2Up) {
          game.selCursorP2 = stepVertical(game.selCursorP2, -1);
          if (game.selCursorP2 < ROSTER.length) game.selP2 = game.selCursorP2;
          SFX.move();
        }
        if (p2Down) {
          game.selCursorP2 = stepVertical(game.selCursorP2, 1);
          if (game.selCursorP2 < ROSTER.length) game.selP2 = game.selCursorP2;
          SFX.move();
        }
        if (p2Skin) {
          game.skinP2 = (game.skinP2 + 1) % SKIN_FILTERS.length;
          SFX.Bell ? SFX.bikeBell() : SFX.move();
        }
        if (p2Confirm && !clickHandled) confirmP2_2P();
      }

      if (p1Back) {
        SFX.back();
        if (game.p1Ready) game.p1Ready = false;
        else if (!hasPad2 && game.p2Ready) game.p2Ready = false;
        else {
          setScene("menu");
          return;
        }
      }
      if (p2Back) {
        SFX.back();
        if (game.p2Ready) game.p2Ready = false;
        else if (!game.p1Ready) {
          setScene("menu");
          return;
        }
      }
      if (game.p1Ready && game.p2Ready) {
        game.assistP1 = game.selP1;
        setScene("stage");
      }
    } else {
      const activeCursor = game.selStep === 0 ? "selCursorP1" : "selCursorP2";
      const activeSel = game.selStep === 0 ? "selP1" : "selP2";
      if (uiLeft() || !!e0.left) {
        game[activeCursor] = stepHorizontal(game[activeCursor], -1);
        if (game[activeCursor] < ROSTER.length) game[activeSel] = game[activeCursor];
        SFX.move();
      }
      if (uiRight() || !!e0.right) {
        game[activeCursor] = stepHorizontal(game[activeCursor], 1);
        if (game[activeCursor] < ROSTER.length) game[activeSel] = game[activeCursor];
        SFX.move();
      }
      if (uiUp() || !!e0.up) {
        game[activeCursor] = stepVertical(game[activeCursor], -1);
        if (game[activeCursor] < ROSTER.length) game[activeSel] = game[activeCursor];
        SFX.move();
      }
      if (uiDown() || !!e0.down) {
        game[activeCursor] = stepVertical(game[activeCursor], 1);
        if (game[activeCursor] < ROSTER.length) game[activeSel] = game[activeCursor];
        SFX.move();
      }
      if (jp("KeyC") || !!(e0.x || e0.y || e0.lb || e0.rb)) {
        if (game.selStep === 0) game.skinP1 = (game.skinP1 + 1) % SKIN_FILTERS.length;
        else game.skinP2 = (game.skinP2 + 1) % SKIN_FILTERS.length;
        SFX.Bell ? SFX.bikeBell() : SFX.move();
      }
      if (jp("Tab")) {
        diffIdx = (diffIdx + 1) % DIFF.length;
        SFX.move();
      }
      if (simonSecret.bannerOpen) {
        drawSimonSecretOverlay(dt);
        return;
      }
      const storySecretF = game.mode === 0 && !bossUnlocked && jp("KeyF");
      if (storySecretF) {
        triggerSimonFrenchPress();
      } else if (!clickHandled && (anyPressed("enter", " ", "u") || (bossUnlocked && anyPressed("f")) || !!(e0.a || e0.start))) {
        confirmSolo();
      }
      if (uiBack() || !!(e0.b || e0.back)) {
        SFX.back();
        if (game.selStep === 1) game.selStep = 0;
        else setScene("menu");
      }
    }
    drawSimonSecretOverlay(dt);
  }

  /* ---------------- Escena 4: SELECCIÓN DE ESCENARIO ---------------- */
  function sceneStage(dt) {
    const st = STAGES[game.stageIdx] || STAGES[0];
    const stBg = (STAGE_BGS[game.stageIdx] || STAGE_BGS[0])?.canvas;
    if (isDrawable(stBg)) ctx.drawImage(stBg, 0, 0);
    ctx.fillStyle = "rgba(10, 6, 24, 0.32)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(10, 6, 24, 0.78)";
    ctx.fillRect(0, H - 190, W, 190);
    ctx.fillStyle = "#ffd23b";
    ctx.fillRect(0, H - 190, W, 4);

    richText("ELIGE EL ESCENARIO DE PELEA", W / 2, 58, 52, { color: "#ffd23b" });
    richText(st.title, W / 2, H - 134, st.title.length > 26 ? 34 : 48, { color: "#ffffff" });
    richText(st.sub, W / 2, H - 82, st.sub.length > 44 ? 22 : 28, { color: "#3ff0ff" });
    if (isOnlineMode() && NET.isGuest()) {
      pixelText(`🌐 SALA ${NET.roomCode} · ESPERANDO QUE EL HOST CONFIRME EL ESCENARIO...`, W / 2, H - 30, 11, "#59ff9a");
      if (uiBack()) {
        SFX.back();
        setScene("menu");
      }
      return;
    }

    pixelText(`< ESCENARIO ${game.stageIdx + 1} / ${STAGES.length} · FLECHAS IZQ/DER · [ENTER] ELEGIR >`, W / 2, H - 30, 11, "#ffe14a");

    if (uiLeft()) {
      game.stageIdx = (game.stageIdx + STAGES.length - 1) % STAGES.length;
      SFX.move();
      if (isOnlineMode()) NET.send({ t: "stage", idx: game.stageIdx });
    }
    if (uiRight()) {
      game.stageIdx = (game.stageIdx + 1) % STAGES.length;
      SFX.move();
      if (isOnlineMode()) NET.send({ t: "stage", idx: game.stageIdx });
    }
    if (uiConfirm()) {
      SFX.select();
      if (isOnlineMode()) netHostStartVS();
      else setScene("vs");
    }
    if (uiBack()) {
      SFX.back();
      if (isOnlineMode()) {
        NET.send({ t: "to_select" });
        setScene("select");
        netSendSelectState();
      } else {
        setScene("select");
      }
    }
    if (mouse.clicked) {
      if (mouse.x < W * 0.32 && mouse.y < H - 180) {
        game.stageIdx = (game.stageIdx + STAGES.length - 1) % STAGES.length;
        SFX.move();
        if (isOnlineMode()) NET.send({ t: "stage", idx: game.stageIdx });
      } else if (mouse.x > W * 0.68 && mouse.y < H - 180) {
        game.stageIdx = (game.stageIdx + 1) % STAGES.length;
        SFX.move();
        if (isOnlineMode()) NET.send({ t: "stage", idx: game.stageIdx });
      } else {
        SFX.select();
        if (isOnlineMode()) netHostStartVS();
        else setScene("vs");
      }
    }
  }

  /* ---------------- Escena 5: PANTALLA VERSUS ---------------- */
  function sceneVS(dt) {
    if (isSmashMode()) {
      const ffaOnline = isOnlineFfa();
      const humans = ffaOnline ? NET.getHumanSlots() : [0];
      let keys4;
      if (ffaOnline) {
        keys4 = [0, 1, 2, 3].map((s) => ROSTER[game.ffaSel[s]] || ROSTER[s % ROSTER.length] || "luisluis");
      } else {
        const k1 = ROSTER[game.selP1] || "luisluis";
        const contenders = game.smashContenders && game.smashContenders.length === 3 ? game.smashContenders : buildSmashContenders(k1);
        game.smashContenders = contenders;
        keys4 = [k1, ...contenders];
      }
      ctx.fillStyle = "#120c26";
      ctx.fillRect(0, 0, W, H);
      richText(ffaOnline ? "🌐 FREE FOR ALL ONLINE · SMASH" : "FREE FOR ALL · ESTILO SMASH", W / 2, 54, 46, { color: "#ffd23b" });
      pixelText(
        ffaOnline
          ? `SALA ${NET.roomCode} · ${humans.length} HUMANOS + ${4 - humans.length} CPU · PING ${NET.rttMs || "--"}ms · DELAY ${NET.inputDelay}f`
          : "3 VIDAS · DOBLE SALTO · PLATAFORMAS · KNOCKBACK POR %",
        W / 2,
        98,
        12,
        ffaOnline ? "#59ff9a" : "#3ff0ff"
      );
      const cw = 275,
        gap = 22;
      const x0 = (W - (4 * cw + 3 * gap)) / 2;
      keys4.forEach((k, i) => {
        const d = CHARS[k] || CHARS.luisluis;
        const cx = x0 + i * (cw + gap);
        const col = SMASH_COLORS[i];
        const sk = ffaOnline ? (game.ffaSkin[i] || 0) : (i === 0 ? game.skinP1 : 0);
        const tag = ffaOnline ? (humans.includes(i) ? `P${i + 1}${i === NET.localSlot ? " (TÚ)" : ""}` : `CPU ${i + 1}`) : SMASH_TAGS[i];
        ctx.fillStyle = d.panel || "#1e56d9";
        ctx.fillRect(cx, 130, cw, 470);
        ctx.strokeStyle = col;
        ctx.lineWidth = 5;
        ctx.strokeRect(cx, 130, cw, 470);
        portrait(d, cx + 22, 165, cw - 44, 280, i >= 2, sk);
        richText(tag, cx + cw / 2, 148, 22, { color: col });
        richText(d.short, cx + cw / 2, 485, 28, { color: "#ffffff" });
        pixelText(d.title.slice(0, 26), cx + cw / 2, 530, 8, "#ffe14a");
      });
      if (ffaOnline) {
        if (NET.isHost() && (game.t > 2.3 || uiConfirm())) {
          const hs = NET.getHumanSlots();
          NET.resetMatch(NET.matchSeed, NET.inputDelay, hs);
          NET.send({ t: "start_fight", seed: NET.matchSeed, delay: NET.inputDelay, humanSlots: hs });
          startMatch();
        }
      } else if (game.t > 2.3 || uiConfirm()) {
        startMatch();
      }
      return;
    }

    const k1 = ROSTER[game.selP1] || "luisluis";
    const k2 = game.mode === 0 ? game.ladder[game.ladderPos] || "benja" : ROSTER[game.selP2] || "benja";
    const d1 = CHARS[k1] || CHARS.luisluis;
    const d2 = CHARS[k2] || CHARS.benja;
    const isBossVS = game.mode === 0 && k2 === BOSS;
    if (isBossVS) unlockBoss();

    ctx.fillStyle = d1.panel || "#1e56d9";
    ctx.fillRect(0, 0, W / 2, H);
    ctx.fillStyle = d2.panel || "#a81428";
    ctx.fillRect(W / 2, 0, W / 2, H);

    portrait(d1, 80, 90, 420, 460, false, game.skinP1);
    portrait(d2, W - 500, 90, 420, 460, true, game.skinP2);

    richText("VS", W / 2, H / 2 - 20, 120, { color: "#ffd23b", italic: true });
    if (isBossVS) {
      richText("⚡ JEFE FINAL DEL MODO HISTORIA · PARÍS CRÍTICO ⚡", W / 2, 54, 34, { color: "#ff3b4e" });
    }
    richText(d1.name, 290, 595, d1.name.length > 18 ? 24 : 42, { color: "#ffffff" });
    richText(d2.name, W - 290, 595, d2.name.length > 18 ? 24 : 42, { color: "#ffffff" });
    pixelText(d1.taunts[0][1], 290, 642, 11, "#ffe14a");
    pixelText(d2.taunts[0][1], W - 290, 642, 11, "#ffe14a");

    if (isOnlineMode()) {
      pixelText(`🌐 SALA ${NET.roomCode} · PING ${NET.rttMs || "--"}ms · DELAY ${NET.inputDelay}f`, W / 2, H - 28, 11, "#59ff9a");
      if (NET.isHost() && (game.t > 2.3 || uiConfirm())) {
        NET.resetMatch(NET.matchSeed, NET.inputDelay);
        NET.send({ t: "start_fight", seed: NET.matchSeed, delay: NET.inputDelay });
        startMatch();
      }
    } else if (game.t > 2.3 || uiConfirm()) {
      startMatch();
    }
  }

  /* ---------------- Escena 6: COMBATE PRINCIPAL (1280x720) ---------------- */
  function stepFightLogic(dt, c1Override = null, c2Override = null, ffaInputs = null) {
    const p1 = game.p1,
      p2 = game.p2;
    const fighters = game.fighters && game.fighters.length ? game.fighters : [p1, p2].filter(Boolean);
    if (!p1 || !p2) return;

    if (slowmoT > 0) {
      slowmoT = Math.max(0, slowmoT - dt);
      if (slowmoT <= 0) slowmo = 1;
    }

    const effDt = hitStop > 0 ? 0 : dt * slowmo;
    if (hitStop > 0) hitStop = Math.max(0, hitStop - dt);

    game.phaseT += dt;

    if (game.phase === "intro") {
      const seq = game.introSeq;
      const startFightNow = () => {
        game.introSeq = null;
        cam.focus = null;
        for (const f of fighters) f.endIntro();
        game.phase = "fight";
        game.phaseT = 0;
        flash = 0.35;
        shake(0.28, 12);
        SFX.bell();
        speakText("¡PELEA CONCHETUMADRE!", 0.92, 1.08, true, false, {
          prio: VOICE_PRIO.CRITICAL,
          forceInterrupt: true,
          audioUrl: "assets/voices/announcer/pelea.mp3?v=el2",
        });
        popText(W / 2, H / 2 - 40, "¡PELEA CONCHETUMADRE!", { size: 64, color: "#ffd23b", life: 1.15, vy: 0 });
      };

      if (seq && seq.stage === "present" && seq.order && seq.order.length) {
        const cur = seq.order[seq.step];
        const isFfa = seq.order.length > 2;
        const minDur = isOnlineMode() ? 1.5 : isFfa ? 1.4 : 1.7;
        const maxDur = isOnlineMode() ? 1.5 : 8.0;

        if (cur) {
          cam.focus = { x: cur.x, y: isSmashMode() ? (cur.y || 0) * 0.9 : 0, z: isFfa ? 1.04 : 1.32, t: 0.25 };
          if (!seq.spoken) {
            bubbles = [];
            for (const f of fighters) if (f !== cur) f.endIntro();
            cur.startIntro();
            seq.spoken = true;
          }
        }
        seq.stepT += dt;

        // Saltar presentación directo a la cuenta regresiva 3-2-1 solo con Enter o Start tras 0.9s (deshabilitado en online para mantener determinismo)
        const skipPressed = !isOnlineMode() && game.phaseT > 0.9 && (jp("Enter") || (pads.edge[0] && pads.edge[0].start));
        const stepFinished = isOnlineMode()
          ? seq.stepT >= minDur
          : seq.stepT >= minDur && (!VoiceDirector.isSpeaking(cur) || seq.stepT >= maxDur);

        if (skipPressed) {
          clearSpeech();
          bubbles = [];
          for (const f of fighters) f.endIntro();
          cam.focus = null;
          seq.stage = "countdown";
          seq.cdNum = 3;
          seq.cdT = 0;
          seq.cdSpoken = 0;
        } else if (stepFinished) {
          bubbles = [];
          seq.step++;
          seq.stepT = 0;
          seq.spoken = false;
          if (seq.step >= seq.order.length) {
            for (const f of fighters) f.endIntro();
            cam.focus = null;
            seq.stage = "countdown";
            seq.cdNum = 3;
            seq.cdT = 0;
            seq.cdSpoken = 0;
          }
        }
      } else if (seq && seq.stage === "countdown") {
        cam.focus = null;
        if (seq.cdSpoken !== seq.cdNum) {
          seq.cdSpoken = seq.cdNum;
          const numWords = { 3: "¡Tres!", 2: "¡Dos!", 1: "¡Uno!" };
          tone(seq.cdNum === 1 ? 880 : seq.cdNum === 2 ? 660 : 520, 0.14, "square", 0.22);
          speakText(numWords[seq.cdNum] || String(seq.cdNum), 0.95, 1.12, true, false, {
            prio: VOICE_PRIO.CRITICAL,
            forceInterrupt: true,
            audioUrl: `assets/voices/announcer/cd_${seq.cdNum}.mp3?v=el2`,
          });
        }
        seq.cdT += dt;
        if (seq.cdT >= 0.72) {
          seq.cdT = 0;
          seq.cdNum--;
          if (seq.cdNum <= 0) {
            startFightNow();
          }
        }
      } else {
        startFightNow();
      }
    } else if (game.phase === "fight" || game.phase === "finish") {
      if (game.phase === "fight" && game.mode !== 5) {
        game.timer = Math.max(0, game.timer - effDt);
        if (game.timer <= 0) {
          if (isSmashMode()) {
            const alive = game.activeFighters().slice().sort((a, b) => (b.stocks - a.stocks) || (a.smashPct - b.smashPct));
            game.phase = "ko";
            game.phaseT = 0;
            game.winner = alive[0] || p1;
            announce("ann_ko");
          } else {
            const w = p1.hp >= p2.hp ? p1 : p2;
            const l = w === p1 ? p2 : p1;
            game.onKO(l, w, false);
          }
        }
      }
      if (game.phase === "finish" && game.finish) {
        game.finish.t += effDt;
        if (game.finish.t >= FINISH_WINDOW) {
          const { l, w } = game.finish;
          game.finish = null;
          l.hp = 0;
          l.setState("ko");
          game.onKO(l, w, false);
        }
      }

      if (isSmashMode()) {
        const alive = game.activeFighters();
        for (const f of alive) {
          const opps = alive.filter((x) => x !== f);
          const ctl = f.cpu ? aiControlSmash(f, opps, effDt) : (ffaInputs ? ffaInputs[f.slot] : readPlayer(0));
          const nearest = opps.slice().sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0];
          f.update(effDt, nearest, ctl);
          checkSmashBlast(f);
        }
        // Separación suave entre luchadores vivos en Smash (escala reducida)
        const stillAlive = game.activeFighters();
        for (let i = 0; i < stillAlive.length; i++) {
          for (let j = i + 1; j < stillAlive.length; j++) {
            const a = stillAlive[i],
              b = stillAlive[j];
            if (Math.abs(a.x - b.x) < 46 && Math.abs(a.y - b.y) < 78) {
              const dir = a.x <= b.x ? -1 : 1;
              a.x += dir * 2;
              b.x -= dir * 2;
            }
          }
        }
        updateProjectiles(effDt, stillAlive);
        updateAssists(effDt);
        updatePuxCars(effDt, stillAlive);
        updateCondonRain(effDt, stillAlive);
      } else {
        const c1 = c1Override || readPlayer(0);
        const c2 = c2Override || (p2.cpu ? aiControl(p2, p1, effDt) : readPlayer(1));
        p1.update(effDt, p2, c1);
        p2.update(effDt, p1, c2);

        // Separación física de cuerpos para que no se solapen
        if (Math.abs(p1.x - p2.x) < 88 && Math.abs(p1.y - p2.y) < 120) {
          const mid = (p1.x + p2.x) / 2;
          const dir = p1.x <= p2.x ? -1 : 1;
          p1.x = clamp(mid + dir * 44, LEFT, RIGHT);
          p2.x = clamp(mid - dir * 44, LEFT, RIGHT);
        }

        updateProjectiles(effDt, [p1, p2]);
        updateAssists(effDt);
        updatePuxCars(effDt, [p1, p2]);
        updateBossHazards(effDt, [p1, p2]);
        updateCondonRain(effDt, [p1, p2]);
      }
    } else if (game.phase === "humil") {
      updateHumil(effDt);
    } else if (game.phase === "ko") {
      if (isSmashMode()) {
        for (const f of game.activeFighters()) f.update(effDt, null, {});
        if (game.phaseT > 2.2) {
          setScene("result");
        }
      } else {
        p1.update(effDt, p2, {});
        p2.update(effDt, p1, {});
        if (game.phaseT > 2.2) {
          const need = Math.ceil(ROUNDS_TO_WIN / 2);
          if (p1.wins >= need || p2.wins >= need) {
            setScene("result");
          } else {
            game.round++;
            startRound();
          }
        }
      }
    }

    // Actualizar barras diferidas (lagHp), partículas y cámara
    for (const f of fighters) {
      if (f.lagDelay > 0) f.lagDelay -= dt;
      else f.lagHp = lerp(f.lagHp, f.hp, dt * 6);
    }
    if (game.mode === 5) {
      p1.power = MAX_POWER;
      if (p2.hp < MAX_HP && game.time - p2.lastHit > 1.8) p2.hp = MAX_HP;
    }
    if (game.comboFx) game.comboFx.t += dt;
    if (game.superFx) {
      game.superFx.t += dt;
      if (game.superFx.t >= game.superFx.life) game.superFx = null;
    }
    if (game.courtActive) {
      game.courtT = Math.max(0, (game.courtT || 0) - dt);
      if (game.courtT <= 0) {
        game.courtActive = false;
        game.floorBlood = [];
        game.courtFlash = 0.35;
      }
    }
    camUpdate(dt, game.activeFighters());
  }

  function sceneFight(dt) {
    const p1 = game.p1,
      p2 = game.p2;
    const fighters = game.fighters && game.fighters.length ? game.fighters : [p1, p2].filter(Boolean);
    const online = isOnlineMode();

    // Pausa (ESC) sincronizada en modo online para congelar el combate en ambos lados
    if (jp("Escape")) {
      if (online) {
        if (!game.paused) {
          game.paused = true;
          game.onlinePausedBy = NET.localSlot;
          netAcc = 0;
          NET.waitingRemote = false;
          NET.send({ t: "pause", paused: true, by: NET.localSlot });
          SFX.select();
        } else if (game.onlinePausedBy === NET.localSlot || game.onlinePausedBy === null) {
          game.paused = false;
          game.onlinePausedBy = null;
          netAcc = 0;
          NET.send({ t: "pause", paused: false, by: NET.localSlot });
          SFX.select();
        }
      } else {
        game.paused = !game.paused;
        SFX.select();
      }
    }
    if (!online && jp("F1")) {
      game.movesReturn = "fight";
      setScene("moves");
      return;
    }

    if (!p1 || !p2) {
      startMatch();
      return;
    }

    if (online) {
      if (!NET.isConnected()) {
        game.onlineNotice = "CONEXIÓN PERDIDA CON EL RIVAL";
        setScene("onlineLobby");
        return;
      }
      if (game.paused) {
        netAcc = 0;
        netWaitT = 0;
        NET.waitingRemote = false;
      } else {
        netAcc = Math.min(0.1, netAcc + dt);
        let firstSubstep = true;
        while (netAcc >= FIXED_DT) {
          if (NET.shouldSendInput()) {
            let localCtl = controlState("solo", true);
            if (!firstSubstep) {
              localCtl = {
                left: localCtl.left,
                right: localCtl.right,
                down: localCtl.down,
                up: false,
                upHeld: localCtl.upHeld,
                punch: false,
                hpunch: false,
                kick: false,
                hkick: false,
                special: false,
                powerKey: false,
                superKey: false,
                ultraKey: false,
                fatalKey: false,
                taunt: false,
                assist: false,
                dash: false,
              };
            }
            NET.queueLocalInput(localCtl);
            firstSubstep = false;
          }
          if (NET.canStep()) {
            const pkt = NET.consumeFrame();
            netWaitT = 0;
            stepFightLogic(FIXED_DT, pkt.p1, pkt.p2, pkt.inputs);
            if (pkt.frame > 0 && pkt.frame % 60 === 0 && game.phase === "fight") {
              NET.reportChecksum(pkt.frame, computeOnlineChecksum());
            }
            netAcc -= FIXED_DT;
            if (game.scene !== "fight") return;
          } else {
            NET.waitingRemote = true;
            netWaitT += dt;
            netAcc = Math.min(netAcc, FIXED_DT);
            break;
          }
        }
      }
    } else if (!game.paused) {
      stepFightLogic(dt, null, null);
      if (game.scene !== "fight") return;
    }

    // Dibujar Escenario + Mundo 2.5D
    if (isSmashMode()) {
      const st = STAGES[game.stageIdx] || STAGES[0];
      const skyGrd = ctx.createLinearGradient(0, 0, 0, H);
      skyGrd.addColorStop(0, st.sky[0]);
      skyGrd.addColorStop(0.55, st.sky[1]);
      skyGrd.addColorStop(0.76, st.sky[2]);
      skyGrd.addColorStop(1, "#070414");
      ctx.fillStyle = skyGrd;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.save();
    if (shakeT > 0) {
      shakeT = Math.max(0, shakeT - dt);
      ctx.translate(rand(-shakeAmp, shakeAmp), rand(-shakeAmp, shakeAmp));
    }
    camApply();
    const bgCanvas = game.courtActive ? COURT_BG : game.isBossStage ? PARIS_BOSS_BG : (STAGE_BGS[game.stageIdx] || STAGE_BGS[0])?.canvas;
    if (isSmashMode()) {
      // Fondo panorámico alejado detrás de la arena flotante
      if (isDrawable(bgCanvas)) ctx.drawImage(bgCanvas, 0, 0, W, GROUND, -520, -280, W + 1040, GROUND + 280);
      drawSmashPlatforms();
    } else if (isDrawable(bgCanvas)) {
      ctx.drawImage(bgCanvas, 0, 0);
    }
    if (game.floorBlood && game.floorBlood.length) {
      for (const fb of game.floorBlood) {
        ctx.fillStyle = fb.c;
        ctx.beginPath();
        ctx.ellipse(fb.x, fb.y, fb.rx, fb.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (game.superDark) {
      ctx.fillStyle = "rgba(6, 2, 18, 0.55)";
      ctx.fillRect(0, 0, W, H);
    }

    if (game.humil) drawHumilWorld(game.humil);
    drawPuxCars();
    drawBossHazards();
    drawAssists();
    drawPuxUltraWorld(fighters);
    for (const f of fighters) f.draw();
    // Props pixel-art 16-bit de los ataques (encima de ambos luchadores para que el rival no los tape)
    for (const f of fighters) if (f && !f.gone && !f.eliminated) drawFichaProps(f, isSmashMode() ? SMASH_FIGHTER_SCALE : 1);
    if (game.humil) drawHumilFront(game.humil);
    drawIgnacioUltraWorld(fighters);
    drawProjectiles();
    drawSparks(dt);

    // Partículas físicas (incluye dientes blancos rotando)
    for (const pt of particles) {
      pt.t += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.g * dt;
      if (pt.shape === "tooth") {
        pt.rot = (pt.rot || 0) + (pt.vrot || 10) * dt;
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#14101f";
        ctx.lineWidth = 2;
        ctx.fillRect(-pt.s * 0.45, -pt.s * 0.55, pt.s * 0.9, pt.s * 1.1);
        ctx.strokeRect(-pt.s * 0.45, -pt.s * 0.55, pt.s * 0.9, pt.s * 1.1);
        ctx.fillStyle = "#ff4d5e";
        ctx.fillRect(-pt.s * 0.3, pt.s * 0.25, pt.s * 0.6, pt.s * 0.25);
        ctx.restore();
      } else {
        ctx.fillStyle = pt.c;
        ctx.fillRect(pt.x - pt.s / 2, pt.y - pt.s / 2, pt.s, pt.s);
      }
    }
    particles = particles.filter((pt) => pt.t < pt.life);
    ctx.restore();

    // Sangre salpicada en el lente de cámara y flash al cambiar a cancha de basket
    if (game.bloodSplatters && game.bloodSplatters.length) {
      for (const sp of game.bloodSplatters) {
        sp.t += dt;
        const a = sp.t > sp.life * 0.72 ? clamp(1 - (sp.t - sp.life * 0.72) / (sp.life * 0.28), 0, 1) : 1;
        const dripY = sp.y + (sp.t / sp.life) * sp.drip;
        ctx.save();
        ctx.globalAlpha = a * 0.72;
        ctx.fillStyle = "#b80014";
        ctx.beginPath();
        ctx.arc(sp.x, dripY, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(sp.x - sp.r * 0.24, dripY, sp.r * 0.48, sp.r * 1.3 + sp.t * 14);
        ctx.restore();
      }
      game.bloodSplatters = game.bloodSplatters.filter((sp) => sp.t < sp.life);
    }
    if (game.courtFlash > 0) {
      game.courtFlash = Math.max(0, game.courtFlash - dt * 1.8);
      ctx.fillStyle = `rgba(255, 110, 28, ${game.courtFlash * 0.45})`;
      ctx.fillRect(0, 0, W, H);
    }
    drawSmokeFog(dt);
    drawCondonRain();
    drawIgnacioUltraHud(fighters);

    // Globos de diálogo, textos flotantes y HUD
    drawBubbles();
    drawTexts();
    texts.forEach((t) => {
      t.t += dt;
      t.y += t.vy * dt;
    });
    texts = texts.filter((t) => t.t < t.life);
    bubbles.forEach((b) => (b.t += dt));
    bubbles = bubbles.filter((b) => b.t < b.life);

    const isPresenting = game.phase === "intro" && game.introSeq && game.introSeq.stage === "present" && !!game.introSeq.order[game.introSeq.step];

    if (!isPresenting) {
      if (isSmashMode()) drawSmashHUD(fighters, game.timer);
      else drawHUD(p1, p2, game.timer);
    }

    // Overlay cinematográfico de Presentación con Zoom-In (Local -> Visitante) y Cuenta Regresiva 3-2-1
    if (game.phase === "intro" && game.introSeq) {
      const seq = game.introSeq;
      if (isPresenting) {
        const cur = seq.order[seq.step];
        const st = cur.def?.styleInfo || STYLE_STATS.balanced;
        const roleTag = seq.order.length === 2 ? (seq.step === 0 ? "LOCAL (P1)" : "VISITANTE (P2)") : `LUCHADOR ${seq.step + 1} / ${seq.order.length}`;
        const cardW = 660, cardH = 84;
        const cardX = W / 2 - cardW / 2;
        const cardY = H - 134;
        ctx.save();
        ctlRoundRect(cardX, cardY, cardW, cardH, 12);
        ctx.fillStyle = "rgba(12, 8, 28, 0.92)";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = cur.def?.nameCol || "#ffd23b";
        ctx.stroke();
        pixelText(`PRESENTACIÓN · ${roleTag}`, W / 2, cardY + 15, 9, "#ffd23b");
        richText(cur.def?.name || cur.def?.short || "LUCHADOR", W / 2, cardY + 42, 26, { color: cur.def?.nameCol || "#ffd23b" });
        pixelText(`${cur.def?.title || ""}  ·  ESTILO: ${st.label}`, W / 2, cardY + 67, 10, st.col || "#3ff0ff");
        ctx.restore();
      } else if (seq.stage === "countdown" && seq.cdNum > 0) {
        const pulse = 1 + Math.max(0, 1 - seq.cdT * 3.2) * 0.45;
        const numCol = seq.cdNum === 1 ? "#ff3b4e" : seq.cdNum === 2 ? "#ff9a1f" : "#ffd23b";
        ctx.save();
        ctx.translate(W / 2, H / 2 + 12);
        ctx.scale(pulse, pulse);
        richText(String(seq.cdNum), 0, 0, 138, { color: numCol, stroke: "#140e29", lw: 12 });
        ctx.restore();
      }
    } else if (!touch.active) {
      // Guía inferior rápida de comandos en combate (se oculta si el mando táctil está activo)
      pixelText(
        isSmashMode()
          ? "[WASD] MOVER · [F/V/G/B] GOLPES · [O] PODER(1B) · [Q] DASH · [L] SÚPER(2B) · [M/H] ULTRA(3B) · [E/P] APOYO · [F1] COMANDOS"
          : "[F/V/G/B] GOLPES · [O] PODER(1B) · [Q] DASH · [L] SÚPER(2B) · [M/H] ULTRA(3B) · [E/P] APOYO · [C] REMATE · [F1] COMANDOS",
        W / 2,
        H - 14,
        9,
        "#ffe14a"
      );
    }

    if (game.phase === "intro" && !isPresenting) {
      richText(isSmashMode() ? "¡¡FREE FOR ALL!!" : `RONDA ${game.round}`, W / 2, 175, 64, { color: "#ffd23b" });
    } else if (game.phase === "finish") {
      const fnm = (game.finish?.w?.def?.fatalMove?.name || game.finish?.w?.def?.fatalName || "NIMBUSALITY").toUpperCase();
      richText("¡¡ACÁBALO WN!!", W / 2, 160, 56, { color: "#ff2a2a" });
      glyphText(`NIMBUSALITY: ${fnm}  ·  PULSA [C] O CUALQUIER GOLPE / PODER`, W / 2, 208, 12, "#ffe14a", "center");
    } else if (game.phase === "ko") {
      richText(isSmashMode() ? "¡¡FIN DEL COMBATE!!" : "¡¡K.O.!!", W / 2, 175, isSmashMode() ? 68 : 86, { color: "#ff2a2a", italic: true });
      if (game.winner) {
        richText(`¡GANA ${game.winner.def.name}!`, W / 2, 240, game.winner.def.name.length > 18 ? 28 : 44, { color: "#ffd23b" });
      }
    }

    if (game.superFx) drawSuperFx(game.superFx);
    if (game.humil) drawHumilOverlay(game.humil);

    if (flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${flash})`;
      ctx.fillRect(0, 0, W, H);
      flash = Math.max(0, flash - dt * 2.4);
    }

    if (online) {
      const modeTag = isOnlineFfa() ? "FFA " : "";
      const pingTxt = `🌐 ${modeTag}SALA ${NET.roomCode} · P${NET.localSlot + 1} · PING ${NET.rttMs || "--"}ms · ${NET.inputDelay}f`;
      ctx.save();
      ctx.fillStyle = "rgba(10, 8, 28, 0.72)";
      ctx.fillRect(W / 2 - 205, 6, 410, 20);
      pixelText(pingTxt, W / 2, 16, 8, NET.rttMs > 120 ? "#ff9a1f" : "#59ff9a", "center", null);
      ctx.restore();
      if (NET.waitingRemote && netWaitT >= 0.35) {
        ctx.save();
        const wx = 14,
          wy = H - 58,
          ww = 248,
          wh = 28;
        ctlRoundRect(wx, wy, ww, wh, 6);
        ctx.fillStyle = "rgba(10, 8, 28, 0.84)";
        ctx.fill();
        ctx.strokeStyle = "#ffd23b";
        ctx.lineWidth = 2;
        ctx.stroke();
        pixelText("⏳ ESPERANDO RIVAL...", wx + ww / 2, wy + wh / 2 + 1, 9, "#ffd23b", "center", null);
        ctx.restore();
      }
    }

    if (game.paused) {
      ctx.fillStyle = "rgba(8, 4, 22, 0.82)";
      ctx.fillRect(0, 0, W, H);
      if (online) {
        const iPaused = game.onlinePausedBy === NET.localSlot || game.onlinePausedBy === null;
        const pauserLabel = `JUGADOR ${(game.onlinePausedBy ?? 0) + 1}${game.onlinePausedBy === 0 ? " (HOST)" : ""}`;
        richText(iPaused ? "⏸ PAUSA ONLINE" : `⏸ PAUSADO POR ${pauserLabel}`, W / 2, 215, iPaused ? 54 : 42, { color: "#ffd23b" });
        richText(
          iPaused
            ? "COMBATE CONGELADO PARA AMBOS · PULSA [ESC] PARA REANUDAR"
            : "COMBATE CONGELADO · ESPERANDO QUE EL RIVAL REANUDE...",
          W / 2,
          290,
          20,
          { color: "#9fe3ff" }
        );

        const btnResume = { x: W / 2 - 220, y: 350, w: 205, h: 56 };
        const btnLeave = { x: iPaused ? W / 2 + 15 : W / 2 - 140, y: 350, w: iPaused ? 225 : 280, h: 56 };
        if (iPaused) {
          const hovRes = mouseIn(btnResume.x, btnResume.y, btnResume.w, btnResume.h);
          ctx.save();
          ctlRoundRect(btnResume.x, btnResume.y, btnResume.w, btnResume.h, 10);
          ctx.fillStyle = hovRes ? "#59ff9a" : "#3bff7a";
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#120c24";
          ctx.stroke();
          richText("▶ REANUDAR", btnResume.x + btnResume.w / 2, btnResume.y + btnResume.h / 2 + 2, 20, { color: "#120c24", stroke: false });
          ctx.restore();
          if (mouse.clicked && hovRes) {
            game.paused = false;
            game.onlinePausedBy = null;
            netAcc = 0;
            NET.send({ t: "pause", paused: false, by: NET.localSlot });
            SFX.select();
          }
        }
        const hovLeave = mouseIn(btnLeave.x, btnLeave.y, btnLeave.w, btnLeave.h);
        ctx.save();
        ctlRoundRect(btnLeave.x, btnLeave.y, btnLeave.w, btnLeave.h, 10);
        ctx.fillStyle = hovLeave ? "#ff4d5e" : "#e8384f";
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#120c24";
        ctx.stroke();
        richText("🚪 ABANDONAR", btnLeave.x + btnLeave.w / 2, btnLeave.y + btnLeave.h / 2 + 2, 20, { color: "#ffffff", stroke: "#120c24", lw: 3 });
        ctx.restore();

        pixelText(
          iPaused ? "[ESC] REANUDAR  ·  [BACKSPACE] ABANDONAR SALA" : "[BACKSPACE] ABANDONAR SALA",
          W / 2,
          440,
          11,
          "#ffe14a"
        );
        if (jp("Backspace") || (mouse.clicked && hovLeave)) {
          game.paused = false;
          game.onlinePausedBy = null;
          setScene("menu");
        }
      } else {
        richText("JUEGO EN PAUSA", W / 2, 220, 62, { color: "#ffd23b" });
        richText("PULSA [ESC / START] CONTINUAR · [M / F1] PODERES · [BACKSPACE / B] MENÚ", W / 2, 320, 24, { color: "#ffffff" });
        if (jp("KeyM")) {
          game.movesReturn = "fight";
          setScene("moves");
          return;
        }
        if (jp("Backspace")) {
          game.paused = false;
          setScene("menu");
        }
      }
    }
  }

  /* ---------------- Escena 7: RESULTADO DE LA PELEA ---------------- */
  function sceneResult(dt) {
    const w = game.winner || game.p1 || { def: CHARS.luisluis, skin: 0 };
    ctx.fillStyle = (w.def && w.def.panel) || "#14207a";
    ctx.fillRect(0, 0, W, H);

    portrait(w.def, 90, 110, 380, 460, false, w.skin);
    if (w.def.isCyclist && isDrawable(IMG["bike-49-flame"])) {
      ctx.drawImage(IMG["bike-49-flame"], 500, 380, 310, 210);
    } else if (w.def.key === "nekevera" && isDrawable(IMG["nekevera-canguro"])) {
      const kim = IMG["nekevera-canguro"];
      const kh = 240;
      const kw = (kh * (kim.naturalWidth || kim.width)) / (kim.naturalHeight || kim.height);
      ctx.drawImage(kim, 560, 355, kw, kh);
    }

    richText(isSmashMode() ? `¡CAMPEÓN SMASH: ${w.def.name}!` : `¡VICTORIA DE ${w.def.name}!`, 820, 185, w.def.name.length > 18 ? 28 : 48, { color: "#ffd23b" });
    const winQuote = (w.def && w.def.win && w.def.win[1]) || "¡VICTORIA!";
    richText(`"${winQuote}"`, 820, 275, 22, { color: "#ffffff" });
    const isStoryMidWin = game.mode === 0 && w === game.p1 && game.ladderPos + 1 < game.ladder.length;
    const isStoryLoss = game.mode === 0 && w !== game.p1;
    const canRenewStory = isStoryLoss && (game.storyRenewalsLeft || 0) > 0;
    const goToCreditsAfterResult = isSmashMode() || (game.mode === 0 && !isStoryMidWin && !canRenewStory);
    const autoCreditsAfterResult = isSmashMode() || (game.mode === 0 && w === game.p1 && !isStoryMidWin);

    if (canRenewStory) {
      // Opción arcade "Renovar Contrato" en Modo Historia (máximo 5 veces)
      const used = game.storyRenewalsUsed || 0;
      const left = game.storyRenewalsLeft || 0;
      const jokes = [
        "🍺 ¡SALIÓ CARRETE SEGUNDO DÍA SEGUIDO, APAÑAI?!",
        "🥃 ¡TERCER DÍA AL HILO! ¿SE RENUEVA CONTRATO O TE DIO LA PÁJARA?!",
        "🔥 ¡CUARTO DÍA DE CARRETE! EL HÍGADO PIDE TREGUA, ¿APAÑAI IGUAL?!",
        "⚡ ¡QUINTO DÍA SEGUIDO! YA ERES LEYENDA DEL CARRETE, ¿OTRA MÁS?!",
        "🚨 ¡ÚLTIMA RENOVACIÓN (5/5)! ¡SEXTO DÍA SEGUIDO O PA' LA CASA!",
      ];
      const jokeTxt = jokes[Math.min(used, jokes.length - 1)];

      const boxX = 505, boxY = 325, boxW = 710, boxH = 275;
      ctx.save();
      ctlRoundRect(boxX, boxY, boxW, boxH, 16);
      ctx.fillStyle = "rgba(12, 8, 28, 0.92)";
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#ffd23b";
      ctx.stroke();

      richText("¿RENOVAR CONTRATO?", boxX + boxW / 2, boxY + 38, 34, { color: "#ffd23b" });
      richText(jokeTxt, boxX + boxW / 2, boxY + 86, 18, { color: "#ffffff", stroke: "#14101f", lw: 4 });

      // Indicador visual de contratos restantes (5 fichas)
      pixelText(`RENOVACIONES RESTANTES: ${left} / 5`, boxX + boxW / 2, boxY + 124, 11, left === 1 ? "#ff5252" : "#3ff0ff");
      for (let i = 0; i < 5; i++) {
        const cx = boxX + boxW / 2 + (i - 2) * 44;
        const cy = boxY + 154;
        const avail = i < left;
        ctx.fillStyle = avail ? "#ffd23b" : "rgba(255,255,255,0.12)";
        ctx.strokeStyle = avail ? "#14101f" : "rgba(255,255,255,0.28)";
        ctx.lineWidth = 2.5;
        ctlRoundRect(cx - 15, cy - 12, 30, 24, 6);
        ctx.fill();
        ctx.stroke();
        pixelText(avail ? "🍺" : "✕", cx, cy + 1, 11, avail ? "#14101f" : "#ff5252", "center", null);
      }

      const btnYes = { x: boxX + 34, y: boxY + 190, w: 345, h: 62 };
      const btnNo = { x: boxX + 398, y: boxY + 190, w: 278, h: 62 };
      const hoverYes = mouseIn(btnYes.x, btnYes.y, btnYes.w, btnYes.h);
      const hoverNo = mouseIn(btnNo.x, btnNo.y, btnNo.w, btnNo.h);
      if (mouse.moved) {
        if (hoverYes) game.renewChoice = 0;
        else if (hoverNo) game.renewChoice = 1;
      }
      if (uiLeft() || uiRight() || uiUp() || uiDown()) {
        game.renewChoice = game.renewChoice === 0 ? 1 : 0;
        SFX.move();
      }

      const drawRenewBtn = (b, label, active, col) => {
        ctx.save();
        ctlRoundRect(b.x, b.y, b.w, b.h, 12);
        ctx.fillStyle = active ? col : "rgba(30, 22, 58, 0.9)";
        ctx.fill();
        ctx.lineWidth = active ? 4 : 2;
        ctx.strokeStyle = active ? "#ffffff" : "rgba(255,255,255,0.35)";
        ctx.stroke();
        richText(label, b.x + b.w / 2, b.y + b.h / 2 + 2, 20, { color: active ? "#14101f" : "#ffffff", stroke: active ? false : "#14101f", lw: 3 });
        ctx.restore();
      };
      drawRenewBtn(btnYes, "¡SÍ, APAÑO! (RENOVAR)", game.renewChoice === 0, "#3bff7a");
      drawRenewBtn(btnNo, "PA' LA CASA (MENÚ)", game.renewChoice === 1, "#ff4d5e");
      ctx.restore();

      pixelText("← / → ELEGIR · [ENTER / ESPACIO] CONFIRMAR · [ESC] MENÚ", boxX + boxW / 2, boxY + boxH + 26, 10, "#9fe3ff");

      const clickedYes = mouse.clicked && game.t > 0.35 && hoverYes;
      const clickedNo = mouse.clicked && game.t > 0.35 && hoverNo;
      if (clickedYes || (uiConfirm() && game.renewChoice === 0)) {
        game.storyRenewalsLeft = Math.max(0, left - 1);
        game.storyRenewalsUsed = used + 1;
        SFX.max();
        setScene("vs");
      } else if (clickedNo || (uiConfirm() && game.renewChoice === 1) || uiBack()) {
        SFX.back();
        setScene("menu");
      }
      return;
    }

    if (isSmashMode()) {
      pixelText(`VIDAS RESTANTES: ${w.stocks || 0}   ·   K.O.s LOGRADOS: ${w.smashKOs || 0}`, 820, 355, 14, "#3ff0ff");
    } else if (game.mode === 0 && w === game.p1 && game.ladder[game.ladderPos] === BOSS) {
      pixelText("🏆 ¡DERROTASTE AL JEFE FINAL DE PARÍS! SIMONE DESBLOQUEADO 🎪🇫🇷", 820, 355, 12, "#7dff4d");
    } else if (isStoryLoss) {
      pixelText("🚫 ¡SE ACABARON LAS 5 RENOVACIONES DE CONTRATO! ¡PA' LA CASA A DORMIR LA CAÑA!", 820, 355, 11, "#ff5252");
    }
    if (isOnlineMode()) {
      if (isOnlineFfa()) {
        const humans = NET.getHumanSlots();
        const readyCnt = humans.filter((s) => game.ffaRematch[s]).length;
        const iReady = !!game.ffaRematch[NET.localSlot];
        const statusTxt = iReady
          ? `⏳ ESPERANDO REVANCHA (${readyCnt}/${humans.length} LISTOS)...`
          : `PULSA [ENTER] PARA REVANCHA (${readyCnt}/${humans.length}) · [C] LUCHADORES · [ESC] SALIR`;
        pixelText(`🌐 FFA SALA ${NET.roomCode} · PING ${NET.rttMs || "--"}ms`, 820, 390, 12, "#59ff9a");
        pixelText(statusTxt, 820, 560, 11, "#ffe14a");
        if (!iReady && (uiConfirm() || (mouse.clicked && game.t > 0.35))) {
          SFX.select();
          game.ffaRematch[NET.localSlot] = true;
          NET.send({ t: "rematch", slot: NET.localSlot });
          if (NET.isHost() && humans.every((s) => game.ffaRematch[s])) {
            netHostStartVS();
          }
        }
      } else {
        const statusTxt = game.onlineRematchLocal
          ? "⏳ ESPERANDO QUE EL RIVAL ACEPTE LA REVANCHA..."
          : game.onlineRematchRemote
            ? "🔥 ¡EL RIVAL PIDE REVANCHA! PULSA [ENTER] PARA ACEPTAR"
            : "PULSA [ENTER / ESPACIO] PARA REVANCHA · [C] CAMBIAR LUCHADOR · [ESC] SALIR";
        pixelText(`🌐 SALA ${NET.roomCode} · PING ${NET.rttMs || "--"}ms`, 820, 355, 12, "#59ff9a");
        pixelText(statusTxt, 820, 560, 11, "#ffe14a");
        if (!game.onlineRematchLocal && (uiConfirm() || (mouse.clicked && game.t > 0.35))) {
          SFX.select();
          game.onlineRematchLocal = true;
          NET.send({ t: "rematch", slot: NET.localSlot });
          if (NET.isHost() && game.onlineRematchRemote) {
            netHostStartVS();
          }
        }
      }
      if (jp("KeyC")) {
        SFX.select();
        NET.send({ t: "to_select" });
        if (isOnlineFfa()) {
          game.ffaReady = [false, false, false, false];
          game.selCursorP1 = game.ffaSel[NET.localSlot] || 0;
          game.selP1 = game.selCursorP1;
        }
        setScene("select");
        netSendSelectState();
      }
      if (uiBack()) {
        SFX.back();
        setScene("menu");
      }
      return;
    }

    const promptMsg = autoCreditsAfterResult
      ? `PULSA [ENTER / ESPACIO] PARA CRÉDITOS (AUTO EN ${Math.max(1, Math.ceil(4.5 - game.t))}s) · [ESC] MENÚ`
      : goToCreditsAfterResult
        ? "PULSA [ENTER / ESPACIO] PARA VER LOS CRÉDITOS · [ESC] MENÚ"
        : "PULSA [ENTER / ESPACIO] PARA CONTINUAR O [ESC] PARA VOLVER AL MENÚ";
    pixelText(promptMsg, 820, 560, 11, "#3ff0ff");

    if (uiConfirm() || (mouse.clicked && game.t > 0.35)) {
      SFX.select();
      if (isStoryMidWin) {
        game.ladderPos++;
        game.stageIdx = (game.stageIdx + 1) % STAGES.length;
        setScene("vs");
      } else if (goToCreditsAfterResult) {
        setScene("credits");
      } else {
        setScene("menu");
      }
    } else if (autoCreditsAfterResult && game.t >= 4.5) {
      setScene("credits");
    }
    if (uiBack()) {
      setScene("menu");
    }
  }

  /* ---------------- Escenas informativas: MOVIMIENTOS, CONTROLES, MANDOS, SECRETOS Y CRÉDITOS ---------------- */
  function sceneMoves(dt) {
    ctx.fillStyle = "#14102e";
    ctx.fillRect(0, 0, W, H);
    const visRoster = ROSTER.filter((rk) => !isCharLocked(rk));
    const k = visRoster[game.movesChar % visRoster.length] || "luisluis";
    const def = CHARS[k];

    if (uiLeft()) {
      game.movesChar = (game.movesChar + visRoster.length - 1) % visRoster.length;
      SFX.move();
    }
    if (uiRight()) {
      game.movesChar = (game.movesChar + 1) % visRoster.length;
      SFX.move();
    }

    richText(`LISTA DE PODERES: < ${def.name} >`, W / 2, 62, 46, { color: "#ffd23b" });
    portrait(def, 64, 120, 240, 320, false, 0);

    def.movelist.forEach((row, i) => {
      const y = 145 + i * 64;
      ctx.fillStyle = "rgba(32, 24, 68, 0.9)";
      ctx.fillRect(340, y - 24, 860, 48);
      ctx.strokeStyle = "#3ff0ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(340, y - 24, 860, 48);
      glyphText(row[0], 365, y, 13, "#ffd23b", "left");
      richText(row[1], 1175, y, 24, { color: "#ffffff", align: "right" });
    });

    pixelText("FLECHAS IZQ/DER: CAMBIAR PERSONAJE · [ESC / ENTER]: VOLVER", W / 2, H - 34, 12, "#9fe3ff");
    if (mouse.clicked) {
      if (mouse.y > H - 90) {
        SFX.back();
        setScene(game.movesReturn || "menu");
      } else if (mouse.x < 340) {
        game.movesChar = (game.movesChar + visRoster.length - 1) % visRoster.length;
        SFX.move();
      } else if (mouse.x > W - 260) {
        game.movesChar = (game.movesChar + 1) % visRoster.length;
        SFX.move();
      }
    }
    if (uiBack() || uiConfirm()) {
      SFX.back();
      setScene(game.movesReturn || "menu");
    }
  }

  const controlsUI = {
    tab: 0, // 0 = EN LA PELEA, 1 = EN LOS MENÚS
    charIdx: 0,
    fighter: null,
    holdBackT: 0,
    rStickLatch: 0,
    lastAction: "",
    lastActionCol: "#ffd23b",
    lastActionT: 0,
    flash: {},
  };

  function clearControlsState() {
    particles = [];
    sparks = [];
    projectiles = [];
    texts = [];
    bubbles = [];
    assists = [];
  }

  function makeControlsFighter(charKey) {
    const def = CHARS[charKey] || CHARS.luisluis;
    const f = new Fighter(def, 0, false);
    f.x = 1050;
    f.y = 0;
    f.facing = 1;
    f.power = 150;
    f.assistCd = 0;
    return f;
  }

  function resetControlsState() {
    clearControlsState();
    const visRoster = ROSTER.filter((rk) => !isCharLocked(rk));
    const selKey = ROSTER[game.selP1] || "luisluis";
    const idx = visRoster.indexOf(selKey);
    controlsUI.charIdx = idx >= 0 ? idx : 0;
    controlsUI.fighter = makeControlsFighter(visRoster[controlsUI.charIdx] || "luisluis");
    controlsUI.holdBackT = 0;
    controlsUI.rStickLatch = 0;
    controlsUI.lastAction = "";
    controlsUI.lastActionT = 0;
    controlsUI.flash = {};
  }

  function ctlRoundRect(x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function sceneControls(dt) {
    const visRoster = ROSTER.filter((rk) => !isCharLocked(rk));
    if (!controlsUI.fighter && visRoster.length) {
      controlsUI.fighter = makeControlsFighter(visRoster[0]);
    }

    // --- 1. Fondo arcade oscuro estilo referencia ---
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#1c1238");
    bgGrad.addColorStop(0.5, "#120c26");
    bgGrad.addColorStop(1, "#0b0718");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const glowGrad = ctx.createRadialGradient(420, 360, 40, 420, 360, 460);
    glowGrad.addColorStop(0, "rgba(118, 66, 210, 0.24)");
    glowGrad.addColorStop(1, "rgba(12, 8, 24, 0)");
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, W, H);

    // --- 2. Título CONTROL y Pestañas EN LA PELEA / EN LOS MENÚS / POR PERSONAJE ---
    richText("CONTROL", W / 2, 34, 34, { color: "#ffd23b" });

    const tabW = 196, tabH = 34, tabGap = 14;
    const totalTabsW = tabW * 3 + tabGap * 2;
    const tabStartX = W / 2 - totalTabsW / 2;
    const tabY = 60;
    const tabs = [
      { x: tabStartX, label: "EN LA PELEA", idx: 0 },
      { x: tabStartX + tabW + tabGap, label: "EN LOS MENÚS", idx: 1 },
      { x: tabStartX + (tabW + tabGap) * 2, label: "POR PERSONAJE", idx: 2 },
    ];
    for (const tb of tabs) {
      const active = controlsUI.tab === tb.idx;
      ctx.save();
      ctlRoundRect(tb.x, tabY, tabW, tabH, 10);
      ctx.fillStyle = active ? "#ffd23b" : "#181236";
      ctx.fill();
      ctx.lineWidth = active ? 3 : 2;
      ctx.strokeStyle = active ? "#ffffff" : "#4b3d7a";
      ctx.stroke();
      ctx.restore();
      pixelText(tb.label, tb.x + tabW / 2, tabY + tabH / 2 + 1, 10, active ? "#140e29" : "#d9d4f2", "center", null);
      if (mouse.clicked && mouseIn(tb.x, tabY, tabW, tabH)) {
        if (controlsUI.tab !== tb.idx) {
          controlsUI.tab = tb.idx;
          SFX.move();
        }
      }
    }

    // Cambio de pestaña con TAB, PageUp/PageDown o Stick Derecho
    const raw0 = pads.raw[0] || {};
    const edge0 = pads.edge[0] || {};
    const rax = raw0.rax || 0;
    let rStickFlip = false;
    if (Math.abs(rax) > 0.55) {
      if (!controlsUI.rStickLatch) {
        controlsUI.rStickLatch = rax > 0 ? 1 : -1;
        rStickFlip = true;
      }
    } else {
      controlsUI.rStickLatch = 0;
    }
    if (jp("Tab") || jp("PageDown") || (rStickFlip && rax > 0)) {
      controlsUI.tab = (controlsUI.tab + 1) % 3;
      SFX.move();
    } else if (jp("PageUp") || (rStickFlip && rax < 0)) {
      controlsUI.tab = (controlsUI.tab + 2) % 3;
      SFX.move();
    }

    // --- 3. Lectura unificada de inputs (Teclado + Mando) ---
    const ctl = controlState("solo", true);
    const activeBtns = {
      lt: !!(raw0.lt || keys.has("q") || ctl.dash),
      lb: !!(raw0.lb || keys.has("t") || ctl.taunt),
      rt: !!(raw0.rt || keys.has("r") || keys.has(" ") || keys.has("p") || ctl.special),
      rb: !!(raw0.rb || keys.has("e") || keys.has("o") || ctl.assist),
      y: !!(raw0.y || keys.has("v") || keys.has("i") || ctl.hpunch),
      b: !!(raw0.b || keys.has("b") || keys.has("k") || ctl.hkick),
      a: !!(raw0.a || keys.has("g") || keys.has("j") || ctl.kick),
      x: !!(raw0.x || keys.has("f") || keys.has("u") || ctl.punch),
      start: !!(raw0.start || keys.has("enter")),
      back: !!(raw0.back || keys.has("escape")),
      lstick: !!(ctl.left || ctl.right || ctl.upHeld || ctl.down || Math.abs((pads.axes[0] || [0])[0]) > 0.25 || Math.abs((pads.axes[0] || [0, 0])[1]) > 0.25),
      dpad: !!(raw0.left || raw0.right || raw0.up || raw0.down || keys.has("arrowleft") || keys.has("arrowright") || keys.has("arrowup") || keys.has("arrowdown")),
    };
    for (const k in activeBtns) {
      if (activeBtns[k]) controlsUI.flash[k] = 0.22;
      else controlsUI.flash[k] = Math.max(0, (controlsUI.flash[k] || 0) - dt);
    }
    const isLit = (k) => (controlsUI.flash[k] || 0) > 0;

    // --- 4 y 5. Panel Izquierdo: Ficha por Personaje (Tab 2) o Diagrama del Mando Xbox (Tabs 0 y 1) ---
    if (controlsUI.tab === 2) {
      const cf = controlsUI.fighter;
      const cd = cf ? cf.def : CHARS.luisluis;
      const st = cd.styleInfo || STYLE_STATS.balanced;
      const px = 24, py = 114, pw = 798, ph = 516;

      ctx.save();
      ctlRoundRect(px, py, pw, ph, 14);
      ctx.fillStyle = "rgba(16, 11, 34, 0.96)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = cd.nameCol || "#ffd23b";
      ctx.stroke();
      ctx.restore();

      // Barra rápida de selección de los 11 personajes
      const pillGap = 4;
      const pillW = Math.floor((pw - 24 - pillGap * (visRoster.length - 1)) / Math.max(1, visRoster.length));
      visRoster.forEach((rk, idx) => {
        const rx = px + 12 + idx * (pillW + pillGap);
        const ry = py + 10;
        const sel = idx === controlsUI.charIdx;
        const rdef = CHARS[rk];
        ctx.save();
        ctlRoundRect(rx, ry, pillW, 24, 6);
        ctx.fillStyle = sel ? (rdef?.nameCol || "#ffd23b") : "#1e1640";
        ctx.fill();
        ctx.strokeStyle = sel ? "#ffffff" : "#4b3d7a";
        ctx.lineWidth = sel ? 2 : 1;
        ctx.stroke();
        ctx.restore();
        pixelText((rdef?.short || rk).slice(0, 7), rx + pillW / 2, ry + 13, 7, sel ? "#140e29" : "#d9d4f2", "center", null);
        if (mouse.clicked && mouseIn(rx, ry, pillW, 24) && idx !== controlsUI.charIdx) {
          controlsUI.charIdx = idx;
          controlsUI.fighter = makeControlsFighter(rk);
          clearControlsState();
          SFX.move();
        }
      });

      // Encabezado del personaje (Retrato + Nombre + Subtítulo + Estilo)
      portrait(cd, px + 16, py + 44, 66, 66, false, 0);
      richText(cd.name, px + 94, py + 62, cd.name.length > 22 ? 19 : 24, { color: cd.nameCol || "#ffd23b", align: "left", stroke: "#140e29", lw: 4 });
      pixelText(`${cd.title || ""}  ·  APOYO: ${(cd.assistPartnerLabel || "").toUpperCase()}`, px + 94, py + 86, 9, "#d9d4f2", "left", null);
      // Badge de estilo
      ctx.save();
      ctlRoundRect(px + pw - 156, py + 50, 140, 28, 8);
      ctx.fillStyle = st.col || "#3ff0ff";
      ctx.fill();
      pixelText(`ESTILO: ${st.label}`, px + pw - 86, py + 65, 8, "#140e29", "center", null);
      ctx.restore();
      pixelText(`HP ${st.hp} · VEL ${st.speed} · DAÑO x${st.dmgMult}`, px + pw - 16, py + 92, 8, "#b7c4e8", "right", null);

      // Filas de acciones personalizadas con botones + nombre de chiste + descripción
      const rows = [
        { btn: "↓↘→+X / O", tag: "PODER (0B)", col: "#3ff0ff", name: cd.special?.name || "Poder", desc: cd.special?.desc || "" },
        { btn: "↓↙←+A / Q / LT", tag: "DASH", col: "#3bff7a", name: cd.dashMove?.name || "Dash", desc: cd.dashMove?.desc || "" },
        { btn: "L / R / RT", tag: "SÚPER (1B)", col: "#ffd23b", name: cd.superMove?.name || "Súper", desc: cd.superMove?.desc || "" },
        { btn: "M / H / ←+RT", tag: "ULTRA (2B)", col: "#ff66ff", name: cd.ultraMove?.name || "Ultra", desc: cd.ultraMove?.desc || "" },
        { btn: "E / P / RB", tag: "APOYO", col: "#58a8ff", name: `Llama a ${cd.assistPartnerLabel || "Aliado"}`, desc: `"${cd.voiceLines?.assist || ""}"` },
        { btn: "C / ↓↓+Y", tag: "NIMBUSALITY", col: "#ff3b4e", name: cd.fatalMove?.name || "Remate", desc: cd.fatalMove?.desc || "" },
        { btn: "T / LB", tag: "BURLA (+PODER)", col: "#ff9a1f", name: "Provocación", desc: `"${cd.voiceLines?.taunt || ""}"` },
        { btn: "X→X→Y→B · ←+X", tag: "COMBOS BASE", col: "#cbd5e1", name: "Cadena / Gancho (→↓↘+Y) / Agarre", desc: "F/U Puño · V/I Fuerte · G/J Patada · B/K Barrida" },
      ];

      rows.forEach((rw, i) => {
        const ry = py + 122 + i * 48;
        ctx.save();
        ctlRoundRect(px + 14, ry, pw - 28, 42, 8);
        ctx.fillStyle = i % 2 === 0 ? "rgba(30, 22, 62, 0.92)" : "rgba(22, 16, 48, 0.92)";
        ctx.fill();
        ctx.strokeStyle = "rgba(120, 100, 190, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Badge de botones a la izquierda
        ctlRoundRect(px + 20, ry + 5, 174, 32, 6);
        ctx.fillStyle = "#120c26";
        ctx.fill();
        ctx.strokeStyle = rw.col;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        pixelText(rw.tag, px + 107, ry + 14, 7, rw.col, "center", null);
        pixelText(rw.btn, px + 107, ry + 28, 8, "#ffffff", "center", null);

        // Nombre del ataque (chiste) + descripción
        const nameTxt = String(rw.name || "").slice(0, 44);
        const descTxt = String(rw.desc || "").slice(0, 74);
        pixelText(nameTxt, px + 206, ry + 15, 10, rw.col, "left", null);
        pixelText(descTxt, px + 206, ry + 31, 8, "#e2e8f0", "left", null);
      });
    } else {
    // --- 4. Dibujo del Mando Xbox (Centro-Izquierda) ---
    const cx = 420;
    const cy = 376;

    // Gatillos superiores LT / RT
    const drawTrigger = (tx, ty, label, lit, tilt) => {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(tilt);
      ctlRoundRect(-28, -18, 56, 32, 8);
      ctx.fillStyle = lit ? "#ffd23b" : "#dce2ef";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = lit ? "#ffffff" : "#120c24";
      ctx.stroke();
      pixelText(label, 0, 0, 10, "#140e29", "center", null);
      ctx.restore();
    };
    drawTrigger(cx - 88, cy - 116, "LT", isLit("lt"), -0.22);
    drawTrigger(cx + 88, cy - 116, "RT", isLit("rt"), 0.22);

    // Bumpers LB / RB
    const drawBumper = (bx, by, label, lit, dir) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bx - 52 * dir, by + 10);
      ctx.quadraticCurveTo(bx - 12 * dir, by - 16, bx + 48 * dir, by - 10);
      ctx.lineTo(bx + 44 * dir, by + 10);
      ctx.quadraticCurveTo(bx - 8 * dir, by + 4, bx - 46 * dir, by + 18);
      ctx.closePath();
      ctx.fillStyle = lit ? "#5cf2ff" : "#e9eef8";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = lit ? "#ffffff" : "#120c24";
      ctx.stroke();
      pixelText(label, bx + 6 * dir, by - 1, 9, "#140e29", "center", null);
      ctx.restore();
    };
    drawBumper(cx - 84, cy - 84, "LB", isLit("lb"), 1);
    drawBumper(cx + 84, cy - 84, "RB", isLit("rb"), -1);

    // Cuerpo blanco del mando
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy - 82);
    ctx.quadraticCurveTo(cx, cy - 92, cx + 72, cy - 82);
    ctx.quadraticCurveTo(cx + 128, cy - 76, cx + 144, cy - 14);
    ctx.quadraticCurveTo(cx + 162, cy + 72, cx + 132, cy + 114);
    ctx.quadraticCurveTo(cx + 102, cy + 138, cx + 76, cy + 92);
    ctx.quadraticCurveTo(cx + 56, cy + 54, cx, cy + 54);
    ctx.quadraticCurveTo(cx - 56, cy + 54, cx - 76, cy + 92);
    ctx.quadraticCurveTo(cx - 102, cy + 138, cx - 132, cy + 114);
    ctx.quadraticCurveTo(cx - 162, cy + 72, cx - 144, cy - 14);
    ctx.quadraticCurveTo(cx - 128, cy - 76, cx - 72, cy - 82);
    ctx.closePath();
    const bodyGrad = ctx.createLinearGradient(cx, cy - 88, cx, cy + 120);
    bodyGrad.addColorStop(0, "#ffffff");
    bodyGrad.addColorStop(0.65, "#edf1fa");
    bodyGrad.addColorStop(1, "#cfd6e6");
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#100b1e";
    ctx.stroke();
    ctx.restore();

    // Óvalo central (Back, Logo X, Start)
    ctx.save();
    ctlRoundRect(cx - 58, cy - 42, 116, 46, 23);
    ctx.fillStyle = "#e1e6f2";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#9da6be";
    ctx.stroke();

    // Botón Back (◄)
    ctlRoundRect(cx - 46, cy - 26, 20, 14, 7);
    ctx.fillStyle = isLit("back") ? "#ffd23b" : "#3a3d4d";
    ctx.fill();
    ctx.strokeStyle = "#141024";
    ctx.lineWidth = 2;
    ctx.stroke();
    pixelText("◀", cx - 36, cy - 19, 7, "#ffffff", "center", null);

    // Botón Start (►)
    ctlRoundRect(cx + 26, cy - 26, 20, 14, 7);
    ctx.fillStyle = isLit("start") ? "#ffd23b" : "#3a3d4d";
    ctx.fill();
    ctx.strokeStyle = "#141024";
    ctx.lineWidth = 2;
    ctx.stroke();
    pixelText("▶", cx + 36, cy - 19, 7, "#ffffff", "center", null);

    // Botón Central X
    ctx.beginPath();
    ctx.arc(cx, cy - 19, 17, 0, Math.PI * 2);
    ctx.fillStyle = "#22b838";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#181424";
    ctx.stroke();
    pixelText("X", cx, cy - 18, 12, "#ffffff", "center", null);
    ctx.restore();

    // Stick Izquierdo (L)
    const lsx = cx - 90, lsy = cy - 18;
    const axL = (pads.axes[0] || [0, 0])[0] || (ctl.right ? 1 : ctl.left ? -1 : 0);
    const ayL = (pads.axes[0] || [0, 0])[1] || (ctl.down ? 1 : ctl.upHeld ? -1 : 0);
    ctx.save();
    ctx.beginPath();
    ctx.arc(lsx, lsy, 26, 0, Math.PI * 2);
    ctx.fillStyle = "#484d5e";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = isLit("lstick") ? "#5cf2ff" : "#141024";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lsx + clamp(axL, -1, 1) * 9, lsy + clamp(ayL, -1, 1) * 9, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#242733";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#6c7288";
    ctx.stroke();
    ctx.restore();

    // Cruceta (+)
    const dpx = cx - 48, dpy = cy + 44;
    ctx.save();
    ctx.beginPath();
    ctx.arc(dpx, dpy, 24, 0, Math.PI * 2);
    ctx.fillStyle = "#d4dae8";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#141024";
    ctx.stroke();
    ctx.fillStyle = isLit("dpad") ? "#5cf2ff" : "#3a3e4d";
    ctx.fillRect(dpx - 6, dpy - 17, 12, 34);
    ctx.fillRect(dpx - 17, dpy - 6, 34, 12);
    ctx.strokeStyle = "#141024";
    ctx.lineWidth = 2;
    ctx.strokeRect(dpx - 6, dpy - 17, 12, 34);
    ctx.strokeRect(dpx - 17, dpy - 6, 34, 12);
    ctx.restore();

    // Stick Derecho (R)
    const rsx = cx + 48, rsy = cy + 44;
    const axR = raw0.rax || 0;
    const ayR = raw0.ray || 0;
    ctx.save();
    ctx.beginPath();
    ctx.arc(rsx, rsy, 24, 0, Math.PI * 2);
    ctx.fillStyle = "#484d5e";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = Math.abs(axR) > 0.35 ? "#ffd23b" : "#141024";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rsx + clamp(axR, -1, 1) * 8, rsy + clamp(ayR, -1, 1) * 8, 15, 0, Math.PI * 2);
    ctx.fillStyle = "#242733";
    ctx.fill();
    ctx.restore();

    // Botones A, B, X, Y
    const faceBtns = [
      { key: "y", lbl: "Y", x: cx + 92, y: cy - 42, col: "#f5b800", txt: "#140e29" },
      { key: "b", lbl: "B", x: cx + 118, y: cy - 16, col: "#e02828", txt: "#ffffff" },
      { key: "a", lbl: "A", x: cx + 92, y: cy + 10, col: "#26b83a", txt: "#ffffff" },
      { key: "x", lbl: "X", x: cx + 66, y: cy - 16, col: "#2278e8", txt: "#ffffff" },
    ];
    for (const fb of faceBtns) {
      const lit = isLit(fb.key);
      ctx.save();
      if (lit) {
        ctx.shadowColor = fb.col;
        ctx.shadowBlur = 18;
      }
      ctx.beginPath();
      ctx.arc(fb.x, fb.y, lit ? 16 : 14, 0, Math.PI * 2);
      ctx.fillStyle = fb.col;
      ctx.fill();
      ctx.lineWidth = lit ? 3.5 : 2.5;
      ctx.strokeStyle = lit ? "#ffffff" : "#141024";
      ctx.stroke();
      pixelText(fb.lbl, fb.x, fb.y + 1, 10, fb.txt, "center", null);
      ctx.restore();
    }

    // --- 5. Tarjetas de Callouts + Líneas guía ---
    const drawCallout = (cfg) => {
      const lit = isLit(cfg.key);
      const borderCol = lit ? "#5cf2ff" : cfg.border || "#4c3e82";
      // Línea guía
      ctx.save();
      ctx.strokeStyle = lit ? "#5cf2ff" : cfg.lineCol || "#72b8d8";
      ctx.lineWidth = lit ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(cfg.lx, cfg.ly);
      if (cfg.mx !== undefined) ctx.lineTo(cfg.mx, cfg.my);
      ctx.lineTo(cfg.tx, cfg.ty);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cfg.tx, cfg.ty, lit ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = lit ? "#ffffff" : cfg.lineCol || "#72b8d8";
      ctx.fill();
      ctx.restore();

      // Tarjeta
      ctx.save();
      if (lit) {
        ctx.shadowColor = borderCol;
        ctx.shadowBlur = 16;
      }
      ctlRoundRect(cfg.x, cfg.y, cfg.w, cfg.h, 8);
      ctx.fillStyle = lit ? "rgba(44, 30, 88, 0.96)" : "rgba(20, 15, 44, 0.92)";
      ctx.fill();
      ctx.lineWidth = lit ? 3 : 2;
      ctx.strokeStyle = borderCol;
      ctx.stroke();
      ctx.restore();

      // Badge izquierdo
      const bx = cfg.x + 22;
      const by = cfg.y + cfg.h / 2;
      ctx.save();
      if (cfg.badgeShape === "circle") {
        ctx.beginPath();
        ctx.arc(bx, by, 13, 0, Math.PI * 2);
        ctx.fillStyle = cfg.badgeCol || "#4b4f63";
        ctx.fill();
        ctx.strokeStyle = "#100b1e";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctlRoundRect(bx - 16, by - 11, 32, 22, 6);
        ctx.fillStyle = cfg.badgeCol || "#4b4f63";
        ctx.fill();
        ctx.strokeStyle = "#100b1e";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      pixelText(cfg.badge, bx, by + 1, cfg.badge.length > 2 ? 7 : 9, cfg.badgeTxt || "#ffffff", "center", null);
      ctx.restore();

      // Textos
      pixelText(cfg.title, cfg.x + 44, cfg.y + (cfg.sub ? 18 : cfg.h / 2 + 1), 10, "#ffffff", "left", null);
      if (cfg.sub) {
        pixelText(cfg.sub, cfg.x + 44, cfg.y + 37, 8, "#b7c4e8", "left", null);
      }
    };

    const callouts =
      controlsUI.tab === 0
        ? [
            // Izquierda
            { key: "lt", x: 24, y: 156, w: 222, h: 52, badge: "LT", title: "CARRERA", sub: "TECLADO: Q", lx: 246, ly: 182, tx: cx - 88, ty: cy - 116 },
            { key: "lb", x: 24, y: 224, w: 222, h: 52, badge: "LB", title: "BURLA", sub: "+PODER · TECLADO: T", lx: 246, ly: 250, tx: cx - 96, ty: cy - 82 },
            { key: "lstick", x: 24, y: 332, w: 222, h: 52, badge: "L", badgeShape: "circle", title: "MOVERSE", sub: "↑ SALTA · ↓ SE AGACHA", lx: 246, ly: 358, tx: lsx - 12, ty: lsy },
            { key: "dpad", x: 24, y: 440, w: 222, h: 52, badge: "+", badgeShape: "circle", title: "MOVERSE", sub: "CRUCETA / WASD / FLECHAS", lx: 246, ly: 466, tx: dpx - 14, ty: dpy },
            // Centro arriba
            { key: "start", x: 326, y: 122, w: 188, h: 38, badge: "START", title: "PAUSA", lx: 456, ly: 160, tx: cx + 36, ty: cy - 19 },
            // Derecha
            { key: "rt", x: 584, y: 156, w: 236, h: 52, badge: "RT", title: "ESPECIAL", sub: "SÚPER · ULTRA (R / ESP)", lx: 584, ly: 182, tx: cx + 88, ty: cy - 116 },
            { key: "rb", x: 584, y: 222, w: 236, h: 52, badge: "RB", title: "ASISTENCIA", sub: "CADA 8S (TECLADO: E)", lx: 584, ly: 248, tx: cx + 96, ty: cy - 82 },
            { key: "y", x: 584, y: 290, w: 236, h: 52, badge: "Y", badgeShape: "circle", badgeCol: "#f5b800", badgeTxt: "#140e29", border: "#f5b800", lineCol: "#f5b800", title: "GOLPE FUERTE", sub: "TECLADO: V", lx: 584, ly: 316, tx: cx + 92, ty: cy - 42 },
            { key: "b", x: 584, y: 356, w: 236, h: 52, badge: "B", badgeShape: "circle", badgeCol: "#e02828", border: "#e02828", lineCol: "#e02828", title: "PATADA FUERTE", sub: "TECLADO: B", lx: 584, ly: 382, tx: cx + 118, ty: cy - 16 },
            { key: "a", x: 584, y: 422, w: 236, h: 52, badge: "A", badgeShape: "circle", badgeCol: "#26b83a", border: "#26b83a", lineCol: "#26b83a", title: "PATADA", sub: "TECLADO: G", lx: 584, ly: 448, tx: cx + 92, ty: cy + 10 },
            { key: "x", x: 584, y: 488, w: 236, h: 52, badge: "X", badgeShape: "circle", badgeCol: "#2278e8", border: "#2278e8", lineCol: "#2278e8", title: "GOLPE", sub: "TECLADO: F", lx: 584, ly: 514, mx: cx + 66, my: cy + 36, tx: cx + 66, ty: cy - 16 },
          ]
        : [
            { key: "lstick", x: 24, y: 240, w: 222, h: 52, badge: "L", badgeShape: "circle", title: "NAVEGAR", sub: "ARRIBA · ABAJO · IZQ · DER", lx: 246, ly: 266, tx: lsx - 12, ty: lsy },
            { key: "dpad", x: 24, y: 380, w: 222, h: 52, badge: "+", badgeShape: "circle", title: "NAVEGAR", sub: "FLECHAS / WASD", lx: 246, ly: 406, tx: dpx - 14, ty: dpy },
            { key: "lb", x: 24, y: 156, w: 222, h: 52, badge: "LB", title: "PÁGINA ANTERIOR", sub: "TECLADO: TAB", lx: 246, ly: 182, tx: cx - 96, ty: cy - 82 },
            { key: "start", x: 326, y: 122, w: 188, h: 38, badge: "START", title: "CONFIRMAR / PAUSA", lx: 456, ly: 160, tx: cx + 36, ty: cy - 19 },
            { key: "rb", x: 584, y: 156, w: 236, h: 52, badge: "RB", title: "PÁGINA SIGUIENTE", sub: "TECLADO: TAB", lx: 584, ly: 182, tx: cx + 96, ty: cy - 82 },
            { key: "y", x: 584, y: 240, w: 236, h: 52, badge: "Y", badgeShape: "circle", badgeCol: "#f5b800", badgeTxt: "#140e29", border: "#f5b800", lineCol: "#f5b800", title: "MODO / ALEATORIO", sub: "EN SELECCIÓN", lx: 584, ly: 266, tx: cx + 92, ty: cy - 42 },
            { key: "b", x: 584, y: 320, w: 236, h: 52, badge: "B", badgeShape: "circle", badgeCol: "#e02828", border: "#e02828", lineCol: "#e02828", title: "VOLVER / ATRÁS", sub: "TECLADO: ESC", lx: 584, ly: 346, tx: cx + 118, ty: cy - 16 },
            { key: "a", x: 584, y: 400, w: 236, h: 52, badge: "A", badgeShape: "circle", badgeCol: "#26b83a", border: "#26b83a", lineCol: "#26b83a", title: "CONFIRMAR", sub: "ENTER / ESPACIO", lx: 584, ly: 426, tx: cx + 92, ty: cy + 10 },
            { key: "x", x: 584, y: 480, w: 236, h: 52, badge: "X", badgeShape: "circle", badgeCol: "#2278e8", border: "#2278e8", lineCol: "#2278e8", title: "CAMBIAR SKIN", sub: "EN SELECCIÓN", lx: 584, ly: 506, mx: cx + 66, my: cy + 36, tx: cx + 66, ty: cy - 16 },
          ];
    callouts.forEach(drawCallout);
    }

    // --- 6. Arena de Prueba del Jugador en Vivo (Derecha) ---
    const pvX = 842, pvY = 114, pvW = 414, pvH = 516;
    ctx.save();
    ctlRoundRect(pvX, pvY, pvW, pvH, 14);
    ctx.fillStyle = "#100b22";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#3ff0ff";
    ctx.stroke();
    ctx.restore();

    // Encabezado del monitor + selector de personaje
    const f = controlsUI.fighter;
    const prevBtn = { x: pvX + 14, y: pvY + 14, w: 36, h: 32 };
    const nextBtn = { x: pvX + pvW - 50, y: pvY + 14, w: 36, h: 32 };
    pixelText("PRUEBA DE JUGADOR", pvX + pvW / 2, pvY + 12, 8, "#3ff0ff", "center", null);

    ctx.fillStyle = "#1d1542";
    ctx.fillRect(prevBtn.x, prevBtn.y + 8, prevBtn.w, prevBtn.h);
    ctx.fillRect(nextBtn.x, nextBtn.y + 8, nextBtn.w, nextBtn.h);
    ctx.strokeStyle = "#5cf2ff";
    ctx.lineWidth = 2;
    ctx.strokeRect(prevBtn.x, prevBtn.y + 8, prevBtn.w, prevBtn.h);
    ctx.strokeRect(nextBtn.x, nextBtn.y + 8, nextBtn.w, nextBtn.h);
    pixelText("◀", prevBtn.x + prevBtn.w / 2, prevBtn.y + 25, 11, "#ffd23b", "center", null);
    pixelText("▶", nextBtn.x + nextBtn.w / 2, nextBtn.y + 25, 11, "#ffd23b", "center", null);
    pixelText(f ? f.def.name : "LUIS LUIS", pvX + pvW / 2, pvY + 34, 11, "#ffd23b", "center", null);

    if (mouse.clicked && visRoster.length > 1) {
      if (mouseIn(prevBtn.x, prevBtn.y + 8, prevBtn.w, prevBtn.h)) {
        controlsUI.charIdx = (controlsUI.charIdx + visRoster.length - 1) % visRoster.length;
        controlsUI.fighter = makeControlsFighter(visRoster[controlsUI.charIdx]);
        clearControlsState();
        SFX.move();
      } else if (mouseIn(nextBtn.x, nextBtn.y + 8, nextBtn.w, nextBtn.h)) {
        controlsUI.charIdx = (controlsUI.charIdx + 1) % visRoster.length;
        controlsUI.fighter = makeControlsFighter(visRoster[controlsUI.charIdx]);
        clearControlsState();
        SFX.move();
      }
    }

    // Barra de poder y asistencia en vivo
    if (f) {
      f.power = clamp(Math.max(f.power, 120) + dt * 14, 0, MAX_POWER);
      const pPct = clamp(f.power / MAX_POWER, 0, 1);
      ctx.fillStyle = "#1c1538";
      ctx.fillRect(pvX + 18, pvY + 62, 230, 12);
      ctx.fillStyle = f.power >= 300 ? "#ff3b9a" : f.power >= 200 ? "#ffd23b" : "#3ff0ff";
      ctx.fillRect(pvX + 18, pvY + 62, 230 * pPct, 12);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pvX + 18, pvY + 62, 230, 12);
      pixelText(`PODER ${Math.floor(f.power / 100)}/3`, pvX + 20, pvY + 84, 8, "#9fe3ff", "left", null);
      const assistReady = (f.assistCd || 0) <= 0;
      pixelText(
        assistReady ? "ASISTENCIA: LISTA" : `ASISTENCIA: ${Math.ceil(f.assistCd)}S`,
        pvX + pvW - 18,
        pvY + 74,
        8,
        assistReady ? "#3bff7a" : "#ff9f43",
        "right",
        null
      );
    }

    // Área recortada del escenario en vivo (suelo exacto en GROUND = 622)
    ctx.save();
    ctlRoundRect(pvX + 4, pvY + 96, pvW - 8, pvH - 100, 10);
    ctx.clip();

    // Fondo del mini-escenario
    const stGrad = ctx.createLinearGradient(0, pvY + 96, 0, pvY + pvH);
    stGrad.addColorStop(0, "#1c1842");
    stGrad.addColorStop(0.75, "#2b2058");
    stGrad.addColorStop(1, "#181332");
    ctx.fillStyle = stGrad;
    ctx.fillRect(pvX, pvY + 96, pvW, pvH - 96);

    // Piso en GROUND
    ctx.fillStyle = "#221a46";
    ctx.fillRect(pvX, GROUND - 16, pvW, 40);
    ctx.strokeStyle = "#5cf2ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pvX, GROUND - 16);
    ctx.lineTo(pvX + pvW, GROUND - 16);
    ctx.stroke();

    // Detectar etiqueta de última acción
    const setAct = (txt, col = "#ffd23b") => {
      controlsUI.lastAction = txt;
      controlsUI.lastActionCol = col;
      controlsUI.lastActionT = 1.5;
    };
    if (ctl.punch) setAct(ctl.down ? "GOLPE BAJO (X / F)" : "GOLPE (X / F)", "#58a8ff");
    else if (ctl.hpunch) setAct(ctl.down ? "GANCHO (Y / V)" : "GOLPE FUERTE (Y / V)", "#ffd23b");
    else if (ctl.kick) setAct(ctl.down ? "PATADA BAJA (A / G)" : "PATADA (A / G)", "#3bff7a");
    else if (ctl.hkick) setAct(ctl.down ? "BARRIDA (B / B)" : "PATADA FUERTE (B / B)", "#ff4d5e");
    else if (ctl.powerKey) setAct(`PODER (1B): ${(f?.def?.special?.name || "PODER").toUpperCase()} (O)`, "#3ff0ff");
    else if (ctl.superKey) setAct(`SÚPER (2B): ${(f?.def?.superMove?.name || "SÚPER").toUpperCase()} (L)`, "#ffd23b");
    else if (ctl.ultraKey) setAct(`ULTRA (3B): ${(f?.def?.ultraMove?.name || "ULTRA").toUpperCase()} (M / H)`, "#ff66ff");
    else if (ctl.special) setAct(`AUTO PODER: ${(f?.def?.superMove?.name || "SÚPER").toUpperCase()} (R / RT)`, "#ffd23b");
    else if (ctl.assist) setAct(`APOYO: ${(f?.def?.assistPartnerLabel || "ALIADO").toUpperCase()} (E / P / RB)`, "#3ff0ff");
    else if (ctl.taunt) setAct("BURLA +PODER (LB / T)", "#5cf2ff");
    else if (ctl.dash) setAct(`DASH: ${(f?.def?.dashMove?.name || "DASH").toUpperCase()} (Q / LT)`, "#3bff7a");
    else if (ctl.up) setAct("SALTO (↑ / W)", "#ffffff");
    else if (ctl.down && f && !f.airborne) setAct("AGACHARSE (↓ / S)", "#b7c4e8");
    else if ((ctl.left || ctl.right) && f && !f.airborne && f.state === "walk") setAct("CAMINAR (← → / A D)", "#b7c4e8");

    // Actualizar y dibujar al luchador dentro de los límites de la vista previa
    if (f) {
      const prevLeft = LEFT, prevRight = RIGHT, prevPhase = game.phase, prevMode = game.mode, prevBonus = game.bonus;
      try {
        LEFT = pvX + 46;
        RIGHT = pvX + pvW - 46;
        game.phase = "fight";
        game.mode = 0;
        game.bonus = false;

        // Permitir girar libremente hacia donde camina en la vista previa
        if (FREE.includes(f.state) && !f.airborne) {
          if (ctl.left && !ctl.right) f.facing = -1;
          else if (ctl.right && !ctl.left) f.facing = 1;
        }
        const dummyOpp = {
          x: f.facing > 0 ? RIGHT - 20 : LEFT + 20,
          y: 0,
          hp: 100,
          facing: -f.facing,
          state: "idle",
          def: CHARS.benja,
          setState() {},
          takeHit() { return true; },
        };
        if (f.power < MAX_POWER) f.power = Math.min(MAX_POWER, f.power + dt * 55);
        const needOpp = ctl.assist || ctl.special || ctl.superKey || ctl.ultraKey || ctl.dash || f.state === "ultra" || f.state === "super" || f.state === "dashAtk";
        f.update(dt, needOpp ? dummyOpp : null, ctl);
        updateAssists(dt);
        updateProjectiles(dt, [f]);
        updatePuxCars(dt, [dummyOpp]);
        updateCondonRain(dt, [dummyOpp]);
      } finally {
        LEFT = prevLeft;
        RIGHT = prevRight;
        game.phase = prevPhase;
        game.mode = prevMode;
        game.bonus = prevBonus;
      }

      // Sombra en el suelo
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.beginPath();
      ctx.ellipse(f.x, GROUND + 4, Math.max(22, 46 - f.y * 0.12), 10, 0, 0, Math.PI * 2);
      ctx.fill();

      drawPuxCars();
      drawAssists();
      drawPuxUltraWorld([f]);
      f.draw();
      drawFichaProps(f, 1);
      drawIgnacioUltraWorld([f]);
      drawProjectiles();
      drawSparks(dt);
      drawSmokeFog(dt);
      drawCondonRain();

      for (const pt of particles) {
        pt.t += dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += pt.g * dt;
        ctx.fillStyle = pt.c;
        ctx.fillRect(pt.x - pt.s / 2, pt.y - pt.s / 2, pt.s, pt.s);
      }
      particles = particles.filter((pt) => pt.t < pt.life);

      drawBubbles();
      drawTexts();
      texts.forEach((t) => {
        t.t += dt;
        t.y += t.vy * dt;
      });
      texts = texts.filter((t) => t.t < t.life);
      bubbles.forEach((b) => (b.t += dt));
      bubbles = bubbles.filter((b) => b.t < b.life);
    }

    // Banner de acción reciente en la arena
    if (controlsUI.lastActionT > 0) {
      controlsUI.lastActionT = Math.max(0, controlsUI.lastActionT - dt);
      ctx.save();
      ctx.globalAlpha = clamp(controlsUI.lastActionT * 2, 0, 1);
      ctlRoundRect(pvX + 24, pvY + 108, pvW - 48, 30, 8);
      ctx.fillStyle = "rgba(12, 8, 28, 0.85)";
      ctx.fill();
      ctx.strokeStyle = controlsUI.lastActionCol;
      ctx.lineWidth = 2;
      ctx.stroke();
      pixelText(controlsUI.lastAction, pvX + pvW / 2, pvY + 124, 9, controlsUI.lastActionCol, "center", null);
      ctx.restore();
    } else {
      pixelText("APRIETA UN BOTÓN PARA PROBARLO", pvX + pvW / 2, pvY + 124, 8, "rgba(255,255,255,0.55)", "center", null);
    }
    ctx.restore();

    // --- 7. Pie de página (Estado del mando + Mantén B o ESC: Volver) ---
    const pad0 = pads[0];
    if (pad0 && pad0.connected) {
      pixelText(`MANDO CONECTADO: ${(pad0.name || "CONTROL").slice(0, 38)}`, 420, H - 56, 10, "#3bff7a");
    } else {
      pixelText("CONECTA TU CONTROL Y APRIETA CUALQUIER BOTÓN", 420, H - 56, 10, "#ffd23b");
    }

    // Mantener B en mando (0.55s) o pulsar ESC para volver
    if (raw0.b) {
      controlsUI.holdBackT += dt;
    } else {
      controlsUI.holdBackT = Math.max(0, controlsUI.holdBackT - dt * 3);
    }
    const holdPct = clamp(controlsUI.holdBackT / 0.55, 0, 1);

    pixelText("TAB O STICK DERECHO: CAMBIAR PÁGINA  ·  MANTÉN (B) O [ESC]: VOLVER", 420, H - 24, 9, "#e888ff");
    if (holdPct > 0.02) {
      ctx.fillStyle = "#261a44";
      ctx.fillRect(420 - 110, H - 12, 220, 6);
      ctx.fillStyle = "#ff3b4e";
      ctx.fillRect(420 - 110, H - 12, 220 * holdPct, 6);
    }

    // Botón Volver clickeable
    const backBtn = { x: pvX + pvW - 140, y: H - 46, w: 140, h: 32 };
    ctx.save();
    ctlRoundRect(backBtn.x, backBtn.y, backBtn.w, backBtn.h, 8);
    ctx.fillStyle = "#3b1628";
    ctx.fill();
    ctx.strokeStyle = "#ff3b4e";
    ctx.lineWidth = 2;
    ctx.stroke();
    pixelText("◀ VOLVER", backBtn.x + backBtn.w / 2, backBtn.y + 17, 9, "#ffffff", "center", null);
    ctx.restore();

    if (
      uiBack() ||
      holdPct >= 1 ||
      (mouse.clicked && game.t > 0.25 && mouseIn(backBtn.x, backBtn.y, backBtn.w, backBtn.h))
    ) {
      SFX.back();
      setScene("menu");
    }
  }

  function scenePad(dt) {
    ctx.fillStyle = "#120d28";
    ctx.fillRect(0, 0, W, H);
    richText("DETECTOR DE MANDOS ARCADE / USB / BLUETOOTH", W / 2, 54, 40, { color: "#ffd23b" });
    pixelText(
      `DETECTADOS POR EL NAVEGADOR: ${pads.count} MANDO(S)`,
      W / 2,
      98,
      12,
      pads.count >= 2 ? "#3bff7a" : "#3ff0ff"
    );

    const btns = [
      ["left", "←"],
      ["right", "→"],
      ["up", "↑"],
      ["down", "↓"],
      ["a", "A"],
      ["b", "B"],
      ["x", "X"],
      ["y", "Y"],
      ["lb", "LB"],
      ["rb", "RB"],
      ["lt", "LT"],
      ["rt", "RT"],
      ["start", "START"],
    ];

    for (let i = 0; i < 2; i++) {
      const p = pads[i];
      const cy = 128 + i * 215;
      ctx.fillStyle = p.connected ? "#16382c" : "#281a3b";
      ctx.fillRect(80, cy, W - 160, 190);
      ctx.strokeStyle = p.connected ? "#3bff7a" : "#ff3b4e";
      ctx.lineWidth = 4;
      ctx.strokeRect(80, cy, W - 160, 190);

      richText(
        `JUGADOR ${i + 1}: ${p.connected ? `CONECTADO (SLOT #${p.index})` : "NO DETECTADO (USANDO TECLADO)"}`,
        108,
        cy + 30,
        24,
        { color: p.connected ? "#3bff7a" : "#ffffff", align: "left" }
      );

      if (p.connected) {
        pixelText(
          `${(p.name || "MANDO GENERICO").slice(0, 56)}  ·  MAPEO: ${p.mapping || "raw"}`,
          108,
          cy + 62,
          10,
          "#9fe3ff",
          "left"
        );

        const sx = 170;
        const sy = cy + 128;
        ctx.fillStyle = "#0d1e19";
        ctx.beginPath();
        ctx.arc(sx, sy, 36, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#3ff0ff";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx - 30, sy);
        ctx.lineTo(sx + 30, sy);
        ctx.moveTo(sx, sy - 30);
        ctx.lineTo(sx, sy + 30);
        ctx.stroke();

        const [ax, ay] = pads.axes[i] || [0, 0];
        ctx.fillStyle = "#ffd23b";
        ctx.beginPath();
        ctx.arc(sx + clamp(ax, -1, 1) * 26, sy + clamp(ay, -1, 1) * 26, 9, 0, Math.PI * 2);
        ctx.fill();
        pixelText("STICK", sx, cy + 174, 8, "#9fe3ff");

        const raw = pads.raw[i] || {};
        btns.forEach(([key, lbl], bi) => {
          const row = bi < 7 ? 0 : 1;
          const col = bi < 7 ? bi : bi - 7;
          const bw = 112;
          const bh = 36;
          const bx = 250 + col * (bw + 12);
          const by = cy + 88 + row * 46;
          const active = !!raw[key];
          ctx.fillStyle = active ? "#ffd23b" : "#0e221b";
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeStyle = active ? "#ffffff" : "#3ff0ff";
          ctx.lineWidth = active ? 3 : 1.5;
          ctx.strokeRect(bx, by, bw, bh);
          pixelText(lbl, bx + bw / 2, by + bh / 2, 10, active ? "#14102c" : "#ffffff", "center", null);
        });
      } else {
        pixelText("CONECTA EL MANDO Y APRETA CUALQUIER BOTON PARA ACTIVARLO", W / 2, cy + 115, 12, "#ffe14a");
      }
    }

    if (pads.count < 2) {
      pixelText("SI TIENES 2 MANDOS DE XBOX Y SOLO APARECE 1: APRETA UN BOTON EN EL 2° MANDO,", W / 2, 560, 10, "#ff9f43");
      pixelText("REVISA QUE ESTE CONECTADO EN BLUETOOTH/USB DE WINDOWS O DESACTIVA COPILOTO", W / 2, 582, 10, "#ff9f43");
    }

    const canSwap = pads.count >= 2;
    const swapRect = { x: 160, y: 618, w: 460, h: 48 };
    const backRect = { x: 660, y: 618, w: 460, h: 48 };

    ctx.fillStyle = canSwap ? "#24184a" : "#19132e";
    ctx.fillRect(swapRect.x, swapRect.y, swapRect.w, swapRect.h);
    ctx.strokeStyle = canSwap ? (pads.swapped ? "#3bff7a" : "#ffd23b") : "#4d4270";
    ctx.lineWidth = 3;
    ctx.strokeRect(swapRect.x, swapRect.y, swapRect.w, swapRect.h);
    pixelText(
      pads.swapped ? "⇄ INTERCAMBIAR P1 <-> P2 (INVERTIDO)" : "⇄ INTERCAMBIAR P1 <-> P2 (TAB/BACK)",
      swapRect.x + swapRect.w / 2,
      swapRect.y + 24,
      9,
      canSwap ? "#ffffff" : "#776e99"
    );

    ctx.fillStyle = "#3b1628";
    ctx.fillRect(backRect.x, backRect.y, backRect.w, backRect.h);
    ctx.strokeStyle = "#ff3b4e";
    ctx.lineWidth = 3;
    ctx.strokeRect(backRect.x, backRect.y, backRect.w, backRect.h);
    pixelText("◀ VOLVER AL MENU (ESC / START)", backRect.x + backRect.w / 2, backRect.y + 24, 10, "#ffffff");

    pixelText("PRUEBA TODOS LOS BOTONES AQUI SIN SALIR · SOLO [ESC] O [START] VUELVEN AL MENU", W / 2, 690, 9, "#9fe3ff");

    const e0 = pads.edge[0] || {};
    const e1 = pads.edge[1] || {};
    if (canSwap && (jp("Tab") || e0.back || e1.back || (mouse.clicked && mouseIn(swapRect.x, swapRect.y, swapRect.w, swapRect.h)))) {
      pads.swapped = !pads.swapped;
      SFX.select();
    }
    if (uiBack() || e0.start || e1.start || (mouse.clicked && mouseIn(backRect.x, backRect.y, backRect.w, backRect.h))) {
      SFX.back();
      setScene("menu");
    }
  }

  function sceneSecrets(dt) {
    ctx.fillStyle = "#140e2c";
    ctx.fillRect(0, 0, W, H);
    richText("SECRETOS Y TRUCOS DE LA MOCHA", W / 2, 68, 46, { color: "#ffd23b" });
    const tips = [
      "1. JEFE SECRETO: GANA LA HISTORIA ARCADE PARA DESBLOQUEAR A SIMONE DE PARÍS.",
      "2. COMBO BREAKER: PULSA [R] O [RT] CON 1 BARRA MIENTRAS RECIBES UN COMBO DE 2+ GOLPES.",
      "3. PODERES: [R]/[RT] (1 BARRA ESPECIAL), ATRÁS+[R] (2 BARRAS SÚPER), 3 BARRAS (ULTRA).",
      "4. COMANDOS CLÁSICOS: ↓↘→ + GOLPE LANZA PROYECTIL · →↓↘ + GOLPE SACA GANCHO ANTIAÉREO.",
      "5. EN '¡ACABA CON ÉL!', PULSA ↓↓ + [R] PARA HUMILLACIÓN O ↓↓ + [V/B] PARA ¡HECHO PEBRE!",
      "6. BURLA [T]/[LB] SUBE TU BARRA DE PODER · ASISTENCIA [E]/[RB] LLAMA AL COMPAÑERO.",
      "7. SECRETO DE PARÍS: DICEN QUE 10 AÑOS EN FRANCIA SE RESPETAN CON [F] EN EL MENÚ...",
    ];
    tips.forEach((t, i) => {
      pixelText(t, W / 2, 152 + i * 68, 11, i % 2 === 0 ? "#ffe14a" : "#3ff0ff");
    });
    pixelText("PULSA [ESC] O [ENTER] PARA VOLVER AL MENÚ", W / 2, H - 34, 12, "#ffffff");
    if (uiBack() || uiConfirm() || (mouse.clicked && game.t > 0.35)) setScene("menu");
  }

  /* ---------------- Escena 11: CRÉDITOS ANIMADOS (ESCENARIOS MERGEADOS + IGNACIO AL RITMO + ROAST ÁLVARO SALAS) ---------------- */
  const CREDITS_BLEND_W = 240;
  const CREDITS_STAGE_STEP = W - CREDITS_BLEND_W;
  const CREDITS_BEAT_SEC = 0.52; // 115.38 BPM del track adjunto
  const creditsStageFeathers = [];
  const CREDITS_CAMEO_POOL = ["luisluis", "benja", "nekevera", "javi", "paputo", "rodri", "inker69", "pux", "paranoia", "simone"];
  const CREDITS_CAMEO_QUOTES = {
    luisluis: ["¡Strava o no pasó!", "¡Voy en cleta #49!"],
    benja: ["¡Sin dientes igual!", "¡Clavada con sangre!"],
    nekevera: ["¡Bucket hat intacto!", "¡Viene el canguro!"],
    javi: ["¡Yo abro los panes!", "¡Doble queso cabros!"],
    paputo: ["¡Green Smoke Strike!", "¡Pisco al seco!"],
    rodri: ["¡Ya reservé mesa!", "¡Money Rain cabros!"],
    inker69: ["¡Ctrl+Z maestro!", "¡En scooter turbo!"],
    pux: ["¡Bomba de humo!", "¡Aguante la Cato!"],
    paranoia: ["¡SAPEE! ¡Media caña!", "¡Más bien loquita!"],
    simone: ["¡Oh là là! ¡SLURP!", "¡10 años en París!"],
  };

  const creditsState = {
    elapsed: 0,
    camX: 0,
    scrollY: 0,
    finished: false,
    lastStep: -1,
    notes: [],
    dust: [],
    steam: [],
    layout: null,
    totalH: 0,
    cameo: {
      timer: 2.8,
      active: null,
      lastKind: "",
      wavesDone: 0,
      allShown: false,
    },
  };

  function resetCreditsState() {
    creditsState.elapsed = 0;
    creditsState.camX = 0;
    creditsState.scrollY = 320;
    creditsState.finished = false;
    creditsState.lastStep = -1;
    creditsState.notes = [];
    creditsState.dust = [];
    creditsState.steam = [];
    creditsState.layout = null;
    creditsState.totalH = 0;
    creditsState.cameo = {
      timer: 2.8,
      active: null,
      lastKind: "",
      wavesDone: 0,
      allShown: false,
    };
  }

  function shuffleKeys(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function spawnCreditsCameoWave() {
    const cm = creditsState.cameo;
    cm.wavesDone++;
    const kinds = ["solo", "duo", "trio", "quad"];
    if (cm.wavesDone >= 2) kinds.push("all");
    let kind;
    if (!cm.allShown && cm.wavesDone === 4) {
      kind = "all";
    } else {
      const choices = kinds.filter((k) => k !== cm.lastKind);
      kind = choices[Math.floor(Math.random() * choices.length)] || "duo";
    }
    cm.lastKind = kind;
    if (kind === "all") cm.allShown = true;

    const pool = shuffleKeys(CREDITS_CAMEO_POOL);
    const actors = [];
    const makeActor = (key, slotX, depthY, scale, enterFromLeft, exitToLeft, holdDur, phase, quote, quoteWin = [0.2, 0.75], poseMode = "walk") => ({
      key,
      startX: enterFromLeft ? -120 - rand(0, 70) : 520 + rand(0, 60),
      slotX,
      exitX: exitToLeft ? -130 - rand(0, 60) : 530 + rand(0, 60),
      depthY,
      scale,
      enterDur: rand(0.95, 1.35),
      holdDur,
      exitDur: rand(0.95, 1.35),
      phase,
      quote,
      quoteWin,
      poseMode,
    });

    if (kind === "solo") {
      const key = pool[0];
      const onRight = Math.random() < 0.55;
      const slotX = onRight ? rand(380, 435) : rand(88, 132);
      const fromLeft = !onRight;
      const quotes = CREDITS_CAMEO_QUOTES[key] || ["¡Wena cabros!"];
      const q = quotes[Math.floor(Math.random() * quotes.length)];
      actors.push(makeActor(key, slotX, -12, 0.86, fromLeft, fromLeft, 3.0, 0, q, [0.12, 0.88], "taunt"));
    } else if (kind === "duo") {
      const slots = [
        [108, -14, 0.82, true, true],
        [402, -14, 0.82, false, false],
      ];
      slots.forEach(([sx, dy, sc, fl, el], idx) => {
        const key = pool[idx];
        const quotes = CREDITS_CAMEO_QUOTES[key] || [];
        const q = idx === 0 && quotes.length ? quotes[Math.floor(Math.random() * quotes.length)] : "";
        actors.push(makeActor(key, sx, dy, sc, fl, el, 3.4, idx * 0.5, q, [0.2, 0.75], idx === 1 ? "taunt" : "walk"));
      });
    } else if (kind === "trio") {
      const slots = [
        [86, -18, 0.78, true, true],
        [176, -12, 0.81, true, true],
        [404, -15, 0.80, false, false],
      ];
      slots.forEach(([sx, dy, sc, fl, el], idx) => {
        const key = pool[idx];
        const quotes = CREDITS_CAMEO_QUOTES[key] || [];
        const q = idx === 2 && quotes.length ? quotes[Math.floor(Math.random() * quotes.length)] : "";
        actors.push(makeActor(key, sx, dy, sc, fl, el, 3.8, idx * 0.35, q, [0.25, 0.78], "walk"));
      });
    } else if (kind === "quad") {
      const slots = [
        [76, -20, 0.75, true, true],
        [164, -12, 0.80, true, true],
        [356, -16, 0.78, false, false],
        [434, -22, 0.74, false, false],
      ];
      slots.forEach(([sx, dy, sc, fl, el], idx) => {
        const key = pool[idx];
        const quotes = CREDITS_CAMEO_QUOTES[key] || [];
        const q = idx === 1 && quotes.length ? quotes[Math.floor(Math.random() * quotes.length)] : "";
        actors.push(makeActor(key, sx, dy, sc, fl, el, 4.1, idx * 0.25, q, [0.2, 0.75], idx % 2 === 0 ? "walk" : "taunt"));
      });
    } else {
      // "all": todos los cabros juntos rodeando a Ignacio al ritmo
      const slots = [
        [72, -26, 0.68, true, true],
        [156, -24, 0.70, true, true],
        [255, -28, 0.68, true, false],
        [354, -24, 0.70, false, false],
        [438, -26, 0.68, false, false],
        [108, -14, 0.76, true, true],
        [192, -13, 0.77, true, true],
        [324, -13, 0.77, false, false],
        [406, -14, 0.76, false, false],
        [462, -19, 0.72, false, false],
      ];
      pool.slice(0, slots.length).forEach((key, idx) => {
        const [sx, dy, sc, fl, el] = slots[idx];
        actors.push(makeActor(key, sx, dy, sc, fl, el, 5.2, idx * 0.2, "", [0.2, 0.7], idx % 3 === 0 ? "taunt" : "walk"));
      });
    }

    const totalDur = actors.reduce((mx, a) => Math.max(mx, a.enterDur + a.holdDur + a.exitDur), 4.5);
    cm.active = { kind, t: 0, totalDur, actors };
  }

  function getCreditsStageFeather(idx) {
    const st = STAGE_BGS[idx];
    if (!st || !isDrawable(st.canvas)) return null;
    const ver = st._ver || 0;
    const cached = creditsStageFeathers[idx];
    if (cached && cached.ver === ver && isDrawable(cached.canvas)) return cached.canvas;
    const fc = makeCanvas(CREDITS_BLEND_W, H, (g) => {
      g.imageSmoothingEnabled = false;
      g.drawImage(st.canvas, 0, 0, CREDITS_BLEND_W, H, 0, 0, CREDITS_BLEND_W, H);
      g.globalCompositeOperation = "destination-in";
      const grd = g.createLinearGradient(0, 0, CREDITS_BLEND_W, 0);
      grd.addColorStop(0, "rgba(255,255,255,0)");
      grd.addColorStop(1, "rgba(255,255,255,1)");
      g.fillStyle = grd;
      g.fillRect(0, 0, CREDITS_BLEND_W, H);
      g.globalCompositeOperation = "source-over";
    });
    creditsStageFeathers[idx] = { ver, canvas: fc };
    return fc;
  }

  const CREDITS_BLOCKS = [
    { type: "kicker", text: "★ FIN DE LA MOCHA · EDICIÓN DE LOS CABROS ★", color: "#3ff0ff" },
    { type: "title", text: "NIMBUS FIGHT · CRÉDITOS", color: "#ffd23b" },
    {
      type: "body",
      color: "#fff8e8",
      text: "¡Buenas noches, Quinta Vergara... digo, Quinta Normal! Llegamos al final del único torneo donde nadie perdió plata porque, seamos sinceros, nadie ha pagado la cuota. ¡Póngale música, maestro!",
    },
    { type: "gap", h: 18 },
    { type: "section", text: "💛 AGRADECIMIENTOS ESPECIALES (CON AMOR Y TALLA) 💛", color: "#ffd23b" },
    {
      type: "vip",
      name: "SEBASTIÁN LUCI",
      badge: "EL CRACK DEL EQUIPO",
      col: "#3ff0ff",
      text: "Gracias totales por el aguante, la buena onda y por estar siempre al pie del cañón. Como diría Álvaro Salas: ¡Sebastián es tan confiable que hasta responde los audios de WhatsApp el mismo año que se los mandan!",
    },
    {
      type: "vip",
      name: "MATÍAS NEUMANN",
      badge: "CORAZÓN Y AGUANTE",
      col: "#7dff4d",
      text: "Un abrazo gigante por la amistad, las risas y la energía eterna en cada junta. Eso sí: cuando el Mati dice 'cabros, en 5 minutos salgo de la casa', la NASA alcanza a mandar otra sonda a Marte.",
    },
    {
      type: "vip",
      name: "BENJAMÍN CABRERA",
      badge: "EL CLAVADOR SIN DIENTES",
      col: "#ff9f43",
      text: "Gracias infinitas por ponerle mente, corazón y pixel art a esta locura. El único hombre capaz de clavar en el Gimnasio SJE, dejar dos paletas incrustadas en el aro y seguir programando como si nada.",
    },
    { type: "gap", h: 18 },
    { type: "section", text: "🎤 EL ROAST DE LOS CABROS (¡CON CARIÑO, POH!) 🎤", color: "#ff5c7a" },
    {
      type: "roast",
      who: "IGNACIO PATRICIO FLORES JIMENEZ",
      text: "Mírenlo ahí tirando pasos prohibidos de High School Musical con el mullet intacto, camiseta Wildcats #14 y balón en mano pa' espantar la caña del 2013. ¡Ni Troy Bolton se atrevió a tanto, maestro!",
    },
    {
      type: "roast",
      who: "LUIS LUIS #49",
      text: "Se mandó 1.200 kilómetros en gravel de madrugada con reflectante y todo... pura estrategia pa' llegar justo cuando ya lavaron los platos del asado. Y ojo: ¡si no quedó en Strava, ese carrete jamás existió!",
    },
    {
      type: "roast",
      who: "EL NEKE VERA",
      text: "El hombre del bucket hat, lentes rojos pa' tapar la cara de sueño, lata de Lolita en mano y un canguro guardaespaldas. Dicen que silba dos veces y hasta el conserje le abre el portón.",
    },
    {
      type: "roast",
      who: "JAVI",
      text: "Con polera de Bad Bunny y autoridad absoluta en la parrilla: dice 'tranqui cabros, yo abro los panes' y en tres segundos ya te dejó armado como hamburguesa doble queso.",
    },
    {
      type: "roast",
      who: "EL PAPUTO",
      text: "Parka roja, pantalón cargo, pisco al seco y su clásico Green Smoke Strike. Tose una vez en el patio y la Intendencia decreta preemergencia ambiental en toda la Región Metropolitana.",
    },
    {
      type: "roast",
      who: "EL RODRI",
      text: "El businessman más resuelto del grupo: todavía ni decidimos dónde juntarnos y el Rodri ya reservó mesa, pagó el estacionamiento, tiró Money Rain y nos mira a todos desde dos metros de altura.",
    },
    {
      type: "roast",
      who: "INKER.69",
      text: "Llega volando en scooter eléctrico con el stylus cargado en Modo Illustrator. Ojalá la vida real tuviera Ctrl+Z pa' borrar las fotos comprometedoras de Peragallo, ¿cierto compadre?",
    },
    {
      type: "roast",
      who: "PUX EL ESCAPARATES",
      text: "Arquitecto de día, mago de noche: te traza un plano, pasa su auto en segundo plano y tira la bomba de humo sin despedirse de nadie. En San Carlos no hace frío... ¡los pingüinos son invitados de él!",
    },
    {
      type: "roast",
      who: "RODRIGO PARANOIA",
      text: "Periodista escéptico con caña de after office con los del Clinic. Llega al cumple de la Chofa revisando las fuentes y preguntando si la torta es trampa... ¡Más bien loquita! ¡SAPEE!",
    },
    {
      type: "roast",
      who: "SIMONE DE PARÍS",
      text: "Diez años en Francia haciendo malabares en combi, comiendo caracoles y tirando baguettes... pa' terminar peleando a combos afuera de La Líquidos por la última piscola.",
    },
    { type: "gap", h: 16 },
    { type: "section", text: "🗺️ ESCENARIOS OFICIALES DEL CARRETE (6) 🗺️", color: "#3ff0ff" },
    {
      type: "body",
      color: "#d9f4ff",
      text: "Colegio San Juan Evangelista → La Líquidos → Intendencia → Gimnasio SJE (Cuarto A Bicampeón 2013) → Peragallo → El Español y la Placita de Manquehue.",
    },
    { type: "gap", h: 20 },
    { type: "section", text: "❤️ PARA TODA LA GENTE LINDA DE ESTE GRUPO ❤️", color: "#ffd23b" },
    {
      type: "body",
      color: "#ffffff",
      text: "Más allá de las tallas, los combos y el bullying sano: gracias de corazón a Sebastián Luci, Matías Neumann, Benjamín Cabrera y a toda la gente linda de este grupo de amigos por años de risas, apañe y recuerdos inolvidables.",
    },
    {
      type: "quote",
      color: "#7dff4d",
      text: "«Un verdadero amigo es el que se ríe contigo cuando quedas hecho pebre... y después te pasa el hielo pa' la muñeca.»",
    },
    {
      type: "title",
      color: "#ffd23b",
      text: "¡UN APLAUSO PA' LOS CABROS!",
    },
    {
      type: "kicker",
      color: "#3ff0ff",
      text: "NOS VEMOS EN LA PRÓXIMA JUNTA · NIMBUS FIGHT FOREVER",
    },
  ];

  function wrapCreditLines(text, maxW, font) {
    ctx.save();
    ctx.font = font;
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let cur = "";
    for (const word of words) {
      const cand = cur ? cur + " " + word : word;
      if (ctx.measureText(cand).width <= maxW) {
        cur = cand;
      } else {
        if (cur) lines.push(cur);
        cur = word;
      }
    }
    if (cur) lines.push(cur);
    ctx.restore();
    return lines;
  }

  function buildCreditsLayout(maxW) {
    const items = [];
    let y = 0;
    for (const b of CREDITS_BLOCKS) {
      if (b.type === "gap") {
        y += b.h || 16;
      } else if (b.type === "kicker") {
        const font = "700 17px 'Chakra Petch', sans-serif";
        const lines = wrapCreditLines(b.text, maxW, font);
        items.push({ kind: "text", y, lines, lineH: 24, font, color: b.color || "#3ff0ff", align: "center" });
        y += lines.length * 24 + 8;
      } else if (b.type === "title") {
        const font = "bold 36px 'Lilita One', 'Chakra Petch', sans-serif";
        const lines = wrapCreditLines(b.text, maxW, font);
        items.push({ kind: "text", y, lines, lineH: 42, font, color: b.color || "#ffd23b", align: "center", stroke: "#140c29", lw: 6 });
        y += lines.length * 42 + 14;
      } else if (b.type === "section") {
        const font = "bold 24px 'Lilita One', 'Chakra Petch', sans-serif";
        const lines = wrapCreditLines(b.text, maxW, font);
        items.push({ kind: "section", y, lines, lineH: 30, font, color: b.color || "#ffd23b" });
        y += lines.length * 30 + 16;
      } else if (b.type === "vip") {
        const titleFont = "bold 24px 'Lilita One', 'Chakra Petch', sans-serif";
        const bodyFont = "600 18px 'Chakra Petch', sans-serif";
        const bodyLines = wrapCreditLines(b.text, maxW - 36, bodyFont);
        const h = 42 + bodyLines.length * 25 + 16;
        items.push({ kind: "vip", y, h, name: b.name, badge: b.badge, col: b.col, titleFont, bodyFont, bodyLines });
        y += h + 14;
      } else if (b.type === "roast") {
        const nameFont = "bold 20px 'Lilita One', 'Chakra Petch', sans-serif";
        const bodyFont = "600 17px 'Chakra Petch', sans-serif";
        const bodyLines = wrapCreditLines(b.text, maxW - 24, bodyFont);
        const h = 30 + bodyLines.length * 23 + 12;
        items.push({ kind: "roast", y, h, who: b.who, nameFont, bodyFont, bodyLines });
        y += h + 10;
      } else if (b.type === "quote") {
        const font = "italic 700 20px 'Chakra Petch', sans-serif";
        const lines = wrapCreditLines(b.text, maxW - 36, font);
        items.push({ kind: "text", y, lines, lineH: 28, font, color: b.color || "#7dff4d", align: "center", stroke: "#0c071b", lw: 4 });
        y += lines.length * 28 + 18;
      } else {
        const font = "600 18px 'Chakra Petch', sans-serif";
        const lines = wrapCreditLines(b.text, maxW - 16, font);
        items.push({ kind: "text", y, lines, lineH: 26, font, color: b.color || "#ffffff", align: "center", stroke: "#0e0820", lw: 3.5 });
        y += lines.length * 26 + 14;
      }
    }
    creditsState.layout = items;
    creditsState.totalH = y;
  }

  function sceneCredits(dt) {
    // Asegurar reproducción de audio si el usuario interactúa tras bloqueo de autoplay
    if (creditsAudioNeedsGesture && !muted && (pressed.size > 0 || mouse.clicked)) {
      ensureCreditsAudioPlaying();
    }

    const fastFwd =
      keys.has(" ") ||
      keys.has("arrowdown") ||
      keys.has("s") ||
      keys.has("enter") ||
      !!(pads.raw[0] && (pads.raw[0].down || pads.raw[0].a));
    const speedMul = fastFwd ? 2.6 : 1.0;

    creditsState.elapsed += dt;
    creditsState.camX += 94.5 * dt * (fastFwd ? 1.5 : 1.0);

    const nStages = Math.max(1, STAGE_BGS.length);
    const totalSpan = nStages * CREDITS_STAGE_STEP;
    const camX = ((creditsState.camX % totalSpan) + totalSpan) % totalSpan;

    // 1. Fondo panorámico de los 6 escenarios mergeados de izquierda a derecha
    ctx.fillStyle = "#0e0920";
    ctx.fillRect(0, 0, W, H);
    if (STAGE_BGS.length > 0) {
      const k0 = Math.floor(camX / CREDITS_STAGE_STEP);
      const kEnd = Math.floor((camX + W) / CREDITS_STAGE_STEP);
      const firstIdx = (((k0 - 1) % nStages) + nStages) % nStages;
      const firstScreenX = (k0 - 1) * CREDITS_STAGE_STEP - camX;
      const firstBg = STAGE_BGS[firstIdx]?.canvas;
      if (isDrawable(firstBg)) {
        ctx.drawImage(firstBg, firstScreenX, 0, W, H);
      }
      for (let k = k0; k <= kEnd; k++) {
        const idx = ((k % nStages) + nStages) % nStages;
        const screenX = k * CREDITS_STAGE_STEP - camX;
        const stBg = STAGE_BGS[idx]?.canvas;
        const feather = getCreditsStageFeather(idx);
        if (isDrawable(feather)) {
          ctx.drawImage(feather, screenX, 0);
        } else if (isDrawable(stBg)) {
          ctx.drawImage(stBg, 0, 0, CREDITS_BLEND_W, H, screenX, 0, CREDITS_BLEND_W, H);
        }
        if (isDrawable(stBg)) {
          ctx.drawImage(stBg, CREDITS_BLEND_W, 0, CREDITS_STAGE_STEP, H, screenX + CREDITS_BLEND_W, 0, CREDITS_STAGE_STEP, H);
        }
      }
    }

    // Suelo sutil continuo para amarrar visualmente la caminata entre escenarios
    const floorGrd = ctx.createLinearGradient(0, GROUND - 8, 0, H);
    floorGrd.addColorStop(0, "rgba(18, 12, 36, 0.25)");
    floorGrd.addColorStop(1, "rgba(10, 7, 22, 0.72)");
    ctx.fillStyle = floorGrd;
    ctx.fillRect(0, GROUND - 8, W, H - GROUND + 8);

    // 2. Sincronización al ritmo del MP3 (115.38 BPM -> 0.52s por pulso)
    const audioPlaying = creditsAudio && !creditsAudio.paused && Number.isFinite(creditsAudio.currentTime) && creditsAudio.currentTime > 0;
    const songT = audioPlaying ? creditsAudio.currentTime : creditsState.elapsed;
    const beatFloat = songT / CREDITS_BEAT_SEC;
    const beatFrac = beatFloat - Math.floor(beatFloat);
    const beatPulse = Math.pow(1 - beatFrac, 3);
    const danceStep = Math.floor(beatFloat);
    const stepNum = (((danceStep % 6) + 6) % 6) + 1;

    // 2B. Intervenciones aleatorias de los otros cabros (1, 2, 3, 4 o todos juntos) detrás de Ignacio
    const cm = creditsState.cameo;
    if (!cm.active) {
      cm.timer -= dt;
      if (cm.timer <= 0) {
        spawnCreditsCameoWave();
      }
    } else {
      cm.active.t += dt;
      if (cm.active.t >= cm.active.totalDur) {
        cm.active = null;
        cm.timer = rand(2.2, 4.0);
      }
    }

    const activeCameoBubbles = [];
    if (cm.active) {
      const wave = cm.active;
      const sortedActors = wave.actors.slice().sort((a, b) => a.depthY - b.depthY);
      for (const a of sortedActors) {
        const t = wave.t;
        let cx = a.slotX;
        let phaseState = "hold";
        let facing = a.slotX > 280 ? -1 : 1;

        if (t < a.enterDur) {
          phaseState = "enter";
          const p = ease(t / a.enterDur);
          cx = lerp(a.startX, a.slotX, p);
          facing = a.slotX >= a.startX ? 1 : -1;
        } else if (t < a.enterDur + a.holdDur) {
          phaseState = "hold";
          const holdP = (t - a.enterDur) / Math.max(0.01, a.holdDur);
          cx = a.slotX + Math.sin(holdP * Math.PI * 2 + a.phase) * 10;
          facing = a.poseMode === "taunt" && a.slotX > 280 ? -1 : 1;
        } else {
          phaseState = "exit";
          const p = ease((t - a.enterDur - a.holdDur) / Math.max(0.01, a.exitDur));
          cx = lerp(a.slotX, a.exitX, p);
          facing = a.exitX >= a.slotX ? 1 : -1;
        }

        // Desvanecer suavemente en los bordes (para no meterse sobre el cuadro de créditos)
        let alpha = 1;
        if (cx < 20) alpha = clamp((cx + 90) / 110, 0, 1);
        else if (cx > 455) alpha = clamp((515 - cx) / 60, 0, 1);
        if (alpha <= 0.02) continue;

        const cBeat = beatFloat + a.phase;
        const cBob = -Math.abs(Math.sin(cBeat * Math.PI)) * 6;
        const walkF = (((Math.floor(cBeat * 2) % 4) + 4) % 4) + 1;
        let pose = `walk${walkF}`;
        if (phaseState === "hold" && a.poseMode === "taunt") {
          const cycle = Math.floor(cBeat) % 4;
          if (cycle === 2) pose = "taunt";
          else if (cycle === 3) pose = "win";
        }
        const sprKey = `${a.key}-${pose}`;
        const cIm = isDrawable(IMG[sprKey]) ? IMG[sprKey] : IMG[`${a.key}-idle`];
        if (!isDrawable(cIm)) continue;

        const cDef = CHARS[a.key] || {};
        const dh = 288 * (cDef.heightScale || 1) * a.scale;
        const iw = cIm.naturalWidth || cIm.width;
        const ih = cIm.naturalHeight || cIm.height;
        const dw = (dh * iw) / ih;
        const spr = scaled(cIm, dw, dh) || cIm;
        const baseY = GROUND + a.depthY;

        ctx.save();
        ctx.globalAlpha = alpha * 0.94;
        ctx.fillStyle = "rgba(8, 4, 20, 0.38)";
        ctx.beginPath();
        ctx.ellipse(cx, baseY + 3, 44 * a.scale, 9 * a.scale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(cx, baseY + cBob);
        ctx.scale(facing, 1);
        ctx.drawImage(spr, -dw / 2, -dh, dw, dh);
        ctx.restore();

        if (a.quote && phaseState === "hold") {
          const hp = (t - a.enterDur) / Math.max(0.01, a.holdDur);
          if (hp >= a.quoteWin[0] && hp <= a.quoteWin[1]) {
            activeCameoBubbles.push({
              x: clamp(cx, 95, 395),
              y: baseY - dh - 18 + cBob,
              text: a.quote,
              col: cDef.nameCol || "#ffd23b",
              alpha,
            });
          }
        }
      }

      if (wave.kind === "all" && wave.t > 0.7 && wave.t < wave.totalDur - 0.8) {
        const bAlpha = clamp(Math.min((wave.t - 0.7) * 2, (wave.totalDur - 0.8 - wave.t) * 2), 0, 1);
        ctx.save();
        ctx.globalAlpha = bAlpha;
        ctx.fillStyle = "rgba(18, 10, 44, 0.86)";
        rrect(108, 84, 294, 30, 8);
        ctx.fill();
        ctx.strokeStyle = "#ffd23b";
        ctx.lineWidth = 2;
        ctx.stroke();
        pixelText("¡LA PATOTA COMPLETA EN CAMINATA!", 255, 99, 7.5, "#ffe14a");
        ctx.restore();
      }
    }

    // 3. Ignacio Flores caminando/bailando los 6 pasos exclusivos de créditos al ritmo del beat (SIEMPRE PROTAGONISTA)
    const enterT = clamp(creditsState.elapsed / 2.6, 0, 1);
    const ignX = lerp(-110, 255, ease(enterT));
    const isJumpStep = stepNum === 3;
    const jumpArc = isJumpStep ? -42 * Math.sin(beatFrac * Math.PI) : 0;
    const bob = -Math.abs(Math.sin(beatFloat * Math.PI)) * 9 + jumpArc;
    const sway = Math.sin(beatFloat * Math.PI) * 0.032;

    if (danceStep !== creditsState.lastStep) {
      creditsState.lastStep = danceStep;
      if (ignX > 40) {
        for (let p = 0; p < 3; p++) {
          creditsState.dust.push({
            x: ignX - 10 + rand(-22, 22),
            y: GROUND - rand(2, 8),
            vx: rand(-160, -85),
            vy: rand(-42, -12),
            s: rand(4, 8),
            life: 0.48,
            t: 0,
          });
        }
        const glyphs = ["♪", "♫", "♬"];
        creditsState.notes.push({
          x: ignX + rand(-42, 52),
          y: GROUND - 265 + rand(-18, 18),
          vx: rand(-28, 24),
          vy: rand(-82, -54),
          g: glyphs[Math.abs(danceStep) % glyphs.length],
          col: danceStep % 2 === 0 ? "#ffd23b" : "#3ff0ff",
          life: 1.35,
          t: 0,
        });
      }
    }

    // Polvo de pisadas al ritmo
    for (const d of creditsState.dust) {
      d.t += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const a = 1 - d.t / d.life;
      ctx.fillStyle = `rgba(255, 240, 200, ${(a * 0.65).toFixed(3)})`;
      ctx.fillRect(d.x - d.s / 2, d.y - d.s / 2, d.s, d.s);
    }
    creditsState.dust = creditsState.dust.filter((d) => d.t < d.life);

    // Sombra bajo Ignacio (se achica cuando salta en Paso 3)
    const shScale = clamp(1 - Math.abs(bob) * 0.0085, 0.52, 1);
    ctx.fillStyle = "rgba(8, 4, 20, 0.48)";
    ctx.beginPath();
    ctx.ellipse(ignX, GROUND + 4, 66 * shScale, 13 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sprites exclusivos de créditos (6 pasos: Entrada, Giro, Brinco, Paso Cruzado, Desplante, Pose Final)
    const credKey = `ignacioflores-credits${stepNum}`;
    const fallbackWalkKey = `ignacioflores-walk${(((danceStep % 4) + 4) % 4) + 1}`;
    const hasCredSprite = isDrawable(IMG[credKey]);
    const ignIm = hasCredSprite ? IMG[credKey] : isDrawable(IMG[fallbackWalkKey]) ? IMG[fallbackWalkKey] : IMG["ignacioflores-idle"];
    if (isDrawable(ignIm)) {
      const iw = ignIm.naturalWidth || ignIm.width;
      const ih = ignIm.naturalHeight || ignIm.height;
      const dh = hasCredSprite ? ih * (290 / 282) : 286;
      const dw = (dh * iw) / ih;
      const spr = scaled(ignIm, dw, dh) || ignIm;
      ctx.save();
      ctx.translate(ignX, GROUND + bob);
      ctx.rotate(sway);
      ctx.drawImage(spr, -dw / 2, -dh, dw, dh);
      ctx.restore();
    }

    // Notas musicales flotantes sincronizadas al beat
    for (const nt of creditsState.notes) {
      nt.t += dt;
      nt.x += nt.vx * dt;
      nt.y += nt.vy * dt;
      const a = 1 - nt.t / nt.life;
      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      richText(nt.g, nt.x, nt.y, 26 + beatPulse * 6, { color: nt.col, stroke: "#140c29", lw: 4 });
      ctx.restore();
    }
    creditsState.notes = creditsState.notes.filter((nt) => nt.t < nt.life);

    // Globos breves de intervención individual/dúo de los cameos (siempre a la izquierda del panel)
    for (const cb of activeCameoBubbles) {
      ctx.save();
      ctx.globalAlpha = cb.alpha;
      ctx.font = "bold 15px 'Chakra Petch', sans-serif";
      const tw = ctx.measureText(cb.text).width;
      const bw = Math.max(110, tw + 24);
      const bh = 30;
      const bx = clamp(cb.x - bw / 2, 16, 484 - bw);
      const by = clamp(cb.y - bh, 82, GROUND - 160);
      ctx.fillStyle = "rgba(14, 10, 34, 0.92)";
      rrect(bx, by, bw, bh, 8);
      ctx.fill();
      ctx.strokeStyle = cb.col;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffffff";
      ctx.fillText(cb.text, bx + bw / 2, by + bh / 2 + 1);
      ctx.restore();
    }

    // Placa arcade bajo Ignacio
    ctx.save();
    ctx.fillStyle = "rgba(15, 10, 36, 0.85)";
    rrect(ignX - 185, GROUND + 18, 370, 30, 8);
    ctx.fill();
    ctx.strokeStyle = beatPulse > 0.35 ? "#ffd23b" : "#3ff0ff";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    pixelText("IGNACIO FLORES · CAMINATA DE CRÉDITOS", ignX, GROUND + 33, 8.5, "#ffe14a");
    ctx.restore();

    // 4. Indicador de escenario actual arriba a la izquierda + ecualizador 8-bit al ritmo
    const ignWorldX = camX + 255;
    const curStageIdx = (((Math.floor((ignWorldX - CREDITS_BLEND_W * 0.5) / CREDITS_STAGE_STEP) % nStages) + nStages) % nStages);
    const curStage = STAGES[curStageIdx] || STAGES[0];
    ctx.save();
    ctx.fillStyle = "rgba(12, 8, 30, 0.84)";
    rrect(22, 18, 456, 52, 10);
    ctx.fill();
    ctx.strokeStyle = "#ffd23b";
    ctx.lineWidth = 3;
    ctx.stroke();
    pixelText(`ESCENARIO ${curStageIdx + 1}/${nStages} · MERGE PANORÁMICO`, 40, 34, 8, "#3ff0ff", "left");
    richText(curStage.name, 40, 54, 17, { color: "#ffd23b", align: "left", stroke: "#140c29", lw: 3 });

    // Barras de ecualizador 8-bit junto al título del escenario
    for (let b = 0; b < 8; b++) {
      const wave = 0.35 + 0.65 * Math.abs(Math.sin(beatFloat * Math.PI * 2 + b * 0.7));
      const bh = Math.round(6 + wave * (14 + beatPulse * 12));
      ctx.fillStyle = b % 2 === 0 ? "#ffd23b" : "#3ff0ff";
      ctx.fillRect(410 + b * 7, 60 - bh, 5, bh);
    }
    ctx.restore();

    // 5. Panel derecho con scroll de agradecimientos y roast estilo Álvaro Salas
    const px = 500;
    const py = 64;
    const pw = 744;
    const ph = 594;
    const padX = 28;
    const contentW = pw - padX * 2;
    if (!creditsState.layout) buildCreditsLayout(contentW);

    ctx.save();
    ctx.fillStyle = "rgba(10, 7, 26, 0.80)";
    rrect(px, py, pw, ph, 14);
    ctx.fill();
    ctx.strokeStyle = beatPulse > 0.45 ? "#ffd23b" : "#3ff0ff";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Scroll continuo sincronizado (~58s de lectura fluida para los 66s del tema)
    const minScrollY = -(creditsState.totalH - ph + 44);
    if (!creditsState.finished) {
      creditsState.scrollY -= 58 * dt * speedMul;
      if (creditsState.scrollY <= minScrollY) {
        creditsState.scrollY = minScrollY;
        creditsState.finished = true;
      }
    }

    ctx.beginPath();
    ctx.rect(px + 6, py + 8, pw - 12, ph - 16);
    ctx.clip();

    const baseTop = py + 24 + creditsState.scrollY;
    const centerX = px + pw / 2;
    for (const item of creditsState.layout) {
      const iy = baseTop + item.y;
      if (iy > py + ph + 40 || iy + (item.h || item.lines?.length * item.lineH || 60) < py - 40) continue;

      if (item.kind === "section") {
        ctx.fillStyle = "rgba(255, 210, 59, 0.14)";
        rrect(px + padX, iy - 6, contentW, item.lines.length * item.lineH + 10, 8);
        ctx.fill();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = item.font;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.lineJoin = "round";
        item.lines.forEach((ln, li) => {
          const ly = iy + li * item.lineH;
          ctx.strokeStyle = "#140c29";
          ctx.lineWidth = 4;
          ctx.strokeText(ln, centerX, ly);
          ctx.fillStyle = item.color;
          ctx.fillText(ln, centerX, ly);
        });
      } else if (item.kind === "vip") {
        ctx.fillStyle = "rgba(26, 18, 58, 0.88)";
        rrect(px + padX, iy, contentW, item.h, 10);
        ctx.fill();
        ctx.strokeStyle = item.col;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.font = item.titleFont;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#100824";
        ctx.lineWidth = 4;
        ctx.strokeText(`★ ${item.name}`, px + padX + 16, iy + 12);
        ctx.fillStyle = item.col;
        ctx.fillText(`★ ${item.name}`, px + padX + 16, iy + 12);

        pixelText(item.badge, px + pw - padX - 16, iy + 22, 8.5, "#ffd23b", "right");

        ctx.font = item.bodyFont;
        ctx.textAlign = "left";
        ctx.fillStyle = "#f4f6ff";
        item.bodyLines.forEach((ln, li) => {
          ctx.fillText(ln, px + padX + 16, iy + 44 + li * 25);
        });
      } else if (item.kind === "roast") {
        ctx.fillStyle = "rgba(22, 15, 48, 0.72)";
        rrect(px + padX, iy, contentW, item.h, 8);
        ctx.fill();
        ctx.fillStyle = "#ff5c7a";
        ctx.fillRect(px + padX, iy + 4, 5, item.h - 8);

        ctx.font = item.nameFont;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#100824";
        ctx.lineWidth = 3.5;
        ctx.strokeText(item.who, px + padX + 16, iy + 8);
        ctx.fillStyle = "#ffd23b";
        ctx.fillText(item.who, px + padX + 16, iy + 8);

        ctx.font = item.bodyFont;
        ctx.fillStyle = "#eef2ff";
        item.bodyLines.forEach((ln, li) => {
          ctx.fillText(ln, px + padX + 16, iy + 34 + li * 23);
        });
      } else if (item.kind === "text") {
        ctx.font = item.font;
        ctx.textAlign = item.align || "center";
        ctx.textBaseline = "top";
        ctx.lineJoin = "round";
        item.lines.forEach((ln, li) => {
          const ly = iy + li * item.lineH;
          if (item.stroke) {
            ctx.strokeStyle = item.stroke;
            ctx.lineWidth = item.lw || 4;
            ctx.strokeText(ln, centerX, ly);
          }
          ctx.fillStyle = item.color;
          ctx.fillText(ln, centerX, ly);
        });
      }
    }

    // Degradados suaves arriba y abajo dentro del panel de créditos
    const topFade = ctx.createLinearGradient(0, py, 0, py + 42);
    topFade.addColorStop(0, "rgba(10, 7, 26, 0.96)");
    topFade.addColorStop(1, "rgba(10, 7, 26, 0)");
    ctx.fillStyle = topFade;
    ctx.fillRect(px + 4, py + 4, pw - 8, 42);

    const botFade = ctx.createLinearGradient(0, py + ph - 44, 0, py + ph);
    botFade.addColorStop(0, "rgba(10, 7, 26, 0)");
    botFade.addColorStop(1, "rgba(10, 7, 26, 0.96)");
    ctx.fillStyle = botFade;
    ctx.fillRect(px + 4, py + ph - 44, pw - 8, 44);
    ctx.restore();

    // 6. Barra inferior de controles y botones clickeables
    const menuBtn = { x: 1030, y: H - 46, w: 214, h: 36 };
    const replayBtn = { x: 800, y: H - 46, w: 214, h: 36 };

    const hintTxt = creditsAudioNeedsGesture && !muted
      ? "CLIC O TECLA PARA ACTIVAR MÚSICA  ·  [ESPACIO / ↓] ACELERAR  ·  [ESC] MENÚ"
      : "[ESPACIO / ↓] ACELERAR SCROLL  ·  [ESC] VOLVER AL MENÚ";
    pixelText(hintTxt, 400, H - 28, 9, creditsAudioNeedsGesture && !muted && Math.floor(game.t * 3) % 2 === 0 ? "#ffd23b" : "#9fe3ff");

    if (creditsState.finished) {
      const hoverRep = mouseIn(replayBtn.x, replayBtn.y, replayBtn.w, replayBtn.h);
      ctx.fillStyle = hoverRep ? "#24588a" : "#18385c";
      ctx.fillRect(replayBtn.x, replayBtn.y, replayBtn.w, replayBtn.h);
      ctx.strokeStyle = "#3ff0ff";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(replayBtn.x, replayBtn.y, replayBtn.w, replayBtn.h);
      pixelText("↻ REPETIR CRÉDITOS", replayBtn.x + replayBtn.w / 2, replayBtn.y + 18, 8.5, "#ffffff");
      if (mouse.clicked && hoverRep) {
        SFX.select();
        creditsState.scrollY = 320;
        creditsState.finished = false;
        startCreditsAudio();
        return;
      }
    }

    const hoverMenu = mouseIn(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h);
    ctx.fillStyle = hoverMenu ? "#a8243c" : "#3b1628";
    ctx.fillRect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h);
    ctx.strokeStyle = "#ffd23b";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(menuBtn.x, menuBtn.y, menuBtn.w, menuBtn.h);
    pixelText("◀ VOLVER AL MENÚ", menuBtn.x + menuBtn.w / 2, menuBtn.y + 18, 9, "#ffe14a");

    if ((uiBack() && game.t > 0.45) || (mouse.clicked && hoverMenu)) {
      SFX.back();
      setScene("menu");
    }
  }

  /* ---------------- Bucle Principal requestAnimationFrame (60 FPS) ---------------- */
  let consecutiveFrameErrors = 0;
  let lastTime = performance.now();

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      keys.clear();
      pressed.clear();
      resetTouchInputs();
      if (actx && actx.state === "running") actx.suspend().catch(() => {});
      if (creditsAudio && !creditsAudio.paused) {
        try {
          creditsAudio.pause();
        } catch (_) {}
      }
      if (bgmActiveAudio && !bgmActiveAudio.paused) {
        try {
          bgmActiveAudio.pause();
        } catch (_) {}
      }
    } else {
      lastTime = performance.now();
      if (actx && !muted) {
        actx.resume().then(() => {
          if (actx && music.song) music.next = actx.currentTime + 0.05;
        }).catch(() => {});
      }
      if (game.scene === "credits" && !muted && creditsAudio) {
        creditsAudio.play().catch(() => {
          creditsAudioNeedsGesture = true;
        });
      } else if (game.scene !== "credits" && !muted && bgmActiveAudio) {
        ensureBgmPlaying();
      }
    }
  });

  canvas.addEventListener("contextlost", (e) => {
    e.preventDefault();
  });
  canvas.addEventListener("contextrestored", () => {
    SCALED.clear();
    TINTED.clear();
    SKINNED.clear();
    ctx.imageSmoothingEnabled = false;
  });

  function recoverFromFrameError(err) {
    consecutiveFrameErrors++;
    console.error("Frame render error:", err);
    if (typeof ctx.reset === "function") ctx.reset();
    else {
      for (let i = 0; i < 16; i++) ctx.restore();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
    ctx.imageSmoothingEnabled = false;

    if (game.scene === "fight") {
      if (game.phase === "humil") {
        const h = game.humil;
        if (h) {
          resetHumilProps(h.w);
          resetHumilProps(h.l);
          if (h.l) {
            h.l.hp = 0;
            h.l.setState("ko");
          }
          game.humil = null;
          if (h.w && h.l) game.onKO(h.l, h.w, true);
          else {
            game.phase = "ko";
            game.phaseT = 0;
          }
        } else {
          game.phase = "ko";
          game.phaseT = 0;
        }
      }
      game.superFx = null;
      game.superDark = null;
      camReset();
      for (const f of game.fighters || []) {
        if (!f) continue;
        if (!Number.isFinite(f.x)) f.x = W / 2;
        if (!Number.isFinite(f.y)) f.y = 0;
        if (!Number.isFinite(f.vx)) f.vx = 0;
        if (!Number.isFinite(f.vy)) f.vy = 0;
      }
      if (consecutiveFrameErrors >= 5) {
        setSlowmo(1);
        hitStop = 0;
        flash = 0;
        shakeT = 0;
        shakeAmp = 0;
        game.paused = false;
        game.finish = null;
        game.humil = null;
      }
      if (consecutiveFrameErrors >= 10) {
        consecutiveFrameErrors = 0;
        setScene("menu");
      }
    } else if (consecutiveFrameErrors >= 10) {
      consecutiveFrameErrors = 0;
      setScene("title");
    }

    ctx.fillStyle = "#14102c";
    ctx.fillRect(0, 0, W, H);
    const bgFallback = STAGE_BGS[0]?.canvas;
    if (isDrawable(bgFallback)) {
      ctx.globalAlpha = 0.25;
      ctx.drawImage(bgFallback, 0, 0);
      ctx.globalAlpha = 1;
    }
  }

  function loop(now) {
    const rawDt = (now - lastTime) / 1000;
    const dt = Number.isFinite(rawDt) ? Math.max(0, Math.min(0.05, rawDt)) : 1 / 60;
    lastTime = now;
    game.t += dt;
    game.time += dt;

    padPoll();
    updateStickMenuRepeat(dt);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.filter = "none";
    ctx.shadowBlur = 0;
    ctx.shadowColor = "transparent";
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);

    const scenes = {
      title: sceneTitle,
      menu: sceneMenu,
      onlineLobby: sceneOnlineLobby,
      select: sceneSelect,
      stage: sceneStage,
      vs: sceneVS,
      fight: sceneFight,
      result: sceneResult,
      moves: sceneMoves,
      controls: sceneControls,
      pad: scenePad,
      secrets: sceneSecrets,
      credits: sceneCredits,
      kart: (d) => (window.NIMBUS_KART ? window.NIMBUS_KART.frame(d) : setScene("menu")),
    };
    let didReset = false;
    ctx.save();
    try {
      (scenes[game.scene] || sceneTitle)(dt);
      consecutiveFrameErrors = 0;
    } catch (e) {
      didReset = true;
      recoverFromFrameError(e);
    } finally {
      if (!didReset) ctx.restore();
    }

    syncMobilePadUI();

    for (const k in justPressed) delete justPressed[k];
    pressed.clear();
    touch.tapped.clear();
    mouse.clicked = false;
    mouse.rclicked = false;
    mouse.moved = false;

    requestAnimationFrame(loop);
  }

  // Modo NIMBUS KART (Mode 7) vive en kart.js; aquí se le pasan las piezas del juego
  if (window.NIMBUS_KART) {
    try {
      window.NIMBUS_KART.init({
        ctx,
        keys,
        pressed,
        mouse,
        touch,
        getStickX: () => (touch.active ? Math.max(-1, Math.min(1, STICK.dx / FIGHT_HOME.r)) : 0),
        CHARS,
        ROSTER,
        isLocked: (k) => isCharLocked(k),
        isMuted: () => muted,
        tone,
        noise,
        speakText,
        clearSpeech,
        VOICE_PRIO,
        hasVoiceFile: (k) => BASE_ROSTER_KEYS.has(k),
        setMusic: (name) => startMusic(name),
        exit: () => setScene("menu"),
      });
    } catch (e) {
      console.error("NIMBUS KART init:", e);
    }
  }

  window.NIMBUS = {
    game,
    NET,
    setScene,
    startMatch,
    deleteCustomFighter,
    CHARS,
    ROSTER,
    getStats: () => ({
      particles: particles.length,
      sparks: sparks.length,
      texts: texts.length,
      bubbles: bubbles.length,
      scaled: SCALED.size,
      tinted: TINTED.size,
      skinned: SKINNED.size,
      audioState: actx ? actx.state : "uninit",
      netStatus: NET ? NET.status : "none",
      netFrame: NET ? NET.simFrame : 0,
      netDesyncs: NET ? NET.desyncCount : 0,
    }),
  };

  // Si el usuario entró por un link de invitación (?room=XXXX), abrir directo el lobby online
  const initRoomParam = NET ? NET.sanitizeCode(new URLSearchParams(location.search).get("room")) : "";
  if (initRoomParam.length >= 3) {
    game.mode = 7;
    setScene("onlineLobby");
    setTimeout(() => {
      if (game.scene === "onlineLobby" && NET && NET.status === "idle") {
        NET.joinRoom(initRoomParam);
      }
    }, 120);
  } else {
    startMusic("title");
  }
  requestAnimationFrame(loop);
})();
