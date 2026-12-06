import React, { useMemo } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { CameraRig } from "../camera/CameraRig";
import {
  getCrosswordMaterial,
  getPhoneScreenMaterial,
  MATS,
  PhoneScreenMode,
} from "../materials/proceduralMaterials";
import { BlockyCharacter } from "../models/BlockyCharacter";
import { Chicken } from "../models/Chicken";
import { DESK_POSITIONS, RongawiClassroom } from "./RongawiClassroom";
import { RongawiStreet } from "./RongawiStreet";

export type TimelineBlock = {
  id: string;
  blockLabel: string;
  speaker: string;
  sceneId: string;
  subtitleText: string;
  startMs: number;
  endMs: number;
  slotEndMs: number;
  startFrame: number;
  endFrame: number;
  slotEndFrame: number;
};

type UjianSceneDirectorProps = {
  block: TimelineBlock;
  fps: number;
};

const lerp3 = (
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Hero smartphone prop for close-ups on desk */
const DeskPhone: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  mode: PhoneScreenMode;
  scale?: number;
}> = ({ position, rotation = [-Math.PI / 2, 0, 0], mode, scale = 1 }) => {
  const bodyMat = useMemo(() => MATS.paintedMetal("#1e2026", "phone_body"), []);
  const screenMat = useMemo(() => getPhoneScreenMaterial(mode), [mode]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh material={bodyMat} castShadow receiveShadow>
        <boxGeometry args={[0.16, 0.3, 0.022]} />
      </mesh>
      <mesh position={[0, 0, 0.013]} material={screenMat}>
        <planeGeometry args={[0.14, 0.27]} />
      </mesh>
    </group>
  );
};

