/* ============================================================================
 * NIMBUS FIGHT — Módulo de Red P2P (WebRTC / PeerJS + Lockstep Determinista 60Hz)
 * ============================================================================ */
(function () {
  "use strict";

  const PEER_PREFIX = "nimbus-fight-v1-";
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  // Exactamente las 17 banderas booleanas que devuelve controlState() en game.js
  const INPUT_KEYS = [
    "left",
    "right",
    "down",
    "up",
    "upHeld",
    "punch",
    "hpunch",
    "kick",
    "hkick",
    "special",
    "powerKey",
    "superKey",
    "ultraKey",
    "fatalKey",
    "taunt",
    "assist",
    "dash",
  ];

  function packInput(s) {
    if (!s) return 0;
    let bits = 0;
    for (let i = 0; i < INPUT_KEYS.length; i++) {
      if (s[INPUT_KEYS[i]]) bits |= 1 << i;
    }
    return bits >>> 0;
  }

  function unpackInput(bits) {
    const b = bits >>> 0;
    const s = {};
    for (let i = 0; i < INPUT_KEYS.length; i++) {
      s[INPUT_KEYS[i]] = (b & (1 << i)) !== 0;
    }
    return s;
  }

  function emptyInput() {
    return unpackInput(0);
  }

  // PRNG determinista Mulberry32 para mecánicas de combate sincronizadas
  let rngState = 0x12345678;
  function setSeed(seed) {
    rngState = (Number(seed) || 0x12345678) >>> 0;
  }
  function nextRand01() {
    rngState = (rngState + 0x6d2b79f5) >>> 0;
    let t = rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function simRand(a, b) {
    return a + nextRand01() * (b - a);
  }

  function generateRoomCode() {
    let out = "";
    for (let i = 0; i < 4; i++) {
      out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    return out;
  }

  function sanitizeCode(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8);
  }

  function getIceServers() {
    if (Array.isArray(window.NIMBUS_ICE_SERVERS) && window.NIMBUS_ICE_SERVERS.length) {
      return window.NIMBUS_ICE_SERVERS;
    }
    return [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" },
    ];
  }

  const useLocalChannel = new URLSearchParams(location.search).has("localnet");

  const net = {
    // Estado de conexión: 'idle' | 'creating' | 'waiting' | 'joining' | 'connected' | 'error'
    status: "idle",
    statusText: "",
    errorText: "",
    role: null, // 'host' | 'guest' | null
    roomCode: "",
    rttMs: 0,
    inputDelay: 3,
    matchSeed: 1,
    simFrame: 0,
    sendFrame: 0,
    waitingRemote: false,
    desyncCount: 0,
    lastDesyncFrame: -1,
    localSlot: 0,

    // Internos
    _peer: null,
    _conn: null,
    _bc: null,
    _bcPeerId: Math.random().toString(36).slice(2, 10),
    _pingTimer: null,
    _connectTimeout: null,
    _lastRecvAt: 0,
    _localInputs: new Map(),
    _remoteInputs: new Map(),
    _localHashes: new Map(),
    _remoteHashes: new Map(),
    _msgListeners: new Set(),
    _stateListeners: new Set(),

    // Utilidades expuestas
    INPUT_KEYS,
    packInput,
    unpackInput,
    emptyInput,
    setSeed,
    simRand,
    sanitizeCode,

    isConnected() {
      return this.status === "connected" && (this._conn || this._bc);
    },

    isHost() {
      return this.role === "host";
    },

    isGuest() {
      return this.role === "guest";
    },

    getInviteUrl() {
      if (!this.roomCode) return "";
      const url = new URL(location.href);
      url.searchParams.set("room", this.roomCode);
      url.searchParams.set("nointro", "1");
      if (useLocalChannel) url.searchParams.set("localnet", "1");
      return url.toString();
    },

    onMessage(fn) {
      this._msgListeners.add(fn);
      return () => this._msgListeners.delete(fn);
    },

    onStateChange(fn) {
      this._stateListeners.add(fn);
      return () => this._stateListeners.delete(fn);
    },

    _emitState() {
      for (const fn of this._stateListeners) {
        try {
          fn(this);
        } catch (e) {}
      }
    },

    _setStatus(status, text = "", error = "") {
      this.status = status;
      this.statusText = text;
      this.errorText = error;
      this._emitState();
    },

    _clearTimers() {
      if (this._pingTimer) {
        clearInterval(this._pingTimer);
        this._pingTimer = null;
      }
      if (this._connectTimeout) {
        clearTimeout(this._connectTimeout);
        this._connectTimeout = null;
      }
    },

    disconnect(silent = false) {
      const wasConnected = this.isConnected();
      if (wasConnected && !silent) {
        try {
          this.send({ t: "bye" });
        } catch (e) {}
      }
      this._clearTimers();
      try {
        if (this._conn) this._conn.close();
      } catch (e) {}
      try {
        if (this._peer) this._peer.destroy();
      } catch (e) {}
      try {
        if (this._bc) this._bc.close();
      } catch (e) {}
      this._conn = null;
      this._peer = null;
      this._bc = null;
      this.role = null;
      this.roomCode = "";
      this.rttMs = 0;
      this.waitingRemote = false;
      this._localInputs.clear();
      this._remoteInputs.clear();
      this._localHashes.clear();
      this._remoteHashes.clear();
      this._setStatus("idle", "", "");
    },

    send(msg) {
      if (!msg) return false;
      if (this._bc) {
        try {
          this._bc.postMessage({ from: this._bcPeerId, data: msg });
          return true;
        } catch (e) {
          return false;
        }
      }
      if (this._conn && this._conn.open) {
        try {
          this._conn.send(msg);
          return true;
        } catch (e) {
          return false;
        }
      }
      return false;
    },

    _startHeartbeat() {
      this._clearTimers();
      this._lastRecvAt = performance.now();
      this._pingTimer = setInterval(() => {
        if (!this.isConnected()) return;
        this.send({ t: "ping", ts: performance.now() });
        if (performance.now() - this._lastRecvAt > 12000) {
          this._handleRemoteDisconnect("SE PERDIÓ LA CONEXIÓN CON EL RIVAL (TIMEOUT)");
        }
      }, 1000);
    },

    _handleRemoteDisconnect(reason) {
      const wasConn = this.status === "connected";
      this._clearTimers();
      try {
        if (this._conn) this._conn.close();
      } catch (e) {}
      try {
        if (this._bc) this._bc.close();
      } catch (e) {}
      this._conn = null;
      this._bc = null;
      this.waitingRemote = false;
      this._setStatus("error", "", reason || "EL RIVAL SE DESCONECTÓ");
      if (wasConn) {
        for (const fn of this._msgListeners) {
          try {
            fn({ t: "disconnected", reason: reason || "EL RIVAL SE DESCONECTÓ" });
          } catch (e) {}
        }
      }
    },

    _onRawMessage(msg) {
      if (!msg || typeof msg !== "object") return;
      this._lastRecvAt = performance.now();

      if (msg.t === "ping") {
        this.send({ t: "pong", ts: msg.ts });
        return;
      }
      if (msg.t === "pong") {
        const sample = Math.max(1, performance.now() - (Number(msg.ts) || 0));
        this.rttMs = this.rttMs ? Math.round(this.rttMs * 0.7 + sample * 0.3) : Math.round(sample);
        this._emitState();
        return;
      }
      if (msg.t === "bye") {
        this._handleRemoteDisconnect("EL RIVAL SALIÓ DE LA SALA");
        return;
      }
      if (msg.t === "in") {
        const f = msg.f | 0;
        const b = msg.b >>> 0;
        this._remoteInputs.set(f, b);
        if (msg.h !== undefined) {
          this._remoteHashes.set(f, msg.h | 0);
          this._checkHash(f);
        }
        return;
      }
      if (msg.t === "chk") {
        const f = msg.f | 0;
        this._remoteHashes.set(f, msg.h | 0);
        this._checkHash(f);
        return;
      }

      for (const fn of this._msgListeners) {
        try {
          fn(msg);
        } catch (e) {}
      }
    },

    _checkHash(frame) {
      if (!this._localHashes.has(frame) || !this._remoteHashes.has(frame)) return;
      const lh = this._localHashes.get(frame);
      const rh = this._remoteHashes.get(frame);
      this._localHashes.delete(frame);
      this._remoteHashes.delete(frame);
      if (lh !== rh) {
        this.desyncCount++;
        this.lastDesyncFrame = frame;
        this._emitState();
      }
    },

    computeRecommendedDelay() {
      if (!this.rttMs || this.rttMs < 20) return 2;
      const oneWayFrames = Math.ceil(this.rttMs / 2 / 16.67) + 1;
      return Math.max(2, Math.min(8, oneWayFrames));
    },

    resetMatch(seed, delay) {
      this.matchSeed = (Number(seed) || 1) >>> 0;
      this.setSeed(this.matchSeed);
      this.inputDelay = Math.max(1, Math.min(10, Number(delay) || this.computeRecommendedDelay()));
      this.simFrame = 0;
      this.sendFrame = this.inputDelay;
      this.waitingRemote = false;
      this.desyncCount = 0;
      this.lastDesyncFrame = -1;
      this._localInputs.clear();
      this._remoteInputs.clear();
      this._localHashes.clear();
      this._remoteHashes.clear();
      for (let f = 0; f < this.inputDelay; f++) {
        this._localInputs.set(f, 0);
        this._remoteInputs.set(f, 0);
      }
      this._emitState();
    },

    shouldSendInput() {
      return this.sendFrame - this.simFrame <= this.inputDelay;
    },

    queueLocalInput(ctlObj) {
      const bits = packInput(ctlObj);
      const f = this.sendFrame;
      this._localInputs.set(f, bits);
      this.send({ t: "in", f, b: bits });
      this.sendFrame++;
    },

    canStep() {
      return this._localInputs.has(this.simFrame) && this._remoteInputs.has(this.simFrame);
    },

    consumeFrame() {
      const f = this.simFrame;
      const localBits = this._localInputs.get(f) || 0;
      const remoteBits = this._remoteInputs.get(f) || 0;
      this._localInputs.delete(f);
      this._remoteInputs.delete(f);
      this.simFrame++;
      this.waitingRemote = false;
      const localCtl = unpackInput(localBits);
      const remoteCtl = unpackInput(remoteBits);
      return {
        frame: f,
        p1: this.isHost() ? localCtl : remoteCtl,
        p2: this.isHost() ? remoteCtl : localCtl,
      };
    },

    reportChecksum(frame, hash) {
      const f = frame | 0;
      const h = hash | 0;
      this._localHashes.set(f, h);
      this.send({ t: "chk", f, h });
      this._checkHash(f);
    },

    // ---- Conexión vía BroadcastChannel (solo modo pruebas ?localnet=1) ----
    _createLocalRoom(code) {
      this.role = "host";
      this.localSlot = 0;
      this.roomCode = code;
      this._bc = new BroadcastChannel("nimbus-localnet-" + code);
      this._setStatus("waiting", `SALA LOCAL ${code} — ESPERANDO RIVAL...`);
      this._bc.onmessage = (ev) => {
        const pkt = ev.data;
        if (!pkt || pkt.from === this._bcPeerId) return;
        if (pkt.data && pkt.data.t === "local_hello") {
          this.send({ t: "local_welcome" });
          this._setStatus("connected", `CONECTADO (SALA ${code})`);
          this._startHeartbeat();
          for (const fn of this._msgListeners) fn({ t: "connected", role: "host" });
          return;
        }
        this._onRawMessage(pkt.data);
      };
    },

    _joinLocalRoom(code) {
      this.role = "guest";
      this.localSlot = 1;
      this.roomCode = code;
      this._bc = new BroadcastChannel("nimbus-localnet-" + code);
      this._setStatus("joining", `CONECTANDO A SALA LOCAL ${code}...`);
      this._bc.onmessage = (ev) => {
        const pkt = ev.data;
        if (!pkt || pkt.from === this._bcPeerId) return;
        if (pkt.data && pkt.data.t === "local_welcome") {
          this._setStatus("connected", `CONECTADO (SALA ${code})`);
          this._startHeartbeat();
          for (const fn of this._msgListeners) fn({ t: "connected", role: "guest" });
          return;
        }
        this._onRawMessage(pkt.data);
      };
      this.send({ t: "local_hello" });
    },

    // ---- Conexión real P2P WebRTC vía PeerJS ----
    createRoom(customCode) {
      this.disconnect(true);
      const code = sanitizeCode(customCode) || generateRoomCode();
      if (useLocalChannel) {
        this._createLocalRoom(code);
        return code;
      }
      if (typeof window.Peer !== "function") {
        this._setStatus("error", "", "NO SE PUDO CARGAR PEERJS (REVISA TU CONEXIÓN A INTERNET)");
        return null;
      }
      this.role = "host";
      this.localSlot = 0;
      this.roomCode = code;
      this._setStatus("creating", `CREANDO SALA ${code}...`);

      const peer = new window.Peer(PEER_PREFIX + code, {
        debug: 0,
        config: { iceServers: getIceServers() },
      });
      this._peer = peer;

      peer.on("open", () => {
        this._setStatus("waiting", `SALA ${code} LISTA — COMPARTE EL CÓDIGO O LINK`);
      });

      peer.on("connection", (conn) => {
        if (this._conn && this._conn.open) {
          try {
            conn.close();
          } catch (e) {}
          return;
        }
        this._conn = conn;
        this._bindConn(conn, "host");
      });

      peer.on("error", (err) => {
        const msg =
          err && err.type === "unavailable-id"
            ? "ESE CÓDIGO YA ESTÁ EN USO, INTENTA CREAR OTRO"
            : `ERROR DE RED: ${(err && (err.type || err.message)) || "DESCONOCIDO"}`;
        this._setStatus("error", "", msg);
      });

      return code;
    },

    joinRoom(rawCode) {
      this.disconnect(true);
      const code = sanitizeCode(rawCode);
      if (code.length < 3) {
        this._setStatus("error", "", "INGRESA UN CÓDIGO DE SALA VÁLIDO (EJ: K7M9)");
        return false;
      }
      if (useLocalChannel) {
        this._joinLocalRoom(code);
        return true;
      }
      if (typeof window.Peer !== "function") {
        this._setStatus("error", "", "NO SE PUDO CARGAR PEERJS (REVISA TU CONEXIÓN A INTERNET)");
        return false;
      }
      this.role = "guest";
      this.localSlot = 1;
      this.roomCode = code;
      this._setStatus("joining", `BUSCANDO SALA ${code}...`);

      const peer = new window.Peer(undefined, {
        debug: 0,
        config: { iceServers: getIceServers() },
      });
      this._peer = peer;

      this._connectTimeout = setTimeout(() => {
        if (this.status === "joining") {
          this._setStatus("error", "", `NO SE PUDO CONECTAR A LA SALA ${code}. REVISA EL CÓDIGO O LA RED.`);
        }
      }, 15000);

      peer.on("open", () => {
        const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
        this._conn = conn;
        this._bindConn(conn, "guest");
      });

      peer.on("error", (err) => {
        const msg =
          err && err.type === "peer-unavailable"
            ? `LA SALA ${code} NO EXISTE O YA SE CERRÓ`
            : `ERROR DE CONEXIÓN: ${(err && (err.type || err.message)) || "DESCONOCIDO"}`;
        this._setStatus("error", "", msg);
      });

      return true;
    },

    _bindConn(conn, role) {
      conn.on("open", () => {
        if (this._connectTimeout) {
          clearTimeout(this._connectTimeout);
          this._connectTimeout = null;
        }
        this._setStatus("connected", `¡CONECTADO A SALA ${this.roomCode}!`);
        this._startHeartbeat();
        this.send({ t: "ping", ts: performance.now() });
        for (const fn of this._msgListeners) {
          try {
            fn({ t: "connected", role });
          } catch (e) {}
        }
      });

      conn.on("data", (data) => {
        this._onRawMessage(data);
      });

      conn.on("close", () => {
        if (this.status === "connected") {
          this._handleRemoteDisconnect("EL RIVAL CERRÓ LA CONEXIÓN");
        }
      });

      conn.on("error", () => {
        if (this.status === "connected" || this.status === "joining") {
          this._handleRemoteDisconnect("ERROR EN EL CANAL DE RED CON EL RIVAL");
        }
      });
    },
  };

  window.NIMBUS_NET = net;
})();
