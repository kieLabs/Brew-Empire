// NO ROOF / NO DUPLICATE SIGNBOARD — Clean Flat Plot Outline + Spinning 3D 🔒 Padlock only!
export function buildLockedSilhouette(
  cfg: CityEntityConfig,
  mats: MaterialLibrary,
  animRefs?: AnimatedRefs
): THREE.Group {
  const g = new THREE.Group();
  const [w, , d] = cfg.size;

  const borderMat = mats.get('lockBorder', 0x64748b, { transparent: true, opacity: 0.72 });
  const padFloor = mats.get('lockGround', 0x94a3b8, { transparent: true, opacity: 0.25 });
  addBox(g, w * 0.94, 0.06, d * 0.94, 0, 0.18, 0, padFloor);
  addBox(g, w * 0.96, 0.18, 0.28, 0, 0.24, -d * 0.47, borderMat);
  addBox(g, w * 0.96, 0.18, 0.28, 0, 0.24, d * 0.47, borderMat);
  addBox(g, 0.28, 0.18, d * 0.96, -w * 0.47, 0.24, 0, borderMat);
  addBox(g, 0.28, 0.18, d * 0.96, w * 0.47, 0.24, 0, borderMat);

  // Floating 3D Padlock (🔒) in the center of the plot
  const lockScale = Math.max(0.7, Math.min(2.0, Math.min(w, d) * 0.13));
  const padlock = new THREE.Group();
  padlock.position.set(0, 1.55 * lockScale, 0);

  const lockBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.3 * lockScale, 1.1 * lockScale, 0.46 * lockScale),
    mats.goldBright
  );
  const keyhole = new THREE.Mesh(
    new THREE.BoxGeometry(0.22 * lockScale, 0.42 * lockScale, 0.5 * lockScale),
    mats.darkRoof
  );
  keyhole.position.y = -0.05 * lockScale;

  const shackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.44 * lockScale, 0.11 * lockScale, 8, 16, Math.PI),
    mats.steel
  );
  shackle.position.y = 0.54 * lockScale;

  padlock.add(lockBody, keyhole, shackle);
  g.add(padlock);
  animRefs?.padlocks.push(padlock);

  return g;
}
