import React, { useMemo } from "react";
import { useCurrentFrame } from "remotion";
import { CameraRig } from "../camera/CameraRig";
import {
  getCrosswordMaterial,
  getPhoneScreenMaterial,
  MATS,
  PhoneScreenMode,
} from "../materials/proceduralMaterials";
import {
  BlockyCharacter,
  BlockyCharacterProps,
  CharacterAnim,
} from "../models/BlockyCharacter";
import { Chicken } from "../models/Chicken";
import {
  clamp01,
  jolt,
  lerp,
  lerp3,
  makeCue,
  pulse,
  ramp,
  seedOf,
  smooth,
  V3,
  Word,
  window01,
  yawTo,
} from "../choreography/motion";
import { DESK_POSITIONS, RongawiClassroom } from "./RongawiClassroom";
import { RongawiStreet } from "./RongawiStreet";
import { Corridor, SchoolYard, StreetLife } from "./SceneryLife";
import { FoldingPaper } from "./FoldingPaper";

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
  /** Words of this block, timed in seconds from the block start (from the caption data). */
  words: Word[];
  debugCamera?: { pos: V3; target: V3 };
};

/** Hero smartphone prop for close-ups on desk */
const DeskPhone: React.FC<{
  position: [number, number, number];
  rotation?: [number, number, number];
  mode: PhoneScreenMode;
  scale?: number;
}> = ({ position, rotation = [-Math.PI / 2, 0, Math.PI], mode, scale = 1 }) => {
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

type Obstacle = { x: number; z: number; r: number };
type CharProps = Omit<BlockyCharacterProps, "anim">;

const seatPos = (i: number): V3 => [DESK_POSITIONS[i][0], 0, DESK_POSITIONS[i][2] + 0.52];
const SEAT = { rusdi: 0, narrator: 1, fuad: 2, student_a: 3, student_b: 5, ambatu: 7 } as const;

/** Scenes in which the students are writing their paper exam. */
const WRITING_SCENES = new Set([
  "classroom_paper_cheat",
  "classroom_body_cheat",
  "classroom_grades_90",
  "grades_drop_41",
  "ambatu_intro",
  "ambatu_95",
  "ambatu_back_row",
  "theories_intro",
  "theories_trio",
  "theories_rejected",
  "teacher_watching",
  "punchline_1",
  "punchline_belajar",
  "punchline_disappointed",
  "monolog_2_cheat",
  "monolog_2_paksuki",
]);

const FOLD_TIMES: [number, number, number] = [0.2, 0.6, 1.16];

export const UjianSceneDirector: React.FC<UjianSceneDirectorProps> = ({ block, fps, words, debugCamera }) => {
  const frame = useCurrentFrame();
  const dur = Math.max(1, block.slotEndFrame - block.startFrame);
  const t = clamp01((frame - block.startFrame) / dur);
  const te = smooth(t); // eased progress: camera moves start and stop softly
  const tSec = frame / fps; // global clock for idle motion
  const sec = Math.max(0, tSec - block.startMs / 1000); // seconds since the block's first word
  const speechSec = Math.max(0.2, (block.endMs - block.startMs) / 1000);
  const cue = makeCue(words, speechSec);
  const sid = block.sceneId;
  const speakerIsAmbatu = block.speaker === "AMBATU";

  const phoneExambro = useMemo(() => getPhoneScreenMaterial("exambro_locked"), []);
  const phoneBrowser = useMemo(() => getPhoneScreenMaterial("browser_clock"), []);
  const phoneAlarm = useMemo(() => getPhoneScreenMaterial("alarm_red"), []);
  const phoneExambre = useMemo(() => getPhoneScreenMaterial("exambre_home"), []);
  const crosswordMat = useMemo(() => getCrosswordMaterial(), []);

  // ---- Scene flags -------------------------------------------------------------
  const cAyam = cue("ayam", 0.56);
  const cKelasShot = cue("kelas", 0.3) - 0.1;
  const cGuruShot = cue("guru", 0.5) - 0.1;
  const isChickenCut = sid === "rusdi_alarm_chicken" && sec >= cAyam;
  const isStreet =
    sid === "street_intro" || sid === "outro_street" || sid === "outro_rusdi_callback" || isChickenCut;

  const isAlarmScene =
    sid === "exambro_lock" ||
    sid === "rusdi_alarm_chicken" ||
    sid === "rusdi_alarm2" ||
    sid === "pillow_alarm" ||
    sid === "outro_rusdi_callback";
  const alarmFlash = isAlarmScene
    ? 0.5 + 0.5 * Math.sin(((frame - block.startFrame) / fps) * Math.PI * 6)
    : 0;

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

  // ---- Cast: every character is registered here so the camera can avoid them ---------
  const obstacles: Obstacle[] = [];
  const cast: React.ReactNode[] = [];
  const add = (key: string, props: CharProps, a: Partial<CharacterAnim> = {}) => {
    const pos = props.position ?? [0, 0, 0];
    const upright = props.pose === "standing" || props.pose === "dribbling" || props.pose === undefined;
    obstacles.push({ x: pos[0], z: pos[2], r: upright ? 0.42 : 0.5 });
    cast.push(
      <BlockyCharacter
        key={key}
        {...props}
        anim={{ t: tSec, seed: seedOf(key), ...a }}
      />,
    );
  };

  let closeupPhoneMode: PhoneScreenMode | null = null;
  let chickenTurn = 0;
  let extraStreet: React.ReactNode = null;
  let flashLight = 0;

  if (isStreet) {
    chickenTurn = isChickenCut ? -1.15 * ramp(sec, cAyam, cAyam + 0.85) : 0;

    if (sid === "street_intro") {
      const stepIn = ramp(sec, 0, 0.8);
      add("rusdi", { character: "rusdi", position: [-0.9, 0, -3.5 - t * 3.0], rotationY: Math.PI, expression: "smiling" }, { walk: stepIn, walkSpeed: 1.5 });
      add("fuad", { character: "fuad", position: [0.7, 0, -5.0 - t * 2.8], rotationY: Math.PI, expression: "neutral" }, { walk: stepIn, walkSpeed: 1.45 });
      add("ambatu", { character: "ambatu", position: [-2.9, 0, -9.5 - t * 2.0], rotationY: Math.PI, expression: "smug" }, { walk: stepIn * 0.8, walkSpeed: 1.2 });
    }
    if (sid === "outro_street" || sid === "outro_rusdi_callback") {
      const alarmAt = cue("alarm", 0.1);
      const jump = sid === "outro_rusdi_callback" ? jolt(sec, alarmAt, 0.05) : 0;
      add("narrator", { character: "narrator", position: [-0.6, 0, -4.0 - t * 2.2], rotationY: Math.PI, expression: "neutral" }, { walk: 0.9, walkSpeed: 1.2, bob: jump });
      add("ambatu", { character: "ambatu", position: [0.9, 0, -6.5 - t * 2.2], rotationY: Math.PI, expression: "smug" }, { walk: 0.9, walkSpeed: 1.2 });
      if (sid === "outro_rusdi_callback") {
        extraStreet = (
          <>
            <pointLight position={[5.5, 2.2, -10.5]} color="#ff2222" intensity={alarmFlash * 8} distance={10} />
            <Chicken position={[4.6, 0, -7.8]} rotationY={-0.6} headYaw={-1.1 * ramp(sec, alarmAt, alarmAt + 0.5)} scale={1.35} />
          </>
        );
      }
    }
  } else {
    const writing = WRITING_SCENES.has(sid);
    const teacherBase: V3 =
      sid === "teacher_watching" ? [-0.72, 0, 2.05] : sid === "rusdi_excuse" ? [-1.6, 0, -2.0] : [-1.85, 0, -2.25];
    const teacherRot = sid === "teacher_watching" ? Math.PI / 2 : 0.15;
    const rusdiP = seatPos(SEAT.rusdi);
    const ambatuP = seatPos(SEAT.ambatu);

    // word cues for the 'cheating' montage and other word-anchored beats
    const cLengan = cue("lengan", 0.1);
    const cPaha = cue("paha", 0.4);
    const cPung = cue("punggung", 0.7);
    const cKerja = cue("kerja", 0.9);
    const cAnehnya = cue("anehnya", 0.55);

    // alarm reactions (all word-anchored)
    const cAlarm =
      sid === "exambro_lock" ? cue("alarm", 0.5) : sid === "pillow_alarm" ? cue("meredam", 0.5) : cue("alarm", 0.02);
    const cKelas = cue("kelas", 0.3);
    const cGuru = cue("guru", 0.5);
    const classTurn = (i: number) => {
      const stagger = i * 0.12;
      return ramp(sec, cKelas + stagger, cKelas + stagger + 0.4);
    };
    const toRusdi = (seat: number, k: number) => yawTo(seatPos(seat), Math.PI, rusdiP) * k;
    const toAmbatu = (seat: number, k: number) => yawTo(seatPos(seat), Math.PI, ambatuP) * k;

    // ---- Teacher (sees the class from the front) ---------------------------------
    if (!isBreakTime) {
      let teacherYaw = writing || sid === "exambro_lock" ? 0.55 * Math.sin(sec * 0.7) : 0;
      let teacherLean = 0;
      if (sid === "rusdi_alarm_chicken") teacherYaw = yawTo(teacherBase, teacherRot, rusdiP) * ramp(sec, cGuru, cGuru + 0.4);
      if (sid === "rusdi_alarm2") teacherYaw = yawTo(teacherBase, teacherRot, rusdiP) * ramp(sec, cAlarm, cAlarm + 0.3);
      if (sid === "rusdi_excuse") {
        teacherYaw = yawTo(teacherBase, teacherRot, rusdiP);
        teacherLean = 0.22 * ramp(sec, cue("bertanya", 0.1), cue("bertanya", 0.1) + 0.6);
      }
      if (sid === "teacher_watching") teacherYaw = 0.5 * Math.sin(sec * 0.9);
      add(
        "teacher",
        {
          character: "teacher",
          position: teacherBase,
          rotationY: teacherRot,
          headYaw: teacherYaw,
          expression: sid === "rusdi_excuse" || sid === "rusdi_alarm2" || sid === "teacher_watching" ? "suspicious" : "neutral",
        },
        { lean: teacherLean, armR: sid === "rusdi_excuse" ? [-0.6 * ramp(sec, 1, 1.5), 0, -0.4 * ramp(sec, 1, 1.5)] : undefined },
      );
    }

    // ---- Pak Suki -----------------------------------------------------------------
    if (sid === "theories_trio" || sid === "monolog_2_paksuki") {
      const cSuki = cue("teori", 0.7, 2);
      const sukiTalk = sid === "theories_trio" ? window01(sec, cSuki, speechSec - 0.3, 0.15) : 0;
      add(
        "paksuki",
        {
          character: "paksuki",
          position: [2.65, 0, 1.4],
          rotationY: -Math.PI / 2.4,
          pose: "standing",
          expression: sid === "monolog_2_paksuki" ? "shocked" : "smiling",
          showCrossword: sid === "monolog_2_paksuki",
          crosswordMaterial: crosswordMat,
        },
        {
          talk: sukiTalk,
          armL: sid === "theories_trio" ? [-1.6 * sukiTalk, 0, 0.3 * sukiTalk] : undefined,
          type: sid === "monolog_2_paksuki" ? 0.8 : 0,
          shake: sid === "monolog_2_paksuki" ? 0.35 : 0,
        },
      );
    }

    // ---- Seated classmates -------------------------------------------------------
    if (!isBreakTime) {
      // Rusdi
      const cBrowser = cue("browser", 0.3);
      const cJam = cue("jam", 0.9);
      const cMenjawab = cue("menjawab", 0.5);
      const cKecil = cue("kecil", 0.45);
      let rusdiYaw = 0;
      let rusdiPitch = 0;
      let rusdiTalk = 0;
      let rusdiShake = 0;
      const rusdiBob = jolt(sec, cAlarm, 0.08);
      let rusdiArmR: [number, number, number] | undefined;
      let rusdiArmL: [number, number, number] | undefined;
      let rusdiType = writing ? 0.8 : 0;
      const foldPress = sid === "paper_fold" ? FOLD_TIMES.reduce((m, f) => Math.max(m, pulse(sec, f, 0.08, 0.28)), 0) : 0;
      const sockProgress = sid === "sock_paper" ? ramp(sec, 0.05, Math.max(0.6, speechSec - 0.25)) : 0;
      if (sid === "classroom_paper_cheat") {
        rusdiYaw = -0.5 * Math.sin(sec * 1.4) * (1 - ramp(sec, cKecil, cKecil + 0.4));
        rusdiArmR = [-0.5 * pulse(sec, cKecil, 0.4, 2.5), 0, 0];
        rusdiType = 0.6 * (1 - pulse(sec, cKecil, 0.2, 2.5));
      }
      if (sid === "classroom_body_cheat") {
        // lifts the forearm to show the formula written on it, then turns his back to Sari
        rusdiArmR = [-0.95 * window01(sec, cLengan - 0.1, cPaha - 0.25, 0.2), -0.1, 0];
        rusdiType = 0.3;
      }
      if (sid === "paper_fold") {
        rusdiArmR = [-0.1 * foldPress, 0, 0];
        rusdiArmL = [-0.06 * foldPress, 0, 0];
        rusdiPitch = 0.28;
        rusdiType = 0;
      }
      if (sid === "exambro_lock") rusdiType = 0.9;
      if (sid === "rusdi_browser") {
        rusdiType = ramp(sec, cBrowser, cBrowser + 0.2);
        rusdiYaw = (1 - ramp(sec, 0.0, 0.2)) * 0 + 0.7 * Math.sin(sec * 3.2) * (1 - ramp(sec, cBrowser, cBrowser + 0.3));
        rusdiPitch = -0.35 * ramp(sec, cJam, cJam + 0.35);
      }
      if (sid === "rusdi_alarm_chicken" || sid === "rusdi_alarm2") {
        rusdiShake = pulse(sec, cAlarm, 0.05, 2.5);
        rusdiType = 0;
      }
      if (sid === "rusdi_excuse") {
        const speaking = window01(sec, cMenjawab, speechSec - 0.15, 0.1);
        rusdiTalk = speaking;
        rusdiArmL = [-0.9 * speaking, 0.3 * speaking, 0.5 * speaking];
        rusdiArmR = [-0.9 * speaking, -0.3 * speaking, -0.5 * speaking];
        rusdiYaw = yawTo(rusdiP, Math.PI, teacherBase) * 0.8;
      }
      if (sid === "theories_trio") {
        const cT = cue("teori", 0.0, 0);
        const cF = cue("teori", 0.35, 1);
        const sp = window01(sec, cT, cF - 0.15, 0.12);
        rusdiTalk = sp;
        rusdiArmR = [-1.5 * sp, -0.2 * sp, -0.3 * sp];
      }
      if (sid === "pillow_alarm") rusdiYaw = toAmbatu(0, 0.3) * 0;
      add(
        "rusdi",
        {
          character: "rusdi",
          position: rusdiP,
          rotationY: Math.PI,
          headYaw: rusdiYaw,
          headPitch: rusdiPitch,
          pose: sid === "classroom_body_cheat" ? "writing_arm" : sid.startsWith("rusdi_") || sid === "exambro_lock" ? "holding_phone" : "sitting",
          expression:
            sid === "rusdi_alarm_chicken" || sid === "rusdi_excuse" || sid === "rusdi_alarm2"
              ? "panicked"
              : sid === "theories_trio"
                ? "suspicious"
                : "neutral",
          showArmFormula: sid === "classroom_body_cheat" || sid === "monolog_2_cheat",
          showBackFormula: sid === "classroom_body_cheat",
          sockPaper: sid === "sock_paper" ? Math.max(0.001, sockProgress) : 0,
          showPhone: sid.startsWith("rusdi_"),
          phoneMaterial:
            sid === "rusdi_browser" ? phoneBrowser : sid === "rusdi_alarm_chicken" || sid === "rusdi_alarm2" ? phoneAlarm : phoneExambro,
        },
        { bob: rusdiBob, shake: rusdiShake, talk: rusdiTalk, type: rusdiType, armL: rusdiArmL, armR: rusdiArmR, lean: sid === "rusdi_browser" ? 0.12 * ramp(sec, cBrowser, cBrowser + 0.4) : sid === "sock_paper" ? 0.42 * ramp(sec, 0.0, 0.5) : sid === "classroom_body_cheat" ? 0.34 * ramp(sec, cPung - 0.2, cPung + 0.3) : 0 },
      );

      // Narrator
      const nShock = sid === "exambro_lock" ? pulse(sec, cAlarm, 0.05, 1.6) : 0;
      let narrYaw = 0;
      let narrLean = 0;
      let narrPitch = 0;
      if (sid === "rusdi_alarm_chicken") narrYaw = toRusdi(SEAT.narrator, classTurn(1));
      if (sid === "rusdi_alarm2") narrYaw = toRusdi(SEAT.narrator, ramp(sec, cAlarm + 0.1, cAlarm + 0.5));
      if (sid === "pillow_alarm") narrYaw = yawTo(seatPos(1), Math.PI, seatPos(SEAT.student_b)) * ramp(sec, cue("tertangkap", 0.1), cue("tertangkap", 0.1) + 0.5);
      if (sid === "theories_intro") narrYaw = toAmbatu(SEAT.narrator, 0.8) * ramp(sec, 1.2, 1.8);
      if (sid === "grades_drop_41") {
        narrLean = 0.2 * ramp(sec, cue("menghitung", 0.3), cue("menghitung", 0.3) + 1.0);
        narrPitch = 0.3 * ramp(sec, cue("menghitung", 0.3), cue("menghitung", 0.3) + 1.0);
        narrYaw = 0.25 * Math.sin(sec * 2.5) * pulse(sec, cue("menghitung", 0.3), 0.1, 2.5);
      }
      if (sid === "punchline_disappointed") {
        narrPitch = 0.28 * ramp(sec, 0.3, 1.2);
        narrLean = 0.16 * ramp(sec, 0.3, 1.2);
      }
      add(
        "narrator",
        {
          character: "narrator",
          position: seatPos(SEAT.narrator),
          rotationY: Math.PI,
          headYaw: narrYaw,
          headPitch: narrPitch,
          pose: sid === "exambro_lock" ? "holding_phone" : "sitting",
          expression:
            sid === "grades_drop_41" || sid === "punchline_disappointed" ? "sad" : sid === "exambro_lock" ? "shocked" : "neutral",
          showPhone: sid === "exambro_lock",
          phoneMaterial: sid === "exambro_lock" && sec > cAlarm ? phoneAlarm : phoneExambro,
        },
        {
          bob: jolt(sec, cAlarm, 0.05) * (sid === "exambro_lock" || sid === "rusdi_alarm_chicken" || sid === "rusdi_alarm2" ? 1 : 0),
          type: writing ? 0.7 : sid === "exambro_lock" ? 0.9 : 0,
          lean: narrLean,
          shake: nShock * 0.7,
        },
      );

      // Fuad
      let fuadYaw = 0;
      let fuadLean = 0;
      let fuadTalk = 0;
      let fuadArmR: [number, number, number] | undefined;
      let fuadPitch = 0;
      if (sid === "classroom_grades_90") {
        // "tidak ada yang pernah terlihat belajar": Fuad dozes off on the desk
        fuadLean = 0.35 * ramp(sec, cAnehnya, cAnehnya + 0.9);
        fuadPitch = 0.55 * ramp(sec, cAnehnya, cAnehnya + 0.9);
      }
      if (sid === "rusdi_alarm_chicken") fuadYaw = toRusdi(SEAT.fuad, classTurn(2));
      if (sid === "rusdi_alarm2") fuadYaw = toRusdi(SEAT.fuad, ramp(sec, cAlarm + 0.1, cAlarm + 0.5));
      if (sid === "theories_intro") fuadYaw = toAmbatu(SEAT.fuad, 0.8) * ramp(sec, 2.0, 2.6);
      if (sid === "theories_trio") {
        const cF = cue("teori", 0.35, 1);
        const cS = cue("teori", 0.7, 2);
        const sp = window01(sec, cF, cS - 0.15, 0.12);
        fuadTalk = sp;
        fuadArmR = [-1.5 * sp, -0.2 * sp, -0.3 * sp];
      }
      add(
        "fuad",
        {
          character: "fuad",
          position: seatPos(SEAT.fuad),
          rotationY:
            Math.PI +
            (sid === "classroom_body_cheat"
              ? (Math.PI / 2) * ramp(sec, cPaha - 0.3, cPaha + 0.2) * (1 - ramp(sec, cPung - 0.1, cPung + 0.3))
              : 0),
          headYaw: fuadYaw,
          headPitch: fuadPitch,
          showThighFormula: sid === "classroom_body_cheat",
          pose: "sitting",
          expression: sid === "theories_trio" ? "shocked" : "neutral",
        },
        { lean: fuadLean, talk: fuadTalk, armR: fuadArmR, type: writing && sid !== "classroom_grades_90" ? 0.7 : sid === "classroom_grades_90" ? 0.5 * (1 - ramp(sec, cAnehnya, cAnehnya + 0.4)) : 0 },
      );

      // Middle-row classmates
      const reject = sid === "theories_rejected" ? pulse(sec, cue("ditolak", 0.4), 0.15, 2.4) : 0;
      add(
        "student_a",
        {
          character: "student_a",
          position: seatPos(SEAT.student_a),
          rotationY: Math.PI,
          headPitch: sid === "classroom_body_cheat" ? 0.3 * ramp(sec, cPung, cPung + 0.5) : 0,
          headYaw:
            (sid === "rusdi_alarm_chicken" ? toRusdi(SEAT.student_a, classTurn(3)) : 0) +
            (sid === "rusdi_alarm2" ? toRusdi(SEAT.student_a, ramp(sec, cAlarm + 0.1, cAlarm + 0.5)) : 0) +
            reject * 0.5 * Math.sin(sec * 9),
          pose: "sitting",
          expression:
            sid === "theories_rejected" ? "suspicious" : sid === "classroom_body_cheat" && sec > cKerja ? "smiling" : "neutral",
        },
        { type: writing ? 0.7 : 0, lean: sid === "classroom_body_cheat" ? 0.3 * ramp(sec, cPung, cPung + 0.5) : 0 },
      );
      const pillowPress = sid === "pillow_alarm" ? ramp(sec, cAlarm, cAlarm + 0.3) : 0;
      add(
        "student_b",
        {
          character: "student_b",
          position: seatPos(SEAT.student_b),
          rotationY: Math.PI,
          headYaw:
            (sid === "rusdi_alarm_chicken" ? toRusdi(SEAT.student_b, classTurn(4)) : 0) +
            (sid === "rusdi_alarm2" ? toRusdi(SEAT.student_b, ramp(sec, cAlarm + 0.1, cAlarm + 0.5)) : 0) +
            reject * 0.5 * Math.sin(sec * 9 + 1),
          headPitch: sid === "pillow_alarm" ? 0.35 * ramp(sec, cue("harga", 0.8), cue("harga", 0.8) + 0.6) : 0,
          pose: sid === "pillow_alarm" ? "pillow_cover" : "sitting",
          expression: sid === "pillow_alarm" ? "panicked" : "neutral",
          showPillow: sid === "pillow_alarm",
        },
        { shake: pillowPress * 0.9, bob: sid === "pillow_alarm" ? jolt(sec, cAlarm, 0.05) : 0, type: writing ? 0.7 : 0 },
      );

      // Extra classmates fill the empty seats so the room feels full (they also react to the alarm)
      const extras = [
        { id: "extra_g1" as const, seat: 4, order: 5 },
        { id: "extra_b1" as const, seat: 6, order: 6 },
        { id: "extra_g2" as const, seat: 8, order: 7 },
      ];
      for (const ex of extras) {
        add(
          ex.id,
          {
            character: ex.id,
            position: seatPos(ex.seat),
            rotationY: Math.PI,
            headYaw:
              (sid === "rusdi_alarm_chicken" ? toRusdi(ex.seat, classTurn(ex.order)) : 0) +
              (sid === "rusdi_alarm2" ? toRusdi(ex.seat, ramp(sec, cAlarm + 0.15, cAlarm + 0.55)) : 0) +
              (sid === "theories_intro" || sid === "theories_trio" ? toAmbatu(ex.seat, 0.7) * ramp(sec, 0.8 + ex.order * 0.2, 1.4 + ex.order * 0.2) : 0) +
              (sid === "theories_rejected" ? reject * 0.5 * Math.sin(sec * 8 + ex.order) : 0),
            pose: "sitting",
            expression: sid === "grades_drop_41" ? "sad" : "neutral",
          },
          { type: writing ? 0.6 : 0.35 },
        );
      }

      // Ambatu (back row)
      const ambatuSmug = sid === "ambatu_95" ? ramp(sec, cue("sembilan", 0.5), cue("sembilan", 0.5) + 0.6) : 0;
      const ambatuPunch = sid === "punchline_belajar" ? pulse(sec, cue("belajar", 0.4), 0.12, 0.6) : 0;
      add(
        "ambatu",
        {
          character: "ambatu",
          position: ambatuP,
          rotationY: Math.PI,
          headPitch: -0.12 * ambatuSmug + 0.18 * ambatuPunch,
          pose: "holding_phone",
          expression: "smug",
          showPhone: true,
          phoneMaterial: phoneExambro,
        },
        { type: 0.45, lean: -0.1 * ambatuSmug, bob: 0.012 * ambatuPunch },
      );
    }

    // ---- Break-time & monologue choreography -------------------------------------------
    if (isBreakTime) {
      const NARR_REST: V3 = [0.15, 0, 1.55];

      if (sid === "peek_desk" || sid.startsWith("surprise_") || sid === "reaction_silent" || sid === "peek_icon" || sid === "peek_open") {
        let pos: V3 = NARR_REST;
        let walk = 0;
        let lean = 0;
        let pitch = 0;
        let yaw = 0;
        let bob = 0;
        let shake = 0;
        let talk = 0;
        const rot = sid === "reaction_silent" ? 0 : 0.2;
        let armR: [number, number, number] | undefined;
        let pose: BlockyCharacterProps["pose"] = sid.startsWith("surprise_") ? "holding_phone" : "peeking";
        let expression: BlockyCharacterProps["expression"] = sid.startsWith("surprise_") ? "shocked" : "neutral";

        if (sid === "peek_desk") {
          // tiptoes up to Ambatu's desk, then leans over the phone
          const approach = smooth(sec / 4.0);
          pos = [lerp(0.55, NARR_REST[0], approach), 0, lerp(0.2, NARR_REST[2], approach)];
          walk = 0.8 * (1 - ramp(sec, 3.4, 4.2));
          lean = 0.3 * ramp(sec, 3.6, 4.6);
          pitch = 0.35 * ramp(sec, 3.6, 4.6);
        }
        if (sid === "peek_icon" || sid === "peek_open") {
          lean = 0.34;
          pitch = 0.4;
          armR = [-0.2 * pulse(sec, cue("membukanya", 0.6), 0.25, 1.2), 0, 0];
        }
        if (sid === "surprise_no_cheat") {
          // shakes his head while reading: "tidak ada ... tidak ada"
          yaw = 0.45 * Math.sin(sec * 5.5) * window01(sec, 0.3, speechSec, 0.4);
          bob = jolt(sec, cue("tidak", 0.1), 0.03);
        }
        if (sid === "surprise_realization") {
          lean = -0.1 * ramp(sec, 0.2, 0.8);
          shake = 0.4 * pulse(sec, 0.2, 0.2, 1.2);
        }
        if (sid === "reaction_silent") {
          const cMem = cue("membantah", 0.25);
          talk = pulse(sec, cMem, 0.1, 0.8);
          const cBenar = cue("benar", 0.45);
          pitch = 0.32 * ramp(sec, cBenar, cBenar + 0.9);
          lean = 0.18 * ramp(sec, cBenar, cBenar + 0.9);
          expression = sec > cBenar ? "sad" : "neutral";
          pose = "standing";
        }
        add(
          "narrator_break",
          {
            character: "narrator",
            position: pos,
            rotationY: rot,
            headYaw: yaw,
            headPitch: pitch,
            pose,
            expression,
            showPhone: sid.startsWith("surprise_"),
            phoneMaterial: phoneExambre,
          },
          { walk, walkSpeed: 1.3, lean, bob, shake, talk, armR },
        );
      }

      if (sid === "peek_desk") closeupPhoneMode = "exambre_home";
      else if (sid === "peek_icon") closeupPhoneMode = "exambre_home";
      else if (sid === "peek_open") closeupPhoneMode = t > 0.55 ? "exambre_tutor" : "exambre_home";
      else if (sid === "exambre_tutor") closeupPhoneMode = "exambre_tutor";
      else if (sid === "exambre_sim") closeupPhoneMode = "exambre_sim";
      else if (sid === "exambre_camera") {
        closeupPhoneMode = "exambre_camera";
        flashLight = pulse(sec, cue("foto", 0.2), 0.03, 0.35);
      }

      if (
        sid === "ambatu_caught" ||
        sid === "ambatu_basketball" ||
        sid === "ambatu_ask" ||
        sid === "ambatu_slow" ||
        sid === "monolog_1" ||
        sid.startsWith("monolog_breath") ||
        sid === "monolog_2_except" ||
        sid === "monolog_3_end"
      ) {
        const dribbling = sid === "ambatu_basketball" || sid === "ambatu_ask" || sid === "ambatu_slow";
        const breathing = sid.startsWith("monolog_breath");
        // steps toward the camera when he catches the narrator
        const entering = sid === "ambatu_caught";
        const walkU = smooth(sec / 1.5);
        const ambPos: V3 = entering ? [lerp(3.7, 0, walkU), 0, lerp(2.2, 1.4, walkU)] : [0, 0, 1.4];
        const travel = Math.atan2(0 - 3.7, 1.4 - 2.2) + Math.PI * 2;
        const ambRot = entering ? lerp(travel, Math.PI, ramp(sec, 1.0, 1.75)) : Math.PI;
        const dribblePhase = ((frame - block.startFrame) / fps) * Math.PI * 2.2;
        add(
          "ambatu_break",
          {
            character: "ambatu",
            position: ambPos,
            rotationY: ambRot,
            pose: dribbling || breathing || sid === "monolog_1" || sid === "monolog_2_except" || sid === "monolog_3_end" ? "dribbling" : "standing",
            expression: "smug",
            dribblePhase,
            headYaw: 0.1 * Math.sin(sec * 1.3),
            headPitch: breathing ? 0.22 : -0.04,
          },
          {
            talk: speakerIsAmbatu ? 1 : 0,
            walk: entering ? 0.9 * (1 - ramp(sec, 1.3, 1.7)) : 0,
            walkSpeed: 1.4,
            lean: breathing ? 0.22 : 0,
            bob: breathing ? 0.012 * Math.abs(Math.sin(sec * 9)) : 0,
            shake: breathing ? 0.25 : 0,
          },
        );
      }
    }
  }

  // ---- Camera ----------------------------------------------------------------------
  // Students face the whiteboard (-z), so faces are seen from the FRONT of the room (smaller z,
  // looking toward +z). Behind-the-head shots are only used when the board itself is the subject.
  let camPos: V3 = [0, 1.6, 2.2];
  let camTarget: V3 = [0, 1.35, -3.5];
  const RUSDI_FACE: V3 = [-1.6, 1.05, -0.7];
  const NARR_FACE: V3 = [0, 1.05, -0.7];
  const FUAD_FACE: V3 = [1.6, 1.05, -0.7];
  const AMBATU_FACE: V3 = [0, 1.1, 2.52];

  if (sid === "street_intro") {
    camPos = lerp3([0, 1.6, 7.5], [0, 1.6, 2.5], te);
    camTarget = lerp3([0, 1.55, -32], [0.8, 1.55, -26], te);
  } else if (sid === "outro_street") {
    camPos = lerp3([0, 1.6, 4.0], [0, 1.6, 7.5], te);
    camTarget = [0, 1.55, -30];
  } else if (sid === "outro_rusdi_callback") {
    camPos = lerp3([0, 1.6, 5.0], [1.4, 1.6, -2.5], te);
    camTarget = lerp3([1.5, 1.6, -15], [4.5, 1.2, -9.5], te);
  } else if (isChickenCut) {
    camPos = [3.1, 0.85, -5.8];
    camTarget = [4.4, 0.35, -7.8];
  } else if (sid === "classroom_paper_cheat") {
    camPos = lerp3([-0.9, 1.5, -2.4], [-1.2, 1.3, -1.95], te);
    camTarget = [-1.55, 0.95, -0.85];
  } else if (sid === "classroom_body_cheat") {
    camPos = lerp3([-0.9, 1.45, -2.4], [-0.5, 1.4, -2.3], te);
    camTarget = lerp3([-1.3, 1.0, -0.8], [-0.5, 1.0, -0.8], te);
  } else if (sid === "classroom_grades_90") {
    camPos = lerp3([1.1, 1.9, 3.6], [0.9, 1.75, 2.7], te);
    camTarget = [0, 1.5, -3.8];
  } else if (sid === "grades_drop_41") {
    if (sec < cue("rata", 0.5)) {
      camPos = lerp3([0.5, 1.4, -2.0], [0.35, 1.35, -1.8], te);
      camTarget = NARR_FACE;
    } else {
      camPos = [1.0, 1.8, 1.6];
      camTarget = [0, 1.5, -3.8];
    }
  } else if (sid === "exambro_lock") {
    camPos = lerp3([0.5, 1.4, -2.1], [0.25, 1.3, -1.8], te);
    camTarget = NARR_FACE;
  } else if (sid === "rusdi_browser") {
    camPos = lerp3([-0.9, 1.35, -2.0], [-1.3, 1.25, -1.85], te);
    camTarget = RUSDI_FACE;
  } else if (sid === "rusdi_alarm_chicken") {
    if (sec < cKelasShot) {
      camPos = lerp3([-0.9, 1.35, -2.0], [-1.25, 1.3, -1.75], smooth(sec / Math.max(0.5, cKelasShot)));
      camTarget = RUSDI_FACE;
    } else if (sec < cGuruShot) {
      camPos = lerp3([0.6, 1.7, -3.5], [0.2, 1.65, -3.3], te);
      camTarget = [-0.2, 1.1, 0.5];
    } else if (sec < cAyam) {
      // the teacher turns toward Rusdi
      camPos = [-0.5, 1.6, -0.45];
      camTarget = [-1.85, 1.4, -2.25];
    } else {
      camPos = [-0.5, 1.6, -0.45];
      camTarget = [-1.85, 1.4, -2.25];
    }
  } else if (sid === "rusdi_excuse") {
    camPos = lerp3([0.8, 1.55, -1.4], [0.6, 1.5, -1.3], te);
    camTarget = [-1.6, 1.15, -1.35];
  } else if (sid === "rusdi_alarm2") {
    camPos = lerp3([-1.2, 1.3, -1.9], [-1.4, 1.25, -1.6], te);
    camTarget = RUSDI_FACE;
  } else if (sid === "pillow_alarm") {
    camPos = lerp3([0.9, 1.5, -0.25], [1.2, 1.35, -0.1], te);
    camTarget = [1.6, 1.05, 0.92];
  } else if (sid === "ambatu_intro" || sid === "ambatu_95" || sid === "ambatu_back_row") {
    if (sid === "ambatu_intro") {
      camPos = lerp3([-1.0, 1.45, 1.0], [-0.65, 1.4, 1.3], te);
      camTarget = AMBATU_FACE;
    } else if (sid === "ambatu_95") {
      camPos = lerp3([0.2, 0.95, 1.5], [0.1, 1.0, 1.75], te);
      camTarget = [0, 1.25, 2.52];
    } else {
      camPos = lerp3([0.0, 1.55, 0.15], [0.2, 1.5, 0.45], te);
      camTarget = [0, 1.0, 2.52];
    }
  } else if (sid === "theories_intro") {
    camPos = lerp3([0.8, 1.55, -2.8], [0.8, 1.5, -2.5], te);
    camTarget = [0.8, 1.1, -0.7];
  } else if (sid === "theories_trio") {
    const cF = cue("teori", 0.35, 1) - 0.15;
    const cS = cue("teori", 0.7, 2) - 0.15;
    if (sec < cF) {
      camPos = lerp3([-0.9, 1.4, -2.0], [-1.0, 1.38, -1.9], smooth(sec / Math.max(0.5, cF)));
      camTarget = RUSDI_FACE;
    } else if (sec < cS) {
      camPos = lerp3([0.9, 1.4, -2.0], [1.0, 1.38, -1.9], smooth((sec - cF) / Math.max(0.5, cS - cF)));
      camTarget = FUAD_FACE;
    } else {
      camPos = [0.95, 1.5, 1.1];
      camTarget = [2.65, 1.2, 1.4];
    }
  } else if (sid === "theories_rejected") {
    camPos = lerp3([0.4, 1.75, -3.5], [0.2, 1.7, -3.3], te);
    camTarget = [0, 1.0, 0.6];
  } else if (sid === "teacher_watching") {
    camPos = lerp3([1.0, 1.5, 0.9], [0.8, 1.45, 1.1], te);
    camTarget = [-0.3, 1.15, 2.3];
  } else if (sid === "peek_desk") {
    camPos = lerp3([1.9, 1.6, 0.5], [1.7, 1.55, 0.9], te);
    camTarget = [0.1, 0.95, 1.7];
  } else if (sid === "peek_icon" || sid === "peek_open") {
    camPos = lerp3([-1.0, 1.35, 1.3], [-0.85, 1.3, 1.5], te);
    camTarget = [0.05, 0.9, 1.9];
  } else if (sid.startsWith("exambre_")) {
    camPos = lerp3([0.04, 1.16, 1.88], [0, 1.07, 1.94], te);
    camTarget = [0, 0.75, 2.0];
  } else if (sid === "surprise_no_cheat" || sid === "surprise_realization") {
    camPos = lerp3([0.45, 1.45, 2.75], [0.3, 1.4, 2.5], te);
    camTarget = [0.15, 1.2, 1.55];
  } else if (sid === "ambatu_caught") {
    camPos = lerp3([0.9, 1.55, -0.3], [0.75, 1.55, -0.05], te);
    camTarget = [0, 1.4, 1.5];
  } else if (sid === "ambatu_basketball" || sid === "ambatu_ask" || sid === "ambatu_slow") {
    camPos = lerp3([-0.85, 1.4, 0.0], [-0.55, 1.4, 0.2], te);
    camTarget = [0, 0.95, 1.4];
  } else if (
    sid === "monolog_1" ||
    sid === "monolog_breath_1" ||
    sid === "monolog_2_except" ||
    sid === "monolog_breath_2" ||
    sid === "monolog_3_end"
  ) {
    const punch = sid.startsWith("monolog_breath") ? 0.12 * Math.sin(t * Math.PI * 6) : te * 0.4;
    camPos = [0.3, 1.45, 0.0 + punch];
    camTarget = [0, 1.25, 1.4];
  } else if (sid === "monolog_2_cheat") {
    camPos = lerp3([-1.1, 1.4, -2.0], [-0.6, 1.4, -2.1], te);
    camTarget = lerp3([-1.6, 1.05, -0.7], [-1.0, 1.05, -0.7], te);
  } else if (sid === "monolog_2_paksuki") {
    camPos = lerp3([1.0, 1.55, 1.1], [1.15, 1.5, 1.15], te);
    camTarget = [2.65, 1.3, 1.4];
  } else if (sid === "reaction_silent") {
    camPos = lerp3([0.55, 1.7, 3.0], [0.4, 1.65, 2.85], te);
    camTarget = [0.1, 1.3, 1.6];
  } else if (sid === "punchline_1") {
    camPos = lerp3([0.35, 1.5, 1.1], [0.1, 1.4, 1.35], te);
    camTarget = AMBATU_FACE;
  } else if (sid === "punchline_belajar") {
    camPos = lerp3([0.2, 1.4, 1.4], [0.05, 1.3, 1.65], te);
    camTarget = [0, 1.2, 2.52];
  } else if (sid === "punchline_disappointed") {
    camPos = lerp3([0.45, 1.4, -2.0], [0.3, 1.35, -1.8], te);
    camTarget = NARR_FACE;
  }

  type Shot = { at: number; pos: [V3, V3]; target: [V3, V3] };
  const S = (at: number, p0: V3, p1: V3, t0: V3, t1: V3 = t0): Shot => ({ at, pos: [p0, p1], target: [t0, t1] });
  /** Cut between shots at the given seconds; each shot drifts slowly so frames never freeze. */
  const play = (shots: Shot[]) => {
    let k = 0;
    for (let j = 0; j < shots.length; j++) if (sec >= shots[j].at) k = j;
    const cur = shots[k];
    const end = shots[k + 1]?.at ?? speechSec + 0.7;
    const u = smooth((sec - cur.at) / Math.max(0.5, end - cur.at));
    camPos = lerp3(cur.pos[0], cur.pos[1], u);
    camTarget = lerp3(cur.target[0], cur.target[1], u);
  };
  const cTidak = cue("tidak", 0.3);
  const cKecilS = cue("kecil", 0.55);
  const cPahaS = cue("paha", 0.4);
  const cPungS = cue("punggung", 0.7);
  const cKerjaS = cue("kerja", 0.9);
  const cAnehS = cue("anehnya", 0.55);
  if (sid === "classroom_paper_cheat") {
    play([
      S(0, [0.2, 2.0, -3.7], [0.0, 1.9, -3.3], [0, 1.0, 0.5]),
      S(cTidak - 0.1, [-0.9, 1.45, -2.3], [-1.2, 1.3, -1.95], [-1.55, 0.95, -0.85]),
      S(cKecilS - 0.1, [-1.0, 1.05, -1.7], [-1.2, 1.0, -1.55], [-1.48, 0.8, -1.2]),
    ]);
  } else if (sid === "paper_fold") {
    camPos = lerp3([-1.0, 1.4, -1.75], [-1.25, 1.22, -1.5], te);
    camTarget = [-1.48, 0.8, -1.16];
  } else if (sid === "sock_paper") {
    camPos = lerp3([-1.55, 0.6, -2.0], [-1.55, 0.5, -1.72], te);
    camTarget = [-1.48, 0.42, -0.8];
  } else if (sid === "classroom_body_cheat") {
    play([
      S(0, [-1.05, 1.3, -1.95], [-1.15, 1.25, -1.65], [-1.6, 1.0, -0.7]),
      S(cPahaS - 0.25, [0.4, 1.5, -1.25], [0.6, 1.4, -1.1], [1.55, 0.55, -0.7]),
      S(cPungS - 0.25, [-1.0, 1.85, 0.2], [-1.15, 1.75, 0.35], [-1.6, 0.95, -0.7]),
      S(cKerjaS - 0.2, [-2.6, 1.4, 0.2], [-2.55, 1.38, 0.3], [-1.6, 1.1, 0.4]),
    ]);
  } else if (sid === "classroom_grades_90") {
    play([
      S(0, [1.1, 1.9, 3.6], [0.9, 1.75, 2.7], [0, 1.5, -3.8]),
      S(cAnehS - 0.2, [0.9, 1.4, -2.2], [1.1, 1.35, -2.0], [1.6, 1.0, -0.7]),
    ]);
  } else if (sid === "exambro_lock") {
    play([
      S(0, [0.9, 1.9, 3.4], [0.7, 1.8, 2.6], [0, 1.5, -3.8]),
      S(cue("ujian", 0.3) - 0.1, [0.5, 1.4, -2.1], [0.25, 1.3, -1.8], NARR_FACE),
      S(cue("kalau", 0.6) - 0.1, [2.6, 2.2, -3.3], [2.2, 2.1, -3.0], [-0.2, 0.9, 0.2]),
      S(cue("keras", 0.85) - 0.15, [0.35, 1.3, -1.7], [0.3, 1.28, -1.5], NARR_FACE),
    ]);
  } else if (sid === "rusdi_browser") {
    play([
      S(0, [-0.9, 1.35, -2.0], [-1.3, 1.25, -1.85], RUSDI_FACE),
      S(cue("jam", 0.85) - 0.3, [0, 1.95, -1.4], [0, 2.1, -1.9], [0, 2.4, -4.2]),
    ]);
  } else if (sid === "rusdi_excuse") {
    play([
      S(0, [0.8, 1.55, -1.4], [0.6, 1.5, -1.3], [-1.6, 1.15, -1.35]),
      S(cue("menjawab", 0.5) - 0.1, [-0.9, 1.35, -1.9], [-1.2, 1.3, -1.6], RUSDI_FACE),
    ]);
  } else if (sid === "pillow_alarm") {
    play([
      S(0, [2.2, 2.0, -3.2], [1.9, 1.9, -2.9], [1.2, 1.0, 0.3]),
      S(cue("seseorang", 0.3) - 0.1, [0.9, 1.5, -0.25], [1.2, 1.35, -0.1], [1.6, 1.05, 0.92]),
      S(cue("harga", 0.8) - 0.2, [0.2, 1.5, 1.9], [0.5, 1.45, 1.7], [1.6, 1.0, 0.92]),
    ]);
  } else if (sid === "ambatu_caught") {
    play([S(0, [-1.0, 1.5, -0.1], [-0.9, 1.5, 0.0], [2.6, 1.2, 2.2], [0.2, 1.3, 1.4])]);
  }

  if (debugCamera) {
    camPos = debugCamera.pos;
    camTarget = debugCamera.target;
  }

  // Keep the camera OUT of every body: horizontal push-out around each character (indoor only).
  if (!isStreet && !debugCamera) {
    const cy = camPos[1];
    let cx = camPos[0];
    let cz = camPos[2];
    for (let pass = 0; pass < 2; pass++) {
      for (const o of obstacles) {
        const dx = cx - o.x;
        const dz = cz - o.z;
        const d = Math.hypot(dx, dz);
        const minD = o.r + 0.1;
        if (d < minD && cy < 2.0) {
          if (d < 0.001) {
            cz = o.z + minD;
          } else {
            cx = o.x + (dx / d) * minD;
            cz = o.z + (dz / d) * minD;
          }
        }
      }
    }
    cx = Math.max(-3.2, Math.min(3.2, cx));
    cz = Math.max(-3.9, Math.min(3.9, cz));
    camPos = [cx, Math.max(0.3, cy), cz];
  }

  // Gentle hand-held life so the frame is never perfectly frozen.
  const sway = isChickenCut ? 0.4 : 1;
  camPos = [
    camPos[0] + 0.012 * sway * Math.sin(tSec * 0.9),
    camPos[1] + 0.008 * sway * Math.sin(tSec * 1.3 + 1),
    camPos[2],
  ];

  return (
    <>
      <CameraRig position={camPos} target={camTarget} focalLengthMm={22} />

      {isStreet ? (
        <group>
          <RongawiStreet />
          <StreetLife t={tSec} />
          <Chicken position={[4.6, 0, -7.8]} rotationY={-0.6} headYaw={chickenTurn} scale={1.35} />
          {cast}
          {extraStreet}
        </group>
      ) : (
        <group>
          <RongawiClassroom
            whiteboardMode={whiteboardMode}
            alarmFlash={alarmFlash}
            showCheatNoteOnDesk={sid === "classroom_paper_cheat"}
            clockMinute={14 + Math.floor(t * 10)}
          />
          <SchoolYard t={tSec} />
          <Corridor t={tSec} />
          {cast}
          {sid === "paper_fold" && (
            <FoldingPaper sec={sec} folds={FOLD_TIMES} position={[-1.48, 0.78, -1.15]} />
          )}
          {closeupPhoneMode && <DeskPhone position={[0, 0.77, 2.0]} mode={closeupPhoneMode} scale={1.15} />}
          {flashLight > 0 && <pointLight position={[0, 1.2, 1.9]} color="#ffffff" intensity={flashLight * 14} distance={4} />}
        </group>
      )}
    </>
  );
};
