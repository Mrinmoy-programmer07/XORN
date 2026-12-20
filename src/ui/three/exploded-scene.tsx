"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { Color, MathUtils, type Group, type MeshStandardMaterial } from "three";
import { cardTexture, fontsReady, type CardSpec } from "./card-texture";
import { useFontEpoch, useVisible } from "./use-visible";

const W = 3.2;
const D = 2.0;
const T = 0.09;

export type ExplodedLayerSpec = { id: string; card: CardSpec };

function Slab({
  index,
  layer,
  spread,
  active,
  onSelect,
  epoch,
}: {
  index: number;
  layer: ExplodedLayerSpec;
  spread: number;
  active: boolean;
  onSelect: (index: number) => void;
  epoch: number;
}) {
  const group = useRef<Group>(null);
  const edge = useRef<MeshStandardMaterial>(null);
  const texture = useMemo(
    () => cardTexture(layer.card, W / D),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layer, epoch],
  );
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    const k = Math.min(delta, 0.05);
    const y = index * (0.14 + spread * 0.78) + (active ? 0.32 : 0);
    node.position.y = MathUtils.damp(node.position.y, y, 6, k);
    node.position.x = MathUtils.damp(node.position.x, active ? -0.35 : 0, 6, k);
    edge.current?.color.lerp(
      active ? SIGNAL_COLOR : EDGE_COLOR,
      1 - Math.exp(-8 * k),
    );
  });

  return (
    <group
      ref={group}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(index);
      }}
    >
      <RoundedBox args={[W, T, D]} radius={0.02} smoothness={2}>
        <meshStandardMaterial ref={edge} color="#cfccc5" roughness={0.8} />
      </RoundedBox>
      <mesh position={[0, T / 2 + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, D]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Keeps the stack centred in view as it opens and closes. */
function Stack({
  spread,
  children,
}: {
  spread: number;
  children: React.ReactNode;
}) {
  const group = useRef<Group>(null);
  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    const centre = ((LAYER_COUNT - 1) * (0.14 + spread * 0.78)) / 2;
    node.position.y = MathUtils.damp(
      node.position.y,
      -centre - 0.2,
      6,
      Math.min(delta, 0.05),
    );
  });
  return (
    <group ref={group} rotation={[0, -0.2, 0]}>
      {children}
    </group>
  );
}

const LAYER_COUNT = 6;
const SIGNAL_COLOR = new Color("#ff5a1f");
const EDGE_COLOR = new Color("#cfccc5");

/** Isometric exploded transaction: six layers that separate with scroll. */
export default function ExplodedScene({
  layers,
  spread,
  active,
  onSelect,
  reduced,
}: {
  layers: readonly ExplodedLayerSpec[];
  spread: number;
  active: number;
  onSelect: (index: number) => void;
  reduced: boolean;
}) {
  const { ref, visible } = useVisible<HTMLDivElement>();
  const epoch = useFontEpoch(fontsReady);
  return (
    <div ref={ref} className="px-canvas" aria-hidden="true">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [5.6, 5.2, 5.6], fov: 32 }}
        gl={{ antialias: true, alpha: true }}
        frameloop={!visible ? "never" : reduced ? "demand" : "always"}
        onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
      >
        <ambientLight intensity={1.5} />
        <directionalLight position={[-4, 9, 3]} intensity={1.7} />
        <Stack spread={spread}>
          {layers.map((layer, i) => (
            <Slab
              key={layer.id}
              index={i}
              layer={layer}
              spread={spread}
              active={i === active}
              onSelect={onSelect}
              epoch={epoch}
            />
          ))}
        </Stack>
      </Canvas>
    </div>
  );
}
