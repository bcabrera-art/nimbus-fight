/* ==========================================================================
   NIMBUS FIGHT - 8-BIT PIXEL ART SPRITE & STAGE RENDERER
   Renders authentic pixel-art fighters, Luis Luis (#49), Gravel Bikepacking
   Bicycle, projectiles, and the Brevet Hillside stage on HTML5 Canvas.
   ========================================================================== */

class SpriteRenderer8Bit {
    constructor() {
        this.clouds = [
            { x: 60, y: 48, w: 72, speed: 0.25 },
            { x: 260, y: 32, w: 96, speed: 0.18 },
            { x: 510, y: 55, w: 64, speed: 0.30 },
            { x: 690, y: 38, w: 84, speed: 0.22 }
        ];
    }

    // Helper to draw snapped pixel blocks
    px(ctx, x, y, w, h, color) {
        ctx.fillStyle = color;
        ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }

    // =========================================================================
    // STAGE RENDERER: RUTA BREVET #49 (Inspired by Reference Photo)
    // =========================================================================
    drawStage(ctx, width, height, frameCount, darkMode = false, finishHimMode = false) {
        if (finishHimMode) {
            // Mortal Kombat style dark crimson sky
            const grad = ctx.createLinearGradient(0, 0, 0, height);
            grad.addColorStop(0, '#1a0008');
            grad.addColorStop(0.6, '#3d0014');
            grad.addColorStop(1, '#120509');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, width, height);

            // Animated speed/lightning lines
            ctx.fillStyle = 'rgba(255, 42, 85, 0.18)';
            for (let i = 0; i < 8; i++) {
                const ly = ((frameCount * 6 + i * 55) % height);
                ctx.fillRect(0, ly, width, 2);
            }
        } else if (darkMode) {
            // Super / Ultra Combo hyper dimension background
            ctx.fillStyle = '#05081c';
            ctx.fillRect(0, 0, width, height);
            for (let i = 0; i < 14; i++) {
                const sy = (i * 32 + frameCount * 8) % height;
                ctx.fillStyle = i % 2 === 0 ? '#00e5ff' : '#ff2a55';
                ctx.fillRect(0, sy, width, 3);
            }
        } else {
            // Bright sunny Brevet sky (from Luis Luis's photo)
            const skyGrad = ctx.createLinearGradient(0, 0, 0, 230);
            skyGrad.addColorStop(0, '#78c6ff');
            skyGrad.addColorStop(0.55, '#c2e6ff');
            skyGrad.addColorStop(1, '#f4faff');
            ctx.fillStyle = skyGrad;
            ctx.fillRect(0, 0, width, 230);

            // 8-Bit Pixel Clouds
            this.clouds.forEach(c => {
                c.x = (c.x + c.speed) % (width + 120);
                const cx = c.x - 60;
                this.px(ctx, cx, c.y, c.w, 16, '#ffffff');
                this.px(ctx, cx + 10, c.y - 8, c.w - 20, 8, '#ffffff');
                this.px(ctx, cx + 6, c.y + 12, c.w - 12, 6, '#d9ecff');
            });

            // Rolling Green-Gold Meadow Hill (exact colors from the reference photo)
            for (let x = 0; x < width; x += 8) {
                const hillOffset = Math.round(Math.sin(x * 0.005) * 14 + Math.cos(x * 0.012) * 6);
                const topY = 175 + hillOffset;
                this.px(ctx, x, topY, 8, 360 - topY, '#9ab535'); // Sunlit yellow-green grass
                this.px(ctx, x, topY + 28, 8, 360 - (topY + 28), '#7d9828');
                this.px(ctx, x, topY + 75, 8, 360 - (topY + 75), '#617a1e');

                // Pixel grass texture tufts
                if ((x / 8) % 3 === 0) {
                    this.px(ctx, x, topY + 12, 4, 4, '#c4dc56');
                    this.px(ctx, x + 2, topY + 48, 4, 4, '#b5cf46');
                }
            }

            // Wire Fence along the hill (as seen in the reference photo)
            this.px(ctx, 0, 255, width, 2, '#d8e2dc');
            this.px(ctx, 0, 282, width, 2, '#d8e2dc');
            for (let fx = 40; fx < width; fx += 110) {
                this.px(ctx, fx, 240, 6, 62, '#5c4738');
                this.px(ctx, fx + 1, 240, 2, 62, '#7f634e');
            }
        }

