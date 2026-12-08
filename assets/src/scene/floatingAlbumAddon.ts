import * as THREE from 'three';

export interface AlbumPhotoItem {
  url: string;
  date: string;
  caption: string;
}

export const DEFAULT_ALBUM_PHOTOS: AlbumPhotoItem[] = [
  { url: '/demo-photos/photo_01.jpg', date: '2026.12.24', caption: '初雪平安夜' },
  { url: '/demo-photos/photo_02.jpg', date: '2026.12.20', caption: '极光下的约定' },
  { url: '/demo-photos/photo_03.jpg', date: '2026.02.14', caption: '暖灯咖啡馆' },
  { url: '/demo-photos/photo_04.jpg', date: '2026.07.04', caption: '夏夜烟火' },
  { url: '/demo-photos/photo_05.jpg', date: '2026.04.08', caption: '樱花季牵手' },
  { url: '/demo-photos/photo_06.jpg', date: '2026.10.09', caption: '秋日银杏街' },
];

interface CardSlot {
  pivot: THREE.Group;
  card: THREE.Group;
  frontMat: THREE.MeshBasicMaterial;
  rimMat: THREE.MeshStandardMaterial;
  texture: THREE.CanvasTexture;
  baseAngle: number;
  bobPhase: number;
  scaleCurrent: number;
  radiusOffsetCurrent: number;
}

function drawPolaroidCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement | null,
  date: string,
  caption: string
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Warm archival cream Polaroid paper
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, '#fcf8f0');
  bgGrad.addColorStop(1, '#efe4d0');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle gold hairline border
  ctx.strokeStyle = 'rgba(200, 155, 84, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Photo window area
  const padX = 28;
  const padTop = 30;
  const photoW = w - padX * 2;
  const photoH = Math.round(photoW * 0.96);

  ctx.save();
  ctx.beginPath();
  ctx.rect(padX, padTop, photoW, photoH);
  ctx.clip();

  if (img && img.naturalWidth > 0) {
    // Center-cover crop
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = photoW / photoH;
    let drawW = photoW;
    let drawH = photoH;
    let offsetX = padX;
    let offsetY = padTop;
    if (imgRatio > boxRatio) {
      drawH = photoH;
      drawW = photoH * imgRatio;
      offsetX = padX - (drawW - photoW) * 0.5;
    } else {
      drawW = photoW;
      drawH = photoW / imgRatio;
      offsetY = padTop - (drawH - photoH) * 0.5;
    }
    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

    // Gentle film vignette
    const vig = ctx.createRadialGradient(
      padX + photoW * 0.5,
      padTop + photoH * 0.5,
      photoW * 0.3,
      padX + photoW * 0.5,
      padTop + photoH * 0.5,
      photoW * 0.78
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(18,12,8,0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(padX, padTop, photoW, photoH);
  } else {
    ctx.fillStyle = '#1d2436';
    ctx.fillRect(padX, padTop, photoW, photoH);
  }
  ctx.restore();

  // Inner photo frame shadow line
  ctx.strokeStyle = 'rgba(42, 30, 18, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX, padTop, photoW, photoH);

  // Bottom handwritten caption & date
  ctx.fillStyle = '#33251a';
  ctx.font = '600 28px "PingFang SC", "Microsoft YaHei", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(caption, w * 0.5, padTop + photoH + 48);

  ctx.fillStyle = '#8b6d4b';
  ctx.font = '500 19px "Georgia", serif';
  ctx.fillText(date, w * 0.5, padTop + photoH + 86);
}

/**
 * 3D Floating Orbital Polaroid Album around the Snow Globe.
 * Pre-loaded with curated romantic AI demo photos, and replaceable with user uploads.
 */
export class SnowGlobeFloatingAlbum {
  public readonly group = new THREE.Group();
  private slots: CardSlot[] = [];
  private items: AlbumPhotoItem[] = DEFAULT_ALBUM_PHOTOS.map((x) => ({ ...x }));
  private orbitAngle = 0;
  private focusIndex = -1;
  private visibleFlag = true;
  private orbitRadius = 2.66;
  private baseY = 2.48;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor() {
    this.group.name = 'SnowGlobeFloatingAlbum';

    const cardGeo = new THREE.BoxGeometry(0.66, 0.82, 0.018);
    const frontGeo = new THREE.PlaneGeometry(0.64, 0.80);
    const rimMatBase = new THREE.MeshStandardMaterial({
      color: 0xd9b372,
      metalness: 0.72,
      roughness: 0.28,
      emissive: 0x3a260c,
      emissiveIntensity: 0.25,
    });
    const backMat = new THREE.MeshStandardMaterial({
      color: 0xe6dac4,
      roughness: 0.82,
      metalness: 0.05,
    });
    this.disposables.push(cardGeo, frontGeo, rimMatBase, backMat);

    const count = this.items.length;
    for (let i = 0; i < count; i++) {
      const item = this.items[i];
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 640;
      drawPolaroidCanvas(canvas, null, item.date, item.caption);

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;

      const frontMat = new THREE.MeshBasicMaterial({
        map: texture,
        toneMapped: false,
      });
      // Slight subtle dim so it harmonizes with Kodak Vision3 HDR lighting without blowing out
      frontMat.color.setRGB(0.86, 0.84, 0.82);

      const rimMat = rimMatBase.clone();
      this.disposables.push(texture, frontMat, rimMat);

      const pivot = new THREE.Group();
      const card = new THREE.Group();

      const body = new THREE.Mesh(cardGeo, [
        rimMat,
        rimMat,
        rimMat,
        rimMat,
        backMat,
        backMat,
      ]);
      card.add(body);

      const frontMesh = new THREE.Mesh(frontGeo, frontMat);
      frontMesh.position.z = 0.0102;
      card.add(frontMesh);

      // Back photo mirrored slightly dimmed so it looks great from any 360° angle
      const backMesh = new THREE.Mesh(frontGeo, frontMat);
      backMesh.position.z = -0.0102;
      backMesh.rotation.y = Math.PI;
      card.add(backMesh);

      pivot.add(card);
      this.group.add(pivot);

      const baseAngle = (i / count) * Math.PI * 2 + 0.35;
      this.slots.push({
        pivot,
        card,
        frontMat,
        rimMat,
        texture,
        baseAngle,
        bobPhase: i * 1.15,
        scaleCurrent: 1,
        radiusOffsetCurrent: 0,
      });

      this.loadImageIntoSlot(i, item.url);
    }
  }

  private loadImageIntoSlot(index: number, url: string) {
    const slot = this.slots[index];
    const item = this.items[index];
    if (!slot || !item) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = slot.texture.image as HTMLCanvasElement;
      drawPolaroidCanvas(canvas, img, item.date, item.caption);
      slot.texture.needsUpdate = true;
    };
    img.src = url;
  }

  /** Replace demo photos with user-uploaded data URLs (1 to 6 photos; cycles if fewer than 6). */
  public setCustomPhotos(urls: string[]) {
    if (!urls.length) {
      this.items = DEFAULT_ALBUM_PHOTOS.map((x) => ({ ...x }));
    } else {
      this.items = this.items.map((item, idx) => ({
        ...item,
        url: urls[idx % urls.length],
        caption: idx < urls.length ? `我们的瞬间 #${idx + 1}` : item.caption,
      }));
    }
    for (let i = 0; i < this.slots.length; i++) {
      this.loadImageIntoSlot(i, this.items[i].url);
    }
  }

  public setVisible(visible: boolean) {
    this.visibleFlag = visible;
    this.group.visible = visible;
  }

  public isVisible(): boolean {
    return this.visibleFlag;
  }

  public setFocusIndex(index: number) {
    this.focusIndex = index;
  }

  /** Returns the current world position of a slot so Cinema Camera can glide smoothly to it. */
  public getSlotWorldPosition(index: number, out = new THREE.Vector3()): THREE.Vector3 {
    const slot = this.slots[((index % this.slots.length) + this.slots.length) % this.slots.length];
    slot.card.getWorldPosition(out);
    return out;
  }

  public update(dt: number, elapsedSec: number, cinemaMode: boolean) {
    if (!this.visibleFlag) return;

    // Gentle orbital drift (slows down smoothly when a specific photo is focused in Cinema Mode)
    const speed = cinemaMode ? (this.focusIndex >= 0 ? 0.055 : 0.14) : 0.12;
    this.orbitAngle += dt * speed;

    const damp = 1 - Math.exp(-5.0 * dt);
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      const isFocused = this.focusIndex === i;

      const targetScale = isFocused ? 1.24 : this.focusIndex >= 0 ? 0.90 : 1.0;
      const targetRadOffset = isFocused ? 0.24 : 0.0;
      slot.scaleCurrent += (targetScale - slot.scaleCurrent) * damp;
      slot.radiusOffsetCurrent += (targetRadOffset - slot.radiusOffsetCurrent) * damp;

      const angle = slot.baseAngle + this.orbitAngle;
      const r = this.orbitRadius + slot.radiusOffsetCurrent;
      const bobY = Math.sin(elapsedSec * 1.15 + slot.bobPhase) * 0.11;
      const y = this.baseY + (i % 2 === 0 ? 0.14 : -0.14) + bobY;

      slot.pivot.position.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
      // Face outward gracefully with a slight upward tilt
      slot.pivot.rotation.set(0, angle, 0);
      slot.card.rotation.x = -0.08 + Math.sin(elapsedSec * 0.8 + slot.bobPhase) * 0.03;
      slot.card.rotation.z = Math.cos(elapsedSec * 0.7 + slot.bobPhase) * 0.035;
      slot.card.scale.setScalar(slot.scaleCurrent);

      // Subtle warm glow boost when focused
      const brightness = isFocused ? 0.98 : 0.82;
      slot.frontMat.color.setRGB(brightness, brightness * 0.98, brightness * 0.95);
      slot.rimMat.emissiveIntensity = isFocused ? 0.85 : 0.22;
    }
  }

  public dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
  }
}
