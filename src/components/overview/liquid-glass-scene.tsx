"use client";

import { Component, useEffect, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PMREMGenerator, type Group } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { SculptureFallback } from "./sculpture-fallback";

class SceneBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <SculptureFallback /> : this.props.children;
  }
}

function StudioReflections() {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const room = new RoomEnvironment();
    const generator = new PMREMGenerator(gl);
    const target = generator.fromScene(room, 0.04);
    const previous = scene.environment;
    // Three's imperative scene API owns this GPU resource, outside React state.
    // eslint-disable-next-line react-hooks/immutability
    scene.environment = target.texture;
    invalidate();
    room.dispose();
    generator.dispose();
    return () => {
      scene.environment = previous;
      target.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
}

const droplets: [number, number, number, number][] = [
  [-2, 0.8, 0.2, 0.1],
  [1.9, 1.3, -0.3, 0.13],
  [-1.5, -1.4, 0.7, 0.08],
  [0.8, 2.1, 0, 0.09],
  [1.7, -1.4, -0.2, 0.11],
  [-0.8, 1.9, 0.6, 0.05],
];

function Sculpture({ playing }: { playing: boolean }) {
  const sculpture = useRef<Group>(null);
  const time = useRef(0);
  useFrame((_, delta) => {
    if (!playing || !sculpture.current) return;
    time.current += Math.min(delta, 0.05);
    sculpture.current.rotation.y = -0.3 + time.current * 0.19;
    sculpture.current.rotation.x = 0.15 + Math.sin(time.current * 0.32) * 0.14;
    sculpture.current.rotation.z = -0.35 + Math.sin(time.current * 0.25) * 0.1;
    sculpture.current.position.y = 0.5 + Math.sin(time.current * 0.65) * 0.08;
  });
  return (
    <group
      ref={sculpture}
      position={[0, 0.5, 0]}
      rotation={[0.15, -0.3, -0.35]}
    >
      <mesh>
        <torusKnotGeometry args={[1.08, 0.25, 192, 24, 2, 3]} />
        <meshPhysicalMaterial
          color="#edf7f2"
          metalness={1}
          roughness={0.1}
          clearcoat={1}
          clearcoatRoughness={0.08}
          envMapIntensity={1.6}
        />
      </mesh>
      <mesh rotation={[0.6, 0.3, 0.45]}>
        <torusGeometry args={[1.75, 0.19, 24, 128]} />
        <meshPhysicalMaterial
          color="#d5ff70"
          metalness={0.08}
          roughness={0.08}
          transmission={0.92}
          thickness={0.65}
          ior={1.45}
          clearcoat={1}
          envMapIntensity={1.5}
        />
      </mesh>
      <mesh rotation={[1.4, 0.7, -0.45]}>
        <torusGeometry args={[1.64, 0.13, 24, 128]} />
        <meshPhysicalMaterial
          color="#8aece0"
          metalness={0.1}
          roughness={0.09}
          transmission={0.88}
          thickness={0.45}
          ior={1.5}
          clearcoat={1}
          envMapIntensity={1.4}
        />
      </mesh>
      {droplets.map(([x, y, z, r], index) => (
        <mesh key={index} position={[x, y, z]}>
          <sphereGeometry args={[r, 16, 16]} />
          <meshStandardMaterial
            color="#e7fff5"
            metalness={1}
            roughness={0.08}
            envMapIntensity={1.8}
          />
        </mesh>
      ))}
    </group>
  );
}

export default function LiquidGlassScene({ playing }: { playing: boolean }) {
  return (
    <SceneBoundary>
      <Canvas
        camera={{ position: [0, 0.2, 7.5], fov: 42, near: 0.1, far: 40 }}
        dpr={[1, 1.25]}
        frameloop={playing ? "always" : "demand"}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        fallback={<SculptureFallback />}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[4, 5, 4]} intensity={4} color="#f1ffe6" />
        <pointLight position={[-3, 1, 3]} intensity={25} color="#8aece0" />
        <pointLight position={[3, -1, 2]} intensity={18} color="#d5ff70" />
        <StudioReflections />
        <Sculpture playing={playing} />
      </Canvas>
    </SceneBoundary>
  );
}
