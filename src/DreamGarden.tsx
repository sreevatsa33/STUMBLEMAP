import { useEffect, useRef, useState } from "react";
import type { PointerEvent, WheelEvent } from "react";
import * as THREE from "three";
import { ArrowLeft, Compass, MousePointer2, RotateCcw, Sparkles } from "lucide-react";
import type { SmartSpectraState } from "./useSmartSpectra";
import { createAdaptiveState, getAdaptiveSignal, getAdaptiveFrequency, smoothSignal } from "./adaptive";
import "./dream-garden.css";

type Discovery = {
  id: string;
  name: string;
  mesh: THREE.Mesh;
};

type WorldChunk = {
  group: THREE.Group;
  discoveries: Discovery[];
};

const CHUNK_SIZE = 36;
const LOAD_RADIUS = 2;

function hash(x: number, z: number, seed = 0) {
  const value = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

function terrainHeight(x: number, z: number) {
  const broad = Math.sin(x * 0.035 + z * 0.021) * 1.5;
  const rolling = Math.sin(x * 0.092 - z * 0.061) * 0.65;
  const detail = Math.sin(x * 0.19 + z * 0.13) * 0.18;
  return broad + rolling + detail;
}

function randomGenerator(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

type DreamGardenProps = {
  initialDiscoveries: string[];
  onDiscovery: (id: string) => void;
  onExit: () => void;
  signal: SmartSpectraState;
  onStopSignals: () => void;
  onConnectSignals: () => void;
};

export function DreamGarden({ initialDiscoveries, onDiscovery, onExit, signal, onStopSignals, onConnectSignals }: DreamGardenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const signalRef = useRef(signal);
  const adaptiveRef = useRef(createAdaptiveState());
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const targetsRef = useRef<Discovery[]>([]);
  const chunksRef = useRef(new Map<string, WorldChunk>());
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const draggingRef = useRef(false);
  const movedRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const [found, setFound] = useState<string[]>(initialDiscoveries);
  const [message, setMessage] = useState("The garden is waiting for you.");
  const [showHelp, setShowHelp] = useState(true);

  useEffect(() => {
    signalRef.current = signal;
  }, [signal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#102a30");
    scene.fog = new THREE.FogExp2("#17243a", 0.009);

    const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 260);
    camera.position.set(0, terrainHeight(0, 8) + 1.8, 8);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    scene.add(new THREE.HemisphereLight("#c5d9ff", "#18252a", 2.1));

    const moon = new THREE.DirectionalLight("#d2c4ff", 2.2);
    moon.position.set(-12, 22, 8);
    scene.add(moon);

    const sunlight = new THREE.DirectionalLight("#a1f5d8", 0.75);
    sunlight.position.set(12, 8, -18);
    scene.add(sunlight);

    const glow = new THREE.PointLight("#65f9db", 25, 42);
    glow.position.set(0, 5, -8);
    scene.add(glow);

    const groundGeometry = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, 18, 18);
    groundGeometry.rotateX(-Math.PI / 2);

    const groundPositions = groundGeometry.attributes.position;
    const groundColors: number[] = [];

    for (let i = 0; i < groundPositions.count; i++) {
      const localX = groundPositions.getX(i);
      const localZ = groundPositions.getZ(i);
      const shade = 0.82 + hash(localX * 8, localZ * 8) * 0.22;
      groundColors.push(0.58 * shade, 0.68 * shade, 0.66 * shade);
    }

    groundGeometry.setAttribute("color", new THREE.Float32BufferAttribute(groundColors, 3));

    const groundMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0
    });

    const trunkGeometry = new THREE.CylinderGeometry(0.11, 0.25, 3.8, 8);
    const branchGeometry = new THREE.CylinderGeometry(0.045, 0.12, 1.6, 7);
    const canopyGeometry = new THREE.IcosahedronGeometry(1, 3);
    const flowerGeometry = new THREE.SphereGeometry(0.15, 12, 10);
    const stemGeometry = new THREE.CylinderGeometry(0.025, 0.055, 0.75, 6);
    const mushroomStemGeometry = new THREE.CylinderGeometry(0.1, 0.15, 0.65, 8);
    const mushroomCapGeometry = new THREE.SphereGeometry(0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    const crystalGeometry = new THREE.OctahedronGeometry(0.55, 1);

    const trunkMaterial = new THREE.MeshStandardMaterial({
      color: "#49374b",
      roughness: 0.92
    });

    const foliageMaterials = [
      new THREE.MeshStandardMaterial({ color: "#285b45", roughness: 0.82, emissive: "#173b2e", emissiveIntensity: 0.28 }),
      new THREE.MeshStandardMaterial({ color: "#3b7656", roughness: 0.84, emissive: "#1d4936", emissiveIntensity: 0.25 }),
      new THREE.MeshStandardMaterial({ color: "#8a3f42", roughness: 0.8, emissive: "#4b202b", emissiveIntensity: 0.38 }),
      new THREE.MeshStandardMaterial({ color: "#b18a4f", roughness: 0.8, emissive: "#5b4326", emissiveIntensity: 0.34 })
    ];

    const flowerMaterials = [
      new THREE.MeshStandardMaterial({ color: "#e7d29a", emissive: "#b58c4d", emissiveIntensity: 2.1, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: "#d77b6e", emissive: "#a94842", emissiveIntensity: 2.2, roughness: 0.28 }),
      new THREE.MeshStandardMaterial({ color: "#f1e4c5", emissive: "#b5d5c0", emissiveIntensity: 1.8, roughness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: "#a9d7c1", emissive: "#5f9d7a", emissiveIntensity: 1.5, roughness: 0.35 })
    ];

    const mushroomMaterial = new THREE.MeshStandardMaterial({
      color: "#a66bd1",
      emissive: "#7135a1",
      emissiveIntensity: 1.1,
      roughness: 0.4
    });

    const mushroomStemMaterial = new THREE.MeshStandardMaterial({
      color: "#d6c5d8",
      roughness: 0.8
    });

    const crystalMaterials = [
      new THREE.MeshStandardMaterial({ color: "#8bfff0", emissive: "#25e9df", emissiveIntensity: 3, metalness: 0.25, roughness: 0.2 }),
      new THREE.MeshStandardMaterial({ color: "#d9a0ff", emissive: "#a44cff", emissiveIntensity: 3, metalness: 0.25, roughness: 0.2 })
    ];

    const chunks = chunksRef.current;

    const createChunk = (cx: number, cz: number) => {
      const key = `${cx},${cz}`;
      if (chunks.has(key)) return;

      const random = randomGenerator(cx * 92821 + cz * 68917 + 1947);
      const group = new THREE.Group();
      group.position.set(cx * CHUNK_SIZE, 0, cz * CHUNK_SIZE);

      const terrain = groundGeometry.clone();
      const positions = terrain.attributes.position;

      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i) + group.position.x;
        const z = positions.getZ(i) + group.position.z;
        positions.setY(i, terrainHeight(x, z));
      }

      positions.needsUpdate = true;
      terrain.computeVertexNormals();

      const ground = new THREE.Mesh(terrain, groundMaterial);
      ground.position.set(CHUNK_SIZE / 2, 0, CHUNK_SIZE / 2);
      group.add(ground);

      const treeCount = 9 + Math.floor(random() * 9);
      const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treeCount);
      const canopies = foliageMaterials.map(material =>
        new THREE.InstancedMesh(canopyGeometry, material, treeCount * 5)
      );

      const dummy = new THREE.Object3D();
      const canopyCounts = Array(foliageMaterials.length).fill(0);

      for (let i = 0; i < treeCount; i++) {
        const x = 2 + random() * (CHUNK_SIZE - 4);
        const z = 2 + random() * (CHUNK_SIZE - 4);
        const worldX = group.position.x + x;
        const worldZ = group.position.z + z;
        const baseY = terrainHeight(worldX, worldZ);
        const scale = 0.75 + random() * 1.35;

        dummy.position.set(x, baseY + 1.8 * scale, z);
        dummy.rotation.set(0, random() * Math.PI * 2, (random() - 0.5) * 0.12);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);

        for (let j = 0; j < 5; j++) {
          const angle = j * 2.4 + random() * 0.6;
          const radius = 0.65 + random() * 0.55;
          dummy.position.set(
            x + Math.cos(angle) * radius * scale,
            baseY + (3.1 + random() * 1.2) * scale,
            z + Math.sin(angle) * radius * scale
          );
          dummy.rotation.set(random() * 0.25, random() * Math.PI, random() * 0.25);
          dummy.scale.set(
            scale * (0.8 + random() * 0.55),
            scale * (0.75 + random() * 0.45),
            scale * (0.8 + random() * 0.55)
          );
          dummy.updateMatrix();
          const materialIndex = Math.floor(random() * canopies.length);
          canopies[materialIndex].setMatrixAt(canopyCounts[materialIndex], dummy.matrix);
          canopyCounts[materialIndex]++;
        }
      }

      trunks.instanceMatrix.needsUpdate = true;
      group.add(trunks);

      canopies.forEach((mesh, index) => {
        mesh.count = canopyCounts[index];
        mesh.instanceMatrix.needsUpdate = true;
        group.add(mesh);
      });

      const flowerCount = 45 + Math.floor(random() * 45);
      const flowers = flowerMaterials.map(material =>
        new THREE.InstancedMesh(flowerGeometry, material, flowerCount)
      );
      const stems = new THREE.InstancedMesh(stemGeometry, trunkMaterial, flowerCount);

      for (let i = 0; i < flowerCount; i++) {
        const x = random() * CHUNK_SIZE;
        const z = random() * CHUNK_SIZE;
        const y = terrainHeight(group.position.x + x, group.position.z + z);
        const height = 0.45 + random() * 0.8;

        dummy.position.set(x, y + height / 2, z);
        dummy.rotation.set(0, random() * Math.PI, 0);
        dummy.scale.set(1, height / 0.75, 1);
        dummy.updateMatrix();
        stems.setMatrixAt(i, dummy.matrix);

        dummy.position.y = y + height;
        dummy.scale.setScalar(0.65 + random() * 0.75);
        dummy.updateMatrix();
        flowers[Math.floor(random() * flowers.length)].setMatrixAt(i, dummy.matrix);
      }

      stems.instanceMatrix.needsUpdate = true;
      group.add(stems);
      flowers.forEach(mesh => {
        mesh.instanceMatrix.needsUpdate = true;
        group.add(mesh);
      });

      const mushroomCount = 5 + Math.floor(random() * 7);
      const mushroomStems = new THREE.InstancedMesh(mushroomStemGeometry, mushroomStemMaterial, mushroomCount);
      const mushroomCaps = new THREE.InstancedMesh(mushroomCapGeometry, mushroomMaterial, mushroomCount);

      for (let i = 0; i < mushroomCount; i++) {
        const x = random() * CHUNK_SIZE;
        const z = random() * CHUNK_SIZE;
        const y = terrainHeight(group.position.x + x, group.position.z + z);
        const scale = 0.65 + random() * 1.2;

        dummy.position.set(x, y + 0.32 * scale, z);
        dummy.scale.setScalar(scale);
        dummy.rotation.set(0, random() * Math.PI, 0);
        dummy.updateMatrix();
        mushroomStems.setMatrixAt(i, dummy.matrix);

        dummy.position.y = y + 0.68 * scale;
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        mushroomCaps.setMatrixAt(i, dummy.matrix);
      }

      mushroomStems.instanceMatrix.needsUpdate = true;
      mushroomCaps.instanceMatrix.needsUpdate = true;
      group.add(mushroomStems, mushroomCaps);

      const discoveries: Discovery[] = [];

      if (random() > 0.32) {
        const x = 5 + random() * (CHUNK_SIZE - 10);
        const z = 5 + random() * (CHUNK_SIZE - 10);
        const worldX = group.position.x + x;
        const worldZ = group.position.z + z;
        const crystal = new THREE.Mesh(crystalGeometry, crystalMaterials[Math.floor(random() * 2)]);
        crystal.position.set(x, terrainHeight(worldX, worldZ) + 0.8, z);
        crystal.userData.id = `fragment-${cx}-${cz}`;
        crystal.visible = !initialDiscoveries.includes(crystal.userData.id);
        crystal.userData.name = ["Moonpetal", "Stardust", "Dreamfruit", "Aurora", "Wildheart"][Math.floor(random() * 5)];
        group.add(crystal);
        discoveries.push({
          id: crystal.userData.id,
          name: crystal.userData.name,
          mesh: crystal
        });
      }

      scene.add(group);
      const chunk = { group, discoveries };
      chunks.set(key, chunk);
      targetsRef.current.push(...discoveries);
    };

    const updateChunks = () => {
      const cx = Math.floor(camera.position.x / CHUNK_SIZE);
      const cz = Math.floor(camera.position.z / CHUNK_SIZE);

      for (let x = cx - LOAD_RADIUS; x <= cx + LOAD_RADIUS; x++) {
        for (let z = cz - LOAD_RADIUS; z <= cz + LOAD_RADIUS; z++) {
          createChunk(x, z);
        }
      }

      for (const [key, chunk] of chunks) {
        const [x, z] = key.split(",").map(Number);
        if (Math.abs(x - cx) > LOAD_RADIUS + 1 || Math.abs(z - cz) > LOAD_RADIUS + 1) {
          scene.remove(chunk.group);
          chunk.group.traverse(object => {
            if (object instanceof THREE.Mesh && object.geometry !== groundGeometry) {
              if (object.geometry !== trunkGeometry &&
                  object.geometry !== canopyGeometry &&
                  object.geometry !== flowerGeometry &&
                  object.geometry !== stemGeometry &&
                  object.geometry !== mushroomStemGeometry &&
                  object.geometry !== mushroomCapGeometry &&
                  object.geometry !== crystalGeometry) {
                object.geometry.dispose();
              }
            }
          });
          chunk.group.children.forEach(object => {
            if (object instanceof THREE.Mesh && object.geometry !== groundGeometry) {
              if (object.geometry !== trunkGeometry &&
                  object.geometry !== canopyGeometry &&
                  object.geometry !== flowerGeometry &&
                  object.geometry !== stemGeometry &&
                  object.geometry !== mushroomStemGeometry &&
                  object.geometry !== mushroomCapGeometry &&
                  object.geometry !== crystalGeometry) {
                object.geometry.dispose();
              }
            }
          });
          targetsRef.current = targetsRef.current.filter(target => !chunk.discoveries.includes(target));
          chunks.delete(key);
        }
      }
    };

    updateChunks();

    const starPositions = new Float32Array(1600 * 3);
    for (let i = 0; i < 1600; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 220;
      starPositions[i * 3 + 1] = 8 + Math.random() * 48;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 220;
    }

    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({ color: "#c6eaff", size: 0.11, transparent: true, opacity: 0.72 })
    );
    scene.add(stars);

    const motePositions = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 70;
      motePositions[i * 3 + 1] = Math.random() * 15;
      motePositions[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }

    const moteGeometry = new THREE.BufferGeometry();
    moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
    const motes = new THREE.Points(
      moteGeometry,
      new THREE.PointsMaterial({
        color: "#8dffe5",
        size: 0.12,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    scene.add(motes);

    const keys = new Set<string>();
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(key)) {
        keys.add(key);
        event.preventDefault();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      camera.aspect = rect.width / Math.max(rect.height, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(rect.width, rect.height, false);
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();

    const clock = new THREE.Clock();
    let raf = 0;
    let elapsed = 0;
    let breathingPhase = 0;
    let smoothedBreathingFrequency = 1.5;
    let lastChunkX = Infinity;
    let lastChunkZ = Infinity;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.04);
      elapsed += delta;

      camera.rotation.order = "YXZ";
      camera.rotation.y = yawRef.current;
      camera.rotation.x = pitchRef.current;

      const speed = keys.has("shift") ? 11 : 5;
      if (keys.has("w") || keys.has("arrowup")) camera.translateZ(-speed * delta);
      if (keys.has("s") || keys.has("arrowdown")) camera.translateZ(speed * delta);
      if (keys.has("a") || keys.has("arrowleft")) camera.translateX(-speed * delta);
      if (keys.has("d") || keys.has("arrowright")) camera.translateX(speed * delta);

      camera.position.y = terrainHeight(camera.position.x, camera.position.z) + 1.8;

      const currentChunkX = Math.floor(camera.position.x / CHUNK_SIZE);
      const currentChunkZ = Math.floor(camera.position.z / CHUNK_SIZE);
      if (currentChunkX !== lastChunkX || currentChunkZ !== lastChunkZ) {
        updateChunks();
        lastChunkX = currentChunkX;
        lastChunkZ = currentChunkZ;
      }

      motes.position.set(camera.position.x, 0, camera.position.z);
      stars.position.set(camera.position.x, 0, camera.position.z);
      motes.rotation.y = Math.sin(elapsed * 0.08) * 0.08;
      stars.rotation.y = Math.sin(elapsed * 0.025) * 0.025;
      const liveSignal = signalRef.current;
      if (liveSignal.status === "processing" &&
          liveSignal.breathingStable === true &&
          liveSignal.breathingRate !== null) {
        adaptiveRef.current = smoothSignal(adaptiveRef.current, {
          value: liveSignal.breathingRate,
          stable: true,
          timestamp: liveSignal.breathingUpdatedAt ?? 0
        });
      }

      const adaptiveSignal = getAdaptiveSignal(adaptiveRef.current);
      const adaptiveFrequency = getAdaptiveFrequency(adaptiveSignal);

      if (adaptiveFrequency !== null) {
        const targetFrequency = adaptiveFrequency * Math.PI * 2;
        const smoothing = 1 - Math.exp(-delta * 0.8);
        smoothedBreathingFrequency += (targetFrequency - smoothedBreathingFrequency) * smoothing;
        breathingPhase += smoothedBreathingFrequency * delta;
        glow.intensity = 23 + Math.sin(breathingPhase) * 6;
      } else {
        smoothedBreathingFrequency = 1.5;
        glow.intensity = 23 + Math.sin(elapsed * 1.5) * 6;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      chunks.clear();
      targetsRef.current = [];
      scene.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          if (object.geometry !== groundGeometry &&
              object.geometry !== trunkGeometry &&
              object.geometry !== branchGeometry &&
              object.geometry !== canopyGeometry &&
              object.geometry !== flowerGeometry &&
              object.geometry !== stemGeometry &&
              object.geometry !== mushroomStemGeometry &&
              object.geometry !== mushroomCapGeometry &&
              object.geometry !== crystalGeometry) {
            object.geometry.dispose();
          }
        }
      });
      groundGeometry.dispose();
      trunkGeometry.dispose();
      branchGeometry.dispose();
      canopyGeometry.dispose();
      flowerGeometry.dispose();
      stemGeometry.dispose();
      mushroomStemGeometry.dispose();
      mushroomCapGeometry.dispose();
      crystalGeometry.dispose();
      starGeometry.dispose();
      moteGeometry.dispose();
      groundMaterial.dispose();
      trunkMaterial.dispose();
      foliageMaterials.forEach(material => material.dispose());
      flowerMaterials.forEach(material => material.dispose());
      mushroomMaterial.dispose();
      mushroomStemMaterial.dispose();
      crystalMaterials.forEach(material => material.dispose());
      renderer.dispose();
      cameraRef.current = null;
      chunks.clear();
    };
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = true;
    movedRef.current = false;
    lastPointerRef.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    const dx = event.clientX - lastPointerRef.current.x;
    const dy = event.clientY - lastPointerRef.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) movedRef.current = true;
    yawRef.current -= dx * 0.0035;
    pitchRef.current = THREE.MathUtils.clamp(pitchRef.current - dy * 0.003, -0.8, 0.8);
    lastPointerRef.current = { x: event.clientX, y: event.clientY };
  };

  const handlePointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = false;
    if (movedRef.current) return;

    const rect = event.currentTarget.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    const camera = cameraRef.current;
    if (!camera) return;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(targetsRef.current.map(target => target.mesh));

    if (!hits.length) {
      setMessage("Look around. The garden is full of little secrets.");
      return;
    }

    const target = targetsRef.current.find(item => item.mesh === hits[0].object);
    if (!target || found.includes(target.id)) {
      setMessage("This fragment is already part of your garden.");
      return;
    }

    target.mesh.visible = false;
    const next = [...found, target.id];
    setFound(next);
    onDiscovery(target.id);
    setMessage(`${target.name} has found its way home.`);
    if (next.length === 5) setMessage("The wilds are beginning to remember you.");
  };

  const handleWheel = (event: WheelEvent<HTMLCanvasElement>) => {
    const camera = cameraRef.current;
    if (!camera) return;
    camera.translateZ(event.deltaY * 0.008);
  };

  const reset = () => {
    yawRef.current = 0;
    pitchRef.current = 0;
    if (cameraRef.current) cameraRef.current.position.set(0, terrainHeight(0, 8) + 1.8, 8);
    setFound(initialDiscoveries);
    setMessage("Your view has been reset. Your discoveries remain.");
    targetsRef.current.forEach(target => {
      target.mesh.visible = !initialDiscoveries.includes(target.id);
    });
  };

  const breathingAge = signal.breathingUpdatedAt === null
    ? Infinity
    : Date.now() - signal.breathingUpdatedAt;
  const pulseAge = signal.pulseUpdatedAt === null
    ? Infinity
    : Date.now() - signal.pulseUpdatedAt;
  const breathingLive =
    signal.status === "processing" &&
    signal.breathingStable === true &&
    signal.breathingRate !== null &&
    Number.isFinite(signal.breathingRate) &&
    signal.breathingRate > 0 &&
    breathingAge <= 8000;
  const pulseLive =
    signal.status === "processing" &&
    signal.pulseStable === true &&
    signal.pulseRate !== null &&
    Number.isFinite(signal.pulseRate) &&
    pulseAge <= 8000;
  const signalLabel = breathingLive
    ? "LIVE BREATHING INPUT"
    : signal.status === "processing"
      ? "WAITING FOR STABLE SIGNAL"
      : signal.status === "connecting" || signal.status === "starting"
        ? "CONNECTING TO PRESAGE"
        : signal.status === "missing-key"
          ? "API KEY NOT CONFIGURED"
          : signal.status === "error"
            ? "SIGNAL PAUSED"
            : "AMBIENT MODE";
  const canStopSignals = signal.status === "processing" ||
    signal.status === "connecting" ||
    signal.status === "starting";

  return (
    <main className="dream-garden">
      <canvas
        ref={canvasRef}
        className="dream-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => { draggingRef.current = false; }}
        onWheel={handleWheel}
      />
      <div className="dream-vignette" />
      <header className="dream-header">
        <div className="dream-brand"><span className="dream-brand-mark"><Sparkles size={17} /></span><span>STATE<span className="dream-brand-slash">//</span>PLAY</span></div>
        <div className="dream-location"><span className="dream-live-dot" /> THE SNOWLIT GROVE <span>·</span> AN UNKNOWN PLACE</div>
        <button className="dream-exit-button" onClick={onExit}><ArrowLeft size={15} /> EXIT GARDEN</button>
        <button className="dream-icon-button" onClick={() => setShowHelp(!showHelp)}><Compass size={15} /> {showHelp ? "CONTROLS ON" : "CONTROLS"}</button>
      </header>
      <section className="dream-signal-panel">
        <div className="dream-signal-heading">
          <span className={`dream-signal-dot ${breathingLive ? "is-live" : ""}`} />
          <span>{signalLabel}</span>
        </div>
        <div className="dream-signal-values">
          <div>
            <strong>{breathingLive ? signal.breathingRate!.toFixed(1) : "—"}</strong>
            <span>BREATHS / MIN</span>
          </div>
          <div>
            <strong>{pulseLive ? signal.pulseRate!.toFixed(0) : "—"}</strong>
            <span>PULSE BPM</span>
          </div>
        </div>
        <p>
          {breathingLive
            ? "Garden light is following your measured breathing rhythm."
            : "The garden keeps its ambient rhythm until a stable breathing signal is available."}
        </p>
        {canStopSignals ? (
          <button className="dream-signal-button" onClick={onStopSignals}>STOP CAMERA SIGNAL</button>
        ) : signal.status === "missing-key" ? (
          <span className="dream-signal-note">Configure the Presage key to enable live signals.</span>
        ) : (
          <button className="dream-signal-button" onClick={onConnectSignals}>CONNECT CAMERA</button>
        )}
      </section>
      <div className="dream-topline"><span>AN UNWIND EXPERIENCE</span><span>WORLD 01 <i>/</i> THE FIRST GARDEN</span></div>
      <section className="dream-intro">
        <p className="dream-eyebrow">A PLACE BETWEEN SLEEP AND STARS</p>
        <h1>Enter the Lumen Wilds.</h1>
        <p>There are things here that have been waiting for you.</p>
      </section>
      <section className="dream-objective">
        <div className="dream-objective-heading"><Sparkles size={15} /> YOUR FIRST JOURNEY</div>
        <h2>{found.length >= 5 ? "The garden remembers you." : "Find the fragments. Awaken the garden."}</h2>
        <div className="dream-progress">
          {Array.from({ length: 5 }, (_, index) => <span key={index} className={index < found.length ? "found" : ""} />)}
        </div>
        <div className="dream-progress-label">{found.length} FRAGMENTS DISCOVERED</div>
        <p className="dream-message">{message}</p>
        <button className="dream-reset" onClick={reset}><RotateCcw size={14} /> RESTART JOURNEY</button>
      </section>
      {showHelp && <div className="dream-controls">
        <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>MOVE</span></div>
        <div><MousePointer2 size={15} /><span>DRAG TO LOOK</span></div>
        <div><span>SCROLL TO TRAVEL</span></div>
        <div><span>CLICK CRYSTALS TO DISCOVER</span></div>
      </div>}
      <div className="dream-reticle" />
      <div className="dream-discovery"><span>EXPLORE THE WILDS · FOLLOW THE LIGHT</span><span>AN EXPERIMENT IN PLAY, PRESENCE & WONDER</span></div>
    </main>
  );
}
