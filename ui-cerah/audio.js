// Audio Synthesizer using Web Audio API (100% Offline, Tanpa file eksternal)
class SoundManager {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.isInitialized = false;

        // Auto unlock audio on any user touch/click on page
        const unlock = () => {
            this.init();
            window.removeEventListener('pointerdown', unlock);
            window.removeEventListener('keydown', unlock);
        };
        window.addEventListener('pointerdown', unlock, { once: true });
        window.addEventListener('keydown', unlock, { once: true });
    }

    init() {
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.ctx = new AudioContext();
                this.isInitialized = true;
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    // Suara klik charge (pop + electric zap ceria)
    playCharge(percentage = 0) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        // Frekuensi naik seiring persentase baterai bertambah (320Hz -> 870Hz)
        const baseFreq = 320 + (percentage * 5.5);

        // Oscillator 1: Tone nada ceria (Sine/Triangle)
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.08);

        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.12);

        // Oscillator 2: Sparkle / Electric zap kecil
        const spark = this.ctx.createOscillator();
        const sparkGain = this.ctx.createGain();
        spark.type = 'triangle';
        spark.frequency.setValueAtTime(baseFreq * 2.2, now);
        spark.frequency.exponentialRampToValueAtTime(baseFreq * 0.8, now + 0.06);

        sparkGain.gain.setValueAtTime(0.08, now);
        sparkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

        spark.connect(sparkGain);
        sparkGain.connect(this.ctx.destination);
        spark.start(now);
        spark.stop(now + 0.07);
    }

    // Suara saat masuk Combo / Fever Mode
    playCombo() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, idx) => {
            const now = this.ctx.currentTime + (idx * 0.05);
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now);

            gain.gain.setValueAtTime(0.16, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.14);
        });
    }

    // Suara Fanfare Menang 100% Full Charge
    playVictory() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const melody = [
            { f: 523.25, d: 0.12, t: 0.00 }, // C5
            { f: 659.25, d: 0.12, t: 0.12 }, // E5
            { f: 783.99, d: 0.12, t: 0.24 }, // G5
            { f: 1046.50, d: 0.35, t: 0.36 }, // C6
            { f: 880.00, d: 0.12, t: 0.72 }, // A5
            { f: 1046.50, d: 0.55, t: 0.86 }  // C6 hold
        ];

        melody.forEach(note => {
            const start = this.ctx.currentTime + note.t;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(note.f, start);

            gain.gain.setValueAtTime(0.2, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + note.d);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(start);
            osc.stop(start + note.d);
        });
    }

    // Suara drain / reset baterai
    playReset() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(450, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.25);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
    }
}

window.sounds = new SoundManager();
