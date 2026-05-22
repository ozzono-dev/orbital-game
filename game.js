/* ==========================================================================
   ORBITAL GAME ENGINE - JAVASCRIPT
   ========================================================================== */

// --- CONFIGURACIÓN Y CONSTANTES ---
const ORBIT_RADIUS_INNER = 100;
const ORBIT_RADIUS_OUTER = 180;
const BASE_SPEED = 0.013;          // Velocidad angular inicial muy lenta del jugador
const DIFFICULTY_INCREMENT = 0.000025; // Incremento de dificultad por frame muy suave y progresivo
const SHAKE_DECAY = 0.9;           // Atenuación de la sacudida de pantalla
const TIME_DILATION_FACTOR = 0.35; // Factor de ralentización (0.35 = 35% de velocidad normal)
const TIME_DILATION_DURATION = 360; // Duración en frames (~6 segundos a 60fps)

// --- MOTOR DE AUDIO SINTETIZADO (Web Audio API) ---
class AudioEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.droneOsc1 = null;
        this.droneOsc2 = null;
        this.droneGain = null;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;
        
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContextClass();
            this.initialized = true;
            this.startDrone();
        } catch (e) {
            console.warn("La API de Web Audio no está soportada en este navegador.", e);
        }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.ctx) {
            if (this.muted) {
                this.droneGain.gain.setValueAtTime(0, this.ctx.currentTime);
            } else {
                this.resume();
                this.droneGain.gain.setTargetAtTime(0.08, this.ctx.currentTime, 1.0);
            }
        }
        return this.muted;
    }

    // Sonido ambiental de fondo: Drone cósmico de baja frecuencia
    startDrone() {
        if (!this.ctx || this.muted) return;

        this.droneGain = this.ctx.createGain();
        this.droneGain.gain.setValueAtTime(0.08, this.ctx.currentTime);

        // Oscilador 1: Onda sinusoidal profunda
        this.droneOsc1 = this.ctx.createOscillator();
        this.droneOsc1.type = 'sine';
        this.droneOsc1.frequency.setValueAtTime(55, this.ctx.currentTime); // Nota La (A1)

        // Oscilador 2: Detune leve para efecto coro espacial
        this.droneOsc2 = this.ctx.createOscillator();
        this.droneOsc2.type = 'triangle';
        this.droneOsc2.frequency.setValueAtTime(55.3, this.ctx.currentTime);

        // Filtro de paso bajo para suavizar
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(120, this.ctx.currentTime);

        // LFO para modular la frecuencia del filtro y crear sensación de respiración
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.2, this.ctx.currentTime); // 0.2 Hz (5 segundos por ciclo)
        
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.setValueAtTime(40, this.ctx.currentTime); // Modula +/- 40Hz

        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        
        this.droneOsc1.connect(filter);
        this.droneOsc2.connect(filter);
        filter.connect(this.droneGain);
        this.droneGain.connect(this.ctx.destination);

        this.droneOsc1.start();
        this.droneOsc2.start();
        lfo.start();
    }

    // Efecto de cambiar de órbita
    playSwitchOrbit(toOuter) {
        if (!this.ctx || this.muted) return;
        this.resume();

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        // Deslizamiento de frecuencia hacia arriba o hacia abajo según la dirección
        const startFreq = toOuter ? 220 : 330;
        const endFreq = toOuter ? 330 : 220;

        osc.frequency.setValueAtTime(startFreq, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(endFreq, this.ctx.currentTime + 0.12);

        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.15);
    }

    // Modulación del drone para la Crono-Anomalía (ralentización)
    setTimeDilation(active) {
        if (!this.ctx || !this.droneOsc1) return;
        const now = this.ctx.currentTime;
        if (active) {
            // Bajar el tono del drone para sensación de cámara lenta
            this.droneOsc1.frequency.setTargetAtTime(33, now, 1.5);
            this.droneOsc2.frequency.setTargetAtTime(33.3, now, 1.5);
        } else {
            // Restaurar tono normal
            this.droneOsc1.frequency.setTargetAtTime(55, now, 1.5);
            this.droneOsc2.frequency.setTargetAtTime(55.3, now, 1.5);
        }
    }

    // Efecto de activación de la Crono-Anomalía (barrido descendente)
    playTimeWarp() {
        if (!this.ctx || this.muted) return;
        this.resume();
        const now = this.ctx.currentTime;

        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(880, now);
        osc1.frequency.exponentialRampToValueAtTime(220, now + 0.3);

        const osc2 = this.ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(1320, now);
        osc2.frequency.exponentialRampToValueAtTime(330, now + 0.3);

        const gain1 = this.ctx.createGain();
        gain1.gain.setValueAtTime(0.15, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

        const gain2 = this.ctx.createGain();
        gain2.gain.setValueAtTime(0.08, now);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

        osc1.connect(gain1);
        osc2.connect(gain2);
        gain1.connect(this.ctx.destination);
        gain2.connect(this.ctx.destination);

        osc1.start();
        osc2.start();
        osc1.stop(now + 0.4);
        osc2.stop(now + 0.4);
    }

    // Efecto al recolectar un orbe de energía
    playCollect(multiplier = 1) {
        if (!this.ctx || this.muted) return;
        this.resume();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        // Frecuencia base que sube ligeramente según el multiplicador
        const baseFreq = 440 + (multiplier - 1) * 40; 
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, now);
        osc.frequency.setValueAtTime(baseFreq * 1.5, now + 0.08); // Quinta justa

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(now + 0.25);
    }

    // Efecto al colisionar y perder (Explosión)
    playExplosion() {
        if (!this.ctx || this.muted) return;
        this.resume();

        const now = this.ctx.currentTime;
        
        // Generador de ruido blanco para la explosión
        const bufferSize = this.ctx.sampleRate * 0.4; // 0.4 segundos
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noiseNode = this.ctx.createBufferSource();
        noiseNode.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.exponentialRampToValueAtTime(80, now + 0.4);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

        // Añadir una componente tonal grave (sub-boom)
        const subOsc = this.ctx.createOscillator();
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(90, now);
        subOsc.frequency.exponentialRampToValueAtTime(30, now + 0.3);

        const subGain = this.ctx.createGain();
        subGain.gain.setValueAtTime(0.4, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        noiseNode.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        subOsc.connect(subGain);
        subGain.connect(this.ctx.destination);

        noiseNode.start();
        subOsc.start();
        
        noiseNode.stop(now + 0.4);
        subOsc.stop(now + 0.3);
    }
}

