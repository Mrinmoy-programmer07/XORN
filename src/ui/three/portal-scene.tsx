"use client";
/* Three.js objects are mutated per frame by design; React never renders
 * from them. */
/* eslint-disable react-hooks/immutability */

import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  Color,
  ExtrudeGeometry,
  MathUtils,
  Path,
  Shape,
  type Group,
  type Mesh,
} from "three";

const PAPER = new Color("#f4f2ee");
const SIGNAL = "#ff5a1f";

const S = 0.44; // stroke weight
const DEPTH = 0.5;

function quad(points: [number, number][]) {
  const shape = new Shape();
  shape.moveTo(...points[0]!);
  points.slice(1).forEach((point) => shape.lineTo(...point));
  shape.closePath();
  return shape;
}

function rect(x: number, y: number, w: number, h: number) {
  return quad([
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
}

/** Geometric letterforms for X, O, R and N, built from shapes (cap height 2). */
function letterShapes() {
  const w = 1.7;
  const k = S * 1.15;
  const x = [
    quad([
      [0, 1],
      [k, 1],
      [w, -1],
      [w - k, -1],
    ]),
    quad([
      [w, 1],
      [w - k, 1],
      [0, -1],
      [k, -1],
    ]),
  ];

  const ring = new Shape();
  ring.absarc(1, 0, 1, 0, Math.PI * 2, false);
  const counter = new Path();
  counter.absarc(1, 0, 1 - S * 1.0, 0, Math.PI * 2, true);
  ring.holes.push(counter);

  const bowl = new Shape();
  bowl.moveTo(0, 1);
  bowl.lineTo(0.82, 1);
  bowl.absarc(0.82, 0.44, 0.56, Math.PI / 2, -Math.PI / 2, true);
  bowl.lineTo(0, -0.12);
  bowl.closePath();
  const bowlHole = new Path();
  bowlHole.moveTo(S, 1 - S * 0.9);
  bowlHole.lineTo(0.82, 1 - S * 0.9);
  bowlHole.absarc(0.82, 0.44, 0.56 - S * 0.9, Math.PI / 2, -Math.PI / 2, true);
  bowlHole.lineTo(S, -0.12 + S * 0.9);
  bowlHole.closePath();
  bowl.holes.push(bowlHole);
  const r = [
    rect(0, -1, S, 2),
    bowl,
    quad([
      [0.5, -0.12],
      [0.5 + k, -0.12],
      [1.5, -1],
      [1.5 - k, -1],
    ]),
  ];

  const n = [
    rect(0, -1, S, 2),
    rect(w - S, -1, S, 2),
    quad([
      [0, 1],
      [k, 1],
      [w, -1],
      [w - k, -1],
    ]),
  ];

  return [
    { id: "x", shapes: x, width: w, accent: false },
    { id: "o", shapes: [ring], width: 2, accent: true },
    { id: "r", shapes: r, width: 1.5, accent: false },
    { id: "n", shapes: n, width: w, accent: false },
  ];
}

const GAP = 0.32;
const easeOutBack = (p: number) => {
  const c = 1.5;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
};
const easeInCubic = (p: number) => p * p * p;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const PORTAL_DURATION = 3.15;

function Word({ onDone }: { onDone: () => void }) {
  const letters = useMemo(() => {
    const defs = letterShapes();
    const total =
      defs.reduce((sum, def) => sum + def.width, 0) + GAP * (defs.length - 1);
    let cursor = -total / 2;
    return defs.map((def) => {
      const geometry = new ExtrudeGeometry(def.shapes, {
        depth: DEPTH,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 3,
        curveSegments: 64,
      });
      const left = cursor;
      cursor += def.width + GAP;
      return { ...def, geometry, left };
    });
  }, []);
  const totalWidth =
    letters.reduce((sum, l) => sum + l.width, 0) + GAP * (letters.length - 1);
  const oCenter = letters[1]!.left + 1;

  const meshes = useRef<(Mesh | null)[]>([]);
  const group = useRef<Group>(null);
  const done = useRef(false);
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const fit =
    (totalWidth * 0.85) / (Math.tan(MathUtils.degToRad(17.5)) * aspect);
  const startZ = Math.max(10, fit);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    letters.forEach((letter, i) => {
      const mesh = meshes.current[i];
      if (!mesh) return;
      const p = clamp01((t - 0.35 - i * 0.14) / 0.8);
      const e = easeOutBack(p);
      mesh.position.y = (1 - e) * 4.5;
      mesh.rotation.x = (1 - e) * -1.3;
      mesh.visible = p > 0;
    });
    if (group.current) {
      group.current.rotation.y = MathUtils.damp(
        group.current.rotation.y,
        t < 1.9 ? state.pointer.x * 0.18 : 0,
        4,
        0.016,
      );
      group.current.rotation.x = MathUtils.damp(
        group.current.rotation.x,
        t < 1.9 ? -state.pointer.y * 0.1 : 0,
        4,
        0.016,
      );
    }
    const z = clamp01((t - 1.95) / 1.1);
    const ez = easeInCubic(z);
    camera.position.x = MathUtils.lerp(0, oCenter, clamp01((t - 1.7) / 0.6));
    camera.position.y = 0;
    camera.position.z = MathUtils.lerp(startZ, -0.22, ez);
    camera.lookAt(camera.position.x, 0, -10);
    if (!done.current && t >= PORTAL_DURATION) {
      done.current = true;
      onDone();
    }
  });

  return (
    <group ref={group}>
      {letters.map((letter, i) => (
        <mesh
          key={letter.id}
          ref={(node) => {
            meshes.current[i] = node;
          }}
          geometry={letter.geometry}
          position={[letter.left, 4.5, -DEPTH]}
          visible={false}
        >
          <meshStandardMaterial
            color={letter.accent ? SIGNAL : "#141414"}
            roughness={0.38}
            metalness={0.1}
          />
        </mesh>
      ))}
      <mesh position={[oCenter, 0, -DEPTH - 0.06]}>
        <circleGeometry args={[1 - S * 0.5, 64]} />
        <meshBasicMaterial color={PAPER} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Decorative intro: XORN drops in, then the camera passes through the O. */
export default function PortalScene({ onDone }: { onDone: () => void }) {
  return (
    <Canvas
      className="px-intro-canvas"
      dpr={[1, 2]}
      camera={{ position: [0, 0, 12], fov: 35, near: 0.01, far: 100 }}
      gl={{ antialias: true }}
      onCreated={({ gl }) => gl.setClearColor(PAPER)}
      aria-hidden="true"
    >
      <ambientLight intensity={0.9} />
      <directionalLight position={[-4, 6, 8]} intensity={2.4} />
      <directionalLight position={[6, -2, 4]} intensity={1.1} />
      <Word onDone={onDone} />
    </Canvas>
  );
}