        // Iconic Blue Marker Post with Spherical Top (center-right background, just like the photo!)
        const postX = Math.round(width * 0.5 - 8);
        const postY = 232;
        // Shadow
        this.px(ctx, postX - 10, 352, 36, 8, 'rgba(0,0,0,0.35)');
        // Blue pillar
        this.px(ctx, postX, postY + 18, 16, 108, '#0062cc');
        this.px(ctx, postX + 2, postY + 18, 5, 108, '#1e88e5');
        this.px(ctx, postX + 12, postY + 18, 4, 108, '#003c8f');
        // Collar ring
        this.px(ctx, postX - 2, postY + 16, 20, 4, '#003c8f');
        // Spherical blue cap on top
        this.px(ctx, postX + 1, postY, 14, 15, '#0d75eb');
        this.px(ctx, postX - 1, postY + 3, 18, 9, '#0d75eb');
        this.px(ctx, postX + 4, postY + 3, 5, 5, '#6ab7ff'); // Highlight

        // Gravel Road Ground (bottom arena floor)
        const roadY = 355;
        this.px(ctx, 0, roadY, width, height - roadY, finishHimMode ? '#241418' : '#dcd6c8');
        this.px(ctx, 0, roadY, width, 6, finishHimMode ? '#ff2a55' : '#8d8678'); // Curb edge
        this.px(ctx, 0, roadY + 6, width, 8, finishHimMode ? '#3b1c24' : '#b8b0a0');

