// Main Game Engine
class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;
        
        this.running = false;
        this.paused = false;
        
        // Game state
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('cosmicHighScore') || '0');
        this.lives = 3;
        this.level = 1;
        
        // Systems
        this.audio = new AudioSystem();
        this.particles = new ParticleSystem();
        this.enemies = new EnemyManager();
        this.collisions = new CollisionManager();
        this.player = new Player(100, this.height / 2);
        
        // Bullets
        this.bullets = [];
        this.enemyBullets = [];
        
        // Power-ups
        this.powerUps = [];
        this.powerUpTimer = 0;
        
        // Stars background
        this.stars = [];
        this.initStars();
        
        // Input
        this.keys = {};
        
        // Bind events
        this.bindEvents();
    }

    initStars() {
        for (let i = 0; i < 100; i++) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 2 + 0.5,
                speed: Math.random() * 2 + 0.5,
                brightness: Math.random()
            });
        }
    }

    isMobileDevice() {
        // Check for mobile/tablet indicators
        const userAgent = navigator.userAgent || navigator.vendor || window.opera;
        
        // Check for touch capability
        const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        
        // Check for mobile user agent patterns
        const mobilePatterns = [
            /android/i,
            /webos/i,
            /iphone/i,
            /ipad/i,
            /ipod/i,
            /blackberry/i,
            /windows phone/i,
            /mobile/i,
            /tablet/i
        ];
        
        const isMobileUA = mobilePatterns.some(pattern => pattern.test(userAgent));
        
        // Check screen size (tablets and phones are typically smaller)
        const isSmallScreen = window.innerWidth <= 1024;
        
        // Consider it mobile if: has touch AND (is mobile UA OR small screen)
        return hasTouch && (isMobileUA || isSmallScreen);
    }

    bindEvents() {
        // Keyboard
        window.addEventListener('keydown', e => {
            this.keys[e.code] = true;
            
            if (e.code === 'Space' && this.running && !this.paused) {
                this.shoot();
                e.preventDefault();
            }
            
            if (e.code === 'KeyP') {
                this.togglePause();
            }
        });
        
        window.addEventListener('keyup', e => {
            this.keys[e.code] = false;
        });
        
        // Touch controls
        this.initTouchControls();
    }

    initTouchControls() {
        const touchControls = document.getElementById('touch-controls');
        
        // Detect device type
        const isMobile = this.isMobileDevice();
        
        // Show touch controls only on mobile/tablet devices
        if (isMobile) {
            touchControls.classList.add('active');
            console.log('Mobile device detected - Touch controls enabled');
        } else {
            console.log('Desktop detected - Keyboard controls enabled');
        }
        
        // Touch button mappings
        const buttonMappings = {
            'btn-up': 'KeyW',
            'btn-down': 'KeyS', 
            'btn-left': 'KeyA',
            'btn-right': 'KeyD',
            'btn-fire': 'Space'
        };
        
        // Add touch events
        Object.entries(buttonMappings).forEach(([id, key]) => {
            const btn = document.getElementById(id);
            if (!btn) return;
            
            // Touch start
            btn.addEventListener('touchstart', e => {
                e.preventDefault();
                this.keys[key] = true;
                btn.classList.add('active');
                
                if (key === 'Space' && this.running && !this.paused) {
                    this.shoot();
                }
                
                // Resume on tap if paused
                if (this.paused) {
                    this.togglePause();
                }
            });
            
            // Touch end
            btn.addEventListener('touchend', e => {
                e.preventDefault();
                this.keys[key] = false;
                btn.classList.remove('active');
            });
            
            // Touch cancel
            btn.addEventListener('touchcancel', e => {
                this.keys[key] = false;
                btn.classList.remove('active');
            });
        });
        
        // Prevent default touch behavior
        document.body.addEventListener('touchmove', e => {
            if (this.running) {
                e.preventDefault();
            }
        }, { passive: false });
    }

    start() {
        this.audio.init();
        this.audio.resume();
        
        this.running = true;
        this.paused = false;
        
        this.player.reset(100, this.height / 2);
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        
        this.enemies.reset();
        this.bullets = [];
        this.enemyBullets = [];
        this.powerUps = [];
        this.particles.clear();
        
        this.lastTime = performance.now();
        this.gameLoop();
    }

    shoot() {
        const newBullets = this.player.shoot();
        this.bullets.push(...newBullets);
        
        if (newBullets.length > 0) {
            this.audio.playShoot();
            this.particles.emitSpark(this.player.x + 20, this.player.y, 3);
        }
    }

    spawnPowerUp(x, y) {
        const types = ['shield', 'spread', 'weapon', 'life'];
        const type = types[Math.floor(Math.random() * types.length)];
        this.powerUps.push(new PowerUp(x, y, type));
    }

    update() {
        // Update stars
        this.stars.forEach(star => {
            star.x -= star.speed;
            if (star.x < 0) {
                star.x = this.width;
                star.y = Math.random() * this.height;
            }
        });
        
        // Update player
        this.player.update(this.keys, this.width, this.height);
        
        // Thrust particles
        if (this.keys['KeyW'] || this.keys['KeyS'] || this.keys['KeyA'] || this.keys['KeyD'] ||
            this.keys['ArrowUp'] || this.keys['ArrowDown'] || this.keys['ArrowLeft'] || this.keys['ArrowRight']) {
            this.particles.emitThrust(this.player.x - 20, this.player.y, 1);
        }
        
        // Update enemies
        this.enemies.update(this.player.x, this.player.y, this.width, this.height);
        
        // Enemy shooting
        this.enemies.getEnemies().forEach(enemy => {
            const bullet = enemy.shoot();
            if (bullet) {
                this.enemyBullets.push(bullet);
            }
        });
        
        // Check wave complete
        if (this.enemies.checkWaveComplete()) {
            this.level++;
            this.audio.playLevelUp();
            this.player.makeInvincible(300);
        }
        
        // Update bullets
        this.bullets = this.bullets.filter(b => {
            b.x += b.vx;
            b.y += b.vy;
            return b.x < this.width + 20 && b.x > -20 && b.y > -20 && b.y < this.height + 20;
        });
        
        this.enemyBullets = this.enemyBullets.filter(b => {
            b.x += b.vx;
            b.y += b.vy;
            return b.x < this.width + 20 && b.x > -20 && b.y > -20 && b.y < this.height + 20;
        });
        
        // Update power-ups
        this.powerUps = this.powerUps.filter(p => {
            p.update();
            return p.alive;
        });
        
        // Spawn power-ups
        this.powerUpTimer++;
        if (this.powerUpTimer >= 600) { // Every 10 seconds
            this.powerUpTimer = 0;
            if (Math.random() > 0.5 && this.enemies.getEnemies().length > 0) {
                const enemy = this.enemies.getEnemies()[0];
                this.spawnPowerUp(enemy.x, enemy.y);
            }
        }
        
        // Collision detection
        // Bullets vs Enemies
        const hits = this.collisions.processBulletEnemyCollisions(
            this.bullets, 
            this.enemies.getEnemies(), 
            this.particles, 
            this.audio
        );
        
        hits.forEach(hit => {
            this.score += hit.score;
            // Chance to drop power-up
            if (Math.random() > 0.8) {
                this.spawnPowerUp(hit.enemy.x, hit.enemy.y);
            }
        });
        
        // Enemies vs Player
        const playerHit = this.collisions.processEnemyPlayerCollisions(
            this.enemies.getEnemies(),
            this.player,
            this.particles,
            this.audio
        );
        
        if (playerHit.gameOver) {
            this.lives--;
            if (this.lives <= 0) {
                this.gameOver();
                return;
            } else {
                this.player.reset(100, this.height / 2);
                this.player.makeInvincible(180);
            }
        }
        
        // Enemy bullets vs Player
        const bulletHit = this.collisions.processEnemyBulletCollisions(
            this.enemyBullets,
            this.player,
            this.particles,
            this.audio
        );
        
        if (bulletHit) {
            this.lives--;
            if (this.lives <= 0) {
                this.gameOver();
                return;
            } else {
                this.player.reset(100, this.height / 2);
                this.player.makeInvincible(180);
            }
        }
        
        // Power-ups vs Player
        const collected = this.collisions.processPowerUpCollisions(
            this.powerUps,
            this.player,
            this.audio
        );
        
        collected.forEach(type => {
            const powerUp = this.powerUps.find(p => p.type === type);
            if (powerUp) {
                powerUp.apply(this.player);
                this.score += 50;
                this.particles.emitPowerUp(powerUp.x, powerUp.y);
            }
        });
        
        // Remove dead bullets
        this.bullets = this.bullets.filter(b => b.alive !== false);
        this.enemyBullets = this.enemyBullets.filter(b => b.alive !== false);
        
        // Update particles
        this.particles.update();
        
        // Update UI
        this.updateUI();
    }

    draw() {
        // Clear
        this.ctx.fillStyle = '#0a0a12';
        this.ctx.fillRect(0, 0, this.width, this.height);
        
        // Draw stars
        this.stars.forEach(star => {
            this.ctx.fillStyle = `rgba(255, 255, 255, ${star.brightness})`;
            this.ctx.beginPath();
            this.ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            this.ctx.fill();
        });
        
        // Draw power-ups
        this.powerUps.forEach(p => p.draw(this.ctx));
        
        // Draw enemies
        this.enemies.draw(this.ctx);
        
        // Draw player
        this.player.draw(this.ctx);
        
        // Draw bullets
        this.bullets.forEach(b => {
            this.ctx.fillStyle = b.color;
            this.ctx.shadowColor = b.color;
            this.ctx.shadowBlur = 10;
            this.ctx.beginPath();
            this.ctx.arc(b.x, b.y, b.size/2, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        });
        
        this.enemyBullets.forEach(b => {
            this.ctx.fillStyle = b.color;
            this.ctx.shadowColor = b.color;
            this.ctx.shadowBlur = 10;
            this.ctx.beginPath();
            this.ctx.arc(b.x, b.y, b.size/2, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        });
        
        // Draw particles
        this.particles.draw(this.ctx);
    }

    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('lives').textContent = '❤️'.repeat(Math.max(0, this.lives));
        document.getElementById('level').textContent = this.level;
    }

    togglePause() {
        if (!this.running) return;
        
        this.paused = !this.paused;
        
        if (this.paused) {
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            this.ctx.fillRect(0, 0, this.width, this.height);
            this.ctx.fillStyle = '#00ff88';
            this.ctx.font = '48px Courier New';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('PAUSED', this.width/2, this.height/2);
        } else {
            this.lastTime = performance.now();
            this.gameLoop();
        }
    }

    gameOver() {
        this.running = false;
        this.audio.playGameOver();
        
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('cosmicHighScore', this.highScore.toString());
        }
        
        document.getElementById('final-score').textContent = this.score;
        document.getElementById('high-score').textContent = this.highScore;
        document.getElementById('gameover-screen').classList.remove('hidden');
    }

    gameLoop() {
        if (!this.running || this.paused) return;
        
        const now = performance.now();
        const delta = now - this.lastTime;
        
        if (delta >= 16) { // ~60 FPS
            this.lastTime = now;
            this.update();
            this.draw();
        }
        
        requestAnimationFrame(() => this.gameLoop());
    }
}
