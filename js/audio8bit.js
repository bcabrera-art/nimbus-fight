/* ==========================================================================
   NIMBUS FIGHT - 8-BIT CHIPTUNE SYNTHESIZER & SFX (100% ROYALTY-FREE)
   Web Audio API NES / Arcade Sound Engine
   ========================================================================== */

class ChiptuneEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.isPlaying = false;
        this.isMuted = false;
        this.volume = 0.35;
        this.currentTrack = 'brevet49';
        this.stepIndex = 0;
        this.timerId = null;

        // Note frequency lookup table
        this.notes = {
            '---': 0,
            'C2': 65.41, 'D2': 73.42, 'E2': 82.41, 'F2': 87.31, 'G2': 98.00, 'A2': 110.00, 'Bb2': 116.54, 'B2': 123.47,
            'C3': 130.81, 'C#3': 138.59, 'D3': 146.83, 'Eb3': 155.56, 'E3': 164.81, 'F3': 174.61, 'F#3': 185.00, 'G3': 196.00, 'Ab3': 207.65, 'A3': 220.00, 'Bb3': 233.08, 'B3': 246.94,
            'C4': 261.63, 'C#4': 277.18, 'D4': 293.66, 'Eb4': 311.13, 'E4': 329.63, 'F4': 349.23, 'F#4': 369.99, 'G4': 392.00, 'Ab4': 415.30, 'A4': 440.00, 'Bb4': 466.16, 'B4': 493.88,
            'C5': 523.25, 'C#5': 554.37, 'D5': 587.33, 'Eb5': 622.25, 'E5': 659.25, 'F5': 698.46, 'F#5': 739.99, 'G5': 783.99, 'Ab5': 830.61, 'A5': 880.00, 'Bb5': 932.33, 'B5': 987.77,
            'C6': 1046.50
        };

        // 100% Original Royalty-Free 8-Bit Arcade Tracks
        this.tracks = {
            // TRACK 1: RUTA BREVET #49 (High-energy Street Fighter / Mega Man style)
            brevet49: {
                bpm: 152,
                lead: [
                    'A4','---','C5','D5','E5','---','G5','E5', 'D5','---','C5','D5','E5','---','---','---',
                    'F5','---','E5','D5','C5','---','D5','C5', 'B4','---','G4','B4','D5','---','E5','---',
                    'A4','---','C5','D5','E5','---','A5','G5', 'F5','---','E5','D5','C5','---','E5','---',
                    'D5','C5','B4','A4','G4','---','B4','---', 'A4','---','A4','---','A4','---','---','---'
                ],
                harm: [
                    'E4','---','E4','---','A4','---','C5','A4', 'G4','---','G4','---','A4','---','E4','---',
                    'A4','---','A4','---','F4','---','F4','---', 'G4','---','D4','G4','B4','---','B4','---',
                    'E4','---','E4','---','A4','---','C5','B4', 'A4','---','G4','F4','E4','---','A4','---',
                    'F4','E4','D4','C4','D4','---','G4','---', 'E4','---','E4','---','E4','---','---','---'
                ],
                bass: [
                    'A2','A3','A2','A3','A2','A3','A2','A3', 'G2','G3','G2','G3','A2','A3','E2','G2',
                    'F2','F3','F2','F3','D2','D3','D2','D3', 'G2','G3','G2','G3','E2','E3','F#2','G#2',
                    'A2','A3','A2','A3','C3','C4','C3','C4', 'D3','D4','D3','D4','A2','A3','C3','A2',
                    'D2','D3','F2','F3','G2','G3','E2','E3', 'A2','E2','A2','---','A2','---','E2','G2'
                ],
                drums: [
                    'K','H','S','H','K','K','S','H', 'K','H','S','H','K','S','K','S',
                    'K','H','S','H','K','K','S','H', 'K','H','S','K','S','S','K','S'
                ]
            },

            // TRACK 2: NIMBUS TURBO CHAMPION (Heroic Arcade Synth)
            nimbusTurbo: {
                bpm: 140,
                lead: [
                    'C5','---','G4','C5','E5','---','D5','C5', 'G5','---','E5','---','C5','---','---','---',
                    'F5','---','E5','D5','E5','---','C5','G4', 'A4','---','B4','C5','D5','---','G4','---',
                    'C5','---','G4','C5','E5','---','G5','A5', 'G5','---','F5','E5','D5','---','---','---',
                    'E5','D5','C5','B4','C5','---','G4','---', 'C5','---','C5','---','C5','---','---','---'
                ],
                harm: [
                    'E4','---','E4','---','G4','---','F4','E4', 'C5','---','G4','---','E4','---','---','---',
                    'A4','---','G4','F4','G4','---','E4','C4', 'F4','---','D4','E4','G4','---','B3','---',
                    'E4','---','E4','---','G4','---','C5','C5', 'B4','---','A4','G4','F4','---','---','---',
                    'G4','F4','E4','D4','E4','---','D4','---', 'E4','---','E4','---','E4','---','---','---'
                ],
                bass: [
                    'C3','G2','C3','G2','C3','G2','C3','G2', 'E2','B2','E2','B2','A2','E2','A2','G2',
                    'F2','C3','F2','C3','C3','G2','C3','G2', 'F2','C3','D2','A2','G2','D3','G2','B2',
                    'C3','G2','C3','G2','E2','B2','E2','B2', 'F2','C3','F2','C3','G2','D3','G2','F2',
                    'E2','C3','F2','D3','G2','D3','G2','B2', 'C3','G2','C3','---','C3','---','G2','B2'
                ],
                drums: [
                    'K','H','S','H','K','H','S','H', 'K','K','S','H','K','S','H','S'
                ]
            },

            // TRACK 3: CADENCIA MORTAL (Mortal Kombat / Boss Tension 8-bit)
            mortalCadence: {
                bpm: 168,
                lead: [
                    'E4','E4','G4','E4','A4','E4','Bb4','A4', 'G4','E4','G4','A4','Bb4','A4','G4','---',
                    'E4','E4','G4','E4','C5','B4','Bb4','A4', 'G4','F#4','E4','---','Eb4','---','B3','---',
                    'E5','---','Eb5','E5','G5','---','F#5','E5', 'Bb4','---','A4','G4','E4','---','---','---',
                    'C5','B4','A4','G4','F#4','G4','A4','B4', 'E4','---','E4','---','E4','---','---','---'
                ],
                harm: [
                    'B3','B3','D4','B3','E4','B3','F4','E4', 'D4','B3','D4','E4','F4','E4','D4','---',
                    'B3','B3','D4','B3','G4','F#4','F4','E4', 'D4','C#4','B3','---','B3','---','F#3','---',
                    'B4','---','Bb4','B4','D5','---','C#5','B4', 'F4','---','E4','D4','B3','---','---','---',
                    'G4','F#4','E4','D4','C#4','D4','E4','F#4', 'B3','---','B3','---','B3','---','---','---'
                ],
                bass: [
                    'E2','E2','E3','E2','E2','E3','E2','E3', 'G2','G2','G3','G2','A2','A2','Bb2','A2',
                    'E2','E2','E3','E2','C2','C3','D2','D3', 'E2','E3','E2','E3','B2','B2','F#2','B2',
                    'E2','E3','E2','E3','G2','G3','G2','G3', 'Bb2','Bb2','A2','G2','E2','E3','E2','E3',
                    'C2','C3','A2','A2','B2','B2','B2','B2', 'E2','B2','E2','---','E2','---','---','---'
                ],
                drums: [
                    'K','H','S','K','K','S','H','S', 'K','K','S','H','K','S','K','S'
                ]
            }
        };
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.isMuted ? 0 : this.volume;
            this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    setVolume(val) {
        this.volume = parseFloat(val);
        if (this.masterGain && !this.isMuted) {
            this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
        }
    }

    toggleMute() {
        this.init();
        this.isMuted = !this.isMuted;
        if (this.masterGain) {
            this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
        }
        return this.isMuted;
    }

    startMusic(trackName) {
        this.init();
        if (trackName && this.tracks[trackName]) {
            this.currentTrack = trackName;
        }
        this.stopMusic();
        this.isPlaying = true;
        this.stepIndex = 0;

        const track = this.tracks[this.currentTrack];
        const stepDurationMs = (60 / track.bpm / 4) * 1000; // 16th note steps

        this.timerId = setInterval(() => {
            if (!this.isPlaying || this.isMuted) return;
            this.playStep(track, this.stepIndex);
            this.stepIndex = (this.stepIndex + 1) % track.lead.length;
        }, stepDurationMs);
    }

    stopMusic() {
        this.isPlaying = false;
        if (this.timerId) {
            clearInterval(this.timerId);
            this.timerId = null;
        }
    }

    playStep(track, idx) {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const dur = (60 / track.bpm / 4) * 0.92;

        // Channel 1: Square Lead
        const leadNote = track.lead[idx % track.lead.length];
        if (leadNote && this.notes[leadNote]) {
            this.playTone(this.notes[leadNote], 'square', now, dur, 0.16);
        }

        // Channel 2: Saw/Pulse Harmony
        const harmNote = track.harm[idx % track.harm.length];
        if (harmNote && this.notes[harmNote]) {
            this.playTone(this.notes[harmNote], 'sawtooth', now, dur, 0.08);
        }

        // Channel 3: Triangle Bass
        const bassNote = track.bass[idx % track.bass.length];
        if (bassNote && this.notes[bassNote]) {
            this.playTone(this.notes[bassNote], 'triangle', now, dur * 1.05, 0.25);
        }

        // Channel 4: Noise Percussion
        const drum = track.drums[idx % track.drums.length];
        if (drum === 'K') this.playDrumKick(now);
        else if (drum === 'S') this.playDrumSnare(now);
        else if (drum === 'H') this.playDrumHiHat(now);
    }

    playTone(freq, type, startTime, duration, gainVal) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(gainVal, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(startTime);
        osc.stop(startTime + duration);
    }

    playDrumKick(time) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(135, time);
        osc.frequency.exponentialRampToValueAtTime(32, time + 0.09);

        gain.gain.setValueAtTime(0.32, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.09);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(time);
        osc.stop(time + 0.09);
    }

    playDrumSnare(time) {
        const bufferSize = this.ctx.sampleRate * 0.08;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 600;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.20, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.08);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        noise.start(time);
    }

    playDrumHiHat(time) {
        const bufferSize = this.ctx.sampleRate * 0.03;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 4000;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.07, time);
        gain.gain.exponentialRampToValueAtTime(0.005, time + 0.03);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        noise.start(time);
    }

    // =========================================================================
    // ARCADE SOUND EFFECTS (SFX)
    // =========================================================================
    sfx(type) {
        this.init();
        if (this.isMuted || !this.ctx) return;
        const now = this.ctx.currentTime;

        switch (type) {
            case 'whoosh': {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(280, now);
                osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.08);
                break;
            }
            case 'lightHit': {
                this.playDrumKick(now);
                this.playTone(220, 'square', now, 0.06, 0.25);
                break;
            }
            case 'heavyHit': {
                this.playDrumKick(now);
                this.playDrumSnare(now);
                this.playTone(120, 'sawtooth', now, 0.14, 0.35);
                break;
            }
            case 'block': {
                this.playTone(880, 'square', now, 0.04, 0.22);
                this.playTone(1174, 'square', now + 0.03, 0.05, 0.20);
                break;
            }
            case 'jump': {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(160, now);
                osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
                gain.gain.setValueAtTime(0.18, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.14);
                break;
            }
            case 'projectile': {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(740, now);
                osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
                gain.gain.setValueAtTime(0.28, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start(now);
                osc.stop(now + 0.22);
                break;
            }
            case 'bikeBell': {
                // Classic metallic bicycle bell "Ring-Ring!" for Luis Luis's Assist!
                [0, 0.07, 0.16, 0.23].forEach((offset, i) => {
                    const freq = i % 2 === 0 ? 1568 : 2093;
                    this.playTone(freq, 'square', now + offset, 0.09, 0.28);
                });
                break;
            }
            case 'super': {
                const arp = [261.6, 329.6, 392.0, 523.2, 659.2, 783.9, 1046.5];
                arp.forEach((f, i) => {
                    this.playTone(f, 'square', now + i * 0.04, 0.08, 0.28);
                });
                break;
            }
            case 'ultra': {
                const notes = [220, 277, 330, 440, 554, 659, 880, 1108];
                notes.forEach((f, i) => {
                    this.playTone(f, 'sawtooth', now + i * 0.045, 0.12, 0.32);
                });
                break;
            }
            case 'finishHim': {
                // Dramatic Mortal Kombat style low brass stinger
                [146.83, 138.59, 130.81, 110.00].forEach((f, i) => {
                    this.playTone(f, 'sawtooth', now + i * 0.18, 0.22, 0.38);
                    this.playTone(f * 2, 'square', now + i * 0.18, 0.22, 0.22);
                });
                break;
            }
            case 'ko': {
                for (let i = 0; i < 6; i++) {
                    this.playDrumSnare(now + i * 0.06);
                    this.playTone(180 - i * 20, 'sawtooth', now + i * 0.06, 0.12, 0.35);
                }
                break;
            }
        }
    }
}

window.chiptune = new ChiptuneEngine();
