// ========================================================
// BATTERY RUSH - GAME ENGINE (AUTO-RUN SYSTEM)
// ========================================================

class BatteryRushGame {
    constructor() {
        // State
        this.batteryLevel = 0; // 0 to 100
        this.isRunning = false;
        this.gameMode = 'time-attack'; // 'time-attack' or 'free-play'
        this.startTime = null;
        this.timerInterval = null;
        this.chargeInterval = null;
        this.elapsedTime = 0;
        this.bestTime = localStorage.getItem('battery_rush_best_time') || null;

        // Auto-run speed config
        // interval: 100ms
        // step for normal (~14s to 100%): 100% / 140 ticks = ~0.72% per tick
        this.speeds = {
            fast: { step: 1.45, interval: 100 },   // ~7s
            normal: { step: 0.72, interval: 100 }, // ~14s
            relax: { step: 0.45, interval: 100 }   // ~22s
        };
        this.currentSpeed = 'normal';

        // Elements
        this.initDOMElements();

        // Canvas Liquid Wave Setup
        this.initLiquidCanvas();

        // Bind Events
        this.bindEvents();

        // Initial Render
        this.updateHUD();
        this.updateBatteryVisuals();
    }

    initDOMElements() {
        this.btnStart = document.getElementById('btn-start');
        this.btnStartLabel = document.getElementById('btn-start-label');
        this.btnStartHint = document.getElementById('btn-start-hint');
        this.batteryLiquid = document.getElementById('battery-liquid');
        this.batteryBody = document.getElementById('battery-body');
        this.liquidCanvas = document.getElementById('liquid-canvas');
        this.percentNum = document.getElementById('percent-num');
        this.voltageText = document.getElementById('voltage-text');
        this.runnerContainer = document.getElementById('runner-track');
        this.comboBanner = document.getElementById('combo-banner');
        this.comboText = document.getElementById('combo-text');
        this.hudTimer = document.getElementById('hud-timer');
        this.hudBest = document.getElementById('hud-best');

        // Modals
        this.winModal = document.getElementById('win-modal');
        this.settingsModal = document.getElementById('settings-modal');
        this.btnPlayAgain = document.getElementById('btn-play-again');
        this.btnModeToggle = document.getElementById('btn-mode-toggle');
        this.btnReset = document.getElementById('btn-reset');
        this.btnFullscreen = document.getElementById('btn-fullscreen');
        this.btnSettings = document.getElementById('btn-settings');
        this.btnCloseSettings = document.getElementById('btn-close-settings');

        // Settings Inputs
        this.selectAudio = document.getElementById('select-audio');
        this.selectSpeed = document.getElementById('select-speed');
    }

    initLiquidCanvas() {
        if (!this.liquidCanvas) return;
        this.lCtx = this.liquidCanvas.getContext('2d');
        this.wavePhase = 0;
        this.bubbles = [];

        for (let i = 0; i < 14; i++) {
            this.bubbles.push({
                x: Math.random() * 210,
                y: Math.random() * 310,
                r: Math.random() * 3 + 2,
                speed: Math.random() * 1.6 + 0.9
            });
        }

        const animateLiquid = () => {
            this.renderLiquidWaves();
            requestAnimationFrame(animateLiquid);
        };
        requestAnimationFrame(animateLiquid);
    }