const audio = new AudioEngine();

// --- SISTEMA DE PARTÍCULAS ---
class Particle {
    constructor(x, y, color, speedScale = 1, isStar = false) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.isStar = isStar;
        
        if (isStar) {
            this.angle = Math.random() * Math.PI * 2;
            this.dist = Math.random() * (Math.max(window.innerWidth, window.innerHeight) * 0.7);
            // Velocidad angular diferencial (más rápido en el centro)
            this.speed = (0.0005 + Math.random() * 0.001) * (300 / (this.dist + 100));
            this.size = Math.random() * 1.5 + 0.5;
            this.alpha = Math.random() * 0.4 + 0.2;
        } else {
            const angle = Math.random() * Math.PI * 2;
            const velocity = (Math.random() * 3 + 1.5) * speedScale;
            this.vx = Math.cos(angle) * velocity;
            this.vy = Math.sin(angle) * velocity;
            this.size = Math.random() * 4 + 2;
            this.alpha = 1;
            this.decay = Math.random() * 0.02 + 0.015;
        }
    }

    update(centerX, centerY, timeMult = 1) {
        if (this.isStar) {
            // Rotación alrededor del centro gravitatorio
            this.angle += this.speed * timeMult;
            this.x = centerX + Math.cos(this.angle) * this.dist;
            this.y = centerY + Math.sin(this.angle) * this.dist;
        } else {
            this.x += this.vx * timeMult;
            this.y += this.vy * timeMult;
            const friction = 0.98;
            const adjFriction = 1 - (1 - friction) * timeMult;
            this.vx *= adjFriction;
            this.vy *= adjFriction;
            this.alpha -= this.decay * timeMult;
        }
    }

    draw(ctx) {
        if (this.alpha <= 0) return;
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.shadowBlur = this.isStar ? 0 : 8;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// --- CLASE OBSTÁCULO (Asteroides Orbitales) ---
class Obstacle {
    constructor(orbitIndex, speed, direction = 1) {
        this.orbitIndex = orbitIndex;
        this.radius = orbitIndex === 0 ? ORBIT_RADIUS_INNER : ORBIT_RADIUS_OUTER;
        
        // Spawn justo fuera de pantalla o en el lado opuesto del jugador
        this.angle = Math.PI * 1.5 + (Math.random() * Math.PI * 0.5); 
        this.speed = speed * direction;
        
        // Propiedades físicas y visuales
        this.size = Math.random() * 8 + 10; // Radio del asteroide
        this.color = '#ff007f'; // Magenta neón para peligro
        this.x = 0;
        this.y = 0;
        
        // Generar vértices irregulares para estética de vector arcade
        this.vertices = [];
        const numVertices = 6 + Math.floor(Math.random() * 4);
        for (let i = 0; i < numVertices; i++) {
            const a = (i / numVertices) * Math.PI * 2;
            const rOffset = Math.random() * 0.4 - 0.2; // +/- 20% irregularidad
            this.vertices.push({
                cos: Math.cos(a) * (1 + rOffset),
                sin: Math.sin(a) * (1 + rOffset)
            });
        }
    }

    update(centerX, centerY, speedMult = 1) {
        this.angle += this.speed * speedMult;
        this.x = centerX + Math.cos(this.angle) * this.radius;
        this.y = centerY + Math.sin(this.angle) * this.radius;
    }

    draw(ctx) {
        ctx.save();
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2.5;
        ctx.fillStyle = '#180415'; // Relleno oscuro de contraste
        
        ctx.beginPath();
        for (let i = 0; i < this.vertices.length; i++) {
            const v = this.vertices[i];
            const px = this.x + v.cos * this.size;
            const py = this.y + v.sin * this.size;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
}

// --- CLASE COLECTABLE (Orbes de Energía) ---
class Collectible {
    constructor(orbitIndex) {
        this.orbitIndex = orbitIndex;
        this.radius = orbitIndex === 0 ? ORBIT_RADIUS_INNER : ORBIT_RADIUS_OUTER;
        // Aparece en una sección angular aleatoria alejada de obstáculos directos
        this.angle = Math.random() * Math.PI * 2;
        this.size = 6;
        this.color = '#ffdf00'; // Amarillo solar neón
        this.pulseTime = 0;
        this.x = 0;
        this.y = 0;
    }

    update(centerX, centerY) {
        this.pulseTime += 0.07;
        this.x = centerX + Math.cos(this.angle) * this.radius;
        this.y = centerY + Math.sin(this.angle) * this.radius;
    }

    draw(ctx) {
        const dynamicSize = this.size + Math.sin(this.pulseTime) * 1.5;
        ctx.save();
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.color;
        
        // Dibujar aura de brillo exterior
        ctx.fillStyle = 'rgba(255, 223, 0, 0.15)';
        ctx.beginPath();
        ctx.arc(this.x, this.y, dynamicSize * 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Dibujar núcleo sólido
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, dynamicSize, 0, Math.PI * 2);
        ctx.fill();

        // Anillo orbital decorativo
        ctx.strokeStyle = 'rgba(255, 223, 0, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(this.x, this.y, dynamicSize * 1.8, this.pulseTime, this.pulseTime + Math.PI * 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(this.x, this.y, dynamicSize * 1.8, this.pulseTime + Math.PI, this.pulseTime + Math.PI * 1.7);
        ctx.stroke();

        ctx.restore();
    }
}

// --- CLASE POWER-UP (Crono-Anomalía) ---
class PowerUp {
    constructor(orbitIndex) {
        this.orbitIndex = orbitIndex;
        this.radius = orbitIndex === 0 ? ORBIT_RADIUS_INNER : ORBIT_RADIUS_OUTER;
        this.angle = Math.random() * Math.PI * 2;
        this.size = 8;
        this.color = '#00d4ff';
        this.pulseTime = 0;
        this.x = 0;
        this.y = 0;
    }

    update(centerX, centerY) {
        this.pulseTime += 0.07;
        this.x = centerX + Math.cos(this.angle) * this.radius;
        this.y = centerY + Math.sin(this.angle) * this.radius;
    }

    draw(ctx) {
        const pulse = Math.sin(this.pulseTime) * 1.5;
        const s = this.size + pulse;

        ctx.save();
        ctx.shadowBlur = 30;
        ctx.shadowColor = this.color;

        // Aura exterior
        ctx.fillStyle = 'rgba(0, 212, 255, 0.1)';
        ctx.beginPath();
        ctx.arc(this.x, this.y, s * 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Forma de diamante (rombo)
        ctx.fillStyle = 'rgba(0, 212, 255, 0.25)';
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y - s);
        ctx.lineTo(this.x + s * 0.7, this.y);
        ctx.lineTo(this.x, this.y + s);
        ctx.lineTo(this.x - s * 0.7, this.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Anillos orbitales decorativos alrededor del diamante
        ctx.strokeStyle = 'rgba(0, 212, 255, 0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(this.x, this.y, s * 1.6, this.pulseTime, this.pulseTime + Math.PI * 0.6);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(this.x, this.y, s * 1.6, this.pulseTime + Math.PI, this.pulseTime + Math.PI * 1.6);
        ctx.stroke();

        // Núcleo blanco central
        ctx.shadowBlur = 15;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

// --- ESTADOS Y CONTROLADORES DE JUEGO ---
const STATES = {
    MENU: 'MENU',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    GAMEOVER: 'GAMEOVER'
};

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.state = STATES.MENU;
        
        // Centro del Canvas
        this.centerX = 0;
        this.centerY = 0;
        
        // Parámetros del Jugador
        this.player = {
            angle: 0,
            orbitIndex: 0, // 0 = interior, 1 = exterior
            direction: 1,  // 1 = horario, -1 = antihorario
            r: ORBIT_RADIUS_INNER, // Radio visual dinámico (con interpolación)
            size: 10, // Aumentado de 8 a 10 para mayor visibilidad
            color: '#00f0ff', // Cian ciber neón
            speed: BASE_SPEED,
            trail: [],
            labelAlpha: 1.0 // Alpha de la etiqueta 'TÚ' indicadora al comenzar
        };
        
        // Entidades y elementos
        this.obstacles = [];
        this.collectibles = [];
        this.powerUps = [];
        this.particles = [];
        this.stars = [];
        
        // Estadísticas y puntuación
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('orbital_highscore')) || 0;
        this.multiplier = 1;
        this.consecutiveCollects = 0;
        
        // Dificultad y tiempos
        this.globalSpeedFactor = 1.0;
        this.spawnTimer = 0;
        this.spawnInterval = 90; // En frames
        
        // Crono-Anomalía (Time Dilation)
        this.timeDilation = 1.0;
        this.timeDilationTimer = 0;
        this.powerUpTimer = 300; // Retardo inicial de 5s antes del primer spawn
        this.powerUpInterval = 600; // Intervalo base entre spawns
        
        // Efecto Sacudida de Pantalla
        this.shakeIntensity = 0;
        
        // Elementos DOM
        this.dom = {
            startMenu: document.getElementById('startMenu'),
            pauseMenu: document.getElementById('pauseMenu'),
            gameOverMenu: document.getElementById('gameOverMenu'),
            hud: document.getElementById('hud'),
            scoreVal: document.getElementById('scoreVal'),
            multiplierVal: document.getElementById('multiplierVal'),
            finalScore: document.getElementById('finalScore'),
            finalHighScore: document.getElementById('finalHighScore'),
            startHighScore: document.getElementById('startHighScore'),
            btnStart: document.getElementById('btnStart'),
            btnAudioToggle: document.getElementById('btnAudioToggle'),
            btnPause: document.getElementById('btnPause'),
            btnResume: document.getElementById('btnResume'),
            btnRestartFromPause: document.getElementById('btnRestartFromPause'),
            btnPlayAgain: document.getElementById('btnPlayAgain'),
            btnBackToMenu: document.getElementById('btnBackToMenu')
        };

        this.initEvents();
        this.resize();
        this.initStars();
        
        // Actualizar récord visual inicial
        this.dom.startHighScore.textContent = this.highScore;
        
        // Iniciar loop de renderizado
        requestAnimationFrame((t) => this.loop(t));
    }

    // Inicializar estrellas en segundo plano
    initStars() {
        this.stars = [];
        const numStars = 60;
        for (let i = 0; i < numStars; i++) {
            this.stars.push(new Particle(0, 0, 'rgba(255, 255, 255, 0.4)', 1, true));
        }
        this.stars.forEach(s => s.update(this.centerX, this.centerY));
    }

    // Redimensionar el lienzo adaptándose al pixel ratio de la pantalla
    resize() {
        const dpr = window.devicePixelRatio || 1;
        const width = window.innerWidth;
        const height = window.innerHeight;
        
        this.canvas.width = width * dpr;
        this.canvas.height = height * dpr;
        
        this.ctx.scale(dpr, dpr);
        
        this.centerX = width / 2;
        this.centerY = height / 2;
    }

    initEvents() {
        window.addEventListener('resize', () => this.resize());
        
        // Controles de entrada (Acción de salto orbital y cambio de sentido)
        const handleAction = (e) => {
            if (this.state !== STATES.PLAYING) return;
            
            if (e.type === 'keydown') {
                if (e.code === 'Space') {
                    e.preventDefault();
                    this.toggleOrbit();
                } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC') {
                    e.preventDefault();
                    this.changeDirection();
                }
            } else if (e.type === 'pointerdown') {
                e.preventDefault();
                
                // Si es clic derecho, cambia dirección
                if (e.button === 2) {
                    this.changeDirection();
                } else {
                    // Si es clic izquierdo/toque, dividimos la pantalla
                    const halfWidth = window.innerWidth / 2;
                    if (e.clientX < halfWidth) {
                        this.changeDirection(); // Mitad izquierda: cambiar sentido
                    } else {
                        this.toggleOrbit();     // Mitad derecha: cambiar órbita
                    }
                }
            }
        };

        window.addEventListener('keydown', handleAction);
        this.canvas.addEventListener('pointerdown', handleAction);
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        
        // Conexiones de botones del menú
        this.dom.btnStart.addEventListener('click', () => {
            audio.init();
            this.startGame();
        });
        
        this.dom.btnAudioToggle.addEventListener('click', () => {
            audio.init();
            const isMuted = audio.toggleMute();
            if (isMuted) {
                this.dom.btnAudioToggle.textContent = 'SONIDO: DESACTIVADO';
                this.dom.btnAudioToggle.classList.add('muted');
            } else {
                this.dom.btnAudioToggle.textContent = 'SONIDO: ACTIVADO';
                this.dom.btnAudioToggle.classList.remove('muted');
            }
        });

        this.dom.btnPause.addEventListener('click', () => this.pauseGame());
        this.dom.btnResume.addEventListener('click', () => this.resumeGame());
        this.dom.btnRestartFromPause.addEventListener('click', () => this.startGame());
        this.dom.btnPlayAgain.addEventListener('click', () => this.startGame());
        this.dom.btnBackToMenu.addEventListener('click', () => this.showMenu());
    }

    startGame() {
        this.state = STATES.PLAYING;
        
        // Reset variables
        this.score = 0;
        this.multiplier = 1;
        this.consecutiveCollects = 0;
        this.globalSpeedFactor = 1.0;
        this.timeDilation = 1.0;
        this.timeDilationTimer = 0;
        this.powerUpTimer = 300;
        this.powerUpInterval = 600 + Math.floor(Math.random() * 300);
        this.player.angle = 0;
        this.player.orbitIndex = 0;
        this.player.direction = 1;
        this.player.r = ORBIT_RADIUS_INNER;
        this.player.trail = [];
        this.player.labelAlpha = 1.0; // Resetear indicador visual al iniciar
        
        this.obstacles = [];
        this.collectibles = [];
        this.powerUps = [];
        this.particles = [];
        this.shakeIntensity = 0;
        
        // Reset audio dilation state
        audio.setTimeDilation(false);
        
        // Interfaz
        this.updateHUD();
        this.dom.startMenu.classList.add('hidden');
        this.dom.startMenu.classList.remove('active');
        this.dom.pauseMenu.classList.add('hidden');
        this.dom.pauseMenu.classList.remove('active');
        this.dom.gameOverMenu.classList.add('hidden');
        this.dom.gameOverMenu.classList.remove('active');
        this.dom.hud.classList.remove('hidden');
        this.dom.hud.classList.add('active');
        this.dom.btnPause.classList.remove('hidden');
        
        // Spawn inicial de coleccionable
        this.spawnCollectible();
        
        // Resumir audio
        audio.resume();
    }

    pauseGame() {
        if (this.state !== STATES.PLAYING) return;
        this.state = STATES.PAUSED;
        this.dom.pauseMenu.classList.remove('hidden');
        this.dom.pauseMenu.classList.add('active');
        this.dom.btnPause.classList.add('hidden');
    }

    resumeGame() {
        if (this.state !== STATES.PAUSED) return;
        this.state = STATES.PLAYING;
        this.dom.pauseMenu.classList.add('hidden');
        this.dom.pauseMenu.classList.remove('active');
        this.dom.btnPause.classList.remove('hidden');
        audio.resume();
    }

    gameOver() {
        this.state = STATES.GAMEOVER;
        this.timeDilation = 1.0;
        this.timeDilationTimer = 0;
        audio.setTimeDilation(false);
        audio.playExplosion();
        this.shakeIntensity = 25; // Gran sacudida al perder
        
        // Guardar récord
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('orbital_highscore', this.highScore);
        }
        
        // Interfaz
        this.dom.finalScore.textContent = this.score;
        this.dom.finalHighScore.textContent = this.highScore;
        this.dom.startHighScore.textContent = this.highScore;
        
        this.dom.hud.classList.add('hidden');
        this.dom.hud.classList.remove('active');
        this.dom.btnPause.classList.add('hidden');
        this.dom.gameOverMenu.classList.remove('hidden');
        this.dom.gameOverMenu.classList.add('active');
        
        // Explosión masiva de partículas del jugador
        const playerX = this.centerX + Math.cos(this.player.angle) * this.player.r;
        const playerY = this.centerY + Math.sin(this.player.angle) * this.player.r;
        for (let i = 0; i < 40; i++) {
            this.particles.push(new Particle(playerX, playerY, this.player.color, 1.8));
        }
        // Partículas del obstáculo con el que chocó
        for (let i = 0; i < 20; i++) {
            this.particles.push(new Particle(playerX, playerY, '#ff007f', 1.4));
        }
    }

    showMenu() {
        this.state = STATES.MENU;
        this.timeDilation = 1.0;
        this.timeDilationTimer = 0;
        audio.setTimeDilation(false);
        this.dom.gameOverMenu.classList.add('hidden');
        this.dom.gameOverMenu.classList.remove('active');
        this.dom.startMenu.classList.remove('hidden');
        this.dom.startMenu.classList.add('active');
        this.dom.btnPause.classList.add('hidden');
    }

    toggleOrbit() {
        const prevOrbit = this.player.orbitIndex;
        this.player.orbitIndex = this.player.orbitIndex === 0 ? 1 : 0;
        
        // Emitir tono sintetizado
        audio.playSwitchOrbit(this.player.orbitIndex === 1);
        
        // Lanzar partículas de estela en el punto de cambio
        const px = this.centerX + Math.cos(this.player.angle) * this.player.r;
        const py = this.centerY + Math.sin(this.player.angle) * this.player.r;
        for (let i = 0; i < 8; i++) {
            this.particles.push(new Particle(px, py, 'rgba(0, 240, 255, 0.6)', 0.5));
        }
    }

    changeDirection() {
        this.player.direction *= -1;
        
        // Emitir tono sintetizado de cambio de dirección
        audio.playSwitchOrbit(this.player.direction === 1);
        
        // Lanzar partículas estelares de cambio (color dorado)
        const px = this.centerX + Math.cos(this.player.angle) * this.player.r;
        const py = this.centerY + Math.sin(this.player.angle) * this.player.r;
        for (let i = 0; i < 8; i++) {
            this.particles.push(new Particle(px, py, 'rgba(255, 223, 0, 0.6)', 0.5));
        }
    }

    spawnObstacle() {
        const orbitIndex = Math.random() < 0.5 ? 0 : 1;
        // Determinar velocidad y sentido (muy lentos al inicio, escalando paulatinamente)
        const speed = (0.004 + Math.random() * 0.005) * this.globalSpeedFactor;
        const direction = Math.random() < 0.5 ? 1 : -1;
        
        this.obstacles.push(new Obstacle(orbitIndex, speed, direction));
    }

    spawnCollectible() {
        // Spawnear coleccionable en la órbita contraria a donde hay más peligro o aleatorio
        const orbitIndex = Math.random() < 0.5 ? 0 : 1;
        this.collectibles.push(new Collectible(orbitIndex));
    }

    spawnPowerUp() {
        const orbitIndex = Math.random() < 0.5 ? 0 : 1;
        this.powerUps.push(new PowerUp(orbitIndex));
    }

    activateTimeDilation() {
        this.timeDilationTimer = TIME_DILATION_DURATION;
        this.timeDilation = TIME_DILATION_FACTOR;
        audio.setTimeDilation(true);
        audio.playTimeWarp();
    }

    updateHUD() {
        // Rellenar ceros a la izquierda
        const padScore = String(this.score).padStart(3, '0');
        this.dom.scoreVal.textContent = padScore;
        this.dom.multiplierVal.textContent = `x${this.multiplier}`;
    }

    // --- BUCLE DE JUEGO Y ACTUALIZACIÓN ---
    loop(time) {
        this.update();
        this.draw();
        requestAnimationFrame((t) => this.loop(t));
    }

    update() {
        const td = this.timeDilation;

        // Estrellas de fondo con ralentización si está activa
        this.stars.forEach(star => star.update(this.centerX, this.centerY, td));

        // Partículas afectadas por la dilatación temporal
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update(0, 0, td);
            if (this.particles[i].alpha <= 0) {
                this.particles.splice(i, 1);
            }
        }

        if (this.state !== STATES.PLAYING) return;

        // --- Gestión de la Crono-Anomalía (Time Dilation) ---
        if (this.timeDilationTimer > 0) {
            this.timeDilationTimer--;
            this.timeDilation = TIME_DILATION_FACTOR;
            if (this.timeDilationTimer === 0) {
                this.timeDilation = 1.0;
                audio.setTimeDilation(false);
            }
        } else {
            this.timeDilation = 1.0;
        }

        // Reducir la opacidad de la etiqueta indicadora sobre el jugador
        if (this.player.labelAlpha > 0) {
            this.player.labelAlpha -= 0.007 * td;
        }

        // Aumento progresivo de dificultad (más lento en cámara lenta)
        this.globalSpeedFactor += DIFFICULTY_INCREMENT * td;
        
        // Suavizado en el cambio visual de órbita (Interpolación Lineal - Lerp)
        const targetRadius = this.player.orbitIndex === 0 ? ORBIT_RADIUS_INNER : ORBIT_RADIUS_OUTER;
        this.player.r += (targetRadius - this.player.r) * 0.22;
        
        // Actualizar rotación del jugador (según la dirección actual y la dilatación)
        this.player.angle += BASE_SPEED * this.globalSpeedFactor * this.player.direction * td;
        if (this.player.angle > Math.PI * 2) {
            this.player.angle -= Math.PI * 2;
        } else if (this.player.angle < 0) {
            this.player.angle += Math.PI * 2;
        }

        const px = this.centerX + Math.cos(this.player.angle) * this.player.r;
        const py = this.centerY + Math.sin(this.player.angle) * this.player.r;

        // Estela del jugador (fuga de polvo estelar)
        if (Math.random() < 0.4 * td) {
            this.particles.push(new Particle(px, py, 'rgba(0, 240, 255, 0.45)', 0.25));
        }

        // Generar Obstáculos progresivamente (afectado por dilatación)
        this.spawnTimer += 1 * td;
        const targetInterval = Math.max(45, this.spawnInterval - Math.floor(this.globalSpeedFactor * 10));
        if (this.spawnTimer >= targetInterval) {
            this.spawnTimer = 0;
            if (this.obstacles.length < 5) {
                this.spawnObstacle();
            }
        }

        // Actualizar Obstáculos con dilatación temporal y verificar colisiones
        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            const obs = this.obstacles[i];
            obs.update(this.centerX, this.centerY, td);

            const dist = Math.hypot(px - obs.x, py - obs.y);
            if (dist < (this.player.size + obs.size - 2)) {
                this.gameOver();
                return;
            }
        }

        // Eliminar obstáculos rezagados
        if (this.obstacles.length > 6) {
            this.obstacles.shift();
        }

        // Actualizar Coleccionables
        for (let i = this.collectibles.length - 1; i >= 0; i--) {
            const coll = this.collectibles[i];
            coll.update(this.centerX, this.centerY);

            const dist = Math.hypot(px - coll.x, py - coll.y);
            if (dist < (this.player.size + coll.size + 8)) {
                audio.playCollect(this.multiplier);
                this.score += 1 * this.multiplier;
                this.consecutiveCollects++;
                this.shakeIntensity = Math.min(this.shakeIntensity + 3, 8);

                if (this.consecutiveCollects % 3 === 0) {
                    this.multiplier++;
                    const multContainer = this.dom.multiplierVal.parentElement;
                    multContainer.classList.add('pulse');
                    setTimeout(() => multContainer.classList.remove('pulse'), 250);
                }

                this.updateHUD();

                for (let p = 0; p < 15; p++) {
                    this.particles.push(new Particle(coll.x, coll.y, coll.color, 1.2));
                }

                this.collectibles.splice(i, 1);
                this.spawnCollectible();
            }
        }

        // --- Gestión de Power-Up (Crono-Anomalía) ---
        if (this.powerUps.length === 0) {
            this.powerUpTimer += 1 * td;
            if (this.powerUpTimer >= this.powerUpInterval) {
                this.powerUpTimer = 0;
                this.powerUpInterval = 600 + Math.floor(Math.random() * 300);
                this.spawnPowerUp();
            }
        }

        for (let i = this.powerUps.length - 1; i >= 0; i--) {
            const pu = this.powerUps[i];
            pu.update(this.centerX, this.centerY);

            const dist = Math.hypot(px - pu.x, py - pu.y);
            if (dist < (this.player.size + pu.size + 10)) {
                this.activateTimeDilation();
                this.powerUps.splice(i, 1);

                for (let p = 0; p < 20; p++) {
                    this.particles.push(new Particle(pu.x, pu.y, pu.color, 1.5));
                }
            }
        }

        // Disminuir sacudida gradualmente
        this.shakeIntensity *= SHAKE_DECAY;
        if (this.shakeIntensity < 0.05) this.shakeIntensity = 0;
    }

    // --- RENDERIZADO VISUAL ---
    draw() {
        this.ctx.save();
        
        // Aplicar vibración de pantalla (Screen Shake) si corresponde
        if (this.shakeIntensity > 0) {
            const dx = (Math.random() - 0.5) * this.shakeIntensity;
            const dy = (Math.random() - 0.5) * this.shakeIntensity;
            this.ctx.translate(dx, dy);
        }

        // Limpiar lienzo con un ligero efecto de estela acumulativa (motion blur)
        if (this.timeDilation < 1.0) {
            this.ctx.fillStyle = 'rgba(3, 5, 20, 0.35)'; // Azul oscuro sutil en cámara lenta
        } else {
            this.ctx.fillStyle = 'rgba(3, 3, 7, 0.28)';
        }
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 1. Dibujar estrellas de fondo
        this.stars.forEach(star => star.draw(this.ctx));

        // 2. Dibujar líneas de las dos órbitas concéntricas (Estilo Vectorial)
        this.drawOrbits();

        // 3. Dibujar Núcleo Gravitacional (Sol Central / Agujero Negro Neón)
        this.drawCore();

        // 4. Dibujar Coleccionables
        this.collectibles.forEach(coll => coll.draw(this.ctx));

        // 5. Dibujar Obstáculos
        this.obstacles.forEach(obs => obs.draw(this.ctx));

        // 6. Dibujar Power-Ups (Crono-Anomalía)
        this.powerUps.forEach(pu => pu.draw(this.ctx));

        // 7. Dibujar Jugador
        this.drawPlayer();

        // 8. Dibujar Partículas
        this.particles.forEach(p => p.draw(this.ctx));

        this.ctx.restore();
    }

    drawOrbits() {
        this.ctx.save();
        this.ctx.shadowBlur = 0;
        
        // Órbita Interior
        this.ctx.strokeStyle = 'rgba(157, 0, 255, 0.09)'; // Púrpura suave
        this.ctx.lineWidth = 1.5;
        this.ctx.setLineDash([5, 10]);
        this.ctx.beginPath();
        this.ctx.arc(this.centerX, this.centerY, ORBIT_RADIUS_INNER, 0, Math.PI * 2);
        this.ctx.stroke();

        // Órbita Exterior
        this.ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)'; // Cian suave
        this.ctx.lineWidth = 1.5;
        this.ctx.setLineDash([8, 12]);
        this.ctx.beginPath();
        this.ctx.arc(this.centerX, this.centerY, ORBIT_RADIUS_OUTER, 0, Math.PI * 2);
        this.ctx.stroke();

        this.ctx.restore();
    }

    drawCore() {
        const time = Date.now() * 0.0025;
        const pulse = Math.sin(time) * 4;
        
        this.ctx.save();
        this.ctx.translate(this.centerX, this.centerY);

        // Capa de brillo neón exterior
        const outerGlow = this.ctx.createRadialGradient(0, 0, 10, 0, 0, 50 + pulse);
        outerGlow.addColorStop(0, 'rgba(157, 0, 255, 0.35)');
        outerGlow.addColorStop(0.5, 'rgba(255, 0, 127, 0.12)');
        outerGlow.addColorStop(1, 'rgba(3, 3, 7, 0)');
        this.ctx.fillStyle = outerGlow;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 60 + pulse, 0, Math.PI * 2);
        this.ctx.fill();

        // Núcleo Central de Gravedad
        this.ctx.shadowBlur = 20;
        this.ctx.shadowColor = '#9d00ff';
        this.ctx.fillStyle = '#06020c';
        this.ctx.strokeStyle = '#9d00ff';
        this.ctx.lineWidth = 2;
        
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 22 + Math.cos(time * 0.5) * 1.5, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();

        // Anillo de Acreción rotatorio decorativo
        this.ctx.rotate(time * 0.2);
        this.ctx.strokeStyle = 'rgba(0, 240, 255, 0.25)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 32, 0, Math.PI * 0.8);
        this.ctx.stroke();
        this.ctx.beginPath();
        this.ctx.arc(0, 0, 32, Math.PI, Math.PI * 1.8);
        this.ctx.stroke();

        this.ctx.restore();
    }

    drawPlayer() {
        // Saltar render si perdió
        if (this.state === STATES.GAMEOVER) return;

        const px = this.centerX + Math.cos(this.player.angle) * this.player.r;
        const py = this.centerY + Math.sin(this.player.angle) * this.player.r;

        // 1. DIBUJAR AL JUGADOR (Círculo Neón Multicapa de alta definición)
        this.ctx.save();
        this.ctx.translate(px, py);
        
        // Rotación de conveniencia si se añade algún detalle direccional
        this.ctx.rotate(this.player.angle + Math.PI / 2);
        
        // Aura exterior pulsante de neón
        const pulse = Math.sin(Date.now() * 0.015) * 2;
        this.ctx.shadowBlur = 20;
        this.ctx.shadowColor = this.player.color;
        this.ctx.fillStyle = 'rgba(0, 240, 255, 0.35)';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, this.player.size + 4 + pulse, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Anillo medio cian brillante
        this.ctx.strokeStyle = this.player.color;
        this.ctx.lineWidth = 2.5;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, this.player.size + 1, 0, Math.PI * 2);
        this.ctx.stroke();

        // Núcleo blanco puro y sólido (contraste máximo)
        this.ctx.fillStyle = '#ffffff';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, this.player.size - 2, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.restore();

        // 2. ANILLO DE PROGRESO DE LA CRONO-ANOMALÍA
        if (this.timeDilation < 1.0 && this.timeDilationTimer > 0) {
            const progress = this.timeDilationTimer / TIME_DILATION_DURATION;
            this.ctx.save();
            this.ctx.translate(px, py);
            this.ctx.strokeStyle = '#00d4ff';
            this.ctx.lineWidth = 2.5;
            this.ctx.shadowBlur = 15;
            this.ctx.shadowColor = '#00d4ff';
            this.ctx.beginPath();
            this.ctx.arc(0, 0, this.player.size + 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
            this.ctx.stroke();

            // Pequeño destello al final del arco
            const endAngle = -Math.PI / 2 + Math.PI * 2 * progress;
            this.ctx.fillStyle = '#ffffff';
            this.ctx.shadowBlur = 20;
            this.ctx.beginPath();
            this.ctx.arc(Math.cos(endAngle) * (this.player.size + 16), Math.sin(endAngle) * (this.player.size + 16), 3, 0, Math.PI * 2);
            this.ctx.fill();

            this.ctx.restore();
        }

        // 3. DIBUJAR ETIQUETA INDICADORA 'TÚ' (Solo al inicio)
        if (this.player.labelAlpha > 0) {
            this.ctx.save();
            this.ctx.globalAlpha = this.player.labelAlpha;
            this.ctx.shadowBlur = 10;
            this.ctx.shadowColor = this.player.color;
            this.ctx.strokeStyle = this.player.color;
            this.ctx.lineWidth = 1.5;
            
            // Línea indicadora que apunta al círculo del jugador
            // Angulo perpendicular exterior para no tapar los obstáculos
            const angleOffset = this.player.angle + Math.PI * 0.25; 
            const labelX = px + Math.cos(angleOffset) * 45;
            const labelY = py + Math.sin(angleOffset) * 45;
            
            this.ctx.beginPath();
            this.ctx.moveTo(labelX, labelY);
            // Detener la línea justo en el borde exterior del aura
            this.ctx.lineTo(px + Math.cos(angleOffset) * 16, py + Math.sin(angleOffset) * 16);
            this.ctx.stroke();
            
            // Círculo/burbuja de fondo de la etiqueta
            this.ctx.fillStyle = 'rgba(10, 10, 18, 0.85)';
            this.ctx.beginPath();
            this.ctx.arc(labelX, labelY, 11, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();
            
            // Texto 'TÚ' centrado
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = '900 10px "Space Grotesk", sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText('TÚ', labelX, labelY + 0.5);
            
            this.ctx.restore();
        }
    }
}

// Iniciar aplicación una vez cargada la ventana
window.addEventListener('DOMContentLoaded', () => {
    window.gameInstance = new Game();
});
