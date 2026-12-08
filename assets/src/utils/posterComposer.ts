import { computeCoverCrop } from './backdropStorage';
import { calculateDaysTogether, type CoupleKeepsake } from './keepsake';

export type PosterFormat = 'postcard' | 'wallpaper';
export type PosterTheme = 'aurora_night' | 'parchment_card';

export interface PosterOptions {
  format: PosterFormat;
  theme: PosterTheme;
  keepsake: CoupleKeepsake;
  quoteText: string;
  showQuote: boolean;
  dateStamp?: string;
}

export function getPosterDimensions(format: PosterFormat): { width: number; height: number } {
  if (format === 'wallpaper') {
    return { width: 1080, height: 1920 };
  }
  return { width: 1200, height: 1600 };
}

/**
 * Character-aware line wrapper suited for mixed Chinese & Latin typography on 2D canvases.
 */
export function wrapTextByMaxChars(text: string, maxUnitsPerLine: number, maxLines = 3): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const lines: string[] = [];
  let current = '';
  let units = 0;

  for (const ch of cleaned) {
    const chUnits = /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 1.0 : 0.56;
    if (units + chUnits > maxUnitsPerLine && current.length > 0) {
      lines.push(current.trim());
      if (lines.length >= maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.length > 2 ? `${last.slice(0, -1)}…` : `${last}…`;
        return lines;
      }
      current = ch === ' ' ? '' : ch;
      units = ch === ' ' ? 0 : chUnits;
    } else {
      current += ch;
      units += chUnits;
    }
  }
  if (current.trim()) {
    lines.push(current.trim());
  }
  return lines.slice(0, maxLines);
}

