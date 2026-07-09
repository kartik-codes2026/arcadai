const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 800;
canvas.height = 480;

// UI Elements
const scoreElement = document.getElementById('score');
const screenOverlay = document.getElementById('screen-overlay');
const screenTitle = document.getElementById('screen-title');
const restartBtn = document.getElementById('restart-btn');
const bgMusic = document.getElementById('bg-music');

// Game Parameters
let gameActive = true;
let score = 0;

// Camera System
const camera = {
    x: 0,
    minX: 0,
    maxX: 2400 
};

// Physics Variables
const gravity = 0.6;
const friction = 0.85;

// Input State Tracking
const keys = {
    left: false,
    right: false,
    up: false
};

// Player Object
const player = {
    x: 60,
    y: 100, // Starts safely in the air
    width: 32,
    height: 44,
    vx: 0,
    vy: 0,
    speed: 5,
    jumpForce: 14,
    grounded: false,
    color: '#e52521' 
};

// Map Element Arrays
let platforms = [];
let coins = [];
let enemies = [];
let flagPole = null;
let goalZone = null;
let jumpQueued = false;
let musicStarted = false;

// Controls Event Listeners
window.addEventListener('keydown', (e) => {
    startMusic();
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        keys.up = true;
        jumpQueued = true;
    }
});

window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') keys.up = false;
});

restartBtn.addEventListener('click', resetGame);

if (bgMusic) {
    bgMusic.volume = 0.35;
}

function buildLevel() {
    score = 0;
    scoreElement.innerText = score;
    camera.x = 0;

    // Massive, foolproof floor barriers
    platforms = [
        { x: 0, y: 420, w: 750, h: 300, type: 'ground' },
        { x: 870, y: 420, w: 600, h: 300, type: 'ground' },
        { x: 1570, y: 420, w: 1000, h: 300, type: 'ground' },

        // Floating Blocks
        { x: 200, y: 290, w: 36, h: 36, type: 'block' },
        { x: 236, y: 290, w: 36, h: 36, type: 'mystery' },
        { x: 272, y: 290, w: 36, h: 36, type: 'block' },
        { x: 450, y: 210, w: 100, h: 36, type: 'block' },
        
        // Staircases
        { x: 650, y: 384, w: 36, h: 36, type: 'stair' },
        { x: 686, y: 348, w: 64, h: 72, type: 'stair' },

        { x: 1000, y: 290, w: 150, h: 36, type: 'block' },
        { x: 1250, y: 190, w: 120, h: 36, type: 'block' },

        { x: 1850, y: 384, w: 36, h: 36, type: 'stair' },
        { x: 1886, y: 348, w: 36, h: 72, type: 'stair' },
        { x: 1922, y: 312, w: 36, h: 108, type: 'stair' },
        { x: 1958, y: 276, w: 36, h: 144, type: 'stair' }
    ];

    coins = [
        { x: 248, y: 250, r: 12, collected: false },
        { x: 470, y: 170, r: 12, collected: false },
        { x: 500, y: 170, r: 12, collected: false },
        { x: 1050, y: 250, r: 12, collected: false },
        { x: 1270, y: 140, r: 12, collected: false },
        { x: 1310, y: 140, r: 12, collected: false }
    ];

    enemies = [
        { x: 350, y: 390, w: 30, h: 30, vx: -1.5, color: '#7a2cff' },
        { x: 1100, y: 390, w: 30, h: 30, vx: -2, color: '#7a2cff' },
        { x: 1700, y: 390, w: 30, h: 30, vx: -1.8, color: '#7a2cff' }
    ];

    flagPole = { x: 2150, y: 120, w: 10, h: 300 };
    goalZone = { x: 2120, y: 120, w: 80, h: 300 };
}

function startMusic() {
    if (!bgMusic || musicStarted) return;

    bgMusic.play().then(() => {
        musicStarted = true;
    }).catch(() => {
        // Ignore autoplay rejections until the next user interaction.
    });
}