export const UjianSceneDirector: React.FC<UjianSceneDirectorProps> = ({
  block,
  fps,
}) => {
  const frame = useCurrentFrame();
  const dur = Math.max(1, block.slotEndFrame - block.startFrame);
  const t = Math.max(0, Math.min(1, (frame - block.startFrame) / dur));
  const sid = block.sceneId;

  const phoneExambro = useMemo(() => getPhoneScreenMaterial("exambro_locked"), []);
  const phoneBrowser = useMemo(() => getPhoneScreenMaterial("browser_clock"), []);
  const phoneAlarm = useMemo(() => getPhoneScreenMaterial("alarm_red"), []);
  const phoneExambre = useMemo(() => getPhoneScreenMaterial("exambre_home"), []);
  const crosswordMat = useMemo(() => getCrosswordMaterial(), []);

  // Determine whether we are outdoors (street/schoolyard) or indoors (classroom)
  const isChickenCut = sid === "rusdi_alarm_chicken" && t > 0.56;
  const isStreet = sid === "street_intro" || sid === "outro_street" || sid === "outro_rusdi_callback" || isChickenCut;

  // Alarm flash oscillation
  const isAlarmScene =
    sid === "exambro_lock" ||
    sid === "rusdi_alarm_chicken" ||
    sid === "rusdi_alarm2" ||
    sid === "pillow_alarm" ||
    sid === "outro_rusdi_callback";
  const alarmFlash = isAlarmScene
    ? 0.5 + 0.5 * Math.sin(((frame - block.startFrame) / fps) * Math.PI * 6)
    : 0;

  // Whiteboard mode
  let whiteboardMode: "normal" | "avg90" | "avg41" | "exambro" = "normal";
  if (sid === "classroom_grades_90") whiteboardMode = "avg90";
  else if (sid === "exambro_lock" || sid.startsWith("rusdi_") || sid === "pillow_alarm")
    whiteboardMode = "exambro";
  else if (
    sid === "grades_drop_41" ||
    sid.startsWith("ambatu_") ||
    sid.startsWith("theories_") ||
    sid === "teacher_watching" ||
    sid.startsWith("punchline_")
  ) {
    whiteboardMode = "avg41";
  }

  // Camera choreography (all shots keep 22mm focal length; street & standing shots at eye level 1.6m)
  let camPos: [number, number, number] = [0, 1.6, 2.2];
  let camTarget: [number, number, number] = [0, 1.35, -3.5];

  if (sid === "street_intro") {
    camPos = lerp3([0, 1.6, 7.5], [0, 1.6, 2.5], t);
    camTarget = lerp3([0, 1.55, -32], [0.8, 1.55, -26], t);
  } else if (sid === "outro_street") {
    camPos = lerp3([0, 1.6, 4.0], [0, 1.6, 7.5], t);
    camTarget = [0, 1.55, -30];
  } else if (sid === "outro_rusdi_callback") {
    camPos = lerp3([0, 1.6, 5.0], [1.4, 1.6, -2.5], t);
    camTarget = lerp3([1.5, 1.6, -15], [4.5, 1.2, -9.5], t);
  } else if (isChickenCut) {
    // Schoolyard chicken looking toward classroom!
    camPos = [3.1, 0.85, -5.8];
    camTarget = [4.4, 0.35, -7.8];
  } else if (sid === "classroom_paper_cheat") {
    camPos = lerp3([0.35, 1.35, -0.4], [0.18, 1.18, -0.75], t);
    camTarget = [0.05, 0.78, -1.2];
  } else if (sid === "classroom_body_cheat") {
    camPos = lerp3([-0.45, 1.55, 0.35], [1.1, 1.5, 0.45], t);
    camTarget = [0.9, 1.05, -1.1];
  } else if (sid === "classroom_grades_90" || sid === "grades_drop_41") {
    camPos = lerp3([0.72, 1.65, 2.75], [0.55, 1.62, 1.45], t);
    camTarget = [0.05, 1.55, -3.8];
  } else if (sid === "exambro_lock") {
    camPos = lerp3([0.3, 1.35, -0.35], [0.05, 1.15, -0.82], t);
    camTarget = [0, 0.85, -1.22];
  } else if (sid === "rusdi_browser") {
    camPos = lerp3([-1.25, 1.35, -0.35], [-1.52, 1.18, -0.78], t);
    camTarget = [-1.6, 0.86, -1.18];
  } else if (sid === "rusdi_alarm_chicken") {
    camPos = lerp3([0.2, 1.6, 1.8], [-1.3, 1.55, 0.4], t);
    camTarget = [-1.6, 1.25, -1.1];
  } else if (sid === "rusdi_excuse") {
    camPos = [-0.6, 1.55, -0.2];
    camTarget = [-1.7, 1.32, -1.9];
  } else if (sid === "rusdi_alarm2") {
    camPos = lerp3([-1.35, 1.45, -0.15], [-1.5, 1.32, -0.45], t);
    camTarget = [-1.6, 1.22, -1.2];
  } else if (sid === "pillow_alarm") {
    camPos = lerp3([1.9, 1.4, 1.4], [1.6, 1.2, 0.95], t);
    camTarget = [1.6, 0.85, 0.4];
  } else if (sid === "ambatu_intro" || sid === "ambatu_95" || sid === "ambatu_back_row") {
    camPos = lerp3([0.35, 1.6, 0.2], [0.1, 1.52, 0.85], t);
    camTarget = [0, 1.28, 2.05];
  } else if (sid === "theories_intro") {
    camPos = [0.6, 1.55, -0.1];
    camTarget = [-0.9, 1.25, -1.1];
  } else if (sid === "theories_trio") {
    if (t < 0.33) {
      camPos = [-0.9, 1.5, -0.2];
      camTarget = [-1.6, 1.3, -1.2];
    } else if (t < 0.66) {
      camPos = [0.9, 1.5, -0.2];
      camTarget = [1.6, 1.3, -1.2];
    } else {
      camPos = [1.5, 1.6, 1.1];
      camTarget = [2.6, 1.45, 1.4];
    }
  } else if (sid === "theories_rejected") {
    camPos = [0, 1.6, 1.4];
    camTarget = [0, 1.28, -1.0];
  } else if (sid === "teacher_watching") {
    camPos = lerp3([0.9, 1.6, 0.9], [0.65, 1.55, 1.2], t);
    camTarget = [-0.2, 1.28, 2.05];
  } else if (sid === "peek_desk") {
    camPos = lerp3([0.6, 1.6, 0.9], [0.22, 1.32, 1.45], t);
    camTarget = [0, 0.78, 2.0];
  } else if (sid === "peek_icon" || sid === "peek_open" || sid.startsWith("exambre_")) {
    camPos = lerp3([0.04, 1.16, 1.88], [0, 1.07, 1.94], t);
    camTarget = [0, 0.75, 2.0];
  } else if (sid === "surprise_no_cheat" || sid === "surprise_realization") {
    camPos = lerp3([0.2, 1.4, 1.25], [0.05, 1.35, 1.35], t);
    camTarget = [0.1, 1.25, 1.95];
  } else if (sid === "ambatu_caught") {
    // Dramatic reverse shot! Eye-level 1.6m facing Ambatu behind us!
    camPos = lerp3([0.1, 1.6, 1.4], [0.05, 1.6, 1.7], t);
    camTarget = [0, 1.45, 2.95];
  } else if (sid === "ambatu_basketball" || sid === "ambatu_ask" || sid === "ambatu_slow") {
    camPos = lerp3([-0.3, 1.58, 1.35], [0.1, 1.55, 1.6], t);
    camTarget = [0, 1.2, 2.95];
  } else if (
    sid === "monolog_1" ||
    sid === "monolog_breath_1" ||
    sid === "monolog_2_except" ||
    sid === "monolog_breath_2" ||
    sid === "monolog_3_end"
  ) {
    // Iconic meme zoom-in!
    const punch = sid.startsWith("monolog_breath")
      ? 0.14 * Math.sin(t * Math.PI * 6)
      : t * 0.25;
    camPos = [0, 1.58, 1.95 - punch];
    camTarget = [0, 1.46, 2.95];
  } else if (sid === "monolog_2_cheat") {
    camPos = lerp3([-1.2, 1.45, 0.2], [1.1, 1.45, 0.2], t);
    camTarget = [0, 1.05, -1.2];
  } else if (sid === "monolog_2_paksuki") {
    camPos = lerp3([1.4, 1.6, 1.3], [1.75, 1.55, 1.35], t);
    camTarget = [2.65, 1.35, 1.4];
  } else if (sid === "reaction_silent") {
    camPos = [0.45, 1.58, 2.6];
    camTarget = [0, 1.38, 1.6];
  } else if (sid.startsWith("punchline_")) {
    camPos = lerp3([-0.3, 1.6, 1.9], [0, 1.52, 0.8], t);
    camTarget = [0, 1.28, -2.5];
  }

  // Head turn when Rusdi's alarm rings
  const alarmTurn =
    sid === "rusdi_alarm_chicken"
      ? interpolate(t, [0.05, 0.35], [0, 0.95], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  const chickenTurn = isChickenCut
    ? interpolate(t, [0.56, 0.82], [0, -1.15], {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      })
    : 0;

  const dribblePhase = ((frame - block.startFrame) / fps) * Math.PI * 2.2;

  // Break time = desks mostly empty except Narrator sneaking to Ambatu's desk
  const isBreakTime =
    sid.startsWith("peek_") ||
    sid.startsWith("exambre_") ||
    sid.startsWith("surprise_") ||
    sid.startsWith("ambatu_caught") ||
    sid.startsWith("ambatu_basketball") ||
    sid === "ambatu_ask" ||
    sid === "ambatu_slow" ||
    sid === "monolog_1" ||
    sid.startsWith("monolog_breath") ||
    sid === "monolog_2_except" ||
    sid === "monolog_3_end" ||
    sid === "reaction_silent";

  let closeupPhoneMode: PhoneScreenMode | null = null;
  if (sid === "peek_icon") closeupPhoneMode = "exambre_home";
  else if (sid === "peek_open") closeupPhoneMode = t > 0.55 ? "exambre_tutor" : "exambre_home";
  else if (sid === "exambre_tutor") closeupPhoneMode = "exambre_tutor";
  else if (sid === "exambre_sim") closeupPhoneMode = "exambre_sim";
  else if (sid === "exambre_camera") closeupPhoneMode = "exambre_camera";

  return (
    <>
      <CameraRig position={camPos} target={camTarget} focalLengthMm={22} />

      {isStreet ? (
        <group>
          <RongawiStreet />
          {/* Chicken in schoolyard */}
          <Chicken
            position={[4.6, 0, -7.8]}
            rotationY={-0.6}
            headYaw={chickenTurn}
            scale={1.35}
          />
          {/* Students walking down the street */}
          {sid === "street_intro" && (
            <>
              <BlockyCharacter
                character="rusdi"
                position={[-0.9, 0, -3.5 - t * 3.0]}
                rotationY={Math.PI}
                expression="smiling"
              />
              <BlockyCharacter
                character="fuad"
                position={[0.7, 0, -5.0 - t * 2.8]}
                rotationY={Math.PI}
                expression="neutral"
              />
              <BlockyCharacter
                character="ambatu"
                position={[-2.9, 0, -9.5 - t * 2.0]}
                rotationY={Math.PI}
                expression="smug"
              />
            </>
          )}
          {(sid === "outro_street" || sid === "outro_rusdi_callback") && (
            <>
              <BlockyCharacter
                character="narrator"
                position={[-0.6, 0, -4.0 - t * 2.2]}
                rotationY={Math.PI}
                expression="neutral"
              />
              <BlockyCharacter
                character="ambatu"
                position={[0.9, 0, -6.5 - t * 2.2]}
                rotationY={Math.PI}
                expression="smug"
              />
              {sid === "outro_rusdi_callback" && (
                <>
                  <pointLight
                    position={[5.5, 2.2, -10.5]}
                    color="#ff2222"
                    intensity={alarmFlash * 8}
                    distance={10}
                  />
                  <Chicken
                    position={[4.6, 0, -7.8]}
                    rotationY={-0.6}
                    headYaw={-1.1 * Math.min(1, t * 2)}
                    scale={1.35}
                  />
                </>
              )}
            </>
          )}
        </group>
      ) : (
        <group>
          <RongawiClassroom
            whiteboardMode={whiteboardMode}
            alarmFlash={alarmFlash}
            showCheatNoteOnDesk={sid === "classroom_paper_cheat"}
            clockMinute={14 + Math.floor(t * 10)}
          />

          {/* Teacher at front */}
          {!isBreakTime && (
            <BlockyCharacter
              character="teacher"
              position={
                sid === "teacher_watching"
                  ? [-0.72, 0, 2.05]
                  : sid === "rusdi_excuse"
                    ? [-1.6, 0, -2.0]
                    : [-1.85, 0, -2.25]
              }
              rotationY={sid === "teacher_watching" ? Math.PI / 2 : 0.15}
              headYaw={sid === "rusdi_alarm_chicken" ? -0.45 * alarmTurn : 0}
              expression={
                sid === "rusdi_excuse" || sid === "rusdi_alarm2"
                  ? "suspicious"
                  : sid === "teacher_watching"
                    ? "suspicious"
                    : "neutral"
              }
            />
          )}

          {/* Pak Suki near doorway */}
          {(sid === "theories_trio" || sid === "monolog_2_paksuki") && (
            <BlockyCharacter
              character="paksuki"
              position={[2.65, 0, 1.4]}
              rotationY={-Math.PI / 2.4}
              pose="standing"
              expression={sid === "monolog_2_paksuki" ? "shocked" : "smiling"}
              showCrossword={sid === "monolog_2_paksuki"}
              crosswordMaterial={crosswordMat}
            />
          )}

          {/* Classmates & Rusdi & Fuad */}
          {!isBreakTime && (
            <>
              {/* Rusdi: Front-left desk */}
              <BlockyCharacter
                character="rusdi"
                position={[DESK_POSITIONS[0][0], 0, DESK_POSITIONS[0][2] + 0.52]}
                rotationY={Math.PI}
                pose={
                  sid === "classroom_body_cheat"
                    ? "writing_arm"
                    : sid.startsWith("rusdi_") || sid === "exambro_lock"
                      ? "holding_phone"
                      : "sitting"
                }
                expression={
                  sid === "rusdi_alarm_chicken" || sid === "rusdi_excuse" || sid === "rusdi_alarm2"
                    ? "panicked"
                    : sid === "theories_trio"
                      ? "suspicious"
                      : "neutral"
                }
                showArmFormula={sid === "classroom_body_cheat" || sid === "monolog_2_cheat"}
                showPhone={sid.startsWith("rusdi_")}
                phoneMaterial={
                  sid === "rusdi_browser"
                    ? phoneBrowser
                    : sid === "rusdi_alarm_chicken" || sid === "rusdi_alarm2"
                      ? phoneAlarm
                      : phoneExambro
                }
              />

              {/* Narrator: Front-center desk */}
              <BlockyCharacter
                character="narrator"
                position={[DESK_POSITIONS[1][0], 0, DESK_POSITIONS[1][2] + 0.52]}
                rotationY={Math.PI}
                pose={sid === "exambro_lock" ? "holding_phone" : "sitting"}
                headYaw={-alarmTurn * 0.8}
                expression={
                  sid === "grades_drop_41" || sid === "punchline_disappointed"
                    ? "sad"
                    : sid === "exambro_lock"
                      ? "shocked"
                      : "neutral"
                }
                showPhone={sid === "exambro_lock"}
                phoneMaterial={
                  sid === "exambro_lock" && t > 0.68 ? phoneAlarm : phoneExambro
                }
              />

              {/* Fuad: Front-right desk */}
              <BlockyCharacter
                character="fuad"
                position={[DESK_POSITIONS[2][0], 0, DESK_POSITIONS[2][2] + 0.52]}
                rotationY={Math.PI}
                pose={sid === "classroom_body_cheat" ? "peeking" : "sitting"}
                headYaw={-alarmTurn}
                expression={sid === "theories_trio" ? "shocked" : "neutral"}
              />

              {/* Middle-row classmates */}
              <BlockyCharacter
                character="student_a"
                position={[DESK_POSITIONS[3][0], 0, DESK_POSITIONS[3][2] + 0.52]}
                rotationY={Math.PI}
                pose="sitting"
                headYaw={alarmTurn * 0.6}
                expression={sid === "theories_rejected" ? "suspicious" : "neutral"}
              />
              <BlockyCharacter
                character="student_b"
                position={[DESK_POSITIONS[5][0], 0, DESK_POSITIONS[5][2] + 0.52]}
                rotationY={Math.PI}
                pose={sid === "pillow_alarm" ? "pillow_cover" : "sitting"}
                headYaw={-alarmTurn * 0.9}
                expression={sid === "pillow_alarm" ? "panicked" : "neutral"}
                showPillow={sid === "pillow_alarm"}
              />

              {/* Ambatu: Back-center desk */}
              <BlockyCharacter
                character="ambatu"
                position={[DESK_POSITIONS[7][0], 0, DESK_POSITIONS[7][2] + 0.52]}
                rotationY={Math.PI}
                pose="holding_phone"
                expression="smug"
                showPhone
                phoneMaterial={phoneExambro}
              />
            </>
          )}

          {/* Break-time & Monologue choreography */}
          {isBreakTime && (
            <>
              {(sid === "peek_desk" || sid.startsWith("surprise_") || sid === "reaction_silent") && (
                <BlockyCharacter
                  character="narrator"
                  position={[0.15, 0, 1.55]}
                  rotationY={sid === "reaction_silent" ? 0 : 0.2}
                  pose={sid.startsWith("surprise_") ? "holding_phone" : "peeking"}
                  expression={sid.startsWith("surprise_") ? "shocked" : "neutral"}
                  showPhone={sid.startsWith("surprise_")}
                  phoneMaterial={phoneExambre}
                />
              )}

              {closeupPhoneMode && (
                <DeskPhone position={[0, 0.77, 2.0]} mode={closeupPhoneMode} scale={1.15} />
              )}

              {(sid === "ambatu_caught" ||
                sid === "ambatu_basketball" ||
                sid === "ambatu_ask" ||
                sid === "ambatu_slow" ||
                sid === "monolog_1" ||
                sid.startsWith("monolog_breath") ||
                sid === "monolog_2_except" ||
                sid === "monolog_3_end") && (
                <BlockyCharacter
                  character="ambatu"
                  position={[0, 0, 2.95]}
                  rotationY={Math.PI}
                  pose={
                    sid === "ambatu_basketball" ||
                    sid === "ambatu_ask" ||
                    sid === "ambatu_slow"
                      ? "dribbling"
                      : "standing"
                  }
                  expression="smug"
                  dribblePhase={dribblePhase}
                />
              )}
            </>
          )}
        </group>
      )}
    </>
  );
};
