import * as THREE from 'three';

interface FireworkBurst {
  points: THREE.Points;
  vel: Float32Array;
  age: number;
  life: number;
  color: THREE.Color;
}

/**
 * 3D Magic Effects Addon for 初雪八音盒:
 * 1. Window Flowing Aurora Curtain + 3D New Year / Christmas Fireworks outside the window
 * 2. Dark-Room Tabletop Starlight & Snowflake Planetarium Projection Mode
 * 3. Candle-Blow Wish Ceremony (rising wick smoke + 450 ascending golden wish fireflies)
 * 4. Snow Globe Vortex Shake Boost (for gesture shaking)
 */
export class SnowGlobeMagicEffects {
  public readonly group = new THREE.Group();

  // 1. Window Aurora & Fireworks
  private auroraMesh: THREE.Mesh;
  private auroraMat: THREE.ShaderMaterial;
  private fireworkLight: THREE.PointLight;
  private fireworks: FireworkBurst[] = [];
  private fireworkCooldown = 1.2;
  private auroraFireworksActive = false;

  // 2. Tabletop Starlight Projection
  private projectionMesh: THREE.Mesh;
  private projectionMat: THREE.MeshBasicMaterial;
  private starProjectionActive = false;
  private projectionAlpha = 0;

  // 3. Candle Wish Smoke & Golden Wish Fireflies
  private smokePoints: THREE.Points;
  private smokeMat: THREE.PointsMaterial;
  private smokeVel: Float32Array;
  private smokeLife: Float32Array;
  private wishFliesPoints: THREE.Points;
  private wishFliesMat: THREE.PointsMaterial;
  private wishFliesBase: Float32Array;
  private wishFliesPhase: Float32Array;
  private candleOutTimer = 0;
  private wishBurstTimer = 0;

  // Shared soft glow texture & disposables
  private glowTex: THREE.CanvasTexture;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    this.group.name = 'SnowGlobeMagicEffects';
    this.glowTex = this.createSoftGlowTex();
    this.disposables.push(this.glowTex);

    // -------------------------------------------------------------------------
    // 1. Flowing 3D Aurora Curtain outside the winter window (z = -5.6)
    // -------------------------------------------------------------------------
    const auroraGeo = new THREE.PlaneGeometry(18, 7.5, 48, 16);
    this.auroraMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uColA: { value: new THREE.Color(0.16, 0.88, 0.66) },
        uColB: { value: new THREE.Color(0.58, 0.26, 0.95) },
        uColC: { value: new THREE.Color(0.95, 0.36, 0.68) },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.z += sin(p.x * 0.42 + uTime * 0.65) * 0.65 + cos(p.x * 0.85 - uTime * 0.45) * 0.25;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColA;
        uniform vec3 uColB;
        uniform vec3 uColC;
        varying vec2 vUv;
        void main() {
          if (uOpacity < 0.005) discard;
          float wave1 = sin(vUv.x * 11.0 + uTime * 0.85) * 0.5 + 0.5;
          float wave2 = sin(vUv.x * 19.0 - uTime * 1.15 + 1.4) * 0.5 + 0.5;
          float curtains = pow(wave1 * 0.62 + wave2 * 0.38, 1.65);
          float vertFade = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          float edgeFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);

          vec3 col = mix(uColA, uColB, smoothstep(0.25, 0.78, vUv.y));
          col = mix(col, uColC, pow(wave2, 2.2) * 0.45);

