import React, { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

export type CameraPose = {
  position: [number, number, number];
  target: [number, number, number];
  /** Rule 03 KAMERA: 22 mm lens by default */
  focalLengthMm?: number;
};

/**
 * Rule 03 KAMERA:
 * "Camera at eye level 1.6 m, 22 mm lens, looking down the street."
 *
 * Uses useLayoutEffect so camera pose & 22mm focal length are committed BEFORE
 * Remotion's ManualFrameRenderer and WebGLPathTracer run.
 */
export const CameraRig: React.FC<CameraPose> = ({
  position,
  target,
  focalLengthMm = 22,
}) => {
  const { camera, size } = useThree();

  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.filmGauge = 36;
    cam.aspect = size.width / Math.max(1, size.height);
    cam.setFocalLength(focalLengthMm);
    cam.position.set(position[0], position[1], position[2]);
    cam.lookAt(target[0], target[1], target[2]);
    cam.near = 0.08;
    cam.far = 250;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }, [camera, size.width, size.height, position, target, focalLengthMm]);

  return null;
};
