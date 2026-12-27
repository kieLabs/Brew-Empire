import * as THREE from 'three';
import { CITY_PALETTE } from '@/data/cities/city1-brew-city';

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

  // Standard semantic materials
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

  // Distinct Wall Color (contrasts cleanly with cream/light floor tiles) + Pine Teal Green Top Trim Strip
  get wallPaint() { return this.get('wallPaint', 0xd8cbb8); }
  get wallCool() { return this.get('wallCool', 0xc9d8e6); }
  get pineTeal() { return this.get('pineTeal', 0x0f766e); }
  get pineTealLight() { return this.get('pineTealLight', 0x14b8a6); }
  get doorFrame() { return this.get('doorFrame', 0x5c3317); }
  get rivalWall() { return this.get('rivalWall', 0x3f2e3e); }
  get rivalTrim() { return this.get('rivalTrim', 0x991b1b); }

  // White Shirt Material with small crisp "G Tie" chest logo for all Hero Workers
  get gTieWhiteShirt(): THREE.MeshLambertMaterial {
    const key = 'gTieWhiteShirtTex';
    if (!this.texMatCache.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, 256, 256);

      // Subtle collar shadow & red pocket trim
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, 0, 256, 22);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(118, 22, 20, 145);

      // Small neat "G Tie" logo on left chest
      ctx.fillStyle = '#0F766E';
      ctx.beginPath();
      ctx.roundRect(148, 52, 92, 42, 8);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('G Tie', 194, 74);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.texMatCache.set(key, new THREE.MeshLambertMaterial({ map: tex }));
    }
    return this.texMatCache.get(key) as THREE.MeshLambertMaterial;
  }

  // Mini "G Tie" branded plate for tabletops
  createTableLogoMesh(width = 0.9, depth = 0.5): THREE.Mesh {
    const key = 'tableLogoMat';
    if (!this.texMatCache.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 128;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#0F766E';
      ctx.beginPath();
      ctx.roundRect(8, 8, 240, 112, 18);
      ctx.fill();
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 8;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('G TIE', 128, 52);

      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
      ctx.fillText('GAMERKIE', 128, 94);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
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
      canvas.width = 512;
      canvas.height = subtext ? 192 : 128;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

      ctx.fillStyle = fgHex;
      ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, subtext ? 66 : canvas.height / 2);

      if (subtext) {
        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
        ctx.fillText(subtext, canvas.width / 2, 134);
      }

      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      this.texMatCache.set(key, new THREE.MeshBasicMaterial({ map: texture }));
    }
    return new THREE.Mesh(new THREE.PlaneGeometry(width, height), this.texMatCache.get(key)!);
  }

  createUnlockPadMesh(label: string, cost: number): THREE.Group {
    const group = new THREE.Group();

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.12, 2.8),
      this.get('padRing', CITY_PALETTE.cashGreen, { transparent: true, opacity: 0.85, emissive: 0x16a34a })
    );
    base.position.y = 0.2;
    group.add(base);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 2.2), this.warmCream);
    inner.position.y = 0.2;
    group.add(inner);

    const priceStr = cost >= 1_000_000
      ? `$${(cost / 1_000_000).toFixed(1)}M`
      : cost >= 1_000
        ? `$${(cost / 1_000).toFixed(1)}K`
        : `$${cost}`;

    const sign = this.createSignMesh(label.toUpperCase(), 3.6, 1.35, '#EF4444', '#FFFFFF', `BUY ${priceStr}`);
    sign.position.set(0, 1.6, 0);
    sign.rotation.x = -0.35;
    group.add(sign);

    return group;
  }

  dispose() {
    this.cache.forEach((m) => m.dispose());
    this.cache.clear();
    this.texMatCache.forEach((m) => m.dispose());
    this.texMatCache.clear();
  }
}
