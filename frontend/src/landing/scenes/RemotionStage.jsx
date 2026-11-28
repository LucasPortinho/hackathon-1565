"use client";
// Único ponto que importa o @remotion/player. É carregado sob demanda (ver ScrollScene).
import React from "react";
import { Player, Thumbnail } from "@remotion/player";
import Paperwork from "../compositions/Paperwork";
import ProductDemo from "../compositions/ProductDemo";
import Verification from "../compositions/Verification";
import { SCENES } from "./config";

const COMPONENTS = { paperwork: Paperwork, demo: ProductDemo, verify: Verification };

export default function RemotionStage({ playerRef, scene, width, height, still, initialFrame }) {
  const shared = {
    component: COMPONENTS[scene], durationInFrames: SCENES[scene].frames, fps: 30,
    compositionWidth: width, compositionHeight: height,
    style: { width: "100%", height: "100%" },
  };
  if (still !== undefined) return <Thumbnail {...shared} frameToDisplay={still} />;
  return (
    <Player
      {...shared}
      ref={playerRef}
      initialFrame={initialFrame}
      controls={false}
      clickToPlay={false}
      doubleClickToFullscreen={false}
      spaceKeyToPlayOrPause={false}
      moveToBeginningWhenEnded={false}
      // Licença gratuita do Remotion: organizações com até 3 funcionários.
      acknowledgeRemotionLicense
    />
  );
}
