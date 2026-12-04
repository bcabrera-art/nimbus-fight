/* ============================================================================
 * NIMBUS FIGHT — Módulo de Red P2P (WebRTC / PeerJS + Lockstep Determinista 60Hz)
 * Soporta 1v1 (2 jugadores) y Free For All Smash (2 a 4 jugadores, topología estrella)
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
    roomType: "1v1", // '1v1' | 'ffa'
    maxPlayers: 2,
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
    humanSlots: [0],

    // Internos
    _peer: null,
    _conn: null, // Guest -> Host
    _conns: new Map(), // Host: slot -> DataConnection
    _connRtts: new Map(), // Host: slot -> rttMs
    _connLastRecv: new Map(), // Host: slot -> timestamp
    _bc: null,
    _bcPeerId: Math.random().toString(36).slice(2, 10),
    _bcSlots: new Map(), // Host en localnet: peerId -> slot
    _pingTimer: null,
    _connectTimeout: null,
    _lastRecvAt: 0,
    _slotInputs: new Map(), // slot -> Map(frame -> bits)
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

    isFfa() {
      return this.roomType === "ffa";
    },

    getHumanSlots() {
      return this.humanSlots.slice().sort((a, b) => a - b);
    },

    getPlayerCount() {
      return this.humanSlots.length;
    },

    isConnected() {
      if (this.status !== "connected") return false;
      if (this._bc) return this.humanSlots.length >= 2;
      if (this.isHost()) return this._conns.size >= 1;
      return !!(this._conn && this._conn.open);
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

    _emitMessage(msg) {
      for (const fn of this._msgListeners) {
        try {
          fn(msg);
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
      if (!silent && (this._conn || this._conns.size > 0 || this._bc)) {
        try {
          this.send({ t: "bye", slot: this.localSlot });
        } catch (e) {}
      }
      this._clearTimers();
      try {
        if (this._conn) this._conn.close();
      } catch (e) {}
      for (const c of this._conns.values()) {
        try {
          c.close();
        } catch (e) {}
      }
      try {
        if (this._peer) this._peer.destroy();
      } catch (e) {}
      try {
        if (this._bc) this._bc.close();
      } catch (e) {}
      this._conn = null;
      this._conns.clear();
      this._connRtts.clear();
      this._connLastRecv.clear();
      this._bcSlots.clear();
      this._peer = null;
      this._bc = null;
      this.role = null;
      this.roomCode = "";
      this.rttMs = 0;
      this.localSlot = 0;
      this.humanSlots = [0];
      this.waitingRemote = false;
      this._slotInputs.clear();
      this._localHashes.clear();
      this._remoteHashes.clear();
      this._setStatus("idle", "", "");
    },

    _sendToSlot(slot, msg) {
      const c = this._conns.get(slot);
      if (c && c.open) {
        try {
          c.send(msg);
          return true;
        } catch (e) {
          return false;
        }
      }
      return false;
    },

    _broadcastFromHost(msg, excludeSlot = -1) {
      if (this._bc) {
        try {
          this._bc.postMessage({ from: this._bcPeerId, excludeSlot, data: msg });
          return true;
        } catch (e) {
          return false;
        }
      }
      let ok = false;
      for (const [slot, c] of this._conns.entries()) {
        if (slot === excludeSlot) continue;
        if (c && c.open) {
          try {
            c.send(msg);
            ok = true;
          } catch (e) {}
        }
      }
      return ok;
    },

    send(msg) {
      if (!msg) return false;
      if (this._bc) {
        try {
          this._bc.postMessage({ from: this._bcPeerId, slot: this.localSlot, data: msg });
          return true;
        } catch (e) {
          return false;
        }
      }
      if (this.isHost()) {
        return this._broadcastFromHost(msg, -1);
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
        if (this.status !== "connected" && this.status !== "waiting") return;
        const now = performance.now();
        if (this.isHost()) {
          if (this._bc) {
            this.send({ t: "ping", ts: now });
          } else {
            for (const [slot, c] of this._conns.entries()) {
              if (c && c.open) {
                try {
                  c.send({ t: "ping", ts: now });
                } catch (e) {}
              }
              const last = this._connLastRecv.get(slot) || now;
              if (now - last > 12000) {
                this._handleHostPeerDrop(slot, `JUGADOR ${slot + 1} PERDIÓ LA CONEXIÓN`);
              }
            }
          }
        } else if (this.status === "connected") {
          this.send({ t: "ping", ts: now });
          if (now - this._lastRecvAt > 12000) {
            this._handleGuestDisconnect("SE PERDIÓ LA CONEXIÓN CON EL HOST (TIMEOUT)");
          }
        }
      }, 1000);
    },

    _refreshHostHumanSlots() {
      const slots = [0];
      if (this._bc) {
        for (const s of this._bcSlots.values()) slots.push(s);
      } else {
        for (const s of this._conns.keys()) slots.push(s);
      }
      this.humanSlots = slots.sort((a, b) => a - b);
    },

    _handleHostPeerDrop(slot, reason) {
      const c = this._conns.get(slot);
      if (c) {
        try {
          c.close();
        } catch (e) {}
        this._conns.delete(slot);
      }
      this._connRtts.delete(slot);
      this._connLastRecv.delete(slot);
      this._refreshHostHumanSlots();
      this.waitingRemote = false;

      if (this.humanSlots.length < 2) {
        this._setStatus("waiting", `SALA ${this.roomCode} — ESPERANDO JUGADORES (1/${this.maxPlayers})`, reason);
        this._emitMessage({ t: "disconnected", slot, reason });
      } else {
        // En FFA si quedan 2+ jugadores, avisar a todos (si está en combate aborta a lobby; si está en lobby actualiza lista)
        this._broadcastFromHost({ t: "peer_left", slot, humanSlots: this.humanSlots, reason });
        this._emitMessage({ t: "peer_left", slot, humanSlots: this.humanSlots, reason });
        this._emitState();
      }
    },

    _handleGuestDisconnect(reason) {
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
      this._setStatus("error", "", reason || "SE PERDIÓ LA CONEXIÓN");
      if (wasConn) {
        this._emitMessage({ t: "disconnected", reason: reason || "SE PERDIÓ LA CONEXIÓN" });
      }
    },

    _onRawMessage(msg, fromSlot = -1) {
      if (!msg || typeof msg !== "object") return;
      const now = performance.now();
      this._lastRecvAt = now;
      if (this.isHost() && fromSlot >= 1) {
        this._connLastRecv.set(fromSlot, now);
      }

      if (msg.t === "ping") {
        if (this.isHost() && !this._bc && fromSlot >= 1) {
          this._sendToSlot(fromSlot, { t: "pong", ts: msg.ts });
        } else {
          this.send({ t: "pong", ts: msg.ts });
        }
        return;
      }
      if (msg.t === "pong") {
        const sample = Math.max(1, performance.now() - (Number(msg.ts) || 0));
        if (this.isHost() && fromSlot >= 1) {
          const prev = this._connRtts.get(fromSlot) || sample;
          this._connRtts.set(fromSlot, Math.round(prev * 0.7 + sample * 0.3));
          let maxRtt = 1;
          for (const v of this._connRtts.values()) if (v > maxRtt) maxRtt = v;
          this.rttMs = maxRtt;
        } else {
          this.rttMs = this.rttMs ? Math.round(this.rttMs * 0.7 + sample * 0.3) : Math.round(sample);
        }
        this._emitState();
        return;
      }
      if (msg.t === "bye") {
        if (this.isHost()) {
          const s = fromSlot >= 1 ? fromSlot : msg.slot;
          if (this._bc) {
            for (const [pid, sl] of this._bcSlots.entries()) {
              if (sl === s) this._bcSlots.delete(pid);
            }
          }
          this._handleHostPeerDrop(s, `JUGADOR ${(s || 1) + 1} SALIÓ DE LA SALA`);
        } else {
          this._handleGuestDisconnect("EL HOST CERRÓ LA SALA");
        }
        return;
      }
      if (msg.t === "full") {
        this._handleGuestDisconnect("LA SALA ESTÁ LLENA");
        return;
      }
      if (msg.t === "welcome" && this.isGuest()) {
        this.localSlot = msg.slot | 0;
        this.roomType = msg.roomType === "ffa" ? "ffa" : "1v1";
        this.maxPlayers = this.roomType === "ffa" ? 4 : 2;
        this.humanSlots = Array.isArray(msg.humanSlots) ? msg.humanSlots.slice() : [0, this.localSlot];
        this._setStatus("connected", `¡CONECTADO A SALA ${this.roomCode} (P${this.localSlot + 1})!`);
        this._startHeartbeat();
        this._emitMessage({ t: "connected", role: "guest", slot: this.localSlot, roomType: this.roomType, humanSlots: this.humanSlots });
        return;
      }
      if (msg.t === "roster" && this.isGuest()) {
        if (Array.isArray(msg.humanSlots)) this.humanSlots = msg.humanSlots.slice();
        if (msg.roomType) {
          this.roomType = msg.roomType;
          this.maxPlayers = this.roomType === "ffa" ? 4 : 2;
        }
        this._emitState();
        this._emitMessage(msg);
        return;
      }
      if (msg.t === "peer_left" && this.isGuest()) {
        if (Array.isArray(msg.humanSlots)) this.humanSlots = msg.humanSlots.slice();
        this._emitState();
        this._emitMessage(msg);
        return;
      }

      if (msg.t === "in") {
        const slot = typeof msg.s === "number" ? msg.s | 0 : fromSlot >= 0 ? fromSlot : this.isHost() ? 1 : 0;
        const f = msg.f | 0;
        const b = msg.b >>> 0;
        let map = this._slotInputs.get(slot);
        if (!map) {
          map = new Map();
          this._slotInputs.set(slot, map);
        }
        map.set(f, b);
        // En topología estrella, el Host reenvía los inputs de cada invitado a los demás invitados
        if (this.isHost() && !this._bc && fromSlot >= 1 && this._conns.size > 1) {
          this._broadcastFromHost({ t: "in", s: slot, f, b }, fromSlot);
        }
        return;
      }

      if (msg.t === "chk") {
        const f = msg.f | 0;
        this._remoteHashes.set(f, msg.h | 0);
        this._checkHash(f);
        return;
      }

      // En topología estrella FFA, el Host reenvía mensajes de sala/pausa/selección a los demás invitados
      if (this.isHost() && !this._bc && fromSlot >= 1 && this._conns.size > 1) {
        if (["sel", "pause", "rematch", "to_select"].includes(msg.t)) {
          this._broadcastFromHost(msg, fromSlot);
        }
      }

      this._emitMessage(msg);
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
      const base = this.isFfa() ? 3 : 2;
      if (!this.rttMs || this.rttMs < 20) return base;
      const mult = this.isFfa() ? 1.0 : 0.5; // En estrella los invitados pasan por el Host (~1 RTT entre guests)
      const frames = Math.ceil((this.rttMs * mult) / 16.67) + 1;
      return Math.max(base, Math.min(9, frames));
    },

    resetMatch(seed, delay, humanSlots) {
      this.matchSeed = (Number(seed) || 1) >>> 0;
      this.setSeed(this.matchSeed);
      if (Array.isArray(humanSlots) && humanSlots.length) {
        this.humanSlots = humanSlots.slice().sort((a, b) => a - b);
      }
      this.inputDelay = Math.max(1, Math.min(10, Number(delay) || this.computeRecommendedDelay()));
      this.simFrame = 0;
      this.sendFrame = this.inputDelay;
      this.waitingRemote = false;
      this.desyncCount = 0;
      this.lastDesyncFrame = -1;
      this._slotInputs.clear();
      this._localHashes.clear();
      this._remoteHashes.clear();
      for (const s of this.humanSlots) {
        const m = new Map();
        for (let f = 0; f < this.inputDelay; f++) m.set(f, 0);
        this._slotInputs.set(s, m);
      }
      this._emitState();
    },

    shouldSendInput() {
      return this.sendFrame - this.simFrame <= this.inputDelay;
    },

    queueLocalInput(ctlObj) {
      const bits = packInput(ctlObj);
      const f = this.sendFrame;
      let map = this._slotInputs.get(this.localSlot);
      if (!map) {
        map = new Map();
        this._slotInputs.set(this.localSlot, map);
      }
      map.set(f, bits);
      this.send({ t: "in", s: this.localSlot, f, b: bits });
      this.sendFrame++;
    },

    canStep() {
      for (const s of this.humanSlots) {
        const m = this._slotInputs.get(s);
        if (!m || !m.has(this.simFrame)) return false;
      }
      return true;
    },

    consumeFrame() {
      const f = this.simFrame;
      const inputs = [emptyInput(), emptyInput(), emptyInput(), emptyInput()];
      for (const s of this.humanSlots) {
        const m = this._slotInputs.get(s);
        const bits = m ? m.get(f) || 0 : 0;
        if (m) m.delete(f);
        inputs[s] = unpackInput(bits);
      }
      this.simFrame++;
      this.waitingRemote = false;
      return {
        frame: f,
        p1: inputs[0],
        p2: inputs[1],
        inputs,
      };
    },

    reportChecksum(frame, hash) {
      const f = frame | 0;
      const h = hash | 0;
      this._localHashes.set(f, h);
      this.send({ t: "chk", f, h });
      this._checkHash(f);
    },

    startFfaLobby() {
      if (!this.isHost() || !this.isFfa() || this.humanSlots.length < 2) return false;
      const slots = this.getHumanSlots();
      this.send({ t: "ffa_enter_select", humanSlots: slots });
      this._emitMessage({ t: "ffa_enter_select", humanSlots: slots });
      return true;
    },

    _nextFreeSlot() {
      for (let s = 1; s < this.maxPlayers; s++) {
        if (!this.humanSlots.includes(s)) return s;
      }
      return -1;
    },

    // ---- Conexión vía BroadcastChannel (solo modo pruebas ?localnet=1) ----
    _createLocalRoom(code) {
      this.role = "host";
      this.localSlot = 0;
      this.roomCode = code;
      this.humanSlots = [0];
      this._bcSlots.clear();
      this._bc = new BroadcastChannel("nimbus-localnet-" + code);
      this._setStatus("waiting", `SALA LOCAL ${code} (${this.roomType.toUpperCase()}) — ESPERANDO JUGADORES...`);
      this._bc.onmessage = (ev) => {
        const pkt = ev.data;
        if (!pkt || pkt.from === this._bcPeerId) return;
        if (pkt.data && pkt.data.t === "local_hello") {
          let slot = this._bcSlots.get(pkt.from);
          if (slot === undefined) {
            slot = this._nextFreeSlot();
            if (slot < 0) {
              this._bc.postMessage({ from: this._bcPeerId, to: pkt.from, data: { t: "full" } });
              return;
            }
            this._bcSlots.set(pkt.from, slot);
          }
          this._refreshHostHumanSlots();
          this._bc.postMessage({
            from: this._bcPeerId,
            to: pkt.from,
            data: { t: "welcome", slot, roomType: this.roomType, roomCode: code, humanSlots: this.humanSlots },
          });
          this._bc.postMessage({
            from: this._bcPeerId,
            data: { t: "roster", humanSlots: this.humanSlots, roomType: this.roomType },
          });
          this._setStatus("connected", `SALA ${code} · ${this.humanSlots.length}/${this.maxPlayers} JUGADORES`);
          this._startHeartbeat();
          if (this.roomType === "1v1") {
            this._emitMessage({ t: "connected", role: "host", slot: 0, roomType: "1v1", humanSlots: this.humanSlots });
          } else {
            this._emitMessage({ t: "roster", humanSlots: this.humanSlots, roomType: "ffa" });
          }
          return;
        }
        const fromSlot = this._bcSlots.get(pkt.from);
        this._onRawMessage(pkt.data, fromSlot !== undefined ? fromSlot : -1);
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
        if (pkt.to && pkt.to !== this._bcPeerId) return;
        if (pkt.excludeSlot === this.localSlot) return;
        this._onRawMessage(pkt.data, 0);
      };
      this._bc.postMessage({ from: this._bcPeerId, data: { t: "local_hello" } });
    },

    // ---- Conexión real P2P WebRTC vía PeerJS ----
    createRoom(customCode, roomType = "1v1") {
      this.disconnect(true);
      this.roomType = roomType === "ffa" ? "ffa" : "1v1";
      this.maxPlayers = this.roomType === "ffa" ? 4 : 2;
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
      this.humanSlots = [0];
      this._setStatus("creating", `CREANDO SALA ${code}...`);

      const peer = new window.Peer(PEER_PREFIX + code, {
        debug: 0,
        config: { iceServers: getIceServers() },
      });
      this._peer = peer;

      peer.on("open", () => {
        const lbl = this.isFfa() ? `SALA FFA ${code} (1/4) — COMPARTE EL CÓDIGO O LINK` : `SALA ${code} LISTA — COMPARTE EL CÓDIGO O LINK`;
        this._setStatus("waiting", lbl);
      });

      peer.on("connection", (conn) => {
        const slot = this._nextFreeSlot();
        if (slot < 0) {
          conn.on("open", () => {
            try {
              conn.send({ t: "full" });
              setTimeout(() => conn.close(), 150);
            } catch (e) {}
          });
          return;
        }
        this._conns.set(slot, conn);
        this._connLastRecv.set(slot, performance.now());
        this._bindHostConn(conn, slot);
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
        this._bindGuestConn(conn);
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

    _bindHostConn(conn, slot) {
      conn.on("open", () => {
        this._refreshHostHumanSlots();
        this._sendToSlot(slot, {
          t: "welcome",
          slot,
          roomType: this.roomType,
          roomCode: this.roomCode,
          humanSlots: this.humanSlots,
        });
        this._broadcastFromHost({ t: "roster", humanSlots: this.humanSlots, roomType: this.roomType });
        this._setStatus("connected", `SALA ${this.roomCode} · ${this.humanSlots.length}/${this.maxPlayers} JUGADORES`);
        this._startHeartbeat();
        this._sendToSlot(slot, { t: "ping", ts: performance.now() });
        if (this.roomType === "1v1") {
          this._emitMessage({ t: "connected", role: "host", slot: 0, roomType: "1v1", humanSlots: this.humanSlots });
        } else {
          this._emitMessage({ t: "roster", humanSlots: this.humanSlots, roomType: "ffa" });
        }
      });

      conn.on("data", (data) => {
        this._onRawMessage(data, slot);
      });

      conn.on("close", () => {
        if (this._conns.has(slot)) {
          this._handleHostPeerDrop(slot, `JUGADOR ${slot + 1} CERRÓ LA CONEXIÓN`);
        }
      });

      conn.on("error", () => {
        if (this._conns.has(slot)) {
          this._handleHostPeerDrop(slot, `ERROR DE RED CON JUGADOR ${slot + 1}`);
        }
      });
    },

    _bindGuestConn(conn) {
      conn.on("open", () => {
        if (this._connectTimeout) {
          clearTimeout(this._connectTimeout);
          this._connectTimeout = null;
        }
        this._lastRecvAt = performance.now();
        // Esperamos el mensaje "welcome" del Host con nuestro slot y roomType
        this._setStatus("joining", `CONECTADO A ${this.roomCode}, RECIBIENDO DATOS DE SALA...`);
      });

      conn.on("data", (data) => {
        this._onRawMessage(data, 0);
      });

      conn.on("close", () => {
        if (this.status === "connected") {
          this._handleGuestDisconnect("EL HOST CERRÓ LA SALA");
        }
      });

      conn.on("error", () => {
        if (this.status === "connected" || this.status === "joining") {
          this._handleGuestDisconnect("ERROR EN EL CANAL DE RED CON EL HOST");
        }
      });
    },
  };

  window.NIMBUS_NET = net;
})();
