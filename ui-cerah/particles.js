// Particle & Visual Effects Engine (100% Native Canvas & DOM, No External Deps)
class ParticleEngine {
    constructor() {
        this.canvas = document.getElementById('effects-canvas');
        this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
        this.particles = [];
        this.confettiPieces = [];
        this.isActive = false;

        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    resize() {
        if (!this.canvas) return;
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    }

    // Efek partikel listrik/bintang dari tombol menuju baterai
    spawnEnergyBolt(startX, startY, targetX, targetY, isFever = false) {
        const count = isFever ? 8 : 4;
        const colors = isFever 
            ? ['#FF007F', '#FFD700', '#00FFFF', '#FFF'] 
            : ['#00E5FF', '#FFEA00', '#00E676', '#FF9100'];

        for (let i = 0; i < count; i++) {
            const spreadX = (Math.random() - 0.5) * 80;
            const spreadY = (Math.random() - 0.5) * 60;
            this.particles.push({
                x: startX + spreadX,
                y: startY + spreadY,
                targetX: targetX + (Math.random() - 0.5) * 50,
                targetY: targetY + (Math.random() - 0.5) * 80,
                color: colors[Math.floor(Math.random() * colors.length)],
                size: Math.random() * 8 + 5,
                progress: 0,
                speed: Math.random() * 0.04 + 0.04,
                curve: (Math.random() - 0.5) * 120,
                type: Math.random() > 0.4 ? 'star' : 'sparkle'
            });
        }
    }

    // Efek ledakan confetti saat baterai 100% penuh
    triggerConfetti(durationMs = 4000) {
        const colors = ['#FF2A6D', '#05D9E8', '#FFDE59', '#700B97', '#00FF66', '#FF6B6B', '#4D96FF', '#6BCB77'];
        const shapes = ['circle', 'rect', 'star'];

        const start = performance.now();
        const spawnBatch = () => {
            for (let i = 0; i < 40; i++) {
                this.confettiPieces.push({
                    x: Math.random() * this.canvas.width,
                    y: -20,
                    vx: (Math.random() - 0.5) * 7,
                    vy: Math.random() * 4 + 4,
                    rotation: Math.random() * 360,
                    vRot: (Math.random() - 0.5) * 12,
                    color: colors[Math.floor(Math.random() * colors.length)],
                    shape: shapes[Math.floor(Math.random() * shapes.length)],
                    size: Math.random() * 10 + 8,
                    opacity: 1
                });
            }
            if (performance.now() - start < durationMs) {
                setTimeout(spawnBatch, 150);
            }
        };
        spawnBatch();
    }

    // Teks melayang angka energi (+3%, COMBO!)
    spawnFloatingText(x, y, text, isFever = false) {
        const floater = document.createElement('div');
        floater.className = `floating-text ${isFever ? 'fever' : ''}`;
        floater.innerText = text;
        floater.style.left = `${x + (Math.random() * 40 - 20)}px`;
        floater.style.top = `${y}px`;
        document.body.appendChild(floater);

        setTimeout(() => {
            if (floater.parentNode) floater.parentNode.removeChild(floater);
        }, 900);
    }

    loop() {
        if (!this.ctx || !this.canvas) {
            requestAnimationFrame(this.loop);
            return;
        }

        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Update & Render Energy particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.progress += p.speed;

            if (p.progress >= 1) {
                this.particles.splice(i, 1);
                continue;
            }

            // Bezier curve interpolation towards target
            const t = p.progress;
            const midX = (p.x + p.targetX) / 2 + p.curve;
            const midY = (p.y + p.targetY) / 2 - 50;

            const currX = (1 - t) * (1 - t) * p.x + 2 * (1 - t) * t * midX + t * t * p.targetX;
            const currY = (1 - t) * (1 - t) * p.y + 2 * (1 - t) * t * midY + t * t * p.targetY;

            this.ctx.fillStyle = p.color;
            this.ctx.shadowColor = p.color;
            this.ctx.shadowBlur = 12;

            if (p.type === 'star') {
                this.drawStar(currX, currY, 5, p.size, p.size / 2);
            } else {
                this.ctx.beginPath();
                this.ctx.arc(currX, currY, p.size * (1 - t * 0.4), 0, Math.PI * 2);
                this.ctx.fill();
            }
            this.ctx.shadowBlur = 0;
        }

        // Update & Render Confetti
        for (let i = this.confettiPieces.length - 1; i >= 0; i--) {
            const c = this.confettiPieces[i];
            c.x += c.vx;
            c.y += c.vy;
            c.rotation += c.vRot;
            c.vx += Math.sin(c.y * 0.05) * 0.1; // gentle sway

            if (c.y > this.canvas.height + 30) {
                this.confettiPieces.splice(i, 1);
                continue;
            }

            this.ctx.save();
            this.ctx.translate(c.x, c.y);
            this.ctx.rotate((c.rotation * Math.PI) / 180);
            this.ctx.fillStyle = c.color;

            if (c.shape === 'rect') {
                this.ctx.fillRect(-c.size / 2, -c.size / 3, c.size, c.size * 0.7);
            } else if (c.shape === 'star') {
                this.drawStar(0, 0, 4, c.size * 0.8, c.size * 0.4);
            } else {
                this.ctx.beginPath();
                this.ctx.arc(0, 0, c.size / 2, 0, Math.PI * 2);
                this.ctx.fill();
            }
            this.ctx.restore();
        }

        requestAnimationFrame(this.loop);
    }

    drawStar(cx, cy, spikes, outerRadius, innerRadius) {
        let rot = (Math.PI / 2) * 3;
        let x = cx;
        let y = cy;
        const step = Math.PI / spikes;

        this.ctx.beginPath();
        this.ctx.moveTo(cx, cy - outerRadius);
        for (let i = 0; i < spikes; i++) {
            x = cx + Math.cos(rot) * outerRadius;
            y = cy + Math.sin(rot) * outerRadius;
            this.ctx.lineTo(x, y);
            rot += step;

            x = cx + Math.cos(rot) * innerRadius;
            y = cy + Math.sin(rot) * innerRadius;
            this.ctx.lineTo(x, y);
            rot += step;
        }
        this.ctx.lineTo(cx, cy - outerRadius);
        this.ctx.closePath();
        this.ctx.fill();
    }
}

window.particles = new ParticleEngine();
