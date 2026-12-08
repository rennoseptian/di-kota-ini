// Local test renders (sandbox/dev only). Bundles once, renders many stills fast.
// Usage: node scripts/test-stills.mjs --frames=1500,2200 [--samples=2] [--scale=0.55] [--bounces=3] [--tag=name]
// Needs a Chromium: set CHROME=/path/to/chrome (defaults to /tmp/chromium). Offline fonts are stubbed temporarily.
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";

const arg = (k, d) => {
  const a = process.argv.find((x) => x.startsWith(`--${k}=`));
  return a ? a.split("=").slice(1).join("=") : d;
};
const frames = arg("frames", "1500").split(",").map(Number);
const samples = Number(arg("samples", "2"));
const scale = Number(arg("scale", "0.55"));
const bounces = Number(arg("bounces", "3"));
const tag = arg("tag", "");
const camArg = arg("cam", ""); // "x,y,z;tx,ty,tz"
const debugCamera = camArg
  ? (([p, t]) => ({ pos: p.split(",").map(Number), target: t.split(",").map(Number) }))(camArg.split(";"))
  : undefined;
const chrome = process.env.CHROME || "/tmp/chromium";
const outDir = arg("out", "/tmp/shots");
fs.mkdirSync(outDir, { recursive: true });

const sub = "src/DiRongawiUjian/components/SubtitleOverlay.tsx";
const orig = fs.readFileSync(sub, "utf8");
const stub = orig
  .replace('import { loadFont } from "@remotion/google-fonts/Montserrat";\n', "")
  .replace(/const \{ fontFamily \} = loadFont\([^;]*\);/s, 'const fontFamily = "Arial, Helvetica, sans-serif";');
if (process.env.KEEP_FONT !== "1") fs.writeFileSync(sub, stub);
try {
  const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
  const inputProps = { pathtraceSamples: samples, pathtraceScale: scale, bounces, ...(debugCamera ? { debugCamera } : {}) };
  const composition = await selectComposition({
    serveUrl, id: "DiRongawiUjian", inputProps,
    browserExecutable: chrome, chromiumOptions: { gl: "swangle" },
  });
  for (const frame of frames) {
    const t0 = Date.now();
    const output = path.join(outDir, `f${frame}${tag ? "_" + tag : ""}.png`);
    await renderStill({
      composition, serveUrl, output, frame, inputProps,
      browserExecutable: chrome, chromiumOptions: { gl: "swangle" }, timeoutInMilliseconds: 240000,
    });
    console.log(`frame ${frame} -> ${output} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
} finally {
  fs.writeFileSync(sub, orig);
}
