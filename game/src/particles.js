// Tiny particle system: lantern sparks, pickup bursts, exit confetti and
// the dust a patroller kicks up when it spots you.
export class ParticleField {
  constructor() {
    this.particles = [];
  }

  burst(x, y, count, color, speed = 2.4, life = 0.7, size = 0.09) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 0.6,
        life: life * (0.5 + Math.random() * 0.8),
        age: 0, color, size: size * (0.6 + Math.random()),
      });
    }
  }

  lanternSpark(x, y) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 0.3,
      y: y - 0.15,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -0.55 - Math.random() * 0.4,
      life: 0.9, age: 0, color: "#ffc94d", size: 0.045,
    });
  }

  update(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 1.6 * dt; // gentle gravity, sparks settle
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
  }

  draw(ctx, cell, cameraX, cameraY) {
    for (const p of this.particles) {
      const fade = 1 - p.age / p.life;
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc((p.x - cameraX) * cell, (p.y - cameraY) * cell, Math.max(1, p.size * cell), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