          float a = curtains * vertFade * edgeFade * 0.55 * uOpacity;
          gl_FragColor = vec4(col * 1.25, a);
        }
      `,
    });
    this.auroraMesh = new THREE.Mesh(auroraGeo, this.auroraMat);
    this.auroraMesh.position.set(0, 3.2, -3.35);
    this.auroraMesh.renderOrder = 3;
    this.group.add(this.auroraMesh);
    this.disposables.push(auroraGeo, this.auroraMat);

    // Dynamic firework light casting colorful reflections onto glass dome & walnut desk
    this.fireworkLight = new THREE.PointLight(0xffd27d, 0, 14, 1.6);
    this.fireworkLight.position.set(0, 3.8, -3.5);
    this.group.add(this.fireworkLight);

    // -------------------------------------------------------------------------
    // 2. Dark-Room Tabletop Planetarium Starlight & Snowflake Projection
    // -------------------------------------------------------------------------
    const projTex = this.createStarProjectionTex();
    this.disposables.push(projTex);
    const projGeo = new THREE.PlaneGeometry(14.5, 14.5);
    this.projectionMat = new THREE.MeshBasicMaterial({
      map: projTex,
      color: 0xbfe6ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.projectionMesh = new THREE.Mesh(projGeo, this.projectionMat);
    this.projectionMesh.rotation.x = -Math.PI / 2;
    this.projectionMesh.position.set(0, 0.036, 0.2);
    this.projectionMesh.renderOrder = 2;
    this.group.add(this.projectionMesh);
    this.disposables.push(projGeo, this.projectionMat);

    // -------------------------------------------------------------------------
    // 3. Candle-Blow Rising Wick Smoke (positioned right over candle wick at -2.78, 1.44, -0.32)
    // -------------------------------------------------------------------------
    const SMOKE_N = 64;
    const smokePos = new Float32Array(SMOKE_N * 3);
    this.smokeVel = new Float32Array(SMOKE_N * 3);
    this.smokeLife = new Float32Array(SMOKE_N);
    for (let i = 0; i < SMOKE_N; i++) {
      this.smokeLife[i] = 0;
      smokePos[i * 3] = -2.78;
      smokePos[i * 3 + 1] = -20; // hidden when inactive
      smokePos[i * 3 + 2] = -0.32;
    }
    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
    this.smokeMat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: 0xd9d2c9,
      size: 0.26,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.smokePoints = new THREE.Points(smokeGeo, this.smokeMat);
    this.smokePoints.frustumCulled = false;
    this.smokePoints.renderOrder = 12;
    this.group.add(this.smokePoints);
    this.disposables.push(smokeGeo, this.smokeMat);

    // -------------------------------------------------------------------------
    // 4. 420 Ascending Golden Wish Fireflies (triggered on Blow-Candle Wish!)
    // -------------------------------------------------------------------------
    const WISH_N = 420;
    const wishPos = new Float32Array(WISH_N * 3);
    this.wishFliesBase = new Float32Array(WISH_N * 3);
    this.wishFliesPhase = new Float32Array(WISH_N);
    for (let i = 0; i < WISH_N; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.25 + Math.pow(Math.random(), 0.7) * 3.1;
      const y = 0.1 + Math.random() * 3.4;
      this.wishFliesBase[i * 3] = Math.cos(ang) * rad;
      this.wishFliesBase[i * 3 + 1] = y;
      this.wishFliesBase[i * 3 + 2] = Math.sin(ang) * rad;
      wishPos[i * 3] = this.wishFliesBase[i * 3];
      wishPos[i * 3 + 1] = y;
      wishPos[i * 3 + 2] = this.wishFliesBase[i * 3 + 2];
      this.wishFliesPhase[i] = Math.random() * Math.PI * 2;
    }
    const wishGeo = new THREE.BufferGeometry();
    wishGeo.setAttribute('position', new THREE.BufferAttribute(wishPos, 3));
    this.wishFliesMat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: 0xffd978,
      size: 0.13,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.wishFliesPoints = new THREE.Points(wishGeo, this.wishFliesMat);
    this.wishFliesPoints.frustumCulled = false;
    this.wishFliesPoints.renderOrder = 12;
    this.group.add(this.wishFliesPoints);
    this.disposables.push(wishGeo, this.wishFliesMat);
  }

  private createSoftGlowTex(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  private createStarProjectionTex(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 1024, 1024);

    // Subtle radial planetarium dome falloff
    const cx = 512, cy = 512;
    for (let i = 0; i < 160; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 125 + Math.random() * 355;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const r = 1.5 + Math.random() * 4.5;
      const isSnowflake = i % 5 === 0;
      const fade = Math.max(0, 1 - dist / 490);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.random() * Math.PI);
      if (isSnowflake) {
        // 6-branch delicate projected snowflake caustics
        ctx.strokeStyle = `rgba(210, 238, 255, ${0.42 * fade})`;
        ctx.lineWidth = 1.6;
        const arm = 8 + Math.random() * 14;
        for (let b = 0; b < 6; b++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(arm, 0);
          ctx.moveTo(arm * 0.55, 0);
          ctx.lineTo(arm * 0.78, arm * 0.25);
          ctx.moveTo(arm * 0.55, 0);
          ctx.lineTo(arm * 0.78, -arm * 0.25);
          ctx.stroke();
        }
      } else {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3.2);
        const warm = i % 3 === 0;
        g.addColorStop(0, warm ? `rgba(255, 224, 155, ${0.75 * fade})` : `rgba(190, 234, 255, ${0.75 * fade})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Subtle concentric constellation rings
    ctx.strokeStyle = 'rgba(170, 218, 255, 0.12)';
    ctx.lineWidth = 1.5;
    for (const rad of [210, 310, 410]) {
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public setAuroraFireworks(enabled: boolean) {
    this.auroraFireworksActive = enabled;
    if (enabled) {
      this.launchFirework();
      this.fireworkCooldown = 1.5;
    }
  }

  public setAuroraColors(primaryHex: string, accentHex: string) {
    const p = new THREE.Color(primaryHex);
    const a = new THREE.Color(accentHex);
    const mid = p.clone().lerp(a, 0.52);
    this.auroraMat.uniforms.uColA.value.copy(p);
    this.auroraMat.uniforms.uColB.value.copy(mid);
    this.auroraMat.uniforms.uColC.value.copy(a);
  }

  public resetAuroraColors() {
    this.auroraMat.uniforms.uColA.value.setRGB(0.16, 0.88, 0.66);
    this.auroraMat.uniforms.uColB.value.setRGB(0.58, 0.26, 0.95);
    this.auroraMat.uniforms.uColC.value.setRGB(0.95, 0.36, 0.68);
  }

  public setStarProjection(enabled: boolean) {
    this.starProjectionActive = enabled;
  }

  /** Blows out the candle, emits rising smoke, and unleashes ascending golden wish fireflies! */
  public triggerCandleWish() {
    this.candleOutTimer = 5.5;
    this.wishBurstTimer = 7.0;
    // Reset smoke particles at wick
    const pos = this.smokePoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.smokeLife.length; i++) {
      this.smokeLife[i] = Math.random() * 1.8;
      pos.setXYZ(i, -2.78 + (Math.random() - 0.5) * 0.04, 1.44 + Math.random() * 0.15, -0.32 + (Math.random() - 0.5) * 0.04);
      this.smokeVel[i * 3] = (Math.random() - 0.5) * 0.08;
      this.smokeVel[i * 3 + 1] = 0.24 + Math.random() * 0.18;
      this.smokeVel[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
    }
    pos.needsUpdate = true;
  }

  public isCandleBlownOut(): boolean {
    return this.candleOutTimer > 0.2;
  }

  public launchFirework() {
    const N = 140;
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const originX = (Math.random() - 0.5) * 6.4;
    const originY = 2.4 + Math.random() * 1.9;
    const originZ = -2.85 - Math.random() * 0.65;

    const palette = [0xffd875, 0xff7ec4, 0x70e8ff, 0xff9b54];
    const col = new THREE.Color(palette[Math.floor(Math.random() * palette.length)]);

    for (let i = 0; i < N; i++) {
      pos[i * 3] = originX;
      pos[i * 3 + 1] = originY;
      pos[i * 3 + 2] = originZ;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spd = 1.4 + Math.random() * 2.1;
      vel[i * 3] = Math.sin(ph) * Math.cos(th) * spd;
      vel[i * 3 + 1] = Math.cos(ph) * spd;
      vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * spd * 0.45;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: col,
      size: 0.22,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 2;
    this.group.add(pts);

    this.fireworks.push({ points: pts, vel, age: 0, life: 2.2, color: col });
    this.fireworkLight.color.copy(col);
    this.fireworkLight.position.set(originX * 0.5, originY, -2.8);
    this.fireworkLight.intensity = 2.6;
  }

  /** Launches a romantic 3D pink-gold parametric Heart-Shaped Firework outside the window! */
  public launchHeartFirework() {
    const N = 160;
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const originX = (Math.random() - 0.5) * 2.2;
    const originY = 3.15 + Math.random() * 0.5;
    const originZ = -2.95;
    const col = new THREE.Color(0xff6eb4);

    for (let i = 0; i < N; i++) {
      pos[i * 3] = originX;
      pos[i * 3 + 1] = originY;
      pos[i * 3 + 2] = originZ;
      const t = (i / N) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const jitter = 0.92 + Math.random() * 0.16;
      vel[i * 3] = (hx / 16) * 2.15 * jitter;
      vel[i * 3 + 1] = (hy / 16) * 2.15 * jitter + 0.35;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      map: this.glowTex,
      color: col,
      size: 0.25,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 3;
    this.group.add(pts);

    this.fireworks.push({ points: pts, vel, age: 0, life: 2.5, color: col });
    this.fireworkLight.color.copy(col);
    this.fireworkLight.position.set(originX * 0.5, originY, -2.6);
    this.fireworkLight.intensity = 3.2;
  }

  public update(dt: number, elapsed: number) {
    // 1. Aurora curtain fade & wave
    const targetAurora = this.auroraFireworksActive ? 1.0 : 0.0;
    const curA = this.auroraMat.uniforms.uOpacity.value as number;
    this.auroraMat.uniforms.uOpacity.value = curA + (targetAurora - curA) * Math.min(1, dt * 2.5);
    this.auroraMat.uniforms.uTime.value = elapsed;

    // Auto-launch periodic fireworks when active
    if (this.auroraFireworksActive) {
      this.fireworkCooldown -= dt;
      if (this.fireworkCooldown <= 0) {
        this.launchFirework();
        this.fireworkCooldown = 1.6 + Math.random() * 1.4;
      }
    }

    // Update active firework bursts
    this.fireworkLight.intensity *= Math.exp(-3.2 * dt);
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      fw.age += dt;
      if (fw.age >= fw.life) {
        this.group.remove(fw.points);
        fw.points.geometry.dispose();
        (fw.points.material as THREE.Material).dispose();
        this.fireworks.splice(i, 1);
        continue;
      }
      const pos = fw.points.geometry.attributes.position as THREE.BufferAttribute;
      const drag = Math.exp(-1.55 * dt);
      for (let k = 0; k < pos.count; k++) {
        fw.vel[k * 3] *= drag;
        fw.vel[k * 3 + 1] = fw.vel[k * 3 + 1] * drag - 1.15 * dt;
        fw.vel[k * 3 + 2] *= drag;
        pos.setXYZ(
          k,
          pos.getX(k) + fw.vel[k * 3] * dt,
          pos.getY(k) + fw.vel[k * 3 + 1] * dt,
          pos.getZ(k) + fw.vel[k * 3 + 2] * dt
        );
      }
      pos.needsUpdate = true;
      const mat = fw.points.material as THREE.PointsMaterial;
      mat.opacity = Math.max(0, 1.0 - Math.pow(fw.age / fw.life, 1.4));
    }

    // 2. Tabletop Starlight & Snowflake Projection
    const targetProj = this.starProjectionActive ? 0.72 : 0.0;
    this.projectionAlpha += (targetProj - this.projectionAlpha) * Math.min(1, dt * 2.8);
    this.projectionMat.opacity = this.projectionAlpha;
    if (this.projectionAlpha > 0.005) {
      this.projectionMesh.rotation.z = elapsed * 0.085;
    }

    // 3. Candle Wish Smoke
    if (this.candleOutTimer > 0) {
      this.candleOutTimer = Math.max(0, this.candleOutTimer - dt);
      const smokeFade = Math.min(1, this.candleOutTimer / 1.5);
      this.smokeMat.opacity = smokeFade * 0.42;
      const pos = this.smokePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.smokeLife.length; i++) {
        this.smokeLife[i] -= dt;
        if (this.smokeLife[i] <= 0 && this.candleOutTimer > 1.2) {
          this.smokeLife[i] = 1.4 + Math.random() * 0.8;
          pos.setXYZ(i, -2.78 + (Math.random() - 0.5) * 0.03, 1.44, -0.32 + (Math.random() - 0.5) * 0.03);
        } else {
          const curlX = Math.sin(elapsed * 2.6 + i * 0.4) * 0.06;
          pos.setXYZ(
            i,
            pos.getX(i) + (this.smokeVel[i * 3] + curlX) * dt,
            pos.getY(i) + this.smokeVel[i * 3 + 1] * dt,
            pos.getZ(i) + this.smokeVel[i * 3 + 2] * dt
          );
        }
      }
      pos.needsUpdate = true;
    } else {
      this.smokeMat.opacity = 0;
    }

    // 4. Ascending Golden Wish Fireflies
    if (this.wishBurstTimer > 0) {
      this.wishBurstTimer = Math.max(0, this.wishBurstTimer - dt);
      const fadeIn = Math.min(1, (7.0 - this.wishBurstTimer) / 0.8);
      const fadeOut = Math.min(1, this.wishBurstTimer / 1.8);
      this.wishFliesMat.opacity = fadeIn * fadeOut * 0.92;
      const pos = this.wishFliesPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const ph = this.wishFliesPhase[i];
        const bx = this.wishFliesBase[i * 3];
        const by = this.wishFliesBase[i * 3 + 1];
        const bz = this.wishFliesBase[i * 3 + 2];
        const lift = ((elapsed * 0.55 + ph) % 3.8);
        const swirl = elapsed * 0.45 + ph;
        pos.setXYZ(
          i,
          bx * Math.cos(swirl * 0.15) - bz * Math.sin(swirl * 0.15) + Math.sin(elapsed * 2.1 + ph) * 0.12,
          (by + lift) % 4.2,
          bx * Math.sin(swirl * 0.15) + bz * Math.cos(swirl * 0.15) + Math.cos(elapsed * 1.9 + ph) * 0.12
        );
      }
      pos.needsUpdate = true;
    } else {
      this.wishFliesMat.opacity = 0;
    }
  }

  public dispose() {
    for (const fw of this.fireworks) {
      fw.points.geometry.dispose();
      (fw.points.material as THREE.Material).dispose();
    }
    this.fireworks = [];
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}