        // Gravel pebbles & texture
        for (let gx = 12; gx < width; gx += 28) {
            const pebbleColor = (gx % 56 === 0) ? '#9e9585' : '#efebe0';
            this.px(ctx, gx, roadY + 22 + (gx % 3) * 14, 6, 3, pebbleColor);
            this.px(ctx, gx + 14, roadY + 45 + (gx % 2) * 16, 4, 3, '#8a8173');
        }
    }

    // =========================================================================
    // 8-BIT FIGHTER SPRITE RENDERER
    // =========================================================================
    drawFighter(ctx, fighter, frameCount) {
        ctx.save();

        const x = Math.round(fighter.x);
        const y = Math.round(fighter.y);
        const facing = fighter.facing; // 1 = right, -1 = left
        const app = fighter.config.appearance;
        const state = fighter.state;

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.fillRect(x - 28, fighter.groundY - 5, 56, 10);

        // Super / Ultra / Dash Aura
        if (state === 'super' || state === 'ultra' || state === 'finisher' || fighter.superMeter >= 100) {
            const auraAlpha = (state === 'super' || state === 'ultra') ? 0.55 : 0.22;
            const pulse = Math.sin(frameCount * 0.3) * 5;
            ctx.fillStyle = app.auraColor || '#00e5ff';
            ctx.globalAlpha = auraAlpha;
            ctx.fillRect(x - 32 - pulse, y - 108 - pulse, 64 + pulse * 2, 108 + pulse);
            ctx.globalAlpha = 1.0;
        }

        // Translate to fighter anchor (bottom center of feet) and flip according to facing
        ctx.translate(x, y);
        ctx.scale(facing, 1);

        // Animation offsets
        const bob = (state === 'idle') ? Math.round(Math.sin(frameCount * 0.16) * 3) : 0;
        const walkCycle = (state === 'walk') ? Math.round(Math.sin(frameCount * 0.35) * 7) : 0;
        const crouchOffset = (state === 'crouch') ? 22 : 0;

        // Knockdown horizontal lie-down
        if (state === 'knockdown') {
            ctx.translate(0, -14);
            ctx.rotate(-Math.PI / 2);
            ctx.translate(0, 45);
        }

        // Hit flash
        const isHitFlash = (state === 'hit' && Math.floor(frameCount / 2) % 2 === 0);

        // Colors
        const cSkin = isHitFlash ? '#ffffff' : (app.skin || '#dfa379');
        const cJersey = isHitFlash ? '#ff4d6d' : (app.jerseyPrimary || '#0c43b8');
        const cJerseySec = app.jerseySecondary || '#ffffff';
        const cJerseyAcc = app.jerseyAccent || '#e6192e';
        const cSleeves = app.sleevesColor || '#7c8492';
        const cGloves = app.glovesColor || '#171920';
        const cShorts = app.shortsColor || '#141720';
        const cShoes = app.shoesColor || '#0e1017';

        const torsoTop = -84 + bob + crouchOffset;

        // =====================================================================
        // 1. LEGS, BIB SHORTS & CYCLING SHOES
        // =====================================================================
        const leftLegX = -14 + (state === 'walk' ? walkCycle : 0);
        const rightLegX = 4 - (state === 'walk' ? walkCycle : 0);
        const legTop = -44 + bob + crouchOffset;
        const legH = 44 - crouchOffset;

        // Back leg
        this.px(ctx, leftLegX, legTop, 11, Math.max(12, legH * 0.48), cShorts); // Bib shorts
        this.px(ctx, leftLegX + 1, legTop + legH * 0.48, 9, Math.max(8, legH * 0.25), cSkin); // Calf/knee
        this.px(ctx, leftLegX + 1, -18, 9, 12, '#11131a'); // High black cycling sock
        this.px(ctx, leftLegX - 1, -7, 15, 7, cShoes);     // Cycling cleat shoe
        this.px(ctx, leftLegX + 8, -5, 4, 2, '#d8e2dc');   // SPD silver cleat detail

        // Front leg (or Kicking leg!)
        if (state === 'lk' || state === 'hk') {
            const kickY = state === 'hk' ? torsoTop + 12 : torsoTop + 38;
            this.px(ctx, 4, kickY, 26, 11, cShorts);
            this.px(ctx, 26, kickY + 1, 18, 9, cSkin);
            this.px(ctx, 40, kickY, 14, 11, cShoes);
            // Motion trail
            this.px(ctx, 36, kickY - 4, 22, 3, '#00e5ff');
        } else {
            this.px(ctx, rightLegX, legTop, 11, Math.max(12, legH * 0.48), cShorts);
            this.px(ctx, rightLegX + 1, legTop + legH * 0.48, 9, Math.max(8, legH * 0.25), cSkin);
            this.px(ctx, rightLegX + 1, -18, 9, 12, '#11131a'); // High black cycling sock
            this.px(ctx, rightLegX, -7, 15, 7, cShoes);
            this.px(ctx, rightLegX + 9, -5, 4, 2, '#d8e2dc');
        }

        // =====================================================================
        // 2. TORSO (PARIS-BREST-PARIS CYCLING JERSEY & BACKPACK STRAPS)
        // =====================================================================
        // Backpack silhouette behind back (like in photo)
        this.px(ctx, -20, torsoTop + 6, 7, 26, '#3a404d');
        this.px(ctx, -19, torsoTop + 10, 5, 18, '#232730');

        // Main Royal Blue Jersey Body
        this.px(ctx, -15, torsoTop, 30, 42, cJersey);
        // Red Collar Trim
        this.px(ctx, -9, torsoTop - 3, 18, 4, cJerseyAcc);
        // White Shoulder Panel & Tricolor Armband (French PBP jersey style)
        this.px(ctx, -15, torsoTop + 1, 11, 14, cJerseySec);
        this.px(ctx, -15, torsoTop + 13, 11, 2, '#0c43b8');
        this.px(ctx, -15, torsoTop + 15, 11, 2, '#e6192e');

        // Vertical "PARIS" white/red stripe on right chest + Audax patch on left chest
        this.px(ctx, 7, torsoTop + 6, 3, 30, cJerseySec);
        this.px(ctx, 5, torsoTop + 12, 2, 16, cJerseyAcc);
        this.px(ctx, -3, torsoTop + 9, 7, 5, cJerseySec);
        this.px(ctx, -2, torsoTop + 10, 5, 2, cJerseyAcc);

        // Backpack shoulder straps
        this.px(ctx, -11, torsoTop + 1, 3, 24, '#4f3a32');
        this.px(ctx, 9, torsoTop + 1, 3, 24, '#4f3a32');

        // =====================================================================
        // 3. ARMS (GREY LONG SLEEVES, BLACK CYCLING GLOVES & SMARTWATCH)
        // =====================================================================
        if (state === 'lp' || state === 'hp' || state === 'power' || state === 'super' || state === 'ultra') {
            // Extended attacking arm
            const reach = (state === 'hp' || state === 'super' || state === 'ultra') ? 44 : 32;
            this.px(ctx, 10, torsoTop + 8, reach, 9, cSleeves);
            this.px(ctx, 10 + reach - 4, torsoTop + 7, 12, 11, cGloves);
            this.px(ctx, 10 + reach + 5, torsoTop + 9, 4, 7, cSkin); // Fingerless glove fingertips

            // Heavy punch holds silver metallic bottle / mini-pump!
            if (state === 'hp') {
                this.px(ctx, 10 + reach + 2, torsoTop + 2, 16, 8, '#d8e2dc');
                this.px(ctx, 10 + reach + 15, torsoTop + 3, 4, 6, '#e6192e');
            }
        } else if (state === 'block') {
            // Guarding crossed arms
            this.px(ctx, 8, torsoTop + 4, 10, 24, cSleeves);
            this.px(ctx, 9, torsoTop + 2, 11, 10, cGloves);
            // Energy block shield
            ctx.fillStyle = 'rgba(0, 229, 255, 0.38)';
            ctx.fillRect(18, torsoTop - 8, 8, 52);
        } else {
            // Normal fighting guard arms (with grey thermal sleeves + smartwatch)
            // Back arm
            this.px(ctx, 10, torsoTop + 8, 14, 8, cSleeves);
            this.px(ctx, 20, torsoTop + 4, 9, 9, cGloves);
            this.px(ctx, 27, torsoTop + 5, 3, 6, cSkin);

            // Front arm (left arm in photo: grey sleeve + smartwatch + fingerless glove)
            this.px(ctx, -18, torsoTop + 12, 9, 18, cSleeves);
            this.px(ctx, -14, torsoTop + 22, 14, 8, cSleeves);
            this.px(ctx, -3, torsoTop + 21, 3, 8, '#00e5ff'); // Smartwatch screen
            this.px(ctx, 0, torsoTop + 20, 10, 10, cGloves);
            this.px(ctx, 8, torsoTop + 22, 3, 6, cSkin);
        }

        // =====================================================================
        // 4. HEAD, BEARD, EARBUDS & HELMET #49
        // =====================================================================
        const headY = torsoTop - 28;

        // Neck
        this.px(ctx, -5, torsoTop - 6, 10, 7, cSkin);

        // Face skull
        this.px(ctx, -11, headY, 22, 23, cSkin);

        // White wireless earbud (as seen in reference photo)
        if (app.earbuds) {
            this.px(ctx, -9, headY + 11, 3, 6, '#ffffff');
        }

        // Eyes & Eyebrows
        this.px(ctx, -2, headY + 7, 5, 2, '#1a1615');
        this.px(ctx, 6, headY + 7, 5, 2, '#1a1615');
        this.px(ctx, 0, headY + 9, 3, 3, '#111111');
        this.px(ctx, 8, headY + 9, 3, 3, '#111111');

        // Beard / Goatee & Mustache (accurate to Luis Luis's photo)
        if (app.beard) {
            const beardCol = app.hairColor || '#1b1714';
            this.px(ctx, -11, headY + 14, 3, 7, beardCol); // Sideburn
            this.px(ctx, -3, headY + 15, 13, 3, beardCol); // Mustache
            this.px(ctx, -8, headY + 19, 19, 5, beardCol); // Chin beard
            this.px(ctx, 1, headY + 18, 6, 2, '#c97a63');  // Smile/mouth
        } else {
            this.px(ctx, 2, headY + 17, 6, 2, '#8f4738');
        }

        // Headgear: Cycling Helmet #49 / Headband / Visor / Hair
        if (app.headgear === 'helmet') {
            // Helmet shell
            this.px(ctx, -14, headY - 9, 28, 12, app.helmetColor || '#2d323e');
            this.px(ctx, -12, headY - 12, 24, 4, app.helmetColor || '#2d323e');
            // White aero stripe on helmet side
            this.px(ctx, -11, headY - 6, 8, 3, '#d8e2dc');
            // Helmet chin strap
            this.px(ctx, -6, headY + 3, 2, 18, '#1a1d24');

            // Number Plate Badge ("49") on front of helmet!
            this.px(ctx, -4, headY - 11, 13, 9, '#1c1f29');
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 8px "Press Start 2P", monospace';
            ctx.fillText(app.badgeText || '49', -3, headY - 3);
        } else if (app.headgear === 'headband') {
            this.px(ctx, -12, headY - 6, 24, 7, app.hairColor || '#121524');
            this.px(ctx, -12, headY + 1, 24, 5, app.helmetColor || '#ff2a55');
            // Flowing headband tail
            const wave = Math.round(Math.sin(frameCount * 0.25) * 4);
            this.px(ctx, -22, headY + 2 + wave, 10, 4, app.helmetColor || '#ff2a55');
        } else if (app.headgear === 'visor') {
            this.px(ctx, -12, headY - 6, 24, 10, app.helmetColor || '#4a0e4e');
            this.px(ctx, -4, headY + 7, 16, 6, '#00ff88'); // Cyber visor
        } else {
            this.px(ctx, -12, headY - 7, 24, 10, app.hairColor || '#1b1714');
        }

        // Dizzy stars during "FINISH HIM! / ¡ACÁBALO!"
        if (state === 'dizzy') {
            for (let s = 0; s < 3; s++) {
                const angle = frameCount * 0.12 + s * ((Math.PI * 2) / 3);
                const sx = Math.cos(angle) * 18;
                const sy = headY - 18 + Math.sin(angle) * 5;
                this.px(ctx, sx - 3, sy - 3, 6, 6, s % 2 === 0 ? '#ffd500' : '#ff2a55');
            }
        }

        ctx.restore();
    }

    // =========================================================================
    // ASSIST RENDERER: GRAVEL GIANT BIKEPACKING BICYCLE (AND OTHER ASSISTS)
    // =========================================================================
    drawAssist(ctx, assist, frameCount) {
        ctx.save();
        ctx.translate(Math.round(assist.x), Math.round(assist.y));
        ctx.scale(assist.facing, 1);

        if (assist.type === 'bicycle' || assist.type === 'bicycle_overdrive') {
            // Giant Gravel Bikepacking Bicycle (Modeled on Luis Luis's photo!)
            const wheelRadius = 24;
            const rearX = -34;
            const frontX = 34;
            const wheelY = -24;

            // Draw Rear & Front Gravel Wheels
            [rearX, frontX].forEach(wx => {
                // Knobby gravel tire
                ctx.strokeStyle = '#1e2026';
                ctx.lineWidth = 6;
                ctx.beginPath();
                ctx.arc(wx, wheelY, wheelRadius, 0, Math.PI * 2);
                ctx.stroke();

                // Rim
                ctx.strokeStyle = '#495057';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(wx, wheelY, wheelRadius - 4, 0, Math.PI * 2);
                ctx.stroke();

                // Spinning Spokes
                ctx.strokeStyle = '#adb5bd';
                ctx.lineWidth = 1;
                for (let a = 0; a < 4; a++) {
                    const ang = frameCount * 0.45 + (a * Math.PI) / 4;
                    ctx.beginPath();
                    ctx.moveTo(wx - Math.cos(ang) * 20, wheelY - Math.sin(ang) * 20);
                    ctx.lineTo(wx + Math.cos(ang) * 20, wheelY + Math.sin(ang) * 20);
                    ctx.stroke();
                }

                // Silver Disc Brake Rotor
                ctx.fillStyle = '#ced4da';
                ctx.fillRect(wx - 5, wheelY - 5, 10, 10);
            });

            // Dark Grey/Black Giant Frame + Fork
            ctx.strokeStyle = '#252932';
            ctx.lineWidth = 5;
            ctx.beginPath();
            // Chainstay & Seatstay
            ctx.moveTo(rearX, wheelY);
            ctx.lineTo(-4, wheelY - 2); // Bottom bracket
            ctx.lineTo(-14, wheelY - 34); // Seat cluster
            ctx.lineTo(rearX, wheelY);
            // Main Triangle (Downtube & Toptube)
            ctx.moveTo(-4, wheelY - 2);
            ctx.lineTo(22, wheelY - 36); // Headtube
            ctx.lineTo(-14, wheelY - 34);
            // Front Gravel Fork
            ctx.moveTo(22, wheelY - 36);
            ctx.lineTo(frontX, wheelY);
            ctx.stroke();

            // Orange "GIANT" lettering accent on downtube (from photo!)
            this.px(ctx, 8, wheelY - 24, 6, 4, '#ff5400');
            this.px(ctx, 3, wheelY - 17, 6, 4, '#ff5400');

            // BIKPACKING BAGS (Exact match to Luis Luis's setup!)
            // 1. Frame Bag inside triangle + Blue pouch
            this.px(ctx, -10, wheelY - 32, 26, 12, '#14161c');
            this.px(ctx, 10, wheelY - 35, 9, 9, '#00b4d8'); // Bright blue pouch near headtube
            // 2. Silver Stainless Steel Bottle under frame bag
            this.px(ctx, -1, wheelY - 19, 8, 14, '#ced4da');
            // 3. Top Tube Bag
            this.px(ctx, -11, wheelY - 42, 12, 8, '#111318');
            // 4. Large Rear Saddle Bag (Black & White Bikepacking Seat Pack)
            this.px(ctx, -46, wheelY - 48, 30, 14, '#161920');
            this.px(ctx, -44, wheelY - 38, 18, 5, '#e9ecef'); // White underside of saddle bag
            // 5. Drop Handlebars + Front Handlebar Roll + Stem Feed Bag with Bottle
            this.px(ctx, 20, wheelY - 48, 14, 14, '#181b22'); // Stem bag
            this.px(ctx, 22, wheelY - 54, 8, 7, '#adb5bd');   // Grey bottle top
            this.px(ctx, 24, wheelY - 57, 4, 3, '#e6192e');   // Red nozzle on bottle!
            this.px(ctx, 30, wheelY - 44, 14, 14, '#212529'); // Front handlebar roll

            // Speed flames / dust behind bike
            this.px(ctx, -68, -10, 22, 5, '#00e5ff');
            this.px(ctx, -60, -24, 16, 4, '#ffd500');
        } else if (assist.type === 'drone') {
            // Tactical Nimbus Drone
            this.px(ctx, -20, -90, 40, 14, '#1d2951');
            this.px(ctx, -10, -86, 20, 6, '#00e5ff');
            this.px(ctx, -28, -96, 14, 4, '#ffd500');
            this.px(ctx, 14, -96, 14, 4, '#ffd500');
            // Laser beam
            this.px(ctx, 10, -76, 28, 72, 'rgba(0, 229, 255, 0.55)');
        } else {
            // Cyber Motorcycle / Default Vehicle
            this.px(ctx, -36, -28, 72, 20, assist.color || '#ff0055');
            this.px(ctx, -28, -14, 18, 14, '#111');
            this.px(ctx, 12, -14, 18, 14, '#111');
            this.px(ctx, -50, -22, 16, 8, '#00ff88');
        }

        ctx.restore();
    }

    // =========================================================================
    // PROJECTILE RENDERER (Water Bottle Jet / Energy Blast / Laser)
    // =========================================================================
    drawProjectile(ctx, proj, frameCount) {
        ctx.save();
        ctx.translate(Math.round(proj.x), Math.round(proj.y));
        ctx.scale(proj.facing, 1);

        if (proj.style === 'bottle') {
            // Spinning Pressurized Bikepacking Water Bottle + Hydro Jet Trail!
            this.px(ctx, -32, -6, 22, 12, 'rgba(0, 229, 255, 0.65)');
            this.px(ctx, -12, -9, 22, 18, '#d8e2dc'); // Silver bottle body
            this.px(ctx, 4, -9, 6, 18, '#1f2430');    // Black cap ring
            this.px(ctx, 10, -5, 6, 10, '#e6192e');   // Red nozzle tip
            this.px(ctx, -6, -3, 8, 6, '#0c43b8');    // Blue logo
        } else {
            // Classic 8-bit Hadouken / Energy Wave
            const r = 14 + Math.sin(frameCount * 0.4) * 3;
            this.px(ctx, -26, -8, 20, 16, proj.color || '#00e5ff');
            this.px(ctx, -10, -r, r * 1.5, r * 2, proj.color || '#00e5ff');
            this.px(ctx, -4, -8, 14, 16, '#ffffff');
        }

        ctx.restore();
    }
}

window.spriteRenderer = new SpriteRenderer8Bit();