function rectWidth(rect) {
    return rect.w ?? rect.width;
}

function rectHeight(rect) {
    return rect.h ?? rect.height;
}

function checkCollision(rect1, rect2) {
    const rect1Width = rectWidth(rect1);
    const rect1Height = rectHeight(rect1);
    const rect2Width = rectWidth(rect2);
    const rect2Height = rectHeight(rect2);

    return rect1.x < rect2.x + rect2Width &&
           rect1.x + rect1Width > rect2.x &&
           rect1.y < rect2.y + rect2Height &&
           rect1.y + rect1Height > rect2.y;
}

function update() {
    if (!gameActive) return;

    if (jumpQueued && player.grounded) {
        player.vy = -player.jumpForce;
        player.grounded = false;
    }
    jumpQueued = false;

    // Horizontal Movement Input
    if (keys.left) {
        player.vx = -player.speed;
    } else if (keys.right) {
        player.vx = player.speed;
    } else {
        player.vx *= friction;
    }

    // Apply gravity securely
    player.vy = Math.min(player.vy + gravity, 10);

    // --- 1. HORIZONTAL COLLISION PASS ---
    player.x += player.vx;
    if (player.x < 0) player.x = 0;
    
    platforms.forEach(plat => {
        if (checkCollision(player, plat)) {
            if (player.vx > 0) {
                player.x = plat.x - player.width;
            } else if (player.vx < 0) {
                player.x = plat.x + plat.w;
            }
            player.vx = 0;
        }
    });

    // --- 2. VERTICAL COLLISION PASS ---
    player.grounded = false;
    const previousY = player.y;
    const previousBottom = previousY + player.height;
    const previousTop = previousY;

    player.y += player.vy;

    platforms.forEach(plat => {
        if (checkCollision(player, plat)) {
            if (player.vy >= 0 && previousBottom <= plat.y) {
                player.y = plat.y - player.height;
                player.vy = 0;
                player.grounded = true;
            } else if (player.vy < 0 && previousTop >= plat.y + plat.h) {
                player.y = plat.y + plat.h;
                player.vy = 0;
            }
        }
    });

    // Camera Tracking
    if (player.x > camera.x + 400) {
        camera.x = player.x - 400;
    }
    if (camera.x < camera.minX) camera.x = camera.minX;
    if (camera.x > camera.maxX - canvas.width) camera.x = camera.maxX - canvas.width;

    // Coins Check
    coins.forEach(coin => {
        if (!coin.collected) {
            if (player.x < coin.x + coin.r && player.x + player.width > coin.x - coin.r &&
                player.y < coin.y + coin.r && player.y + player.height > coin.y - coin.r) {
                coin.collected = true;
                score += 1;
                scoreElement.innerText = score;
            }
        }
    });

    // Enemy Processing
    enemies = enemies.filter((enemy) => {
        enemy.x += enemy.vx;

        platforms.forEach(plat => {
            if (checkCollision(enemy, plat)) {
                if (enemy.vx > 0) enemy.x = plat.x - enemy.w;
                else if (enemy.vx < 0) enemy.x = plat.x + plat.w;
                enemy.vx *= -1;
            }
        });

        if (checkCollision(player, enemy)) {
            const playerBottomBeforeMove = previousBottom;
            if (player.vy > 0 && playerBottomBeforeMove <= enemy.y + 12) {
                player.vy = -player.jumpForce * 0.6; 
                return false;
            } else {
                endGame(false);
            }
        }
        return true;
    });

    // Check Win
    if (checkCollision(player, goalZone)) {
        endGame(true);
    }

    // Check Out of Bounds Pit Fall
    if (player.y > canvas.height + 100) {
        endGame(false);
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Sky Background
    const skyGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    skyGradient.addColorStop(0, '#5e79d6');
    skyGradient.addColorStop(0.55, '#8fa7ff');
    skyGradient.addColorStop(1, '#f6b36b');
    ctx.fillStyle = skyGradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(-camera.x, 0);

    // Draw Flagpole
    if (flagPole) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(flagPole.x, flagPole.y, flagPole.w, flagPole.h);
        ctx.fillStyle = '#00a800';
        ctx.beginPath();
        ctx.moveTo(flagPole.x - 25, flagPole.y + 10);
        ctx.lineTo(flagPole.x, flagPole.y + 25);
        ctx.lineTo(flagPole.x, flagPole.y + 40);
        ctx.fill();

        ctx.fillStyle = '#7c3f00';
        ctx.fillRect(flagPole.x - 18, flagPole.y + flagPole.h, 36, 18);
    }

    // Draw Platforms
    platforms.forEach(plat => {
        let platformFill;

        if (plat.type === 'ground') {
            platformFill = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
            platformFill.addColorStop(0, '#6b4026');
            platformFill.addColorStop(0.45, '#8d5934');
            platformFill.addColorStop(1, '#26170f');
        } else if (plat.type === 'mystery') {
            platformFill = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
            platformFill.addColorStop(0, '#f8d16a');
            platformFill.addColorStop(0.55, '#d4872b');
            platformFill.addColorStop(1, '#6d3b12');
        } else {
            platformFill = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
            platformFill.addColorStop(0, '#7c2f1b');
            platformFill.addColorStop(0.5, '#b5502c');
            platformFill.addColorStop(1, '#2d110a');
        }
        ctx.fillStyle = platformFill;
        ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
        ctx.fillStyle = 'rgba(255, 228, 168, 0.18)';
        ctx.fillRect(plat.x, plat.y, plat.w, Math.max(6, plat.h * 0.18));
        ctx.strokeStyle = 'rgba(24, 10, 6, 0.95)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    });

    // Draw Coins
    coins.forEach(coin => {
        if (!coin.collected) {
            ctx.fillStyle = '#ffd34d';
            ctx.beginPath();
            ctx.arc(coin.x, coin.y, coin.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#8d5b00';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = 'rgba(255, 247, 204, 0.8)';
            ctx.beginPath();
            ctx.arc(coin.x - 3, coin.y - 3, coin.r * 0.32, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // Draw Enemies
    enemies.forEach(enemy => {
        ctx.fillStyle = enemy.color;
        ctx.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
        ctx.fillStyle = '#f5d0ff';
        ctx.fillRect(enemy.x + 3, enemy.y + enemy.h - 8, enemy.w - 6, 5);
        ctx.fillStyle = '#1f1027';
        ctx.fillRect(enemy.x + 5, enemy.y + 6, 4, 8);
        ctx.fillRect(enemy.x + enemy.w - 9, enemy.y + 6, 4, 8);
    });

    // Draw Mario Player
    ctx.fillStyle = player.color;
    ctx.fillRect(player.x, player.y, player.width, player.height);
    
    // Overalls Detail
    ctx.fillStyle = '#0020b8'; 
    ctx.fillRect(player.x + 4, player.y + 20, player.width - 8, player.height - 20);
    ctx.fillStyle = '#fff';
    ctx.fillRect(player.x + 6, player.y + 6, 12, 6); 

    ctx.restore(); 
}

function loop() {
    update();
    draw();
    if (gameActive) {
        requestAnimationFrame(loop);
    }
}

function endGame(victory) {
    gameActive = false;
    if (victory) {
        screenTitle.innerText = "You Win!";
        screenTitle.style.color = "#00ffcc";
    } else {
        screenTitle.innerText = "Game Over";
        screenTitle.style.color = "#e52521";
    }
    screenOverlay.classList.remove('hidden');
}

function resetGame() {
    startMusic();
    player.x = 60;
    player.y = 100;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;
    
    keys.left = false;
    keys.right = false;
    keys.up = false;
    jumpQueued = false;

    buildLevel();
    screenOverlay.classList.add('hidden');
    gameActive = true;
    loop();
}

buildLevel();
loop();
