"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// --- MediaRecorder for canvas recording ---
let mediaRecorder = null;
let recordedChunks = [];
const startRecBtn = document.getElementById("startRec");
const stopRecBtn = document.getElementById("stopRec");

startRecBtn.addEventListener("click", () => {
    if (mediaRecorder && mediaRecorder.state === "recording") return;
    const stream = canvas.captureStream(60);
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    mediaRecorder.ondataavailable = e => {
        if (e.data.size > 0) recordedChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "flappybird.webm";
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 100);
    };
    mediaRecorder.start();
    startRecBtn.disabled = true;
    stopRecBtn.disabled = false;
});

stopRecBtn.addEventListener("click", () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
        startRecBtn.disabled = false;
        stopRecBtn.disabled = true;
    }
});

// Game states
const STATE_MENU = 0;
const STATE_PLAYING = 1;
const STATE_GAMEOVER = 2;
const STATE_PAUSED = 3;
let gameState = STATE_MENU;

// Bird properties
const BIRD_RADIUS = 20;
const BIRD_X = 120;
const GRAVITY = 0.5;
const JUMP = -8;
const MAX_FALL = 10;
const ROTATE_FACTOR = 0.04;

let bird = {
    x: BIRD_X,
    y: canvas.height / 2,
    vy: 0
};

// Pipe properties
const PIPE_WIDTH = 70;
const PIPE_GAP = 160;
const PIPE_SPEED = 2.5;
const PIPE_INTERVAL = 1400; // ms

let pipes = [];
let pipeTimer = 0;

// Scoring
let score = 0;
let bestScore = 0;

// Audio context for sounds
let audioCtx = null;
function getAudioCtx() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
}
function playBlip() {
    // Jump: short, high blip
    const ctx = getAudioCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.value = 700;
    g.gain.value = 0.12;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.08);
    o.onended = () => o.disconnect();
}
function playChime() {
    // Score: soft chime
    const ctx = getAudioCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "triangle";
    o.frequency.value = 440;
    g.gain.value = 0.13;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.frequency.linearRampToValueAtTime(660, ctx.currentTime + 0.18);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.22);
    o.stop(ctx.currentTime + 0.22);
    o.onended = () => o.disconnect();
}
function playThud() {
    // Hit: short, low thud
    const ctx = getAudioCtx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = 120;
    g.gain.value = 0.22;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.frequency.linearRampToValueAtTime(60, ctx.currentTime + 0.13);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.13);
    o.stop(ctx.currentTime + 0.13);
    o.onended = () => o.disconnect();
}

// Utility
function resetBird() {
    bird.x = BIRD_X;
    bird.y = canvas.height / 2;
    bird.vy = 0;
}

function resetPipes() {
    pipes = [];
    pipeTimer = 0;
}

function resetScore() {
    score = 0;
}

function loadBestScore() {
    bestScore = Number(localStorage.getItem("flappy-best")) || 0;
}
function saveBestScore() {
    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem("flappy-best", bestScore);
    }
}

function resize() {
    const aspectRatio = 3 / 4;
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (width / height > aspectRatio) {
        canvas.style.width = `${height * aspectRatio}px`;
        canvas.style.height = `${height}px`;
    } else {
        canvas.style.width = `${width}px`;
        canvas.style.height = `${width / aspectRatio}px`;
    }
}

function spawnPipe() {
    // Random gap Y, leave margin at top/bottom
    const margin = 40;
    const minY = margin;
    const maxY = canvas.height - margin - PIPE_GAP;
    const gapY = Math.floor(Math.random() * (maxY - minY + 1)) + minY;
    pipes.push({
        x: canvas.width,
        gapY: gapY,
        passed: false // for scoring
    });
}

function update(dt) {
    if (gameState !== STATE_PLAYING) return;

    // Bird physics
    bird.vy += GRAVITY;
    if (bird.vy > MAX_FALL) bird.vy = MAX_FALL;
    bird.y += bird.vy;

    // Pipes
    pipeTimer += dt;
    if (pipeTimer > PIPE_INTERVAL) {
        spawnPipe();
        pipeTimer = 0;
    }
    for (let pipe of pipes) {
        pipe.x -= PIPE_SPEED;
    }
    // Remove off-screen pipes
    pipes = pipes.filter(pipe => pipe.x + PIPE_WIDTH > 0);

    // Collision detection
    // Floor/ceiling
    if (bird.y + BIRD_RADIUS > canvas.height) {
        bird.y = canvas.height - BIRD_RADIUS;
        playThud();
        saveBestScore();
        gameState = STATE_GAMEOVER;
    }
    if (bird.y - BIRD_RADIUS < 0) {
        bird.y = BIRD_RADIUS;
        playThud();
        saveBestScore();
        gameState = STATE_GAMEOVER;
    }
    // Pipes
    for (let pipe of pipes) {
        // Top pipe rect
        let topRect = {
            x: pipe.x,
            y: 0,
            w: PIPE_WIDTH,
            h: pipe.gapY
        };
        // Bottom pipe rect
        let botRect = {
            x: pipe.x,
            y: pipe.gapY + PIPE_GAP,
            w: PIPE_WIDTH,
            h: canvas.height - (pipe.gapY + PIPE_GAP)
        };
        if (circleRectCollide(bird.x, bird.y, BIRD_RADIUS, topRect) ||
            circleRectCollide(bird.x, bird.y, BIRD_RADIUS, botRect)) {
            playThud();
            saveBestScore();
            gameState = STATE_GAMEOVER;
        }
    }

    // Scoring
    for (let pipe of pipes) {
        if (!pipe.passed && bird.x > pipe.x + PIPE_WIDTH / 2) {
            score++;
            pipe.passed = true;
            playChime();
        }
    }
}

