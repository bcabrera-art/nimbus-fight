/* ==========================================================================
   NIMBUS FIGHT - CORE ARCADE FIGHTING ENGINE (60 FPS)
   Street Fighter + Mortal Kombat Mechanics:
   Normals, Motion Inputs, Poderes, Superpoderes, Combinaciones Ultra,
   Apoyo (Bicicleta Gravel Giant Assist) & Ataques Finales (NIMBUSALITY!)
   ========================================================================== */

class FighterInstance {
    constructor(config, isP1, groundY) {
        this.config = config;
        this.isP1 = isP1;
        this.groundY = groundY;
        this.reset(isP1 ? 210 : 590, isP1 ? 1 : -1);
        this.roundsWon = 0;
    }

    reset(startX, facing) {
        this.x = startX;
        this.y = this.groundY;
        this.vx = 0;
        this.vy = 0;
        this.facing = facing;

        this.maxHp = this.config.stats.maxHp || 1000;
        this.hp = this.maxHp;
        this.displayHp = this.maxHp; // Delayed red health bar

        this.superMeter = 50;  // 0 to 100 (50 = 1 Bar Super, 100 = 2 Bars Ultra)
        this.assistMeter = 100; // 0 to 100 (100 = Assist Ready)

        this.state = 'idle'; // idle, walk, crouch, jump, lp, hp, lk, hk, block, hit, knockdown, dizzy, power, dash, super, ultra, finisher
        this.stateTimer = 0;
        this.hitCooldown = 0;
        this.comboCount = 0;
        this.comboTimer = 0;

        this.inputBuffer = []; // Recent directional/button inputs for motion detection
    }

    get isGrounded() {
        return this.y >= this.groundY;
    }

    get canAct() {
        return ['idle', 'walk', 'crouch', 'jump'].includes(this.state);
    }

    pushInput(symbol) {
        const now = performance.now();
        this.inputBuffer.push({ symbol, time: now });
        if (this.inputBuffer.length > 12) {
            this.inputBuffer.shift();
        }
    }

    // Check if recent directional inputs match a sequence like ['D', 'F'] (Quarter-Circle Forward)
    checkMotion(seq) {
        const now = performance.now();
        const recent = this.inputBuffer.filter(i => now - i.time < 550).map(i => i.symbol);
        let sIdx = 0;
        for (let r of recent) {
            if (r === seq[sIdx]) {
                sIdx++;
                if (sIdx === seq.length) return true;
            }
        }
        return false;
    }
}

class NimbusFightEngine {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width;
        this.height = this.canvas.height;
        this.groundY = 355;

        this.gameMode = 'vs_cpu'; // 'vs_cpu' | 'vs_p2' | 'training'
        this.aiDifficulty = 2;    // 1 = Easy, 2 = Normal Arcade, 3 = Hard
        this.frameCount = 0;
        this.hitStopFrames = 0;
        this.screenShake = 0;

        // Round & Match State
        this.roundNumber = 1;
        this.roundTimer = 99;
        this.lastSecondTick = performance.now();
        this.matchPhase = 'fight'; // 'intro' | 'fight' | 'finish_him' | 'finisher_anim' | 'round_over'
        this.phaseTimer = 90;
        this.bannerText = 'ROUND 1 - ¡PELEEN!';
        this.bannerSub = 'LUIS LUIS #49 VS RIVAL';
        this.bannerColor = '#ffd500';

        // Active Entities
        this.projectiles = [];
        this.assists = [];
        this.particles = [];
        this.floatingTexts = [];
        this.finisherData = null;

        // Input States
        this.keys = {};
        this.virtualButtons = {};

        // Initialize Fighters
        const roster = window.NIMBUS_ROSTER;
        this.p1 = new FighterInstance(roster[0], true, this.groundY);
        this.p2 = new FighterInstance(roster[1] || roster[0], false, this.groundY);

