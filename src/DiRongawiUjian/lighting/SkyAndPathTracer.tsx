import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useThree } from "@react-three/fiber";
import { continueRender, delayRender, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { WebGLPathTracer } from "three-gpu-pathtracer";

type SkyAndPathTracerProps = {
  /** Sun elevation in degrees above horizon (default 38° late-morning sun) */
  sunElevationDeg?: number;
  /** Sun azimuth in degrees */
  sunAzimuthDeg?: number;
  /**
   * Number of Monte Carlo path-tracing samples per frame.
   * > 0 enables WebGLPathTracer (1 sun + real sky + multi-bounce GI).
   * 0 uses fast WebGL raster preview with sky PMREM bounce.
   */
  pathtraceSamples?: number;
  /** Path-tracer internal resolution scale (0.5 - 1.0) */
  pathtraceScale?: number;
  /** Max light bounces for path tracing */
  bounces?: number;
};

/**
 * Generates an equirectangular physical sky + ground bounce DataTexture (UnsignedByteType)
 * compatible with both WebGLPathTracer (via EquirectHdrInfoUniform) and Three.js WebGLRenderer
 * across hardware GPUs and SwiftShader software WebGL.
 */
function createPhysicalSkyTexture(sunDir: THREE.Vector3): THREE.DataTexture {
  const width = 512;
  const height = 256;
  const data = new Uint8Array(width * height * 4);

  const zenith = new THREE.Color("#2b6cb8");
  const midSky = new THREE.Color("#73a8db");
  const horizon = new THREE.Color("#dce8f2");
  const sunTint = new THREE.Color("#fff5dc");
  const groundAlbedo = new THREE.Color("#6b6454");
  const c = new THREE.Color();
  const dir = new THREE.Vector3();
  const polar = new THREE.Spherical();

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    // Equirectangular: y=0 is bottom (-PI/2) when flipY=false, y=height-1 is zenith (+PI/2)
    polar.phi = (1.0 - v) * Math.PI;
    polar.radius = 1.0;

    for (let x = 0; x < width; x++) {
      const u = x / width - 0.5;
      polar.theta = u * Math.PI * 2.0;

      dir.setFromSpherical(polar).normalize();
      const cosTheta = Math.max(-1, Math.min(1, dir.dot(sunDir)));

      if (dir.y >= 0) {
        const tHorizon = Math.pow(1 - Math.min(1, dir.y), 2.4);
        const tMid = Math.pow(1 - Math.min(1, dir.y), 0.9);
        c.copy(zenith).lerp(midSky, tMid * 0.65).lerp(horizon, tHorizon);

        const mie = Math.pow(Math.max(0, cosTheta), 10) * 0.42;
        const solarCore = cosTheta > 0.9985 ? 0.95 : 0.0;
        const add = mie + solarCore;
        c.r = Math.min(1, c.r + sunTint.r * add);
        c.g = Math.min(1, c.g + sunTint.g * add);
        c.b = Math.min(1, c.b + sunTint.b * add);
      } else {
        const depth = Math.min(1, -dir.y * 3.0);
        c.copy(horizon).lerp(groundAlbedo, 0.55 + 0.45 * depth).multiplyScalar(0.55);
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(Math.min(1, c.r) * 255);
      data[idx + 1] = Math.round(Math.min(1, c.g) * 255);
      data[idx + 2] = Math.round(Math.min(1, c.b) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(
    data,
    width,
    height,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const SkyAndPathTracer: React.FC<SkyAndPathTracerProps> = ({
  sunElevationDeg = 38,
  sunAzimuthDeg = 215,
  pathtraceSamples = 2,
  pathtraceScale = 0.55,
  bounces = 3,
}) => {
  const { gl, scene, camera, size } = useThree();
  const frame = useCurrentFrame();
  const ptRef = useRef<WebGLPathTracer | null>(null);
  const ptFailedRef = useRef(false);

  const sunDir = useMemo(() => {
    const phi = THREE.MathUtils.degToRad(90 - sunElevationDeg);
    const theta = THREE.MathUtils.degToRad(sunAzimuthDeg);
    return new THREE.Vector3().setFromSphericalCoords(1, phi, theta).normalize();
  }, [sunElevationDeg, sunAzimuthDeg]);

  const sunPos = useMemo<[number, number, number]>(
    () => [sunDir.x * 45, sunDir.y * 45, sunDir.z * 45],
    [sunDir],
  );

  const skyTexture = useMemo(() => createPhysicalSkyTexture(sunDir), [sunDir]);

  useLayoutEffect(() => {
    scene.background = skyTexture;
    scene.environment = skyTexture;
    scene.environmentIntensity = 1.15;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.08;
    return () => {
      skyTexture.dispose();
    };
  }, [scene, gl, skyTexture]);

  useEffect(() => {
    if (pathtraceSamples <= 0 || ptFailedRef.current) {
      return;
    }

    const handle = delayRender(`Path tracing frame ${frame}`);
    let cancelled = false;

    const run = async () => {
      try {
        if (!ptRef.current) {
          const pt = new WebGLPathTracer(gl);
          // 1x1 tile ensures each renderSample() traces 100% of the viewport
          pt.tiles.set(1, 1);
          pt.multipleImportanceSampling = true;
          pt.bounces = bounces;
          pt.transmissiveBounces = 2;
          pt.filterGlossyFactor = 0.5;
          pt.dynamicLowRes = false;
          pt.rasterizeScene = false;
          pt.fadeDuration = 0;
          pt.minSamples = 1;
          pt.renderDelay = 0;
          pt.renderToCanvas = true;
          pt.renderScale = pathtraceScale;
          ptRef.current = pt;
        }

        const pt = ptRef.current;
        pt.tiles.set(1, 1);
        pt.bounces = bounces;
        pt.renderScale = pathtraceScale;

        await Promise.resolve();
        if (cancelled) return;

        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);
        pt.setScene(scene, camera);

        // Reset full-screen viewport cleanly before path tracer composite
        const dpr = gl.getPixelRatio();
        gl.setViewport(0, 0, size.width * dpr, size.height * dpr);
        gl.setScissorTest(false);

        for (let s = 0; s < pathtraceSamples; s++) {
          if (cancelled) break;
          pt.renderSample();
        }
      } catch (err) {
        ptFailedRef.current = true;
        console.warn("[PathTracer] Falling back to rasterized sky GI:", err);
        gl.render(scene, camera);
      } finally {
        continueRender(handle);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [frame, gl, scene, camera, size.width, size.height, pathtraceSamples, pathtraceScale, bounces]);

  useEffect(() => {
    return () => {
      ptRef.current?.dispose();
      ptRef.current = null;
    };
  }, []);

  return (
    <>
      {/* Rule 02 CAHAYA: ONE sun + real sky */}
      <directionalLight
        position={sunPos}
        intensity={3.4}
        color="#fff3d8"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={120}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0004}
      />
      {pathtraceSamples <= 0 && (
        <hemisphereLight args={["#b6d4f2", "#7e705c", 0.85]} />
      )}
    </>
  );
};