function circleRectCollide(cx, cy, cr, rect) {
    // Find closest point to circle center within the rect
    let closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    let closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    let dx = cx - closestX;
    let dy = cy - closestY;
    return (dx * dx + dy * dy) < (cr * cr);
}

function drawBird() {
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(Math.max(-0.6, Math.min(0.6, bird.vy * ROTATE_FACTOR)));

    // Body
    ctx.beginPath();
    ctx.arc(0, 0, BIRD_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = "#ffeb3b";
    ctx.fill();
    ctx.strokeStyle = "#e0a800";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Eye
    ctx.beginPath();
    ctx.arc(BIRD_RADIUS * 0.5, -BIRD_RADIUS * 0.3, BIRD_RADIUS * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(BIRD_RADIUS * 0.6, -BIRD_RADIUS * 0.3, BIRD_RADIUS * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = "#222";
    ctx.fill();

    ctx.restore();
}

function drawPipes() {
    ctx.save();
    ctx.fillStyle = "#4ec04e";
    ctx.strokeStyle = "#357a38";
    ctx.lineWidth = 3;
    for (let pipe of pipes) {
        // Top pipe
        ctx.beginPath();
        ctx.rect(pipe.x, 0, PIPE_WIDTH, pipe.gapY);
        ctx.fill();
        ctx.stroke();

        // Bottom pipe
        ctx.beginPath();
        ctx.rect(pipe.x, pipe.gapY + PIPE_GAP, PIPE_WIDTH, canvas.height - (pipe.gapY + PIPE_GAP));
        ctx.fill();
        ctx.stroke();
    }
    ctx.restore();
}

function drawHUD() {
    ctx.save();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 56px Arial";
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#222";
    ctx.strokeText(score, canvas.width / 2, 80);
    ctx.fillText(score, canvas.width / 2, 80);

    ctx.font = "bold 22px Arial";
    ctx.strokeStyle = "#222";
    ctx.strokeText("Best: " + bestScore, canvas.width / 2, 120);
    ctx.fillText("Best: " + bestScore, canvas.width / 2, 120);
    ctx.restore();
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, "#70c5ce");
    gradient.addColorStop(1, "#b2e0e0");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (gameState === STATE_MENU) {
        ctx.fillStyle = "#fff";
        ctx.font = "30px Arial";
        ctx.textAlign = "center";
        ctx.fillText("Press Space to Start", canvas.width / 2, canvas.height / 2);
        drawBird();
        drawHUD();
    } else if (gameState === STATE_PLAYING) {
        drawPipes();
        drawBird();
        drawHUD();
    } else if (gameState === STATE_GAMEOVER) {
        drawPipes();
        drawBird();
        drawHUD();
        ctx.fillStyle = "#fff";
        ctx.font = "32px Arial";
        ctx.textAlign = "center";
        ctx.fillText("Game Over — Press Space", canvas.width / 2, canvas.height / 2 - 30);
    } else if (gameState === STATE_PAUSED) {
        drawPipes();
        drawBird();
        drawHUD();
        ctx.fillStyle = "#fff";
        ctx.font = "36px Arial";
        ctx.textAlign = "center";
        ctx.fillText("Paused", canvas.width / 2, canvas.height / 2);
        ctx.font = "22px Arial";
        ctx.fillText("Press P to Resume", canvas.width / 2, canvas.height / 2 + 40);
    }
}

function jump() {
    if (gameState === STATE_MENU) {
        resetBird();
        resetPipes();
        resetScore();
        gameState = STATE_PLAYING;
        playBlip();
    } else if (gameState === STATE_PLAYING) {
        bird.vy = JUMP;
        playBlip();
    } else if (gameState === STATE_GAMEOVER) {
        resetBird();
        resetPipes();
        resetScore();
        gameState = STATE_MENU;
    }
}

function togglePause() {
    if (gameState === STATE_PLAYING) {
        gameState = STATE_PAUSED;
    } else if (gameState === STATE_PAUSED) {
        gameState = STATE_PLAYING;
    }
}

function handleInput(e) {
    // Accessibility: allow Enter as Space
    const isSpace = (e.type === "keydown" && (e.code === "Space" || e.key === " " || e.key === "Enter"));
    const isPointer = (e.type === "mousedown" || e.type === "touchstart");
    const isP = (e.type === "keydown" && (e.code === "KeyP" || e.key === "p" || e.key === "P"));

    if (isSpace || isPointer) {
        if (gameState === STATE_PAUSED) return;
        jump();
        e.preventDefault();
    } else if (isP) {
        if (gameState === STATE_PLAYING || gameState === STATE_PAUSED) {
            togglePause();
            e.preventDefault();
        }
    }
}

function gameLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = timestamp - lastTimestamp;
    lastTimestamp = timestamp;
    if (gameState !== STATE_PAUSED) {
        update(dt);
    }
    draw();
    requestAnimationFrame(gameLoop);
}

let lastTimestamp = 0;
window.addEventListener("resize", resize);
window.addEventListener("keydown", handleInput);
window.addEventListener("mousedown", handleInput);
window.addEventListener("touchstart", handleInput, { passive: false });

resize();
loadBestScore();
resetBird();
resetPipes();
resetScore();
requestAnimationFrame(gameLoop);