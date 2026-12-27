import * as THREE from 'three';
import { CITY_PALETTE } from '@/data/cities/city1-brew-city';

// Safe rounded rectangle path that works in ALL mobile browsers & Android WebViews
export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

// Shared GPU Geometry Pools so characters & props never allocate duplicate buffers
const boxGeoPool = new Map<string, THREE.BoxGeometry>();
const cylGeoPool = new Map<string, THREE.CylinderGeometry>();

export function getSharedBoxGeo(w: number, h: number, d: number): THREE.BoxGeometry {
  const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}`;
  let geo = boxGeoPool.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    boxGeoPool.set(key, geo);
  }
  return geo;
}

export function getSharedCylGeo(
  rt: number,
  rb: number,
  h: number,
  seg = 8
): THREE.CylinderGeometry {
  const key = `${rt.toFixed(3)}_${rb.toFixed(3)}_${h.toFixed(3)}_${seg}`;
  let geo = cylGeoPool.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(rt, rb, h, seg);
    cylGeoPool.set(key, geo);
  }
  return geo;
}

function makeFastTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export class MaterialLibrary {
  private cache = new Map<string, THREE.MeshLambertMaterial>();
  private texMatCache = new Map<string, THREE.Material>();

  get(key: string, color: number, options?: { transparent?: boolean; opacity?: number; emissive?: number }) {
    const cacheKey = `${key}_${color}_${options?.opacity ?? 1}_${options?.emissive ?? 0}`;
    if (!this.cache.has(cacheKey)) {
      this.cache.set(
        cacheKey,
        new THREE.MeshLambertMaterial({
          color,
          transparent: options?.transparent ?? false,
          opacity: options?.opacity ?? 1,
          emissive: options?.emissive ? new THREE.Color(options.emissive) : new THREE.Color(0x000000),
          emissiveIntensity: options?.emissive ? 0.35 : 0,
        })
      );
    }
    return this.cache.get(cacheKey)!;
  }

  get brewGreen() { return this.get('brewGreen', CITY_PALETTE.brewGreen); }
  get brewDark() { return this.get('brewDark', CITY_PALETTE.brewDark); }
  get amberGold() { return this.get('amberGold', CITY_PALETTE.amberGold); }
  get goldBright() { return this.get('goldBright', CITY_PALETTE.goldBright, { emissive: 0xd97706 }); }
  get warmCream() { return this.get('warmCream', CITY_PALETTE.warmCream); }
  get wood() { return this.get('wood', CITY_PALETTE.woodBrown); }
  get woodLight() { return this.get('woodLight', CITY_PALETTE.woodLight); }
  get cashGreen() { return this.get('cashGreen', CITY_PALETTE.cashGreen, { emissive: 0x15803d }); }
  get lockedSlate() { return this.get('lockedSlate', CITY_PALETTE.lockedSlate, { transparent: true, opacity: 0.88 }); }
  get saleCoral() { return this.get('saleCoral', CITY_PALETTE.saleCoral); }
  get asphalt() { return this.get('asphalt', CITY_PALETTE.asphalt); }
  get sidewalk() { return this.get('sidewalk', CITY_PALETTE.sidewalk); }
  get parkGrass() { return this.get('parkGrass', CITY_PALETTE.parkGrass); }
  get grassDeep() { return this.get('grassDeep', CITY_PALETTE.grassDeep); }
  get coastalBlue() { return this.get('coastalBlue', CITY_PALETTE.coastalBlue); }
  get glass() { return this.get('glass', CITY_PALETTE.glassBlue, { transparent: true, opacity: 0.72 }); }
  get steel() { return this.get('steel', CITY_PALETTE.steelGrey); }
  get darkRoof() { return this.get('darkRoof', CITY_PALETTE.darkRoof); }
  get white() { return this.get('white', CITY_PALETTE.white); }
  get shadowBlob() { return this.get('shadowBlob', 0x0f172a, { transparent: true, opacity: 0.22 }); }

  get wallPaint() { return this.get('wallPaint', 0xd8cbb8); }
  get wallCool() { return this.get('wallCool', 0xc9d8e6); }
  get pineTeal() { return this.get('pineTeal', 0x0f766e); }
  get pineTealLight() { return this.get('pineTealLight', 0x14b8a6); }
  get doorFrame() { return this.get('doorFrame', 0x5c3317); }
  get rivalWall() { return this.get('rivalWall', 0x3f2e3e); }
  get rivalTrim() { return this.get('rivalTrim', 0x991b1b); }

  // Crisp 64x64 Character Face Texture (replaces 11 tiny meshes per character for huge 60 FPS boost!)
  getFaceMaterial(skinHex: number, angryFace: boolean, isThief: boolean): THREE.MeshLambertMaterial {
    const key = `face_${skinHex}_${angryFace ? 1 : 0}_${isThief ? 1 : 0}`;
    if (!this.texMatCache.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = `#${skinHex.toString(16).padStart(6, '0')}`;
        ctx.fillRect(0, 0, 64, 64);

        if (isThief) {
          ctx.fillStyle = '#09090B';
          ctx.fillRect(0, 18, 64, 18);
        }

        // Crisp white eyes & dark pupils
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(12, 22, 13, 11);
        ctx.fillRect(39, 22, 13, 11);
        ctx.fillStyle = '#09090B';
        ctx.fillRect(16, 24, 6, 7);
        ctx.fillRect(43, 24, 6, 7);

        // Eyebrows
        ctx.strokeStyle = '#18181B';
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (angryFace) {
          ctx.moveTo(11, 16);
          ctx.lineTo(26, 21);
          ctx.moveTo(53, 16);
          ctx.lineTo(38, 21);
        } else {
          ctx.moveTo(12, 18);
          ctx.lineTo(25, 18);
          ctx.moveTo(39, 18);
          ctx.lineTo(52, 18);
        }
        ctx.stroke();

        // Subtle nose & mouth
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        ctx.fillRect(29, 32, 6, 7);
        ctx.fillStyle = angryFace ? '#450A0A' : '#9A3412';
        ctx.fillRect(23, 45, 18, 4);
      }

      const tex = makeFastTexture(canvas);
      this.texMatCache.set(key, new THREE.MeshLambertMaterial({ map: tex }));
    }
    return this.texMatCache.get(key) as THREE.MeshLambertMaterial;
  }

  get gTieWhiteShirt(): THREE.MeshLambertMaterial {
    const key = 'gTieWhiteShirtTex';
    if (!this.texMatCache.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, 128, 128);
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(0, 0, 128, 11);
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(59, 11, 10, 72);

        ctx.fillStyle = '#0F766E';
        ctx.fillRect(74, 26, 46, 22);
        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('G Tie', 97, 37);
      }

      const tex = makeFastTexture(canvas);
      this.texMatCache.set(key, new THREE.MeshLambertMaterial({ map: tex }));
    }
    return this.texMatCache.get(key) as THREE.MeshLambertMaterial;
  }

  createTableLogoMesh(width = 0.9, depth = 0.5): THREE.Mesh {
    const key = 'tableLogoMat';
    if (!this.texMatCache.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0F766E';
        ctx.fillRect(3, 3, 122, 58);
        ctx.strokeStyle = '#FBBF24';
        ctx.lineWidth = 4;
        ctx.strokeRect(3, 3, 122, 58);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('G TIE', 64, 26);

        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
        ctx.fillText('GAMERKIE', 64, 48);
      }

      const tex = makeFastTexture(canvas);
      this.texMatCache.set(key, new THREE.MeshBasicMaterial({ map: tex }));
    }
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      this.texMatCache.get(key)!
    );
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  createSignMesh(
    text: string,
    width: number,
    height: number,
    bgHex = '#0F766E',
    fgHex = '#FFFFFF',
    subtext?: string
  ): THREE.Mesh {
    const key = `sign_${text}_${bgHex}_${fgHex}_${subtext ?? ''}`;
    if (!this.texMatCache.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = subtext ? 96 : 64;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = bgHex;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);

        ctx.fillStyle = fgHex;
        ctx.font = 'bold 21px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, canvas.width / 2, subtext ? 33 : canvas.height / 2);

        if (subtext) {
          ctx.fillStyle = '#FEF08A';
          ctx.font = 'bold 17px system-ui, -apple-system, sans-serif';
          ctx.fillText(subtext, canvas.width / 2, 67);
        }
      }

      const texture = makeFastTexture(canvas);
      this.texMatCache.set(key, new THREE.MeshBasicMaterial({ map: texture }));
    }
    return new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.texMatCache.get(key)!);
  }

  createUnlockPadMesh(label: string, cost: number): THREE.Group {
    const group = new THREE.Group();

    const base = new THREE.Mesh(
      getSharedBoxGeo(2.0, 0.1, 2.0),
      this.get('padRing', CITY_PALETTE.cashGreen, { transparent: true, opacity: 0.85, emissive: 0x16a34a })
    );
    base.position.y = 0.2;
    group.add(base);

    const inner = new THREE.Mesh(getSharedBoxGeo(1.55, 0.12, 1.55), this.warmCream);
    inner.position.y = 0.2;
    group.add(inner);

    const priceStr = cost >= 1_000_000
      ? `$${(cost / 1_000_000).toFixed(1)}M`
      : cost >= 1_000
        ? `$${(cost / 1_000).toFixed(1)}K`
        : `$${cost}`;

    const sign = this.createSignMesh(label.toUpperCase(), 2.5, 0.95, '#EF4444', '#FFFFFF', `BUY ${priceStr}`);
    sign.position.set(0, 1.25, 0);
    sign.rotation.x = -0.35;
    group.add(sign);

    return group;
  }

  dispose() {
    this.cache.forEach((m) => m.dispose());
    this.cache.clear();
    this.texMatCache.forEach((m) => {
      const mat = m as THREE.MeshBasicMaterial | THREE.MeshLambertMaterial;
      if (mat.map) mat.map.dispose();
      mat.dispose();
    });
    this.texMatCache.clear();
  }
}