    renderLiquidWaves() {
        if (!this.lCtx || !this.liquidCanvas) return;
        const width = this.liquidCanvas.width = this.liquidCanvas.parentElement.clientWidth || 210;
        const height = this.liquidCanvas.height = this.liquidCanvas.parentElement.clientHeight || 310;

        this.lCtx.clearRect(0, 0, width, height);

        if (this.batteryLevel <= 0) return;

        // Wave crest on top of liquid
        this.wavePhase += 0.08;
        const amp = this.isRunning ? (this.batteryLevel > 70 ? 8 : 6) : 3;

        this.lCtx.save();
        this.lCtx.fillStyle = 'rgba(255, 255, 255, 0.42)';
        this.lCtx.beginPath();
        this.lCtx.moveTo(0, 0);

        for (let x = 0; x <= width; x += 5) {
            const y = Math.sin(x * 0.04 + this.wavePhase) * amp;
            this.lCtx.lineTo(x, y + 10);
        }
        this.lCtx.lineTo(width, 0);
        this.lCtx.closePath();
        this.lCtx.fill();

        // Floating bubbles rising through liquid
        this.lCtx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        this.bubbles.forEach(b => {
            b.y -= b.speed * (this.isRunning ? 2.2 : 1);
            if (b.y < 0) {
                b.y = height + 10;
                b.x = Math.random() * width;
            }
            this.lCtx.beginPath();
            this.lCtx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            this.lCtx.fill();
        });

        this.lCtx.restore();
    }

