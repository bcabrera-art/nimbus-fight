/* ==========================================================================
   NIMBUS FIGHT - AUTOMATED CHARACTER CREATOR & UI CONTROLLER
   Extracts palettes from reference photos, previews 8-bit sprites in real
   time, generates complete movesets, and exports ready-to-use JSON.
   ========================================================================== */

class UIAndCreatorController {
    constructor(engine) {
        this.engine = engine;
        this.selectedP1Index = 0;
        this.selectedP2Index = 1;
        this.uploadedDataUrl = '';
        this.previewFrame = 0;

        this.initRosterUI();
        this.initSidebar(window.NIMBUS_ROSTER[0]);
        this.initToolbar();
        this.initVirtualArcadeDeck();
        this.initCreatorModal();
        this.startCreatorPreviewLoop();
    }

    // =========================================================================
    // ROSTER SELECTION BAR
    // =========================================================================
    initRosterUI() {
        const container = document.getElementById('rosterCards');
        if (!container) return;
        container.innerHTML = '';

        const roster = window.NIMBUS_ROSTER;
        roster.forEach((char, idx) => {
            const chip = document.createElement('div');
            chip.className = 'fighter-chip';
            if (idx === this.selectedP1Index) chip.classList.add('selected-p1');
            if (idx === this.selectedP2Index) chip.classList.add('selected-p2');

            // Create mini pixel avatar canvas if no refImage or fallback
            const avatarHtml = char.refImage
                ? `<img class="chip-avatar" src="${char.refImage}" onerror="this.onerror=null; this.src='${char.refImageFallback || ''}';" alt="${char.name}">`
                : `<div class="chip-avatar" style="background:${char.appearance.jerseyPrimary}; display:flex; align-items:center; justify-content:center; font-size:9px; color:#fff;">#${char.badgeNumber}</div>`;

            chip.innerHTML = `
                ${avatarHtml}
                <div class="chip-info">
                    <span class="chip-name">${char.name} #${char.badgeNumber || '01'}</span>
                    <span class="chip-tag">${idx === this.selectedP1Index ? 'P1 (TÚ)' : (idx === this.selectedP2Index ? 'P2 / RIVAL' : char.archetype.slice(0, 16))}</span>
                </div>
            `;

            // Left click selects P1, Right click (or Shift+Click) selects P2/Rival
            chip.addEventListener('click', (e) => {
                if (e.shiftKey) {
                    this.selectedP2Index = idx;
                } else {
                    this.selectedP1Index = idx;
                }
                this.applySelection();
            });

            chip.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                this.selectedP2Index = idx;
                this.applySelection();
            });

            container.appendChild(chip);
        });
    }

    applySelection() {
        const roster = window.NIMBUS_ROSTER;
        const p1Char = roster[this.selectedP1Index] || roster[0];
        const p2Char = roster[this.selectedP2Index] || roster[1] || roster[0];
        this.engine.setCharacters(p1Char, p2Char);
        this.initRosterUI();
        this.initSidebar(p1Char);
    }

    // =========================================================================
    // SIDEBAR: REFERENCE PHOTO & DYNAMIC MOVESET LIST
    // =========================================================================
    initSidebar(char) {
        const refImg = document.getElementById('sidebarRefPhoto');
        const refName = document.getElementById('sidebarFighterName');
        const refBio = document.getElementById('sidebarFighterBio');
        const movesContainer = document.getElementById('sidebarMovesList');

        if (refImg) {
            if (char.refImage) {
                refImg.style.display = 'block';
                refImg.src = char.refImage;
                refImg.onerror = () => {
                    if (char.refImageFallback) refImg.src = char.refImageFallback;
                };
            } else {
                refImg.style.display = 'none';
            }
        }
        if (refName) refName.textContent = `${char.name} (#${char.badgeNumber || '49'})`;
        if (refBio) refBio.textContent = char.bio || char.subtitle;

        if (movesContainer) {
            const m = char.moves;
            movesContainer.innerHTML = `
                <div class="move-row">
                    <div class="move-header">
                        <span>⚡ PODER: ${m.power.name}</span>
                        <span class="move-cmd">${m.power.command}</span>
                    </div>
                    <div class="move-desc">${m.power.description}</div>
                </div>
                <div class="move-row">
                    <div class="move-header">
                        <span>💨 SPRINT: ${m.dash.name}</span>
                        <span class="move-cmd">${m.dash.command}</span>
                    </div>
                    <div class="move-desc">${m.dash.description}</div>
                </div>
                <div class="move-row move-assist">
                    <div class="move-header">
                        <span>🚲 APOYO 3º: ${m.assist.name}</span>
                        <span class="move-cmd">${m.assist.command}</span>
                    </div>
                    <div class="move-desc">${m.assist.description}</div>
                </div>
                <div class="move-row move-super">
                    <div class="move-header">
                        <span>🌟 SUPERPODER: ${m.super.name}</span>
                        <span class="move-cmd">${m.super.command}</span>
                    </div>
                    <div class="move-desc">${m.super.description}</div>
                </div>
                <div class="move-row move-ultra">
                    <div class="move-header">
                        <span>🔥 ULTRA: ${m.ultra.name}</span>
                        <span class="move-cmd">${m.ultra.command}</span>
                    </div>
                    <div class="move-desc">${m.ultra.description}</div>
                </div>
                <div class="move-row move-finisher">
                    <div class="move-header">
                        <span>💀 ATAQUE FINAL: ${m.finisher.name}</span>
                        <span class="move-cmd">${m.finisher.command}</span>
                    </div>
                    <div class="move-desc">${m.finisher.description}</div>
                </div>
            `;
        }
    }

    // =========================================================================
    // TOP TOOLBAR (GAME MODE, 8-BIT AUDIO, CRT SCANLINES)
    // =========================================================================
    initToolbar() {
        const modeSelect = document.getElementById('gameModeSelect');
        if (modeSelect) {
            modeSelect.addEventListener('change', (e) => {
                this.engine.gameMode = e.target.value;
                this.engine.startNewMatch();
            });
        }

        const musicBtn = document.getElementById('btnToggleMusic');
        const trackSelect = document.getElementById('musicTrackSelect');

        if (musicBtn) {
            musicBtn.addEventListener('click', () => {
                if (!window.chiptune.isPlaying) {
                    window.chiptune.startMusic(trackSelect ? trackSelect.value : 'brevet49');
                    musicBtn.textContent = '🎵 8-BIT: ON';
                    musicBtn.classList.add('active');
                } else {
                    const muted = window.chiptune.toggleMute();
                    musicBtn.textContent = muted ? '🔇 8-BIT: MUTE' : '🎵 8-BIT: ON';
                    musicBtn.classList.toggle('active', !muted);
                }
            });
        }

        if (trackSelect) {
            trackSelect.addEventListener('change', (e) => {
                window.chiptune.startMusic(e.target.value);
                if (musicBtn) {
                    musicBtn.textContent = '🎵 8-BIT: ON';
                    musicBtn.classList.add('active');
                }
            });
        }

        const crtBtn = document.getElementById('btnToggleCRT');
        if (crtBtn) {
            crtBtn.addEventListener('click', () => {
                const scan = document.getElementById('crtScanlines');
                if (scan) scan.classList.toggle('hidden');
            });
        }

        const resetBtn = document.getElementById('btnResetMatch');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                this.engine.startNewMatch();
            });
        }
    }

    // =========================================================================
    // VIRTUAL ARCADE CONTROL DECK (ON-SCREEN JOYSTICK & BUTTONS + KEYBOARD SYNC)
    // =========================================================================
    initVirtualArcadeDeck() {
        const bindDeckButton = (elId, actionName) => {
            const btn = document.getElementById(elId);
            if (!btn) return;

            const start = (e) => {
                e.preventDefault();
                btn.classList.add('active');
                // Auto-start 8-bit music on first arcade interaction if not yet started
                if (!window.chiptune.isPlaying && !window.chiptune.isMuted) {
                    window.chiptune.startMusic('brevet49');
                    const mBtn = document.getElementById('btnToggleMusic');
                    if (mBtn) { mBtn.textContent = '🎵 8-BIT: ON'; mBtn.classList.add('active'); }
                }
                this.engine.triggerVirtualAction(actionName, true);
            };
            const end = (e) => {
                e.preventDefault();
                btn.classList.remove('active');
                this.engine.triggerVirtualAction(actionName, false);
            };

            btn.addEventListener('mousedown', start);
            btn.addEventListener('mouseup', end);
            btn.addEventListener('mouseleave', end);
            btn.addEventListener('touchstart', start, { passive: false });
            btn.addEventListener('touchend', end, { passive: false });
        };

        // Directions
        bindDeckButton('dpadUp', 'UP');
        bindDeckButton('dpadDown', 'DOWN');
        bindDeckButton('dpadLeft', 'LEFT');
        bindDeckButton('dpadRight', 'RIGHT');

        // 8 Arcade Action Buttons
        bindDeckButton('arcBtnLP', 'LP');
        bindDeckButton('arcBtnHP', 'HP');
        bindDeckButton('arcBtnLK', 'LK');
        bindDeckButton('arcBtnHK', 'HK');
        bindDeckButton('arcBtnPOW', 'POWER');
        bindDeckButton('arcBtnAST', 'ASSIST');
        bindDeckButton('arcBtnULT', 'ULTRA');
        bindDeckButton('arcBtnFIN', 'FINISHER');

        // Highlight virtual arcade buttons when keyboard keys are pressed
        const keyMap = {
            'KeyW': 'dpadUp', 'ArrowUp': 'dpadUp',
            'KeyS': 'dpadDown', 'ArrowDown': 'dpadDown',
            'KeyA': 'dpadLeft', 'ArrowLeft': 'dpadLeft',
            'KeyD': 'dpadRight', 'ArrowRight': 'dpadRight',
            'KeyU': 'arcBtnLP', 'KeyZ': 'arcBtnLP',
            'KeyI': 'arcBtnHP', 'KeyX': 'arcBtnHP',
            'KeyJ': 'arcBtnLK', 'KeyC': 'arcBtnLK',
            'KeyK': 'arcBtnHK', 'KeyV': 'arcBtnHK',
            'KeyO': 'arcBtnPOW', 'KeyB': 'arcBtnPOW',
            'KeyP': 'arcBtnAST', 'KeyN': 'arcBtnAST',
            'KeyL': 'arcBtnULT', 'KeyM': 'arcBtnULT',
            'Space': 'arcBtnFIN', 'Enter': 'arcBtnFIN'
        };

        window.addEventListener('keydown', (e) => {
            const btnId = keyMap[e.code];
            if (btnId) document.getElementById(btnId)?.classList.add('active');
        });
        window.addEventListener('keyup', (e) => {
            const btnId = keyMap[e.code];
            if (btnId) document.getElementById(btnId)?.classList.remove('active');
        });
    }

    // =========================================================================
    // AUTOMATED CHARACTER FACTORY MODAL ("⚡ CREAR PERSONAJE")
    // =========================================================================
    initCreatorModal() {
        const modal = document.getElementById('creatorModal');
        const openBtn = document.getElementById('btnOpenCreator');
        const closeBtn = document.getElementById('btnCloseCreator');
        const fileInput = document.getElementById('creatorPhotoUpload');
        const saveBtn = document.getElementById('btnSaveNewFighter');
        const exportBtn = document.getElementById('btnExportJSON');

        if (openBtn && modal) {
            openBtn.addEventListener('click', () => {
                modal.classList.remove('hidden');
                this.updateJSONOutput();
            });
        }
        if (closeBtn && modal) {
            closeBtn.addEventListener('click', () => {
                modal.classList.add('hidden');
            });
        }

        // Automatic Palette Extraction when uploading a reference image!
        if (fileInput) {
            fileInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (ev) => {
                    this.uploadedDataUrl = ev.target.result;
                    this.extractColorsFromPhoto(this.uploadedDataUrl);
                };
                reader.readAsDataURL(file);
            });
        }

        // Update JSON live when form inputs change
        const inputs = modal ? modal.querySelectorAll('input, select') : [];
        inputs.forEach(inp => {
            inp.addEventListener('input', () => this.updateJSONOutput());
        });

        if (saveBtn) {
            saveBtn.addEventListener('click', () => {
                const newChar = this.buildCharacterFromForm();
                window.saveCustomCharacter(newChar);
                this.selectedP1Index = window.NIMBUS_ROSTER.length - 1;
                this.applySelection();
                modal.classList.add('hidden');
                window.chiptune.sfx('super');
            });
        }

        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                const jsonArea = document.getElementById('creatorJsonOutput');
                if (jsonArea) {
                    jsonArea.select();
                    navigator.clipboard?.writeText(jsonArea.value);
                    exportBtn.textContent = '✅ ¡JSON COPIADO!';
                    setTimeout(() => { exportBtn.textContent = '📋 COPIAR JSON'; }, 1800);
                }
            });
        }
    }

    // Automatically sample torso & headgear colors from an uploaded reference photo!
    extractColorsFromPhoto(dataUrl) {
        const img = new Image();
        img.onload = () => {
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = 64;
            tempCanvas.height = 64;
            const tCtx = tempCanvas.getContext('2d');
            tCtx.drawImage(img, 0, 0, 64, 64);

            const sampleHex = (x, y) => {
                const d = tCtx.getImageData(x, y, 1, 1).data;
                return '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('');
            };

            // Sample upper-middle (headgear), center (jersey), lower-middle (shorts)
            const headCol = sampleHex(32, 12);
            const torsoCol = sampleHex(32, 32);
            const accentCol = sampleHex(24, 28);

            const elHelmet = document.getElementById('crColorHelmet');
            const elJersey = document.getElementById('crColorJersey');
            const elAccent = document.getElementById('crColorAccent');

            if (elHelmet) elHelmet.value = headCol;
            if (elJersey) elJersey.value = torsoCol;
            if (elAccent) elAccent.value = accentCol;

            this.updateJSONOutput();
        };
        img.src = dataUrl;
    }

    buildCharacterFromForm() {
        const val = (id, def) => document.getElementById(id)?.value || def;
        const checked = (id) => Boolean(document.getElementById(id)?.checked);

        const rawName = val('crName', 'NUEVO LUCHADOR').toUpperCase();
        const badge = val('crBadge', '99');
        const idSlug = rawName.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + badge;

        const assistType = val('crAssistType', 'bicycle');
        const assistNames = {
            bicycle: 'Bicicleta Gravel Bikepacking',
            drone: 'Dron Táctico Nimbus',
            motorcycle: 'Moto Cyber-Runner'
        };

        return {
            id: idSlug,
            name: rawName,
            subtitle: val('crSubtitle', 'Campeón Nimbus'),
            badgeNumber: badge,
            archetype: val('crArchetype', 'Velocista / All-Rounder'),
            refImage: this.uploadedDataUrl || '',
            bio: `Luchador generado en Nimbus Factory (#${badge}) con estilo ${val('crArchetype', 'Arcade')}.`,
            stats: {
                maxHp: 1000,
                speed: 5.0,
                jumpForce: 13.6,
                attackPower: 1.05,
                defense: 1.0
            },
            appearance: {
                skin: val('crColorSkin', '#dfa379'),
                headgear: val('crHeadgear', 'helmet'),
                helmetColor: val('crColorHelmet', '#2d323e'),
                badgeText: badge,
                beard: checked('crHasBeard'),
                earbuds: true,
                hairColor: '#1b1714',
                jerseyPrimary: val('crColorJersey', '#0c43b8'),
                jerseySecondary: '#ffffff',
                jerseyAccent: val('crColorAccent', '#e6192e'),
                sleevesColor: val('crColorSleeves', '#7c8492'),
                glovesColor: '#171920',
                shortsColor: '#141720',
                shoesColor: '#0e1017',
                auraColor: val('crColorAccent', '#00e5ff')
            },
            moves: {
                power: {
                    name: val('crMovePower', 'Bidón Jet Turbo'),
                    command: '↓ ↘ → + Puño (o Tecla O)',
                    type: 'projectile',
                    damage: 85,
                    color: val('crColorAccent', '#00e5ff'),
                    projectileStyle: val('crProjStyle', 'bottle'),
                    description: 'Ataque proyectil especial de largo alcance.'
                },
                dash: {
                    name: `Sprint #${badge}`,
                    command: '↓ ↙ ← + Patada',
                    type: 'dash',
                    damage: 95,
                    color: '#ff2a55',
                    description: 'Embiste a toda velocidad cerrando la distancia.'
                },
                super: {
                    name: val('crMoveSuper', 'Explosión Nimbus 1200K'),
                    command: 'Tecla L (1 Barra Super)',
                    damage: 190,
                    color: '#ffd500',
                    description: 'Superpoder de 1 barra con descarga multi-impacto.'
                },
                ultra: {
                    name: val('crMoveUltra', `ULTRA CADENCIA #${badge}`),
                    command: 'Tecla M (2 Barras Ultra)',
                    damage: 310,
                    hits: 12,
                    color: '#00ff88',
                    description: 'Combinación Ultra cinemática de 12 impactos consecutivos.'
                },
                assist: {
                    name: val('crMoveAssist', assistNames[assistType] || 'Apoyo Especial'),
                    command: 'Tecla P (Barra de Apoyo)',
                    type: assistType,
                    damage: 130,
                    color: '#ff6b00',
                    description: 'Invoca a su compañero/vehículo de apoyo para arrollar al rival.'
                },
                finisher: {
                    name: `NIMBUSALITY: ${val('crMoveFinisher', 'RUTA MORTAL')}`,
                    command: 'ESPACIO en "¡ACÁBALO!"',
                    type: 'bicycle_overdrive',
                    description: 'Ataque Final definitivo cuando el oponente queda mareado.'
                }
            }
        };
    }

    updateJSONOutput() {
        const out = document.getElementById('creatorJsonOutput');
        if (!out) return;
        const charObj = this.buildCharacterFromForm();
        // Omit long base64 string from text preview to keep JSON clean
        const cleanCopy = JSON.parse(JSON.stringify(charObj));
        if (cleanCopy.refImage && cleanCopy.refImage.startsWith('data:')) {
            cleanCopy.refImage = 'Referencias Personajes/tu_imagen.png';
        }
        out.value = JSON.stringify(cleanCopy, null, 2);
    }

    startCreatorPreviewLoop() {
        const pCanvas = document.getElementById('creatorPreviewCanvas');
        if (!pCanvas) return;
        const pCtx = pCanvas.getContext('2d');

        const renderPreview = () => {
            this.previewFrame++;
            const modal = document.getElementById('creatorModal');
            if (modal && !modal.classList.contains('hidden')) {
                pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
                // Floor line
                pCtx.fillStyle = '#252f59';
                pCtx.fillRect(16, 175, pCanvas.width - 32, 4);

                const previewChar = this.buildCharacterFromForm();
                const dummyInstance = {
                    x: pCanvas.width / 2 - 15,
                    y: 175,
                    groundY: 175,
                    facing: 1,
                    state: (Math.floor(this.previewFrame / 90) % 2 === 0) ? 'idle' : 'lp',
                    superMeter: 100,
                    config: previewChar
                };
                window.spriteRenderer.drawFighter(pCtx, dummyInstance, this.previewFrame);

                // Also draw mini preview of selected Assist behind fighter
                window.spriteRenderer.drawAssist(pCtx, {
                    type: previewChar.moves.assist.type,
                    x: pCanvas.width / 2 + 35,
                    y: 175,
                    facing: 1,
                    color: previewChar.appearance.jerseyAccent
                }, this.previewFrame);
            }
            requestAnimationFrame(renderPreview);
        };
        renderPreview();
    }
}

window.addEventListener('DOMContentLoaded', () => {
    const engine = new window.NimbusFightEngine('gameCanvas');
    window.nimbusUI = new UIAndCreatorController(engine);
});
