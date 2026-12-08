import * as THREE from "three";

/**
 * Rule 01 BAHAN:
 * "Add noise, dirt and roughness variation to every material. No flat colors."
 *
 * Every material in Di Rongawi: Ujian is created through deterministic seeded
 * procedural textures (albedo noise + dirt accumulation, roughness map, and
 * micro-bump map) so zero surfaces ever look like flat untextured plastic.
 */

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valueNoise2D(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm2D(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq, seed + i * 31);
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

export type MaterialRecipe = {
  key: string;
  baseColor: string;
  dirtColor?: string;
  noiseAmount?: number;
  dirtAmount?: number;
  baseRoughness?: number;
  roughnessVar?: number;
  metalness?: number;
  bumpScale?: number;
  pattern?: "fbm" | "wood" | "fabric" | "tile" | "asphalt" | "grass" | "hair" | "leather";
  repeat?: [number, number];
  size?: number;
  seed?: number;
};

const materialCache = new Map<string, THREE.MeshStandardMaterial>();
const textureCache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return [canvas, ctx];
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function getProceduralMaterial(recipe: MaterialRecipe): THREE.MeshStandardMaterial {
  const repX = recipe.repeat?.[0] ?? 1;
  const repY = recipe.repeat?.[1] ?? 1;
  const cacheKey = `${recipe.key}_${repX}x${repY}`;
  const existing = materialCache.get(cacheKey);
  if (existing) return existing;

  const size = recipe.size ?? 192;
  const seed = recipe.seed ?? 101;
  const pattern = recipe.pattern ?? "fbm";
  const noiseAmt = recipe.noiseAmount ?? 0.14;
  const dirtAmt = recipe.dirtAmount ?? 0.18;
  const baseRough = recipe.baseRoughness ?? 0.72;
  const roughVar = recipe.roughnessVar ?? 0.18;

  const base = new THREE.Color(recipe.baseColor);
  const dirt = new THREE.Color(recipe.dirtColor ?? "#3a3126");

  const [albedoCanvas, aCtx] = makeCanvas(size, size);
  const [roughCanvas, rCtx] = makeCanvas(size, size);
  const [bumpCanvas, bCtx] = makeCanvas(size, size);

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const idx = (y * size + x) * 4;

      const macro = fbm2D(nx * 5.0, ny * 5.0, seed, 4);
      const micro = hash2(x, y, seed + 777);

      let struct = macro;
      if (pattern === "wood") {
        const ring = Math.sin((ny * 26 + macro * 4.2) * Math.PI) * 0.5 + 0.5;
        const streak = fbm2D(nx * 3.0, ny * 22.0, seed + 13, 3);
        struct = ring * 0.45 + streak * 0.55;
      } else if (pattern === "fabric") {
        const warp = Math.sin(x * 1.45) * 0.5 + 0.5;
        const weft = Math.sin(y * 1.45) * 0.5 + 0.5;
        struct = macro * 0.65 + (warp * 0.5 + weft * 0.5) * 0.35;
      } else if (pattern === "tile") {
        const ridge = Math.sin(nx * Math.PI * 8) * 0.5 + 0.5;
        const row = (Math.floor(ny * 6) % 2) * 0.08;
        struct = macro * 0.55 + ridge * 0.35 + row;
      } else if (pattern === "asphalt") {
        const pebble = hash2(x >> 1, y >> 1, seed + 91);
        struct = macro * 0.45 + pebble * 0.4 + micro * 0.15;
      } else if (pattern === "grass") {
        const blade = fbm2D(nx * 18, ny * 18, seed + 41, 3);
        struct = macro * 0.45 + blade * 0.55;
      } else if (pattern === "hair") {
        const strand = fbm2D(nx * 36, ny * 5, seed + 19, 3);
        struct = strand * 0.7 + macro * 0.3;
      } else if (pattern === "leather") {
        const pebble = fbm2D(nx * 24, ny * 24, seed + 61, 2);
        struct = pebble * 0.65 + macro * 0.35;
      }

      // Dirt blotches + bottom edge grime
      const dirtNoise = fbm2D(nx * 3.5 + 4.1, ny * 3.5 + 1.7, seed + 503, 3);
      const dirtMask = Math.max(0, (dirtNoise - 0.42) * 1.75) * dirtAmt;

      const delta = (struct - 0.5) * 2.0 * noiseAmt + (micro - 0.5) * (noiseAmt * 0.45);
      const rCol = Math.max(0, Math.min(1, base.r + delta)) * (1 - dirtMask) + dirt.r * dirtMask;
      const gCol = Math.max(0, Math.min(1, base.g + delta)) * (1 - dirtMask) + dirt.g * dirtMask;
      const bCol = Math.max(0, Math.min(1, base.b + delta)) * (1 - dirtMask) + dirt.b * dirtMask;

      aImg.data[idx] = clampByte(rCol * 255);
      aImg.data[idx + 1] = clampByte(gCol * 255);
      aImg.data[idx + 2] = clampByte(bCol * 255);
      aImg.data[idx + 3] = 255;

      // Roughness variation (dirty areas become rougher, worn areas vary)
      const rVal = Math.max(
        0.08,
        Math.min(0.98, baseRough + (struct - 0.5) * roughVar + dirtMask * 0.25 + (micro - 0.5) * 0.06),
      );
      const rByte = clampByte(rVal * 255);
      rImg.data[idx] = rByte;
      rImg.data[idx + 1] = rByte;
      rImg.data[idx + 2] = rByte;
      rImg.data[idx + 3] = 255;

      // Bump map
      const bByte = clampByte((struct * 0.8 + micro * 0.2) * 255);
      bImg.data[idx] = bByte;
      bImg.data[idx + 1] = bByte;
      bImg.data[idx + 2] = bByte;
      bImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const setupTex = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const mat = new THREE.MeshStandardMaterial({
    map: setupTex(albedoCanvas, true),
    roughnessMap: setupTex(roughCanvas, false),
    bumpMap: setupTex(bumpCanvas, false),
    bumpScale: recipe.bumpScale ?? 0.015,
    roughness: 1.0,
    metalness: recipe.metalness ?? 0.02,
  });

  materialCache.set(cacheKey, mat);
  return mat;
}

/** Pre-configured material palette for Rongawi world & characters */
export const MATS = {
  classroomWall: () =>
    getProceduralMaterial({
      key: "classroom_wall",
      baseColor: "#f2ebd8",
      dirtColor: "#c5b99d",
      noiseAmount: 0.08,
      dirtAmount: 0.18,
      baseRoughness: 0.82,
      roughnessVar: 0.16,
      bumpScale: 0.012,
      repeat: [2, 2],
      seed: 11,
    }),
  classroomDado: () =>
    getProceduralMaterial({
      key: "classroom_dado",
      baseColor: "#9c8f79",
      dirtColor: "#6e6352",
      noiseAmount: 0.1,
      dirtAmount: 0.24,
      baseRoughness: 0.78,
      roughnessVar: 0.16,
      bumpScale: 0.014,
      repeat: [3, 1],
      seed: 12,
    }),
  concreteFloor: () =>
    getProceduralMaterial({
      key: "concrete_floor",
      baseColor: "#cfc9bd",
      dirtColor: "#948d7f",
      noiseAmount: 0.12,
      dirtAmount: 0.28,
      baseRoughness: 0.65,
      roughnessVar: 0.24,
      bumpScale: 0.018,
      repeat: [4, 4],
      seed: 14,
    }),
  ceilingPlaster: () =>
    getProceduralMaterial({
      key: "ceiling",
      baseColor: "#efeae0",
      dirtColor: "#d3cab9",
      noiseAmount: 0.07,
      dirtAmount: 0.15,
      baseRoughness: 0.85,
      roughnessVar: 0.12,
      repeat: [3, 3],
      seed: 15,
    }),
  deskOak: () =>
    getProceduralMaterial({
      key: "desk_oak",
      baseColor: "#d39b56",
      dirtColor: "#8b5d2b",
      pattern: "wood",
      noiseAmount: 0.16,
      dirtAmount: 0.24,
      baseRoughness: 0.54,
      roughnessVar: 0.22,
      bumpScale: 0.016,
      seed: 21,
    }),
  teacherTeak: () =>
    getProceduralMaterial({
      key: "teacher_teak",
      baseColor: "#7a4c2d",
      dirtColor: "#4b2c17",
      pattern: "wood",
      noiseAmount: 0.15,
      dirtAmount: 0.22,
      baseRoughness: 0.48,
      roughnessVar: 0.2,
      bumpScale: 0.015,
      seed: 22,
    }),
  asphalt: () =>
    getProceduralMaterial({
      key: "asphalt",
      baseColor: "#46494e",
      dirtColor: "#2e2d29",
      pattern: "asphalt",
      noiseAmount: 0.16,
      dirtAmount: 0.3,
      baseRoughness: 0.85,
      roughnessVar: 0.16,
      bumpScale: 0.03,
      repeat: [4, 16],
      seed: 31,
    }),
  sidewalk: () =>
    getProceduralMaterial({
      key: "sidewalk",
      baseColor: "#aba79d",
      dirtColor: "#6d685c",
      noiseAmount: 0.14,
      dirtAmount: 0.35,
      baseRoughness: 0.78,
      roughnessVar: 0.2,
      bumpScale: 0.02,
      repeat: [2, 16],
      seed: 32,
    }),
  grass: () =>
    getProceduralMaterial({
      key: "grass",
      baseColor: "#537c3b",
      dirtColor: "#6a5f37",
      pattern: "grass",
      noiseAmount: 0.18,
      dirtAmount: 0.28,
      baseRoughness: 0.88,
      roughnessVar: 0.12,
      bumpScale: 0.028,
      repeat: [8, 8],
      seed: 33,
    }),
  terracottaRoof: () =>
    getProceduralMaterial({
      key: "terracotta_roof",
      baseColor: "#b85035",
      dirtColor: "#593326",
      pattern: "tile",
      noiseAmount: 0.15,
      dirtAmount: 0.32,
      baseRoughness: 0.68,
      roughnessVar: 0.22,
      bumpScale: 0.032,
      repeat: [3, 2],
      seed: 34,
    }),
  houseWall: (variant: "cream" | "sage" | "peach" | "blue" | "ochre") => {
    const palette = {
      cream: "#e7dec9",
      sage: "#b9c8b4",
      peach: "#dfb7a2",
      blue: "#adc0cf",
      ochre: "#dec68d",
    };
    return getProceduralMaterial({
      key: `house_${variant}`,
      baseColor: palette[variant],
      dirtColor: "#6e6553",
      noiseAmount: 0.12,
      dirtAmount: 0.26,
      baseRoughness: 0.82,
      roughnessVar: 0.16,
      bumpScale: 0.015,
      repeat: [2, 2],
      seed: 40 + variant.length,
    });
  },
  paintedMetal: (color: string, key: string) =>
    getProceduralMaterial({
      key: `metal_${key}`,
      baseColor: color,
      dirtColor: "#463d34",
      noiseAmount: 0.1,
      dirtAmount: 0.24,
      baseRoughness: 0.45,
      roughnessVar: 0.24,
      metalness: 0.42,
      bumpScale: 0.01,
      seed: 51,
    }),
  fabric: (color: string, key: string, dirt = 0.16) =>
    getProceduralMaterial({
      key: `fabric_${key}`,
      baseColor: color,
      dirtColor: "#4f463d",
      pattern: "fabric",
      noiseAmount: 0.1,
      dirtAmount: dirt,
      baseRoughness: 0.82,
      roughnessVar: 0.14,
      bumpScale: 0.012,
      seed: 61 + key.length,
    }),
  skin: (tone: string, key: string) =>
    getProceduralMaterial({
      key: `skin_${key}`,
      baseColor: tone,
      dirtColor: "#a46a47",
      noiseAmount: 0.06,
      dirtAmount: 0.1,
      baseRoughness: 0.56,
      roughnessVar: 0.12,
      bumpScale: 0.005,
      seed: 71 + key.length,
    }),
  hair: (color: string, key: string) =>
    getProceduralMaterial({
      key: `hair_${key}`,
      baseColor: color,
      dirtColor: "#141210",
      pattern: "hair",
      noiseAmount: 0.14,
      dirtAmount: 0.18,
      baseRoughness: 0.46,
      roughnessVar: 0.18,
      bumpScale: 0.014,
      seed: 81 + key.length,
    }),
  basketball: () =>
    getProceduralMaterial({
      key: "basketball",
      baseColor: "#cf6228",
      dirtColor: "#5c2e16",
      pattern: "leather",
      noiseAmount: 0.15,
      dirtAmount: 0.28,
      baseRoughness: 0.62,
      roughnessVar: 0.22,
      bumpScale: 0.025,
      seed: 91,
    }),
  paper: () =>
    getProceduralMaterial({
      key: "paper",
      baseColor: "#ede7d8",
      dirtColor: "#b8ae96",
      pattern: "fabric",
      noiseAmount: 0.08,
      dirtAmount: 0.2,
      baseRoughness: 0.84,
      roughnessVar: 0.12,
      bumpScale: 0.008,
      seed: 95,
    }),
  chickenFeather: (color: string, key: string) =>
    getProceduralMaterial({
      key: `feather_${key}`,
      baseColor: color,
      dirtColor: "#634c33",
      pattern: "hair",
      noiseAmount: 0.15,
      dirtAmount: 0.22,
      baseRoughness: 0.72,
      roughnessVar: 0.16,
      bumpScale: 0.015,
      seed: 99,
    }),
};

export function getWhiteboardMaterial(mode: "normal" | "avg90" | "avg41" | "exambro"): THREE.MeshStandardMaterial {
  const key = `whiteboard_${mode}`;
  if (materialCache.has(key)) return materialCache.get(key)!;

  const [canvas, ctx] = makeCanvas(512, 256);
  // Subtle dirty whiteboard gradient + dry-erase smudges
  ctx.fillStyle = "#f2efe8";
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 160; i++) {
    const sx = hash2(i, 1, 202) * 512;
    const sy = hash2(i, 2, 202) * 256;
    const r = 12 + hash2(i, 3, 202) * 32;
    ctx.fillStyle = `rgba(180,178,172,${0.03 + hash2(i, 4, 202) * 0.05})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#2b3b75";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText("UJIAN TENGAH SEMESTER", 256, 56);

  ctx.font = "bold 20px sans-serif";
  ctx.fillStyle = "#444";
  ctx.fillText("SMP NEGERI RONGAWI", 256, 88);

  if (mode === "avg90") {
    ctx.fillStyle = "#1d7a46";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText("RATA-RATA KELAS: 90", 256, 160);
  } else if (mode === "avg41") {
    ctx.fillStyle = "#c02929";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText("RATA-RATA KELAS: 41", 256, 160);
  } else if (mode === "exambro") {
    ctx.fillStyle = "#c02929";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("WAJIB PAKAI EXAMBRO!", 256, 152);
    ctx.font = "bold 18px sans-serif";
    ctx.fillStyle = "#333";
    ctx.fillText("KELUAR APLIKASI = ALARM BUNYI", 256, 192);
  } else {
    ctx.fillStyle = "#b8362c";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText("DILARANG MENYONTEK!", 256, 154);
    ctx.font = "18px sans-serif";
    ctx.fillStyle = "#444";
    ctx.fillText("Kerjakan dengan jujur dan tenang.", 256, 190);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  // Reuse plaster roughness/bump variation so board isn't flat
  const roughBase = MATS.classroomWall().roughnessMap!;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughnessMap: roughBase,
    roughness: 0.32,
    metalness: 0.04,
  });
  materialCache.set(key, mat);
  return mat;
}

export type PhoneScreenMode =
  | "exambro_locked"
  | "browser_clock"
  | "alarm_red"
  | "exambre_home"
  | "exambre_tutor"
  | "exambre_sim"
  | "exambre_camera";

export function getPhoneScreenMaterial(mode: PhoneScreenMode): THREE.MeshStandardMaterial {
  const key = `phone_${mode}`;
  if (materialCache.has(key)) return materialCache.get(key)!;

  const [canvas, ctx] = makeCanvas(256, 512);

  if (mode === "exambro_locked") {
    ctx.fillStyle = "#111b2e";
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = "#1d3357";
    ctx.fillRect(16, 26, 224, 62);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXAMBRO LOCK", 128, 65);
    ctx.fillStyle = "#2b426b";
    ctx.fillRect(20, 114, 216, 270);
    ctx.fillStyle = "#e6eefc";
    ctx.font = "16px sans-serif";
    ctx.fillText("Soal 14 / 40", 128, 154);
    ctx.fillStyle = "#94b4e8";
    ctx.fillRect(36, 182, 184, 16);
    ctx.fillRect(36, 210, 150, 16);
    ctx.fillRect(36, 238, 170, 16);
    ctx.fillStyle = "#e5484d";
    ctx.fillRect(36, 405, 184, 54);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("LAYAR TERKUNCI", 128, 439);
  } else if (mode === "browser_clock") {
    ctx.fillStyle = "#f2f4f8";
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = "#3867d6";
    ctx.fillRect(0, 0, 256, 68);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Browser - jam.com", 128, 42);
    ctx.fillStyle = "#1c2230";
    ctx.font = "bold 56px monospace";
    ctx.fillText("09:14", 128, 220);
    ctx.font = "18px sans-serif";
    ctx.fillStyle = "#5b6474";
    ctx.fillText("\"Cuma lihat jam\"", 128, 275);
  } else if (mode === "alarm_red") {
    ctx.fillStyle = "#b91414";
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = "#ffe600";
    ctx.beginPath();
    ctx.moveTo(128, 95);
    ctx.lineTo(208, 235);
    ctx.lineTo(48, 235);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.font = "bold 62px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", 128, 218);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("ALARM AKTIF!", 128, 305);
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("KELUAR DARI EXAMBRO", 128, 345);
  } else if (mode === "exambre_home") {
    ctx.fillStyle = "#131c2e";
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.roundRect(58, 120, 140, 140, 28);
    ctx.fill();
    ctx.fillStyle = "#0b1322";
    ctx.font = "bold 64px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("E", 128, 212);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText("Exambre", 128, 315);
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "16px sans-serif";
    ctx.fillText("Latihan & Tutor AI", 128, 352);
  } else if (mode === "exambre_tutor") {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, 256, 72);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 22px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TUTOR AI EXAMBRE", 128, 44);
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(20, 102, 216, 95);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("Kenapa salah?", 128, 138);
    ctx.font = "14px sans-serif";
    ctx.fillText("Rumus seharusnya x² + 2x", 128, 168);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(20, 220, 216, 150);
    ctx.fillStyle = "#a5f3fc";
    ctx.fillText("Penjelasan sabar,", 128, 266);
    ctx.fillText("tanpa menghela napas.", 128, 294);
  } else if (mode === "exambre_sim") {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(18, 28, 220, 68);
    ctx.fillStyle = "#111";
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "center";
    ctx.fillText("WAKTU: 14:52", 128, 70);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(18, 120, 220, 260);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 18px sans-serif";
    ctx.fillText("SIMULASI UJIAN", 128, 160);
    ctx.fillStyle = "#34d399";
    ctx.fillRect(36, 200, 184, 42);
    ctx.fillStyle = "#111";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("ULANG SOAL SALAH", 128, 227);
  } else {
    // exambre_camera
    ctx.fillStyle = "#14181f";
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 70, 208, 270);
    ctx.fillStyle = "#e8e4d8";
    ctx.fillRect(42, 92, 172, 220);
    ctx.fillStyle = "#222";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HALAMAN SOAL", 128, 140);
    ctx.fillText("1. 2x + 4 = 10", 128, 180);
    ctx.fillText("2. Luas = p x l", 128, 215);
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.arc(128, 420, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0b1322";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("FOTO", 128, 426);
  }

  // Add subtle glass smudge noise overlay
  for (let i = 0; i < 90; i++) {
    const x = hash2(i, 5, 310) * 256;
    const y = hash2(i, 6, 310) * 512;
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fillRect(x, y, 16, 16);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color("#ffffff"),
    emissiveIntensity: 0.78,
    roughnessMap: MATS.paintedMetal("#222", "glass_smudge").roughnessMap!,
    roughness: 0.22,
    metalness: 0.08,
  });
  materialCache.set(key, mat);
  return mat;
}

export function getCheatNoteMaterial(): THREE.MeshStandardMaterial {
  const key = "cheat_note";
  if (materialCache.has(key)) return materialCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = "#efe9d8";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#88aacc";
  ctx.lineWidth = 2;
  for (let y = 32; y < 256; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#1d3d8c";
  ctx.font = "bold 20px monospace";
  ctx.fillText("a² + b² = c²", 18, 56);
  ctx.fillText("E = mc²", 18, 112);
  ctx.fillText("F = m . a", 18, 168);
  ctx.fillText("sin² + cos² = 1", 18, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughnessMap: MATS.paper().roughnessMap!,
    bumpMap: MATS.paper().bumpMap!,
    bumpScale: 0.01,
    roughness: 0.88,
  });
  materialCache.set(key, mat);
  return mat;
}

export function getCrosswordMaterial(): THREE.MeshStandardMaterial {
  const key = "crossword";
  if (materialCache.has(key)) return materialCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = "#dcd5c4";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#222";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("TEKA-TEKI SILANG", 22, 34);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const x = 28 + c * 32;
      const y = 52 + r * 32;
      const black = hash2(c, r, 412) > 0.72;
      ctx.fillStyle = black ? "#2b2a27" : "#f5f1e6";
      ctx.fillRect(x, y, 30, 30);
      ctx.strokeStyle = "#333";
      ctx.strokeRect(x, y, 30, 30);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughnessMap: MATS.paper().roughnessMap!,
    bumpMap: MATS.paper().bumpMap!,
    bumpScale: 0.01,
    roughness: 0.9,
  });
  materialCache.set(key, mat);
  return mat;
}

export function clearTextureCache() {
  textureCache.forEach((t) => t.dispose());
  textureCache.clear();
}


/** Blue-ink handwritten formulas on transparent paper: used for arm / thigh / back cheat notes. */
export function getFormulaMaterial(): THREE.MeshStandardMaterial {
  const key = "formula_scribble";
  if (materialCache.has(key)) return materialCache.get(key)!;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = "#1c3fa8";
  ctx.font = "italic bold 34px 'Comic Sans MS', 'Segoe Print', cursive";
  const lines = ["a² + b² = c²", "x = -b ± √D", "6 × 7 = 42", "v = s / t", "F = m · a"];
  lines.forEach((l, i) => {
    ctx.save();
    ctx.translate(14 + (i % 2) * 8, 44 + i * 46);
    ctx.rotate(((i % 3) - 1) * 0.05);
    ctx.fillText(l, 0, 0);
    ctx.restore();
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.8,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  materialCache.set(key, mat);
  return mat;
}