    bindEvents() {
        // Main "MULAI" button
        this.btnStart.addEventListener('pointerdown', (e) => {
            if (e) e.preventDefault();
            this.toggleCharging();
        });

        // Spacebar shortcut
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Space' && !e.repeat) {
                e.preventDefault();
                this.btnStart.classList.add('pressed');
                this.toggleCharging();
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.code === 'Space') {
                this.btnStart.classList.remove('pressed');
            }
        });

        // Reset Button
        this.btnReset.addEventListener('click', () => {
            this.resetGame();
        });

        // Mode Toggle
        this.btnModeToggle.addEventListener('click', () => {
            this.toggleMode();
        });

        // Play Again Button
        this.btnPlayAgain.addEventListener('click', () => {
            this.winModal.classList.remove('show');
            this.resetGame();
            // Start automatically for instant fun
            setTimeout(() => this.startCharging(), 200);
        });

        // Fullscreen Toggle
        this.btnFullscreen.addEventListener('click', () => {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
                this.btnFullscreen.innerHTML = '🗗 <span>Normal</span>';
            } else {
                if (document.exitFullscreen) document.exitFullscreen();
                this.btnFullscreen.innerHTML = '⛶ <span>Layar Penuh</span>';
            }
        });

        // Settings Modal
        this.btnSettings.addEventListener('click', () => {
            this.settingsModal.classList.add('show');
        });

        this.btnCloseSettings.addEventListener('click', () => {
            this.settingsModal.classList.remove('show');
            this.applySettings();
        });

        // Audio select change
        this.selectAudio.addEventListener('change', () => {
            this.applySettings();
        });
    }

    applySettings() {
        if (window.sounds) {
            window.sounds.muted = (this.selectAudio.value === 'off');
        }
        if (this.speeds[this.selectSpeed.value]) {
            this.currentSpeed = this.selectSpeed.value;
            // If already running, restart interval with new speed
            if (this.isRunning) {
                this.stopChargingInterval();
                this.startChargingInterval();
            }
        }
    }

    toggleMode() {
        if (this.gameMode === 'time-attack') {
            this.gameMode = 'free-play';
            this.btnModeToggle.innerText = '✨ Free Play';
            this.btnModeToggle.style.background = '#EDE9FE';
            this.btnModeToggle.style.borderColor = '#8B5CF6';
            this.btnModeToggle.style.color = '#6D28D9';
        } else {
            this.gameMode = 'time-attack';
            this.btnModeToggle.innerText = '⏱️ Time Attack';
            this.btnModeToggle.style.background = '#FEF08A';
            this.btnModeToggle.style.borderColor = '#CA8A04';
            this.btnModeToggle.style.color = '#854D0E';
        }
        this.resetGame();
    }

    toggleCharging() {
        if (this.batteryLevel >= 100) {
            this.resetGame();
            this.startCharging();
            return;
        }

        if (this.isRunning) {
            this.pauseCharging();
        } else {
            this.startCharging();
        }
    }

    startCharging() {
        if (this.batteryLevel >= 100) return;
        this.isRunning = true;

        // Button UI
        this.btnStart.classList.add('is-charging');
        this.btnStartLabel.innerText = 'JEDA / BERHENTI';
        this.btnStartHint.innerText = '⚡ Baterai sedang mengisi secara otomatis...';

        // Runner Animation
        this.runnerContainer.classList.add('is-running');

        // Status Banner
        this.comboBanner.className = 'combo-banner running';
        this.comboText.innerHTML = '⚡ MENGISI ENERGI OTOMATIS... SEMANGAT!';

        // Stopwatch Timer
        if (!this.startTime) {
            this.startTime = performance.now() - (this.elapsedTime * 1000);
        }

        clearInterval(this.timerInterval);
        this.timerInterval = setInterval(() => {
            this.elapsedTime = (performance.now() - this.startTime) / 1000;
            this.updateHUD();
        }, 50);

        this.startChargingInterval();
    }

    startChargingInterval() {
        const config = this.speeds[this.currentSpeed] || this.speeds.normal;

        clearInterval(this.chargeInterval);
        this.chargeInterval = setInterval(() => {
            this.tickCharge(config.step);
        }, config.interval);
    }

    stopChargingInterval() {
        clearInterval(this.chargeInterval);
        this.chargeInterval = null;
    }

    pauseCharging() {
        this.isRunning = false;
        this.stopChargingInterval();
        clearInterval(this.timerInterval);
        this.startTime = null; // will resume based on elapsedTime

        this.btnStart.classList.remove('is-charging', 'fever-active');
        this.btnStartLabel.innerText = 'LANJUTKAN';
        this.btnStartHint.innerText = '👆 Klik untuk melanjutkan pengisian';

        this.runnerContainer.classList.remove('is-running', 'is-fast');
        this.comboBanner.className = 'combo-banner';
        this.comboText.innerHTML = '⏸️ Pengisian dijeda. Klik LANJUTKAN!';
    }

    tickCharge(step) {
        if (this.batteryLevel >= 100) return;

        this.batteryLevel = Math.min(100, Math.round((this.batteryLevel + step) * 10) / 10);

        // Sound effect (ascending pitch as level grows)
        if (window.sounds) {
            window.sounds.playCharge(this.batteryLevel);
        }

        // Runner fast state when battery > 60%
        if (this.batteryLevel > 60) {
            this.runnerContainer.classList.add('is-fast');
            this.comboBanner.className = 'combo-banner fever';
            this.comboText.innerHTML = '🔥 HAMPIR PENUH! MODE KECEPATAN TINGGI! 🔥';
        }

        // Squash & stretch pulse
        this.batteryBody.classList.remove('pump-shake');
        void this.batteryBody.offsetWidth;
        this.batteryBody.classList.add('pump-shake');

        // Particle sparks
        this.spawnStreamEffects();

        // Update UI
        this.updateBatteryVisuals();

        // Check Victory
        if (this.batteryLevel >= 100) {
            this.handleVictory();
        }
    }

    spawnStreamEffects() {
        if (!window.particles) return;

        const btnRect = this.btnStart.getBoundingClientRect();
        const startX = btnRect.left + btnRect.width / 2;
        const startY = btnRect.top + btnRect.height / 2;

        const batteryRect = this.batteryBody.getBoundingClientRect();
        const targetX = batteryRect.left + batteryRect.width / 2;
        const targetY = batteryRect.top + batteryRect.height / 2;

        window.particles.spawnEnergyBolt(startX, startY, targetX, targetY, this.batteryLevel > 60);

        // Occasional floating text
        if (Math.random() > 0.65) {
            const isFever = this.batteryLevel > 60;
            const text = isFever ? '+⚡⚡ BOOST!' : '+⚡ ISI';
            window.particles.spawnFloatingText(startX, startY - 20, text, isFever);
        }
    }

    updateBatteryVisuals() {
        this.percentNum.innerText = Math.round(this.batteryLevel);
        this.batteryLiquid.style.height = `${this.batteryLevel}%`;

        // Voltage text simulation
        const currentMilliAmp = Math.round((this.batteryLevel / 100) * 2400);
        const currentVolts = (3.2 + (this.batteryLevel / 100) * 1.0).toFixed(2);
        this.voltageText.innerText = `${currentVolts}V • ${currentMilliAmp} / 2400 mAh`;

        // Mascot Face & Liquid states
        const faceContainer = document.getElementById('battery-face');
        faceContainer.className = 'battery-face';

        this.batteryLiquid.classList.remove('state-low', 'state-mid', 'state-high', 'state-fever');

        if (this.batteryLevel < 30) {
            this.batteryLiquid.classList.add('state-low');
            faceContainer.classList.add('face-drowsy');
        } else if (this.batteryLevel < 70) {
            this.batteryLiquid.classList.add('state-mid');
        } else if (this.batteryLevel < 95) {
            this.batteryLiquid.classList.add('state-high');
            faceContainer.classList.add('face-hyped');
        } else {
            this.batteryLiquid.classList.add('state-high');
            faceContainer.classList.add('face-super'); // Sunglasses!
        }
    }

    updateHUD() {
        if (this.hudTimer) {
            this.hudTimer.innerText = `${this.elapsedTime.toFixed(1)}s`;
        }

        if (this.hudBest) {
            this.hudBest.innerText = this.bestTime ? `${parseFloat(this.bestTime).toFixed(1)}s` : '--';
        }
    }

    handleVictory() {
        this.isRunning = false;
        this.stopChargingInterval();
        clearInterval(this.timerInterval);

        // Button state
        this.btnStart.classList.remove('is-charging');
        this.btnStartLabel.innerText = 'SUDAH PENUH (100%)';
        this.btnStartHint.innerText = '🎉 Klik untuk mengulang dari awal';
        this.runnerContainer.classList.remove('is-running', 'is-fast');

        // Sound & Confetti
        if (window.sounds) window.sounds.playVictory();
        if (window.particles) window.particles.triggerConfetti(4500);

        // Record best time
        let isNewRecord = false;
        if (this.gameMode === 'time-attack') {
            if (!this.bestTime || this.elapsedTime < parseFloat(this.bestTime)) {
                this.bestTime = this.elapsedTime;
                localStorage.setItem('battery_rush_best_time', this.bestTime);
                isNewRecord = true;
            }
        }

        setTimeout(() => {
            this.showVictoryModal(isNewRecord);
        }, 400);
    }

    showVictoryModal(isNewRecord) {
        const timeVal = document.getElementById('win-time');
        const stars = document.querySelectorAll('.star-rating .star');
        const winTitle = document.getElementById('win-title');

        if (timeVal) timeVal.innerText = `${this.elapsedTime.toFixed(1)}s`;

        if (winTitle) {
            winTitle.innerText = isNewRecord ? '🏆 REKOR BARU! 🏆' : '🎉 BATERAI TERISI PENUH! 🎉';
        }

        let starCount = 3;
        if (this.elapsedTime > 20) starCount = 1;
        else if (this.elapsedTime > 12) starCount = 2;

        stars.forEach((star, index) => {
            if (index < starCount) {
                star.classList.add('active');
            } else {
                star.classList.remove('active');
            }
        });

        this.winModal.classList.add('show');
    }

    resetGame() {
        this.isRunning = false;
        this.stopChargingInterval();
        clearInterval(this.timerInterval);
        this.startTime = null;
        this.elapsedTime = 0;
        this.batteryLevel = 0;

        // Reset Button UI
        this.btnStart.classList.remove('is-charging', 'fever-active');
        this.btnStartLabel.innerText = 'MULAI';
        this.btnStartHint.innerText = '🚀 Klik untuk mengisi baterai secara otomatis!';

        // Reset Runner
        this.runnerContainer.classList.remove('is-running', 'is-fast');

        // Reset Banner
        this.comboBanner.className = 'combo-banner';
        this.comboText.innerHTML = '⚡ Tekan tombol MULAI untuk mengisi energi otomatis!';

        if (window.sounds) window.sounds.playReset();

        this.updateHUD();
        this.updateBatteryVisuals();
    }
}

// Start Game on DOMContentLoaded
window.addEventListener('DOMContentLoaded', () => {
    window.game = new BatteryRushGame();
});
