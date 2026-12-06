(() => {
  const WIDTH = 700;
  const HEIGHT = 520;
  const FPS = 60;
  const FRAME_MS = 1000 / FPS;
  const BG_COLOR = "rgb(8, 5, 20)";
  const SHIP_SPEED = 5;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const touchFireBtn = document.getElementById("touchFireBtn");

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function randFloat(min, max) {
    return Math.random() * (max - min) + min;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function drawRoundedRect(ctx2d, x, y, w, h, r, fillStyle) {
    ctx2d.fillStyle = fillStyle;
    ctx2d.beginPath();
    if (typeof ctx2d.roundRect === "function") {
      ctx2d.roundRect(x, y, w, h, r);
    } else {
      ctx2d.rect(x, y, w, h);
    }
    ctx2d.fill();
  }

  class Ship {
    constructor(x, y) {
      this.x = x - 20;
      this.y = y - 20;
      this.width = 40;
      this.height = 40;
      this.trail = [];
    }

    get cx() {
      return this.x + this.width / 2;
    }

    get cy() {
      return this.y + this.height / 2;
    }

    move(keys, pointerTarget) {
      let dx = 0;
      let dy = 0;
      if (keys.has("ArrowLeft") || keys.has("KeyA")) dx = -SHIP_SPEED;
      if (keys.has("ArrowRight") || keys.has("KeyD")) dx = SHIP_SPEED;
      if (keys.has("ArrowUp") || keys.has("KeyW")) dy = -SHIP_SPEED;
      if (keys.has("ArrowDown") || keys.has("KeyS")) dy = SHIP_SPEED;

      if (pointerTarget) {
        const diffX = pointerTarget.x - this.cx;
        const diffY = pointerTarget.y - this.cy;
        if (Math.abs(diffX) > 2) {
          dx = clamp(diffX, -SHIP_SPEED, SHIP_SPEED);
        }
        if (Math.abs(diffY) > 2) {
          dy = clamp(diffY, -SHIP_SPEED, SHIP_SPEED);
        }
      }

      this.x = clamp(this.x + dx, 0, WIDTH - this.width);
      this.y = clamp(this.y + dy, 0, HEIGHT - this.height);

      this.trail.push([this.cx, this.cy]);
      if (this.trail.length > 10) {
        this.trail.shift();
      }
    }

    draw(ctx2d) {
      for (let i = 0; i < this.trail.length; i++) {
        const [tx, ty] = this.trail[i];
        const alpha = (20 + i * 20) / 255;
        const r = 3 + Math.floor(i / 2);
        ctx2d.fillStyle = `rgba(80, 160, 240, ${alpha.toFixed(3)})`;
        ctx2d.beginPath();
        ctx2d.arc(tx, ty, r, 0, Math.PI * 2);
        ctx2d.fill();
      }

      const cx = this.cx;
      const cy = this.cy;

      ctx2d.fillStyle = "rgb(80, 160, 240)";
      ctx2d.beginPath();
      ctx2d.moveTo(cx, cy - 18);
      ctx2d.lineTo(cx - 14, cy + 14);
      ctx2d.lineTo(cx, cy + 6);
      ctx2d.lineTo(cx + 14, cy + 14);
      ctx2d.closePath();
      ctx2d.fill();

      ctx2d.fillStyle = "rgb(255, 180, 60)";
      ctx2d.beginPath();
      ctx2d.arc(cx, cy + 12, 5, 0, Math.PI * 2);
      ctx2d.fill();
    }
  }

  class Laser {
    constructor(x, y) {
      this.x = x - 3;
      this.y = y - 16;
      this.width = 6;
      this.height = 18;
      this.speed = 9;
    }

    get cx() {
      return this.x + this.width / 2;
    }

    get cy() {
      return this.y + this.height / 2;
    }

    update() {
      this.y -= this.speed;
    }

    offScreen() {
      return this.y + this.height < 0;
    }

    draw(ctx2d) {
      drawRoundedRect(ctx2d, this.x, this.y, this.width, this.height, 3, "rgb(80, 255, 255)");
      drawRoundedRect(
        ctx2d,
        this.x + 1,
        this.y + 3,
        this.width - 2,
        this.height - 6,
        2,
        "rgb(220, 255, 255)"
      );
    }
  }

  class ShieldOrb {
    constructor() {
      this.x = randInt(24, WIDTH - 24);
      this.y = -18;
      this.radius = 11;
      this.speed = randFloat(1.2, 2.0);
      this.phase = randFloat(0, Math.PI * 2);
    }

    update() {
      this.y += this.speed;
      this.phase += 0.08;
      this.x += Math.sin(this.phase) * 0.8;
    }

    collides(ship) {
      const dx = this.x - ship.cx;
      const dy = this.y - ship.cy;
      return dx * dx + dy * dy < (this.radius + 17) ** 2;
    }

    offScreen() {
      return this.y > HEIGHT + this.radius;
    }

    draw(ctx2d) {
      ctx2d.strokeStyle = "rgb(35, 230, 255)";
      ctx2d.lineWidth = 2;
      ctx2d.beginPath();
      ctx2d.arc(this.x, this.y, this.radius + 4, 0, Math.PI * 2);
      ctx2d.stroke();

      ctx2d.fillStyle = "rgb(125, 255, 255)";
      ctx2d.beginPath();
      ctx2d.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx2d.fill();

      ctx2d.fillStyle = "rgb(235, 255, 255)";
      ctx2d.beginPath();
      ctx2d.arc(this.x, this.y, 4, 0, Math.PI * 2);
      ctx2d.fill();
    }
  }

  class Meteor {
    constructor(options = {}) {
      this.x = options.x !== undefined ? options.x : randInt(0, WIDTH);
      this.y = options.y !== undefined ? options.y : -30;
      this.radius = options.radius !== undefined ? Math.trunc(options.radius) : randInt(12, 28);

      if (options.vx === undefined || options.vy === undefined) {
        const angle = (randFloat(70, 110) * Math.PI) / 180;
        const speed = randFloat(2, 5);
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
      } else {
        this.vx = options.vx;
        this.vy = options.vy;
      }

      const r = randInt(160, 220);
      const g = randInt(80, 120);
      const b = randInt(40, 80);
      this.color = `rgb(${r}, ${g}, ${b})`;
      this.innerColor = `rgb(${Math.max(0, r - 40)}, ${Math.max(0, g - 40)}, ${Math.max(0, b - 40)})`;
      this.rot = 0;
      this.rotSpeed = randFloat(-3, 3);
    }

    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.rot = (((this.rot + this.rotSpeed) % 360) + 360) % 360;
    }

    offScreen() {
      return this.y > HEIGHT + 60 || this.x < -80 || this.x > 780;
    }

    collides(ship) {
      const dx = this.x - ship.cx;
      const dy = this.y - ship.cy;
      return Math.hypot(dx, dy) < this.radius + 16;
    }

    draw(ctx2d) {
      ctx2d.fillStyle = this.color;
      ctx2d.beginPath();
      for (let i = 0; i < 7; i++) {
        const angle = ((this.rot + i * (360 / 7)) * Math.PI) / 180;
        const radius = this.radius * (0.8 + 0.2 * (i % 2));
        const px = this.x + radius * Math.cos(angle);
        const py = this.y + radius * Math.sin(angle);
        if (i === 0) ctx2d.moveTo(px, py);
        else ctx2d.lineTo(px, py);
      }
      ctx2d.closePath();
      ctx2d.fill();

      const innerRadius = this.radius * 0.5;
      ctx2d.fillStyle = this.innerColor;
      ctx2d.beginPath();
      for (let i = 0; i < 7; i++) {
        const angle = ((this.rot + i * (360 / 7)) * Math.PI) / 180;
        const px = this.x + innerRadius * Math.cos(angle);
        const py = this.y + innerRadius * Math.sin(angle);
        if (i === 0) ctx2d.moveTo(px, py);
        else ctx2d.lineTo(px, py);
      }
      ctx2d.closePath();
      ctx2d.fill();
    }
  }

  class GameEngine {
    constructor() {
      this.stars = Array.from({ length: 80 }, () => [
        randInt(0, WIDTH),
        randInt(0, HEIGHT),
        randInt(1, 3),
      ]);
      this.keys = new Set();
      this.pointerTarget = null;
      this.reset();
    }

    reset() {
      this.ship = new Ship(Math.floor(WIDTH / 2), HEIGHT - 80);
      this.meteors = [];
      this.lasers = [];
      this.shieldOrbs = [];
      this.timer = 0;
      this.orbTimer = 0;
      this.spawnInterval = 60;
      this.score = 0;
      this.survivalStreak = 0;
      this.multiplier = 1;
      this.shieldCharges = 0;
      this.gameOver = false;
      this.started = false;
    }

    triggerPrimaryAction() {
      if (this.gameOver) {
        this.reset();
      } else if (!this.started) {
        this.started = true;
      } else {
        this.lasers.push(new Laser(this.ship.cx, this.ship.y));
      }
    }

    destroyMeteor(meteor) {
      if (meteor.radius >= 20) {
        const childRadius = Math.max(9, Math.floor(meteor.radius * 0.55));
        const spread = randFloat(1.0, 2.0);
        for (const direction of [-1, 1]) {
          this.meteors.push(
            new Meteor({
              x: meteor.x,
              y: meteor.y,
              radius: childRadius,
              vx: meteor.vx + direction * spread,
              vy: Math.max(1.5, meteor.vy + randFloat(-1.0, 1.0)),
            })
          );
        }
      }
    }

    update() {
      if (this.gameOver || !this.started) return;

      this.ship.move(this.keys, this.pointerTarget);

      this.score += this.multiplier;
      this.survivalStreak += 1;
      this.multiplier = 1 + Math.floor(this.survivalStreak / (FPS * 10));

      this.timer += 1;
      if (this.timer >= this.spawnInterval) {
        this.meteors.push(new Meteor());
        this.timer = 0;
        this.spawnInterval = Math.max(20, this.spawnInterval - 0.3);
      }

      this.orbTimer += 1;
      if (this.orbTimer >= FPS * 9) {
        this.shieldOrbs.push(new ShieldOrb());
        this.orbTimer = 0;
      }

      for (const laser of this.lasers) {
        laser.update();
      }
      this.lasers = this.lasers.filter((laser) => !laser.offScreen());

      const destroyed = [];
      for (const laser of this.lasers) {
        for (const meteor of this.meteors) {
          if (!destroyed.includes(meteor)) {
            const dx = meteor.x - laser.cx;
            const dy = meteor.y - laser.cy;
            if (dx * dx + dy * dy <= (meteor.radius + 4) ** 2) {
              destroyed.push(meteor);
              break;
            }
          }
        }
      }

      for (const meteor of destroyed) {
        const idx = this.meteors.indexOf(meteor);
        if (idx !== -1) {
          this.meteors.splice(idx, 1);
          this.destroyMeteor(meteor);
        }
      }

      if (destroyed.length > 0) {
        this.lasers = this.lasers.filter(
          (laser) =>
            !destroyed.some(
              (meteor) =>
                (meteor.x - laser.cx) ** 2 + (meteor.y - laser.cy) ** 2 <=
                (meteor.radius + 4) ** 2
            )
        );
      }

      for (const orb of this.shieldOrbs) {
        orb.update();
      }
      const collected = this.shieldOrbs.filter((orb) => orb.collides(this.ship));
      if (collected.length > 0) {
        this.shieldCharges += collected.length;
        this.shieldOrbs = this.shieldOrbs.filter((orb) => !collected.includes(orb));
      }
      this.shieldOrbs = this.shieldOrbs.filter((orb) => !orb.offScreen());

      for (const meteor of [...this.meteors]) {
        meteor.update();
        if (meteor.collides(this.ship)) {
          if (this.shieldCharges > 0) {
            this.shieldCharges -= 1;
            const idx = this.meteors.indexOf(meteor);
            if (idx !== -1) {
              this.meteors.splice(idx, 1);
            }
            this.destroyMeteor(meteor);
            this.survivalStreak = 0;
            this.multiplier = 1;
          } else {
            this.gameOver = true;
            break;
          }
        }
      }

      this.meteors = this.meteors.filter((meteor) => !meteor.offScreen());
    }

    draw() {
      ctx.fillStyle = BG_COLOR;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);

      ctx.fillStyle = "rgb(200, 200, 220)";
      for (const [sx, sy, sr] of this.stars) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const orb of this.shieldOrbs) {
        orb.draw(ctx);
      }
      for (const meteor of this.meteors) {
        meteor.draw(ctx);
      }
      for (const laser of this.lasers) {
        laser.draw(ctx);
      }
      this.ship.draw(ctx);

      if (this.shieldCharges > 0 && this.started && !this.gameOver) {
        ctx.strokeStyle = "rgb(70, 230, 255)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.ship.cx, this.ship.cy, 29, 0, Math.PI * 2);
        ctx.stroke();
      }

      const seconds = Math.floor(this.score / FPS);
      ctx.font = "bold 20px monospace";
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgb(200, 200, 240)";
      ctx.fillText(`Time: ${seconds}s  Score: ${this.score}  x${this.multiplier}`, 10, 10);

      ctx.fillStyle = "rgb(100, 235, 255)";
      ctx.fillText(`Shield: ${this.shieldCharges}`, 10, 36);

      if (!this.started) {
        ctx.textAlign = "center";
        ctx.fillStyle = "rgb(180, 180, 240)";
        ctx.fillText("Press SPACE to launch", WIDTH / 2, HEIGHT / 2);

        ctx.fillStyle = "rgb(150, 150, 190)";
        ctx.fillText("Move: WASD / Arrows", WIDTH / 2, HEIGHT / 2 + 32);
      }

      if (this.gameOver) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.647)";
        ctx.fillRect(0, 0, WIDTH, HEIGHT);

        ctx.textAlign = "center";
        ctx.font = "bold 46px monospace";
        ctx.fillStyle = "rgb(220, 80, 60)";
        ctx.fillText("DESTROYED!", WIDTH / 2, HEIGHT / 2 - 40);

        ctx.font = "bold 20px monospace";
        ctx.fillStyle = "rgb(220, 220, 230)";
        ctx.fillText(
          `Survived ${seconds}s | Score ${this.score} | SPACE to Restart`,
          WIDTH / 2,
          HEIGHT / 2 + 20
        );
      }
    }
  }

  const engine = new GameEngine();

  const MOVEMENT_KEYS = new Set([
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "KeyA",
    "KeyD",
    "KeyW",
    "KeyS",
  ]);

  window.addEventListener("keydown", (event) => {
    if (event.code === "Space" || MOVEMENT_KEYS.has(event.code)) {
      event.preventDefault();
    }
    if (event.code === "Space" && !event.repeat) {
      engine.triggerPrimaryAction();
      return;
    }
    engine.keys.add(event.code);
  });

  window.addEventListener("keyup", (event) => {
    engine.keys.delete(event.code);
  });

  window.addEventListener("blur", () => {
    engine.keys.clear();
    engine.pointerTarget = null;
  });

  function updatePointerTarget(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const scaleY = HEIGHT / rect.height;
    engine.pointerTarget = {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!engine.started || engine.gameOver) {
      engine.triggerPrimaryAction();
    }
    if (event.pointerType === "touch") {
      updatePointerTarget(event);
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" && event.buttons > 0) {
      updatePointerTarget(event);
    }
  });

  canvas.addEventListener("pointerup", () => {
    engine.pointerTarget = null;
  });

  canvas.addEventListener("pointercancel", () => {
    engine.pointerTarget = null;
  });

  if (touchFireBtn) {
    touchFireBtn.addEventListener("click", () => {
      engine.triggerPrimaryAction();
    });
  }

  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const delta = Math.min(now - lastTime, 100);
    lastTime = now;
    accumulator += delta;

    while (accumulator >= FRAME_MS) {
      engine.update();
      accumulator -= FRAME_MS;
    }

    engine.draw();
    requestAnimationFrame(frame);
  }

  engine.draw();
  requestAnimationFrame(frame);
})();