        this.bindInputs();
        this.startNewMatch();
        this.loop();
    }

    setCharacters(p1Config, p2Config) {
        this.p1 = new FighterInstance(p1Config, true, this.groundY);
        this.p2 = new FighterInstance(p2Config, false, this.groundY);
        this.startNewMatch();
    }

    startNewMatch() {
        this.roundNumber = 1;
        this.p1.roundsWon = 0;
        this.p2.roundsWon = 0;
        this.startRound();
    }

    startRound() {
        this.p1.reset(200, 1);
        this.p2.reset(600, -1);
        if (this.gameMode === 'training') {
            this.p1.superMeter = 100;
            this.p1.assistMeter = 100;
        }
        this.projectiles = [];
        this.assists = [];
        this.particles = [];
        this.floatingTexts = [];
        this.finisherData = null;
        this.roundTimer = 99;
        this.matchPhase = 'intro';
        this.phaseTimer = 75;
        this.bannerText = `ROUND ${this.roundNumber}`;
        this.bannerSub = '¡PREPARADOS EN LA RUTA!';
        this.bannerColor = '#00e5ff';
    }

    bindInputs() {
        window.addEventListener('keydown', (e) => {
            // Do not hijack typing when user is inside an input field in the Character Creator modal
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

            const code = e.code;
            if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
                e.preventDefault();
            }

            if (!this.keys[code]) {
                this.keys[code] = true;
                this.onKeyJustPressed(code);
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });
    }

    triggerVirtualAction(actionName, isDown) {
        this.virtualButtons[actionName] = isDown;
        if (isDown) {
            this.handlePlayerCommand(this.p1, this.p2, actionName);
        }
    }

    onKeyJustPressed(code) {
        // Record directional history for P1 motion inputs (Quarter Circle, etc.)
        if (code === 'KeyS' || code === 'ArrowDown') this.p1.pushInput('D');
        if (code === 'KeyD' || code === 'ArrowRight') {
            this.p1.pushInput(this.p1.facing === 1 ? 'F' : 'B');
        }
        if (code === 'KeyA' || code === 'ArrowLeft') {
            this.p1.pushInput(this.p1.facing === 1 ? 'B' : 'F');
        }
        if (code === 'KeyW' || code === 'ArrowUp') this.p1.pushInput('U');

        // P1 Attack Keys (Both Classic Arcade U/I/J/K/O/P/L/M and Generator Keyboard Z/X/C/V/B/N)
        if (code === 'KeyU' || code === 'KeyZ') this.handlePlayerCommand(this.p1, this.p2, 'LP');
        if (code === 'KeyI' || code === 'KeyX') this.handlePlayerCommand(this.p1, this.p2, 'HP');
        if (code === 'KeyJ' || code === 'KeyC') this.handlePlayerCommand(this.p1, this.p2, 'LK');
        if (code === 'KeyK' || code === 'KeyV') this.handlePlayerCommand(this.p1, this.p2, 'HK');
        if (code === 'KeyO' || code === 'KeyB') this.handlePlayerCommand(this.p1, this.p2, 'POWER');
        if (code === 'KeyP' || code === 'KeyN') this.handlePlayerCommand(this.p1, this.p2, 'ASSIST');
        if (code === 'KeyL') this.handlePlayerCommand(this.p1, this.p2, 'SUPER');
        if (code === 'KeyM') this.handlePlayerCommand(this.p1, this.p2, 'ULTRA');
        if (code === 'Space' || code === 'Enter') this.handlePlayerCommand(this.p1, this.p2, 'FINISHER');

        // P2 Local Keyboard Controls (Numpad)
        if (this.gameMode === 'vs_p2') {
            if (code === 'Numpad4') this.handlePlayerCommand(this.p2, this.p1, 'LP');
            if (code === 'Numpad5') this.handlePlayerCommand(this.p2, this.p1, 'HP');
            if (code === 'Numpad1') this.handlePlayerCommand(this.p2, this.p1, 'LK');
            if (code === 'Numpad2') this.handlePlayerCommand(this.p2, this.p1, 'HK');
            if (code === 'Numpad6') this.handlePlayerCommand(this.p2, this.p1, 'POWER');
            if (code === 'Numpad3') this.handlePlayerCommand(this.p2, this.p1, 'ASSIST');
            if (code === 'Numpad8') this.handlePlayerCommand(this.p2, this.p1, 'SUPER');
            if (code === 'Numpad9') this.handlePlayerCommand(this.p2, this.p1, 'ULTRA');
            if (code === 'Numpad0') this.handlePlayerCommand(this.p2, this.p1, 'FINISHER');
        }
    }

    handlePlayerCommand(attacker, defender, cmd) {
        if (this.matchPhase !== 'fight' && this.matchPhase !== 'finish_him') return;

        // Check Finisher / NIMBUSALITY execution first!
        if (cmd === 'FINISHER') {
            if (this.matchPhase === 'finish_him' || (this.gameMode === 'training' && defender.hp <= defender.maxHp * 0.35)) {
                this.executeFinisher(attacker, defender);
                return;
            }
            // If not in Finish Him yet, Space triggers Ultra or Super if available!
            if (attacker.superMeter >= 100) cmd = 'ULTRA';
            else if (attacker.superMeter >= 50) cmd = 'SUPER';
            else cmd = 'HP';
        }

        // Assist (Third-party character / Gravel Bicycle can be called anytime if meter is full!)
        if (cmd === 'ASSIST') {
            this.spawnAssist(attacker, defender);
            return;
        }

        if (!attacker.canAct) return;

        // Motion Input Upgrades:
        // Quarter-Circle Forward (↓ ↘ →) + Punch automatically triggers Special Power!
        if ((cmd === 'LP' || cmd === 'HP') && attacker.checkMotion(['D', 'F'])) {
            cmd = 'POWER';
        }
        // Quarter-Circle Back (↓ ↙ ←) + Kick automatically triggers Dash Special!
        if ((cmd === 'LK' || cmd === 'HK') && attacker.checkMotion(['D', 'B'])) {
            this.executeDashMove(attacker, defender);
            return;
        }

        switch (cmd) {
            case 'LP':
                attacker.pushInput('👊');
                this.startAttack(attacker, defender, 'lp', 14, 38, 65, 'lightHit', 'JAB');
                break;
            case 'HP':
                attacker.pushInput('💥');
                this.startAttack(attacker, defender, 'hp', 20, 65, 82, 'heavyHit', 'GOLPE FUERTE');
                break;
            case 'LK':
                attacker.pushInput('🦵');
                this.startAttack(attacker, defender, 'lk', 16, 45, 72, 'lightHit', 'PATADA BAJA');
                break;
            case 'HK':
                attacker.pushInput('⚡');
                this.startAttack(attacker, defender, 'hk', 22, 72, 88, 'heavyHit', 'PATADA ALTA');
                break;
            case 'POWER': {
                attacker.pushInput('🔥');
                const moveBack = (this.keys['KeyA'] || this.keys['ArrowLeft']) && attacker.facing === 1;
                if (moveBack) {
                    this.executeDashMove(attacker, defender);
                } else {
                    this.executeProjectileMove(attacker);
                }
                break;
            }
            case 'SUPER':
                this.executeSuperMove(attacker, defender);
                break;
            case 'ULTRA':
                this.executeUltraMove(attacker, defender);
                break;
        }
    }

    // =========================================================================
    // NORMAL & SPECIAL ATTACKS
    // =========================================================================
    startAttack(attacker, defender, stateName, duration, baseDamage, range, sfxName, label) {
        attacker.state = stateName;
        attacker.stateTimer = duration;
        window.chiptune.sfx('whoosh');

        // Hit detection at peak frame
        setTimeout(() => {
            if (attacker.state !== stateName) return;
            const dist = Math.abs(attacker.x - defender.x);
            const inFront = (attacker.facing === 1 && defender.x >= attacker.x - 10) ||
                            (attacker.facing === -1 && defender.x <= attacker.x + 10);
            const verticalOk = Math.abs(attacker.y - defender.y) < 85;

            if (dist <= range && inFront && verticalOk) {
                const dmg = Math.round(baseDamage * attacker.config.stats.attackPower);
                this.applyHit(attacker, defender, dmg, duration > 18 ? 16 : 9, sfxName, label);
            }
        }, 70);
    }

    executeProjectileMove(attacker) {
        const powerCfg = attacker.config.moves.power;
        attacker.state = 'power';
        attacker.stateTimer = 24;
        attacker.superMeter = Math.min(100, attacker.superMeter + 8);
        window.chiptune.sfx('projectile');

        this.addFloatingText(attacker.x, attacker.y - 115, powerCfg.name.toUpperCase(), powerCfg.color || '#00e5ff');

        this.projectiles.push({
            owner: attacker,
            x: attacker.x + attacker.facing * 42,
            y: attacker.y - 58,
            vx: attacker.facing * 9.5,
            facing: attacker.facing,
            damage: powerCfg.damage || 85,
            color: powerCfg.color || '#00e5ff',
            style: powerCfg.projectileStyle || 'bottle',
            active: true
        });
    }

    executeDashMove(attacker, defender) {
        const dashCfg = attacker.config.moves.dash;
        attacker.state = 'dash';
        attacker.stateTimer = 22;
        attacker.vx = attacker.facing * 12.5;
        attacker.superMeter = Math.min(100, attacker.superMeter + 10);
        window.chiptune.sfx('whoosh');

        this.addFloatingText(attacker.x, attacker.y - 115, dashCfg.name.toUpperCase(), dashCfg.color || '#ff2a55');

        setTimeout(() => {
            if (Math.abs(attacker.x - defender.x) < 92 && Math.abs(attacker.y - defender.y) < 80) {
                this.applyHit(attacker, defender, dashCfg.damage || 95, 22, 'heavyHit', dashCfg.name);
            }
        }, 120);
    }

    // =========================================================================
    // SUPERPODER (1 BAR = 50 METER)
    // =========================================================================
    executeSuperMove(attacker, defender) {
        if (attacker.superMeter < 50 && this.gameMode !== 'training') {
            this.addFloatingText(attacker.x, attacker.y - 110, '¡NECESITAS 1 BARRA SUPER!', '#ff2a55');
            return;
        }
        if (this.gameMode !== 'training') attacker.superMeter -= 50;

        const supCfg = attacker.config.moves.super;
        attacker.state = 'super';
        attacker.stateTimer = 38;
        this.screenShake = 12;
        this.hitStopFrames = 8;
        window.chiptune.sfx('super');

        this.bannerText = `⚡ SUPERPODER ⚡`;
        this.bannerSub = supCfg.name.toUpperCase();
        this.bannerColor = supCfg.color || '#ffd500';
        this.phaseTimer = 45;

        // Multi-hit energy burst
        for (let i = 0; i < 4; i++) {
            setTimeout(() => {
                this.spawnSparks(attacker.x + attacker.facing * (60 + i * 35), attacker.y - 55, supCfg.color || '#ffd500', 14);
                if (Math.abs(attacker.x - defender.x) < 220) {
                    this.applyHit(attacker, defender, Math.round((supCfg.damage || 190) / 4), 14, 'heavyHit', 'SUPER HIT!');
                }
            }, 90 + i * 95);
        }
    }

    // =========================================================================
    // COMBINACIÓN ULTRA (2 BARS = 100 METER)
    // =========================================================================
    executeUltraMove(attacker, defender) {
        if (attacker.superMeter < 100 && this.gameMode !== 'training') {
            this.addFloatingText(attacker.x, attacker.y - 110, '¡BARRA ULTRA AL 100% REQUERIDA!', '#ffd500');
            return;
        }
        if (this.gameMode !== 'training') attacker.superMeter = 0;

        const ultCfg = attacker.config.moves.ultra;
        attacker.state = 'ultra';
        attacker.stateTimer = 68;
        this.screenShake = 20;
        this.hitStopFrames = 12;
        window.chiptune.sfx('ultra');

        this.bannerText = `🔥 COMBINACIÓN ULTRA 🔥`;
        this.bannerSub = ultCfg.name.toUpperCase();
        this.bannerColor = '#00ff88';
        this.phaseTimer = 68;

        const totalHits = ultCfg.hits || 12;
        const perHitDmg = Math.round((ultCfg.damage || 310) / totalHits);

        for (let h = 0; h < totalHits; h++) {
            setTimeout(() => {
                // Rush close to defender
                attacker.x += (defender.x - attacker.facing * 52 - attacker.x) * 0.45;
                this.applyHit(attacker, defender, perHitDmg, 8, h === totalHits - 1 ? 'ko' : 'lightHit', `ULTRA HIT #${h + 1}`);
                if (h === totalHits - 1) {
                    defender.vy = -11; // Launch opponent sky-high on final hit!
                    defender.state = 'knockdown';
                    defender.stateTimer = 35;
                }
            }, 80 + h * 75);
        }
    }

    // =========================================================================
    // APOYO DE PERSONAJE TERCERO / VEHÍCULO (GRAVEL BIKEPACKING BICYCLE ASSIST)
    // =========================================================================
    spawnAssist(attacker, defender) {
        if (attacker.assistMeter < 100 && this.gameMode !== 'training') {
            this.addFloatingText(attacker.x, attacker.y - 110, '¡APOYO RECARGANDO!', '#00e5ff');
            return;
        }
        if (this.gameMode !== 'training') attacker.assistMeter = 0;

        const astCfg = attacker.config.moves.assist;
        window.chiptune.sfx('bikeBell');

        this.addFloatingText(attacker.x, attacker.y - 125, `🚲 ¡APOYO: ${astCfg.name.toUpperCase()}!`, '#00ff88');

        const startX = attacker.facing === 1 ? -60 : this.width + 60;
        this.assists.push({
            owner: attacker,
            target: defender,
            type: astCfg.type || 'bicycle',
            x: startX,
            y: this.groundY,
            vx: attacker.facing * 11.5,
            facing: attacker.facing,
            damage: astCfg.damage || 130,
            color: astCfg.color || '#ff6b00',
            hasHit: false,
            active: true
        });
    }

    // =========================================================================
    // ATAQUE FINAL (NIMBUSALITY / FINISHER ESTILO MORTAL KOMBAT)
    // =========================================================================
    executeFinisher(attacker, defender) {
        const finCfg = attacker.config.moves.finisher;
        this.matchPhase = 'finisher_anim';
        this.phaseTimer = 190;
        attacker.state = 'finisher';
        defender.state = 'dizzy';
        this.screenShake = 26;

        window.chiptune.sfx('finishHim');
        setTimeout(() => window.chiptune.sfx('bikeBell'), 350);

        this.bannerText = `💀 ${finCfg.name.toUpperCase()} 💀`;
        this.bannerSub = `¡ATAQUE FINAL DE ${attacker.config.name}!`;
        this.bannerColor = '#ff2a55';

        // Spawn high-speed Bikepacking Overdrive sequence
        this.finisherData = {
            attacker,
            defender,
            type: finCfg.type || 'bicycle_overdrive',
            timer: 0,
            bikeX: attacker.facing === 1 ? -90 : this.width + 90,
            facing: attacker.facing
        };
    }

    // =========================================================================
    // DAMAGE, BLOCKING & HIT REACTION
    // =========================================================================
    applyHit(attacker, defender, damage, pushback, sfxName, moveLabel) {
        if (this.matchPhase === 'round_over') return;

        // Check if defender is holding back to Block
        const isHoldingBack = (defender === this.p1)
            ? ((defender.facing === 1 && (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.virtualButtons['LEFT'])) ||
               (defender.facing === -1 && (this.keys['KeyD'] || this.keys['ArrowRight'] || this.virtualButtons['RIGHT'])))
            : (defender.state === 'block');

        if (isHoldingBack && defender.isGrounded && defender.state !== 'dizzy' && defender.state !== 'knockdown') {
            defender.state = 'block';
            defender.stateTimer = 12;
            const chipDmg = Math.max(2, Math.round(damage * 0.15));
            defender.hp = Math.max(1, defender.hp - chipDmg);
            defender.vx = -defender.facing * (pushback * 0.45);
            window.chiptune.sfx('block');
            this.spawnSparks(defender.x, defender.y - 60, '#00e5ff', 6);
            this.addFloatingText(defender.x, defender.y - 95, `BLOQUEO (-${chipDmg})`, '#00e5ff');
            return;
        }

        // Unblocked Hit!
        const finalDmg = Math.max(1, Math.round(damage / (defender.config.stats.defense || 1)));
        defender.hp = Math.max(0, defender.hp - finalDmg);
        defender.state = pushback >= 20 ? 'knockdown' : 'hit';
        defender.stateTimer = pushback >= 20 ? 32 : 16;
        defender.vx = -defender.facing * pushback;
        if (pushback >= 20) defender.vy = -6.5;

        // Combo tracking
        attacker.comboCount++;
        attacker.comboTimer = 75;
        attacker.superMeter = Math.min(100, attacker.superMeter + 9);
        defender.superMeter = Math.min(100, defender.superMeter + 5);

        this.screenShake = pushback >= 18 ? 10 : 5;
        this.hitStopFrames = pushback >= 18 ? 4 : 2;
        window.chiptune.sfx(sfxName || 'lightHit');

        this.spawnSparks(defender.x, defender.y - 58, '#ffd500', 12);
        this.addFloatingText(
            defender.x,
            defender.y - 102,
            attacker.comboCount > 1 ? `${attacker.comboCount} HITS! -${finalDmg}` : `-${finalDmg}`,
            attacker.comboCount > 2 ? '#ffd500' : '#ff2a55'
        );

        // Check for K.O. or "¡ACÁBALO! / FINISH HIM!"
        if (defender.hp <= 0 && this.matchPhase === 'fight') {
            if (this.gameMode === 'training') {
                // Refill HP in training mode after brief knockdown
                setTimeout(() => { defender.hp = defender.maxHp; }, 900);
            } else {
                this.onFighterDepleted(attacker, defender);
            }
        }
    }

    onFighterDepleted(winner, loser) {
        winner.roundsWon++;
        // If this is the match-winning round (or round >= 1), enter "¡ACÁBALO! / FINISH HIM!" window!
        this.matchPhase = 'finish_him';
        this.phaseTimer = 240; // 4 seconds to execute Ataque Final!
        loser.hp = 1;
        loser.state = 'dizzy';
        loser.stateTimer = 240;
        loser.vx = 0;

        window.chiptune.sfx('finishHim');
        this.bannerText = '💀 ¡ACÁBALO! / FINISH HIM! 💀';
        this.bannerSub = 'PRESIONA [ESPACIO] O BOTÓN [FINAL] PARA ATAQUE FINAL';
        this.bannerColor = '#ff2a55';
    }

    finishRound(winner, isNimbusality = false) {
        this.matchPhase = 'round_over';
        this.phaseTimer = 150;
        window.chiptune.sfx('ko');

        if (isNimbusality) {
            this.bannerText = `🏆 ¡NIMBUSALITY! 🏆`;
            this.bannerSub = `${winner.config.name} (#${winner.config.badgeNumber}) GANA POR ATAQUE FINAL`;
            this.bannerColor = '#ffd500';
        } else {
            this.bannerText = `¡K.O.! ${winner.config.name} GANA`;
            this.bannerSub = winner.roundsWon >= 2 ? '¡CAMPEÓN DEL TORNEO NIMBUS!' : `PREPARANDO SIGUIENTE ROUND...`;
            this.bannerColor = '#00ff88';
        }
    }

    // =========================================================================
    // MAIN 60 FPS UPDATE LOOP
    // =========================================================================
    update() {
        this.frameCount++;

        if (this.hitStopFrames > 0) {
            this.hitStopFrames--;
            return;
        }

        if (this.screenShake > 0) {
            this.screenShake *= 0.82;
            if (this.screenShake < 0.5) this.screenShake = 0;
        }

        // Phase state machine
        if (this.matchPhase === 'intro') {
            this.phaseTimer--;
            if (this.phaseTimer <= 0) {
                this.matchPhase = 'fight';
                this.bannerText = '¡A PELEAR!';
                this.bannerSub = '';
                this.phaseTimer = 35;
            }
        } else if (this.matchPhase === 'fight') {
            if (this.phaseTimer > 0) this.phaseTimer--;

            // 1-second timer countdown
            const now = performance.now();
            if (now - this.lastSecondTick >= 1000 && this.gameMode !== 'training') {
                this.lastSecondTick = now;
                if (this.roundTimer > 0) {
                    this.roundTimer--;
                    if (this.roundTimer === 0) {
                        const win = this.p1.hp >= this.p2.hp ? this.p1 : this.p2;
                        win.roundsWon++;
                        this.finishRound(win, false);
                    }
                }
            }
        } else if (this.matchPhase === 'finish_him') {
            this.phaseTimer--;
            this.p2.state = this.p2.hp <= 1 ? 'dizzy' : this.p2.state;
            this.p1.state = this.p1.hp <= 1 ? 'dizzy' : this.p1.state;

            if (this.phaseTimer <= 0) {
                const winner = this.p1.hp > this.p2.hp ? this.p1 : this.p2;
                const loser = winner === this.p1 ? this.p2 : this.p1;
                loser.hp = 0;
                loser.state = 'knockdown';
                this.finishRound(winner, false);
            }
        } else if (this.matchPhase === 'finisher_anim') {
            this.updateFinisherCinematic();
            return;
        } else if (this.matchPhase === 'round_over') {
            this.phaseTimer--;
            if (this.phaseTimer <= 0) {
                if (this.p1.roundsWon >= 2 || this.p2.roundsWon >= 2) {
                    this.startNewMatch();
                } else {
                    this.roundNumber++;
                    this.startRound();
                }
            }
        }

        // Update Both Fighters
        this.updateFighterControls(this.p1, true);
        if (this.gameMode === 'vs_p2') {
            this.updateFighterControls(this.p2, false);
        } else if (this.gameMode === 'vs_cpu' && (this.matchPhase === 'fight' || this.matchPhase === 'finish_him')) {
            this.updateAI(this.p2, this.p1);
        }

        this.updateFighterPhysics(this.p1, this.p2);
        this.updateFighterPhysics(this.p2, this.p1);

        // Update Projectiles
        this.projectiles.forEach(p => {
            p.x += p.vx;
            const target = p.owner === this.p1 ? this.p2 : this.p1;
            if (Math.abs(p.x - target.x) < 38 && Math.abs(p.y - (target.y - 55)) < 50) {
                p.active = false;
                this.applyHit(p.owner, target, p.damage, 14, 'heavyHit', 'IMPACTO PROYECTIL');
            }
            if (p.x < -60 || p.x > this.width + 60) p.active = false;
        });
        this.projectiles = this.projectiles.filter(p => p.active);

        // Update Assists (Gravel Bikepacking Bicycle / Drone / Motorcycle)
        this.assists.forEach(a => {
            a.x += a.vx;
            if (!a.hasHit && Math.abs(a.x - a.target.x) < 56 && Math.abs(a.y - a.target.y) < 75) {
                a.hasHit = true;
                this.applyHit(a.owner, a.target, a.damage, 24, 'heavyHit', '¡ATROPELLO BIKEPACKING!');
                a.target.vy = -9.5; // Launches opponent!
            }
            if (a.x < -120 || a.x > this.width + 120) a.active = false;
        });
        this.assists = this.assists.filter(a => a.active);

        // Update Particles & Floating Texts
        this.particles.forEach(pt => {
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vy += 0.35;
            pt.life--;
        });
        this.particles = this.particles.filter(pt => pt.life > 0);

        this.floatingTexts.forEach(ft => {
            ft.y -= 1.1;
            ft.life--;
        });
        this.floatingTexts = this.floatingTexts.filter(ft => ft.life > 0);
    }

    updateFinisherCinematic() {
        const fd = this.finisherData;
        if (!fd) return;
        fd.timer++;

        // Bike speeds across the stage hitting the dizzy opponent!
        fd.bikeX += fd.facing * 15;

        if (Math.abs(fd.bikeX - fd.defender.x) < 48) {
            this.screenShake = 22;
            window.chiptune.sfx('ko');
            this.spawnSparks(fd.defender.x, fd.defender.y - 50, '#ffd500', 25);
            this.spawnSparks(fd.defender.x, fd.defender.y - 70, '#ff2a55', 25);
            fd.defender.hp = 0;
            fd.defender.state = 'knockdown';
            fd.defender.vy = -13;
        }

        // Keep particles & physics moving during cinematic
        this.updateFighterPhysics(this.p1, this.p2);
        this.updateFighterPhysics(this.p2, this.p1);
        this.particles.forEach(pt => { pt.x += pt.vx; pt.y += pt.vy; pt.vy += 0.35; pt.life--; });
        this.particles = this.particles.filter(pt => pt.life > 0);

        if (fd.timer >= 115) {
            this.finisherData = null;
            this.finishRound(fd.attacker, true);
        }
    }

    updateFighterControls(f, isP1) {
        if (this.matchPhase !== 'fight' && this.matchPhase !== 'finish_him') return;
        if (!f.canAct) return;

        const left = isP1
            ? (this.keys['KeyA'] || this.keys['ArrowLeft'] || this.virtualButtons['LEFT'])
            : (this.keys['ArrowLeft']);
        const right = isP1
            ? (this.keys['KeyD'] || this.keys['ArrowRight'] || this.virtualButtons['RIGHT'])
            : (this.keys['ArrowRight']);
        const up = isP1
            ? (this.keys['KeyW'] || this.keys['ArrowUp'] || this.virtualButtons['UP'])
            : (this.keys['ArrowUp']);
        const down = isP1
            ? (this.keys['KeyS'] || this.keys['ArrowDown'] || this.virtualButtons['DOWN'])
            : (this.keys['ArrowDown']);

        const spd = f.config.stats.speed || 5.0;

        if (down && f.isGrounded) {
            f.state = 'crouch';
            f.vx = 0;
        } else if (left) {
            f.vx = -spd;
            if (f.isGrounded) f.state = 'walk';
        } else if (right) {
            f.vx = spd;
            if (f.isGrounded) f.state = 'walk';
        } else {
            f.vx = 0;
            if (f.isGrounded) f.state = 'idle';
        }

        if (up && f.isGrounded) {
            f.vy = -(f.config.stats.jumpForce || 13.5);
            f.state = 'jump';
            window.chiptune.sfx('jump');
        }
    }

    updateFighterPhysics(f, opponent) {
        // Recharge Assist Bar gradually
        if (f.assistMeter < 100) {
            f.assistMeter = Math.min(100, f.assistMeter + 0.16);
        }

        // Smooth delayed health bar drain
        if (f.displayHp > f.hp) {
            f.displayHp = Math.max(f.hp, f.displayHp - 3.2);
        } else {
            f.displayHp = f.hp;
        }

        // Combo decay
        if (f.comboTimer > 0) {
            f.comboTimer--;
            if (f.comboTimer === 0) f.comboCount = 0;
        }

        // State timer countdown
        if (f.stateTimer > 0) {
            f.stateTimer--;
            if (f.stateTimer === 0 && f.state !== 'dizzy') {
                f.state = f.isGrounded ? 'idle' : 'jump';
            }
        }

        // Horizontal movement & friction
        f.x += f.vx;
        if (!['walk', 'dash'].includes(f.state)) {
            f.vx *= 0.78;
        }

        // Gravity
        if (!f.isGrounded || f.vy < 0) {
            f.y += f.vy;
            f.vy += 0.68;
            if (f.y >= this.groundY) {
                f.y = this.groundY;
                f.vy = 0;
                if (f.state === 'jump') f.state = 'idle';
            }
        }

        // Stage boundaries
        f.x = Math.max(48, Math.min(this.width - 48, f.x));

        // Pushbox collision so fighters don't overlap completely
        const dist = Math.abs(f.x - opponent.x);
        if (dist < 42 && Math.abs(f.y - opponent.y) < 60) {
            const push = (42 - dist) * 0.5;
            if (f.x <= opponent.x) {
                f.x -= push;
                opponent.x += push;
            } else {
                f.x += push;
                opponent.x -= push;
            }
        }

        // Auto-face opponent when idle/walking
        if (['idle', 'walk', 'crouch'].includes(f.state)) {
            f.facing = (f.x <= opponent.x) ? 1 : -1;
        }
    }

    // =========================================================================
    // ARCADE CPU AI
    // =========================================================================
    updateAI(ai, target) {
        if (ai.state === 'dizzy' || !ai.canAct) return;

        // If AI won and target is dizzy in FINISH HIM, AI can execute Finisher if player waits too long
        if (this.matchPhase === 'finish_him' && target.state === 'dizzy' && this.phaseTimer < 80) {
            this.executeFinisher(ai, target);
            return;
        }

        const dist = Math.abs(ai.x - target.x);
        const dir = target.x > ai.x ? 1 : -1;
        const aggr = this.aiDifficulty * 0.015;

        // Occasional block when player attacks
        if (['lp', 'hp', 'lk', 'hk', 'power', 'super'].includes(target.state) && dist < 130 && Math.random() < 0.25 * this.aiDifficulty) {
            ai.state = 'block';
            ai.stateTimer = 14;
            ai.vx = 0;
            return;
        }

        if (dist > 140) {
            // Approach or fire projectile / assist
            ai.vx = dir * (ai.config.stats.speed * 0.8);
            ai.state = 'walk';
            if (Math.random() < aggr * 0.6) {
                this.executeProjectileMove(ai);
            } else if (ai.assistMeter >= 100 && Math.random() < aggr * 0.4) {
                this.spawnAssist(ai, target);
            }
        } else if (dist > 78) {
            if (Math.random() < aggr * 0.8) {
                this.executeDashMove(ai, target);
            } else {
                ai.vx = dir * (ai.config.stats.speed * 0.7);
                ai.state = 'walk';
            }
        } else {
            // Close range combat
            ai.vx = 0;
            const r = Math.random();
            if (ai.superMeter >= 100 && r < aggr * 0.8) {
                this.executeUltraMove(ai, target);
            } else if (ai.superMeter >= 50 && r < aggr * 1.1) {
                this.executeSuperMove(ai, target);
            } else if (r < aggr * 2.2) {
                const moves = ['LP', 'HP', 'LK', 'HK'];
                const pick = moves[Math.floor(Math.random() * moves.length)];
                this.handlePlayerCommand(ai, target, pick);
            } else {
                ai.state = 'idle';
            }
        }
    }

    spawnSparks(x, y, color, count = 10) {
        for (let i = 0; i < count; i++) {
            this.particles.push({
                x,
                y,
                vx: (Math.random() - 0.5) * 10,
                vy: (Math.random() - 0.8) * 9,
                size: 3 + Math.random() * 4,
                color,
                life: 16 + Math.random() * 12
            });
        }
    }

    addFloatingText(x, y, text, color = '#ffd500') {
        this.floatingTexts.push({ x, y, text, color, life: 42 });
    }

    // =========================================================================
    // RENDER PIPELINE
    // =========================================================================
    render() {
        const ctx = this.ctx;
        ctx.save();

        // Screen shake effect
        if (this.screenShake > 0) {
            const sx = (Math.random() - 0.5) * this.screenShake;
            const sy = (Math.random() - 0.5) * this.screenShake;
            ctx.translate(sx, sy);
        }

        const isHyper = (this.p1.state === 'ultra' || this.p2.state === 'ultra' || this.p1.state === 'super' || this.p2.state === 'super');
        const isFinishHim = (this.matchPhase === 'finish_him' || this.matchPhase === 'finisher_anim');

        // 1. Stage Background (Ruta Brevet #49)
        window.spriteRenderer.drawStage(ctx, this.width, this.height, this.frameCount, isHyper, isFinishHim);

        // 2. Fighters
        window.spriteRenderer.drawFighter(ctx, this.p2, this.frameCount);
        window.spriteRenderer.drawFighter(ctx, this.p1, this.frameCount);

        // 3. Assists (Bicicleta Gravel Giant Bikepacking, Drones, etc.)
        this.assists.forEach(a => {
            window.spriteRenderer.drawAssist(ctx, a, this.frameCount);
        });

        // Finisher Overdrive Bicycle
        if (this.finisherData) {
            window.spriteRenderer.drawAssist(ctx, {
                type: 'bicycle_overdrive',
                x: this.finisherData.bikeX,
                y: this.groundY,
                facing: this.finisherData.facing
            }, this.frameCount);
        }

        // 4. Projectiles
        this.projectiles.forEach(p => {
            window.spriteRenderer.drawProjectile(ctx, p, this.frameCount);
        });

        // 5. Hit Sparks
        this.particles.forEach(pt => {
            ctx.fillStyle = pt.color;
            ctx.fillRect(Math.round(pt.x), Math.round(pt.y), Math.round(pt.size), Math.round(pt.size));
        });

        // 6. Floating Damage & Callout Texts
        ctx.font = 'bold 10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        this.floatingTexts.forEach(ft => {
            ctx.fillStyle = '#000';
            ctx.fillText(ft.text, Math.round(ft.x) + 2, Math.round(ft.y) + 2);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
        });

        // 7. Arcade HUD (Health Bars, Timer, Super/Ultra & Assist Meters)
        this.drawHUD(ctx);

        ctx.restore();
    }

    drawHUD(ctx) {
        // Top HUD Backing
        ctx.fillStyle = 'rgba(8, 10, 20, 0.78)';
        ctx.fillRect(14, 10, this.width - 28, 54);
        ctx.strokeStyle = '#2d375e';
        ctx.lineWidth = 2;
        ctx.strokeRect(14, 10, this.width - 28, 54);

        // P1 & P2 Lifebars
        this.drawHealthBar(ctx, this.p1, 24, 18, 315, true);
        this.drawHealthBar(ctx, this.p2, this.width - 339, 18, 315, false);

        // Center Timer Box
        ctx.fillStyle = '#12162b';
        ctx.fillRect(this.width / 2 - 34, 14, 68, 44);
        ctx.strokeStyle = '#ffd500';
        ctx.strokeRect(this.width / 2 - 34, 14, 68, 44);

        ctx.fillStyle = this.roundTimer <= 15 ? '#ff2a55' : '#ffd500';
        ctx.font = 'bold 20px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(this.gameMode === 'training' ? '∞' : String(this.roundTimer).padStart(2, '0'), this.width / 2, 45);

        // Bottom Super/Ultra & Assist Bars
        this.drawMeters(ctx, this.p1, 24, this.height - 38, true);
        this.drawMeters(ctx, this.p2, this.width - 284, this.height - 38, false);

        // P1 Input Buffer History (Left side)
        const now = performance.now();
        const recentInputs = this.p1.inputBuffer.filter(i => now - i.time < 2200).slice(-6);
        if (recentInputs.length > 0) {
            ctx.fillStyle = 'rgba(10, 12, 24, 0.72)';
            ctx.fillRect(16, 72, 165, 22);
            ctx.fillStyle = '#00e5ff';
            ctx.font = '9px "Press Start 2P", monospace';
            ctx.textAlign = 'left';
            ctx.fillText(recentInputs.map(i => i.symbol).join(' '), 22, 87);
        }

        // Center Banner Announcements (ROUND 1, SUPERPODER, ¡ACÁBALO!, NIMBUSALITY!)
        if (this.phaseTimer > 0 || this.matchPhase === 'finish_him') {
            ctx.fillStyle = 'rgba(5, 6, 14, 0.82)';
            ctx.fillRect(0, 132, this.width, 68);
            ctx.fillStyle = this.bannerColor || '#ffd500';
            ctx.fillRect(0, 132, this.width, 3);
            ctx.fillRect(0, 197, this.width, 3);

            ctx.font = 'bold 20px "Press Start 2P", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#000';
            ctx.fillText(this.bannerText, this.width / 2 + 3, 166);
            ctx.fillStyle = this.bannerColor || '#ffd500';
            ctx.fillText(this.bannerText, this.width / 2, 163);

            if (this.bannerSub) {
                ctx.font = '9px "Press Start 2P", monospace';
                ctx.fillStyle = '#ffffff';
                ctx.fillText(this.bannerSub, this.width / 2, 186);
            }
        }
    }

    drawHealthBar(ctx, fighter, x, y, w, isLeft) {
        const h = 18;
        // Background
        ctx.fillStyle = '#1b0b14';
        ctx.fillRect(x, y, w, h);

        // Delayed Red Damage Bar
        const redRatio = Math.max(0, fighter.displayHp / fighter.maxHp);
        const hpRatio = Math.max(0, fighter.hp / fighter.maxHp);

        const redW = Math.round(w * redRatio);
        const hpW = Math.round(w * hpRatio);

        ctx.fillStyle = '#d90429';
        if (isLeft) {
            ctx.fillRect(x, y, redW, h);
        } else {
            ctx.fillRect(x + (w - redW), y, redW, h);
        }

        // Main Lifebar (Yellow/Green arcade gradient)
        const grad = ctx.createLinearGradient(x, y, x, y + h);
        if (hpRatio > 0.3) {
            grad.addColorStop(0, '#ffd500');
            grad.addColorStop(1, '#2ec4b6');
        } else {
            grad.addColorStop(0, '#ff9f1c');
            grad.addColorStop(1, '#e71d36');
        }
        ctx.fillStyle = grad;
        if (isLeft) {
            ctx.fillRect(x, y, hpW, h);
        } else {
            ctx.fillRect(x + (w - hpW), y, hpW, h);
        }

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);

        // Fighter Name, Badge #49 & Round Wins
        ctx.font = 'bold 9px "Press Start 2P", monospace';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = isLeft ? 'left' : 'right';
        const label = `${fighter.config.name} [#${fighter.config.badgeNumber || '01'}]`;
        ctx.fillText(label, isLeft ? x : x + w, y + 32);

        // Round Win Stars
        for (let r = 0; r < 2; r++) {
            const rx = isLeft ? (x + w - 28 + r * 14) : (x + 6 + r * 14);
            ctx.fillStyle = r < fighter.roundsWon ? '#ffd500' : '#2b3357';
            ctx.fillRect(rx, y + 23, 10, 10);
        }
    }

    drawMeters(ctx, fighter, x, y, isLeft) {
        const w = 260;
        // 1. SUPER / ULTRA BAR
        ctx.fillStyle = 'rgba(8, 10, 20, 0.85)';
        ctx.fillRect(x, y, w, 12);
        const superW = Math.round((fighter.superMeter / 100) * w);
        ctx.fillStyle = fighter.superMeter >= 100 ? '#00ff88' : (fighter.superMeter >= 50 ? '#ffd500' : '#b5179e');
        ctx.fillRect(x, y, superW, 12);
        ctx.strokeStyle = '#7209b7';
        ctx.strokeRect(x, y, w, 12);

        // 50% divider line (1 Bar Super vs 2 Bars Ultra)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + w / 2, y, 2, 12);

        ctx.font = '7px "Press Start 2P", monospace';
        ctx.textAlign = isLeft ? 'left' : 'right';
        ctx.fillStyle = '#fff';
        const supLabel = fighter.superMeter >= 100 ? '🔥 ULTRA MAX [M]' : (fighter.superMeter >= 50 ? '⚡ SUPER LISTO [L]' : 'ENERGÍA SUPER');
        ctx.fillText(supLabel, isLeft ? x + 4 : x + w - 4, y + 9);

        // 2. ASSIST / APOYO BAR (Bicicleta Gravel Giant)
        const ay = y + 16;
        ctx.fillStyle = 'rgba(8, 10, 20, 0.85)';
        ctx.fillRect(x, ay, w, 10);
        const astW = Math.round((fighter.assistMeter / 100) * w);
        ctx.fillStyle = fighter.assistMeter >= 100 ? '#00e5ff' : '#1e6091';
        ctx.fillRect(x, ay, astW, 10);
        ctx.strokeStyle = '#0077b6';
        ctx.strokeRect(x, ay, w, 10);

        ctx.fillStyle = '#ffffff';
        const astLabel = fighter.assistMeter >= 100 ? `🚲 APOYO LISTO [P]: ${fighter.config.moves.assist.name.slice(0, 18)}` : 'RECARGANDO APOYO...';
        ctx.fillText(astLabel, isLeft ? x + 4 : x + w - 4, ay + 8);
    }

    loop() {
        this.update();
        this.render();
        requestAnimationFrame(() => this.loop());
    }
}

window.NimbusFightEngine = NimbusFightEngine;
