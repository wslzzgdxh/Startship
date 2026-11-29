import * as THREE from 'three';
import { layouts } from './tank-layout.js';

// Stage-local schematic. The landing oxygen vessel surrounds the methane
// downcomer. Its shell is sectioned toward the overview camera (+Z).
export function addBoosterInterior(body) {
  const [aft, bulkhead] = layouts.booster.oxygen;
  const root = new THREE.Group();
  root.name = 'Super Heavy · 尾部供给区';
  body.add(root);

  const methane = new THREE.MeshStandardMaterial({
    color: 0xe99a39, roughness: 0.51, metalness: 0.28, side: THREE.DoubleSide,
  });
  const landing = new THREE.MeshStandardMaterial({
    color: 0x29bcb1, roughness: 0.49, metalness: 0.22, side: THREE.DoubleSide,
  });
  const cutFace = new THREE.MeshStandardMaterial({
    color: 0x83e9dc, roughness: 0.7, side: THREE.DoubleSide,
  });
  const edge = new THREE.LineBasicMaterial({ color: 0x93f3e2 });
  const join = new THREE.MeshStandardMaterial({
    color: 0xffc77a, roughness: 0.55, metalness: 0.36, side: THREE.DoubleSide,
  });
  const cutAngle = Math.PI / 3;
  const cutSpan = 2 * Math.PI - 2 * cutAngle;

  function lathe(name, profile, material, start = 0, span = 2 * Math.PI) {
    const points = profile.map(([radius, y]) => new THREE.Vector2(radius, y));
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(points, 48, start, span), material);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  }

  const sumpBase = aft - 0.68;
  const landingBase = aft + 1.08;
  const landingTop = aft + 3.52;
  const bore = 0.69;
  const pipeRadius = 0.54;
  lathe('甲烷降液管', [
    [pipeRadius + 0.10, landingBase - 0.16], [pipeRadius, landingBase + 0.20],
    [pipeRadius, bulkhead + 0.08], [pipeRadius - 0.09, bulkhead + 0.08],
    [pipeRadius - 0.09, landingBase],
  ], methane);
  lathe('甲烷集液与分配区', [
    [0, sumpBase], [0.88, sumpBase], [1.34, sumpBase + 0.32],
    [1.44, landingBase - 0.42], [0.94, landingBase - 0.1], [pipeRadius, landingBase],
  ], methane);
  // A few joints keep the pipe distinguishable from the liquid surface
  // when the whole stage is reduced to a few hundred screen pixels.
  for (const y of [landingTop + 0.25, aft + 12, aft + 23, bulkhead - 0.35]) {
    lathe('降液管接环', [
      [pipeRadius, y - 0.08], [pipeRadius + 0.06, y - 0.05],
      [pipeRadius + 0.06, y + 0.05], [pipeRadius, y + 0.08],
    ], join);
  }

  const profile = [
    [bore, landingBase], [1.34, landingBase], [1.58, landingBase + 0.28],
    [1.68, landingBase + 0.64], [1.68, landingTop - 0.50], [1.56, landingTop - 0.18],
    [1.30, landingTop], [bore, landingTop], [bore, landingBase],
  ];
  lathe('液氧着陆箱外壁与中央孔', profile, landing, cutAngle, cutSpan);

  // The two section faces belong to one annulus. Leave a real bore
  // between them so the pipe can be inspected through its full length.
  const face = new THREE.Shape(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const faceGeometry = new THREE.ShapeGeometry(face);
  for (const angle of [cutAngle, cutAngle + cutSpan]) {
    const slice = new THREE.Mesh(faceGeometry, cutFace);
    slice.rotation.y = angle - Math.PI / 2;
    root.add(slice);
    const border = new THREE.BufferGeometry().setFromPoints(
      profile.map(([r, y]) => new THREE.Vector3(r * Math.sin(angle), y, r * Math.cos(angle))),
    );
    root.add(new THREE.Line(border, edge));
  }
  root.traverse((part) => part.layers.enable(3));

  return {
    detailTarget: new THREE.Vector3(0, (sumpBase + landingTop) / 2, 0),
    detailWidth: 8.3,
  };
}