export function buildPosterFilename(
  keepsake: Pick<CoupleKeepsake, 'partnerA' | 'partnerB'>,
  format: PosterFormat
): string {
  const safeA = keepsake.partnerA.trim().replace(/[\\/:*?"<>|]/g, '') || '林屿';
  const safeB = keepsake.partnerB.trim().replace(/[\\/:*?"<>|]/g, '') || '苏晚';
  const suffix = format === 'wallpaper' ? '手机壁纸' : '圣诞明信片';
  return `初雪八音盒-${safeA}与${safeB}-${suffix}.png`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('画面图像读取失败'));
    img.src = src;
  });
}

/**
 * Composes an archival-quality Christmas keepsake postcard (3:4) or phone wallpaper (9:16)
 * from a live snapshot of the 3D snow globe scene.
 */
export async function composeKeepsakePoster(
  snapshotDataUrl: string,
  options: PosterOptions
): Promise<string> {
  const img = await loadImage(snapshotDataUrl);
  const { width, height } = getPosterDimensions(options.format);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('海报画布初始化失败');
  }

  const isAurora = options.theme === 'aurora_night';
  const daysTogether = calculateDaysTogether(options.keepsake.anniversaryDate);
  const coupleLabel = `${options.keepsake.partnerA}  ♥  ${options.keepsake.partnerB}`;
  const daysLabel = daysTogether
    ? `相伴第 ${daysTogether} 天 · ${options.keepsake.anniversaryDate.replace(/-/g, '.')}`
    : options.keepsake.anniversaryDate.replace(/-/g, '.');

  if (options.format === 'wallpaper') {
    // 9:16 Phone Lock-Screen Wallpaper: full-bleed atmospheric framing with snow globe centered cleanly below the clock
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (isAurora) {
      bgGrad.addColorStop(0, '#040a10');
      bgGrad.addColorStop(0.32, '#071419');
      bgGrad.addColorStop(0.72, '#0b0e12');
      bgGrad.addColorStop(1, '#090707');
    } else {
      bgGrad.addColorStop(0, '#efe5d3');
      bgGrad.addColorStop(0.5, '#f5ecdd');
      bgGrad.addColorStop(1, '#e6d7be');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Draw full-bleed or softly framed 3D snow globe photo in the golden center window (y: 340..1500)
    if (isAurora) {
      const photoY = 320;
      const photoH = 1140;
      const crop = computeCoverCrop(img.naturalWidth || img.width, img.naturalHeight || img.height, width, photoH);
      ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, 0, photoY, width, photoH);

      // Smooth top & bottom cinema gradient fades into the dark aurora lockscreen margins
      const topFade = ctx.createLinearGradient(0, photoY, 0, photoY + 240);
      topFade.addColorStop(0, '#071419');
      topFade.addColorStop(1, 'rgba(7,20,25,0)');
      ctx.fillStyle = topFade;
      ctx.fillRect(0, photoY, width, 240);

      const botFade = ctx.createLinearGradient(0, photoY + photoH - 280, 0, photoY + photoH);
      botFade.addColorStop(0, 'rgba(9,7,7,0)');
      botFade.addColorStop(1, '#090707');
      ctx.fillStyle = botFade;
      ctx.fillRect(0, photoY + photoH - 280, width, 280);
    } else {
      // Parchment lock-screen card framing
      const frameX = 64;
      const frameY = 360;
      const frameW = width - 128;
      const frameH = 1040;

      ctx.save();
      ctx.shadowColor = 'rgba(26, 16, 10, 0.22)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 14;
      drawRoundedRectPath(ctx, frameX, frameY, frameW, frameH, 22);
      ctx.fillStyle = '#120d0b';
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawRoundedRectPath(ctx, frameX, frameY, frameW, frameH, 22);
      ctx.clip();
      const crop = computeCoverCrop(img.naturalWidth || img.width, img.naturalHeight || img.height, frameW, frameH);
      ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, frameX, frameY, frameW, frameH);
      ctx.restore();

      drawRoundedRectPath(ctx, frameX, frameY, frameW, frameH, 22);
      ctx.strokeStyle = 'rgba(155, 112, 46, 0.52)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Subtle editorial header above lockscreen snow globe
    ctx.textAlign = 'center';
    ctx.fillStyle = isAurora ? 'rgba(220, 190, 132, 0.78)' : '#8d6230';
    ctx.font = '500 22px "Noto Serif SC", Georgia, serif';
    ctx.fillText('FIRST SNOW MUSIC BOX · AURORA EVE', width / 2, 232);

    ctx.fillStyle = isAurora ? '#f5ead8' : '#2a1c14';
    ctx.font = '600 48px "Noto Serif SC", Georgia, serif';
    ctx.fillText('初雪八音盒', width / 2, 294);

    // Bottom keepsake colophon
    const footerBaseY = 1525;
    ctx.strokeStyle = isAurora ? 'rgba(206, 162, 92, 0.42)' : 'rgba(141, 98, 48, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width * 0.34, footerBaseY - 40);
    ctx.lineTo(width * 0.66, footerBaseY - 40);
    ctx.stroke();

    ctx.fillStyle = isAurora ? '#f3e5cb' : '#2c1c13';
    ctx.font = '600 40px "Noto Serif SC", Georgia, serif';
    ctx.fillText(coupleLabel, width / 2, footerBaseY + 18);

    ctx.fillStyle = isAurora ? '#b7a994' : '#73573d';
    ctx.font = '500 24px "Noto Serif SC", Georgia, serif';
    ctx.fillText(daysLabel, width / 2, footerBaseY + 64);

    if (options.showQuote && options.quoteText.trim()) {
      const lines = wrapTextByMaxChars(options.quoteText, 24, 3);
      ctx.fillStyle = isAurora ? 'rgba(232, 222, 206, 0.84)' : '#4e3828';
      ctx.font = '400 26px "Noto Serif SC", Georgia, serif';
      lines.forEach((line, idx) => {
        ctx.fillText(line, width / 2, footerBaseY + 132 + idx * 42);
      });
    }

    ctx.fillStyle = isAurora ? 'rgba(200, 155, 84, 0.55)' : 'rgba(122, 86, 46, 0.62)';
    ctx.font = '500 20px Georgia, serif';
    ctx.fillText(
      (options.keepsake.plaqueMotto || 'Winter With You').toUpperCase(),
      width / 2,
      height - 96
    );

    return canvas.toDataURL('image/png');
  }

  // 3:4 Editorial Christmas Keepsake Postcard (1200 x 1600)
  if (isAurora) {
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#061116');
    bgGrad.addColorStop(0.45, '#0b1318');
    bgGrad.addColorStop(1, '#120d0b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#f4ecde');
    bgGrad.addColorStop(1, '#e8dac2');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle cotton paper tooth speckling
    ctx.fillStyle = 'rgba(110, 82, 52, 0.032)';
    for (let i = 0; i < 420; i++) {
      const px = (i * 97) % width;
      const py = (i * 193) % height;
      ctx.fillRect(px, py, 2, 2);
    }
  }

  // Outer museum gold hairline frame
  const margin = 44;
  ctx.strokeStyle = isAurora ? 'rgba(206, 162, 92, 0.38)' : 'rgba(148, 102, 46, 0.36)';
  ctx.lineWidth = 2;
  ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

  ctx.strokeStyle = isAurora ? 'rgba(206, 162, 92, 0.16)' : 'rgba(148, 102, 46, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(margin + 12, margin + 12, width - (margin + 12) * 2, height - (margin + 12) * 2);

  // Top editorial lockup
  ctx.textAlign = 'center';
  ctx.fillStyle = isAurora ? '#c89b54' : '#8d5d2b';
  ctx.font = '500 20px Georgia, serif';
  ctx.fillText('CHRISTMAS KEEPSAKE · AURORA EVE EDITION', width / 2, 114);

  ctx.fillStyle = isAurora ? '#f7eedf' : '#281a12';
  ctx.font = '600 50px "Noto Serif SC", Georgia, serif';
  ctx.fillText('初雪八音盒', width / 2, 174);

  // Framed 3D Snow Globe Hero Window
  const photoX = 86;
  const photoY = 216;
  const photoW = width - 172;
  const photoH = 870;

  ctx.save();
  ctx.shadowColor = isAurora ? 'rgba(0, 0, 0, 0.55)' : 'rgba(32, 18, 8, 0.22)';
  ctx.shadowBlur = 36;
  ctx.shadowOffsetY = 14;
  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 16);
  ctx.fillStyle = '#070a0d';
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 16);
  ctx.clip();
  const crop = computeCoverCrop(img.naturalWidth || img.width, img.naturalHeight || img.height, photoW, photoH);
  ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, photoX, photoY, photoW, photoH);

  // Soft interior gallery vignette on the photo edges
  const innerVig = ctx.createRadialGradient(
    photoX + photoW * 0.5,
    photoY + photoH * 0.48,
    photoW * 0.24,
    photoX + photoW * 0.5,
    photoY + photoH * 0.5,
    photoW * 0.68
  );
  innerVig.addColorStop(0, 'rgba(0,0,0,0)');
  innerVig.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = innerVig;
  ctx.fillRect(photoX, photoY, photoW, photoH);
  ctx.restore();

  drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 16);
  ctx.strokeStyle = isAurora ? 'rgba(218, 178, 110, 0.46)' : 'rgba(148, 102, 46, 0.44)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Couple plaque block underneath
  const infoY = 1164;
  ctx.fillStyle = isAurora ? '#f4e6ce' : '#2a1b12';
  ctx.font = '600 42px "Noto Serif SC", Georgia, serif';
  ctx.fillText(coupleLabel, width / 2, infoY);

  ctx.fillStyle = isAurora ? '#c6b79f' : '#73573d';
  ctx.font = '500 24px "Noto Serif SC", Georgia, serif';
  ctx.fillText(daysLabel, width / 2, infoY + 46);

  // Divider ornament
  ctx.strokeStyle = isAurora ? 'rgba(200, 155, 84, 0.38)' : 'rgba(148, 102, 46, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 140, infoY + 78);
  ctx.lineTo(width / 2 - 22, infoY + 78);
  ctx.moveTo(width / 2 + 22, infoY + 78);
  ctx.lineTo(width / 2 + 140, infoY + 78);
  ctx.stroke();

  // Tiny crimson wax seal dot in the divider center
  ctx.beginPath();
  ctx.arc(width / 2, infoY + 78, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#921c26';
  ctx.fill();

  // Love letter excerpt or custom quote
  if (options.showQuote && options.quoteText.trim()) {
    const lines = wrapTextByMaxChars(options.quoteText, 28, 3);
    ctx.fillStyle = isAurora ? '#dfd3c0' : '#4a3525';
    ctx.font = '400 26px "Noto Serif SC", Georgia, serif';
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, infoY + 132 + idx * 44);
    });
  }

  // Bottom engraved motto & date colophon
  ctx.fillStyle = isAurora ? 'rgba(200, 155, 84, 0.70)' : '#865d32';
  ctx.font = '500 21px Georgia, serif';
  const motto = (options.keepsake.plaqueMotto || 'Winter With You').trim();
  const stamp = options.dateStamp || new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  ctx.fillText(`${motto}  ·  ${stamp}`, width / 2, height - 86);

  return canvas.toDataURL('image/png');
}
