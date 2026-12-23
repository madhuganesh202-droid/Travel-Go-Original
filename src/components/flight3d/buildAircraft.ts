import * as THREE from 'three';

export interface AircraftRig {
  group: THREE.Group;
  leftWingtip: THREE.Object3D;
  rightWingtip: THREE.Object3D;
  dispose: () => void;
}

export interface AircraftPalette {
  body: number;
  wing: number;
  accentPrimary: number;
  accentSecondary: number;
}

/**
 * Builds a composite multi-part procedural commercial jet (THREE.Group)
 * oriented along +Z (nose toward +Z, up toward +Y).
 */
export function buildAircraft(palette: AircraftPalette): AircraftRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Materials with calibrated roughness/metalness contrast
  const bodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: palette.body,
      roughness: 0.24,
      metalness: 0.12,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    })
  );

  const wingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.wing,
      roughness: 0.34,
      metalness: 0.22,
    })
  );

  const accentPrimaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.accentPrimary,
      roughness: 0.28,
      metalness: 0.2,
    })
  );

  const accentSecondaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.accentSecondary,
      roughness: 0.3,
      metalness: 0.15,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f2942,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );

  const engineMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.2,
      metalness: 0.82,
    })
  );

  const intakeDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.65,
      metalness: 0.3,
    })
  );

  const navRedMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xfb7185 })
  );
  const navGreenMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );

  // 1. Sleek tapered fuselage via LatheGeometry (Y-axis -> rotated to +Z)
  const fuselagePoints: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -3.1),
    new THREE.Vector2(0.11, -2.85),
    new THREE.Vector2(0.28, -2.1),
    new THREE.Vector2(0.41, -1.2),
    new THREE.Vector2(0.45, -0.2),
    new THREE.Vector2(0.45, 1.3),
    new THREE.Vector2(0.41, 2.05),
    new THREE.Vector2(0.31, 2.55),
    new THREE.Vector2(0.16, 2.92),
    new THREE.Vector2(0.0, 3.08),
  ];
  const fuselageGeo = trackGeo(new THREE.LatheGeometry(fuselagePoints, 28));
  fuselageGeo.rotateX(Math.PI / 2);
  const fuselage = new THREE.Mesh(fuselageGeo, bodyMat);
  fuselage.scale.set(0.95, 1.05, 1.0);
  group.add(fuselage);

  // 2. Decorative belly & side livery stripe
  const stripeGeo = trackGeo(new THREE.CylinderGeometry(0.435, 0.435, 2.75, 24, 1, true));
  stripeGeo.rotateX(Math.PI / 2);
  const stripe = new THREE.Mesh(stripeGeo, accentPrimaryMat);
  stripe.position.set(0, -0.04, 0.25);
  stripe.scale.set(0.96, 0.22, 1.0);
  group.add(stripe);

  // 3. Cockpit windshield canopy
  const cockpitGeo = trackGeo(new THREE.SphereGeometry(0.33, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48));
  cockpitGeo.rotateX(Math.PI * 0.34);
  const cockpit = new THREE.Mesh(cockpitGeo, glassMat);
  cockpit.position.set(0, 0.16, 2.08);
  cockpit.scale.set(0.92, 0.65, 1.15);
  group.add(cockpit);

  // Helper for extruded beveled wing shapes
  function makeExtrudedWing(shape: THREE.Shape, depth = 0.065): THREE.BufferGeometry {
    const g = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    g.rotateX(Math.PI / 2);
    return trackGeo(g);
  }

  // 4. Swept main wings (right + mirrored left) with subtle dihedral
  const rightWingShape = new THREE.Shape();
  rightWingShape.moveTo(0.28, 0.85);
  rightWingShape.lineTo(3.45, -1.02);
  rightWingShape.lineTo(3.52, -1.42);
  rightWingShape.lineTo(0.28, -0.58);
  rightWingShape.closePath();
  const rightWingGeo = makeExtrudedWing(rightWingShape, 0.075);

  const rightWing = new THREE.Mesh(rightWingGeo, wingMat);
  rightWing.position.set(0, -0.08, 0.08);
  rightWing.rotation.z = 0.065;
  group.add(rightWing);

  const leftWingShape = new THREE.Shape();
  leftWingShape.moveTo(-0.28, 0.85);
  leftWingShape.lineTo(-3.45, -1.02);
  leftWingShape.lineTo(-3.52, -1.42);
  leftWingShape.lineTo(-0.28, -0.58);
  leftWingShape.closePath();
  const leftWingGeo = makeExtrudedWing(leftWingShape, 0.075);

  const leftWing = new THREE.Mesh(leftWingGeo, wingMat);
  leftWing.position.set(0, -0.08, 0.08);
  leftWing.rotation.z = -0.065;
  group.add(leftWing);

  // 5. Upturned sky-blue / coral winglets
  const wingletShape = new THREE.Shape();
  wingletShape.moveTo(0, 0);
  wingletShape.lineTo(0.55, 0.62);
  wingletShape.lineTo(0.32, 0.68);
  wingletShape.lineTo(-0.28, 0.0);
  wingletShape.closePath();
  const wingletGeo = makeExtrudedWing(wingletShape, 0.035);
  wingletGeo.rotateY(Math.PI / 2);

  const rightWinglet = new THREE.Mesh(wingletGeo, accentPrimaryMat);
  rightWinglet.position.set(3.48, 0.12, -1.24);
  rightWinglet.rotation.z = -0.22;
  group.add(rightWinglet);

  const leftWinglet = new THREE.Mesh(wingletGeo, accentPrimaryMat);
  leftWinglet.position.set(-3.48, 0.12, -1.24);
  leftWinglet.rotation.z = 0.22;
  group.add(leftWinglet);

  // Tiny navigation lights at wingtips
  const navGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 10));
  const leftNav = new THREE.Mesh(navGeo, navRedMat);
  leftNav.position.set(-3.54, 0.18, -1.2);
  group.add(leftNav);
  const rightNav = new THREE.Mesh(navGeo, navGreenMat);
  rightNav.position.set(3.54, 0.18, -1.2);
  group.add(rightNav);

  // 6. Swept horizontal stabilizers
  const hStabRightShape = new THREE.Shape();
  hStabRightShape.moveTo(0.12, 0.35);
  hStabRightShape.lineTo(1.38, -0.45);
  hStabRightShape.lineTo(1.42, -0.76);
  hStabRightShape.lineTo(0.12, -0.42);
  hStabRightShape.closePath();
  const hStabRight = new THREE.Mesh(makeExtrudedWing(hStabRightShape, 0.045), wingMat);
  hStabRight.position.set(0, 0.08, -2.28);
  hStabRight.rotation.z = 0.05;
  group.add(hStabRight);

  const hStabLeftShape = new THREE.Shape();
  hStabLeftShape.moveTo(-0.12, 0.35);
  hStabLeftShape.lineTo(-1.38, -0.45);
  hStabLeftShape.lineTo(-1.42, -0.76);
  hStabLeftShape.lineTo(-0.12, -0.42);
  hStabLeftShape.closePath();
  const hStabLeft = new THREE.Mesh(makeExtrudedWing(hStabLeftShape, 0.045), wingMat);
  hStabLeft.position.set(0, 0.08, -2.28);
  hStabLeft.rotation.z = -0.05;
  group.add(hStabLeft);

  // 7. Tall vertical tail fin with secondary accent stripe
  const tailShape = new THREE.Shape();
  tailShape.moveTo(-1.62, 0.05);
  tailShape.lineTo(-2.72, 1.56);
  tailShape.lineTo(-3.16, 1.56);
  tailShape.lineTo(-2.82, 0.0);
  tailShape.closePath();
  const tailGeo = trackGeo(
    new THREE.ExtrudeGeometry(tailShape, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    })
  );
  tailGeo.rotateY(-Math.PI / 2);
  const tailFin = new THREE.Mesh(tailGeo, accentPrimaryMat);
  tailFin.position.set(0.035, 0.14, 0);
  group.add(tailFin);

  // Leading-edge tail trim
  const tailTrimShape = new THREE.Shape();
  tailTrimShape.moveTo(-2.12, 0.72);
  tailTrimShape.lineTo(-2.72, 1.56);
  tailTrimShape.lineTo(-2.96, 1.56);
  tailTrimShape.lineTo(-2.46, 0.72);
  tailTrimShape.closePath();
  const tailTrimGeo = trackGeo(
    new THREE.ExtrudeGeometry(tailTrimShape, {
      depth: 0.082,
      bevelEnabled: false,
    })
  );
  tailTrimGeo.rotateY(-Math.PI / 2);
  const tailTrim = new THREE.Mesh(tailTrimGeo, accentSecondaryMat);
  tailTrim.position.set(0.041, 0.14, 0);
  group.add(tailTrim);

  // 8. Twin under-wing turbofan engine pods
  const nacelleProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.14, -0.58),
    new THREE.Vector2(0.22, -0.35),
    new THREE.Vector2(0.245, 0.0),
    new THREE.Vector2(0.24, 0.36),
    new THREE.Vector2(0.19, 0.56),
  ];
  const nacelleGeo = trackGeo(new THREE.LatheGeometry(nacelleProfile, 20));
  nacelleGeo.rotateX(Math.PI / 2);

  const pylonGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.26, 0.72));
  const intakeRingGeo = trackGeo(new THREE.TorusGeometry(0.2, 0.035, 10, 20));
  const fanDiskGeo = trackGeo(new THREE.CircleGeometry(0.19, 18));
  const spinnerGeo = trackGeo(new THREE.ConeGeometry(0.065, 0.18, 12));
  spinnerGeo.rotateX(Math.PI / 2);

  [-1.25, 1.25].forEach((xOffset) => {
    const engineGroup = new THREE.Group();
    engineGroup.position.set(xOffset, -0.32, 0.35);

    const pylon = new THREE.Mesh(pylonGeo, wingMat);
    pylon.position.set(0, 0.24, -0.04);
    engineGroup.add(pylon);

    const nacelle = new THREE.Mesh(nacelleGeo, bodyMat);
    engineGroup.add(nacelle);

    const ring = new THREE.Mesh(intakeRingGeo, engineMetalMat);
    ring.position.set(0, 0, 0.53);
    engineGroup.add(ring);

    const fanDisk = new THREE.Mesh(fanDiskGeo, intakeDarkMat);
    fanDisk.position.set(0, 0, 0.48);
    engineGroup.add(fanDisk);

    const spinner = new THREE.Mesh(spinnerGeo, engineMetalMat);
    spinner.position.set(0, 0, 0.52);
    engineGroup.add(spinner);

    group.add(engineGroup);
  });

  // Anchors for trailing vapor contrails
  const leftWingtip = new THREE.Object3D();
  leftWingtip.position.set(-3.46, 0.16, -1.4);
  group.add(leftWingtip);

  const rightWingtip = new THREE.Object3D();
  rightWingtip.position.set(3.46, 0.16, -1.4);
  group.add(rightWingtip);

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { group, leftWingtip, rightWingtip, dispose };
}
