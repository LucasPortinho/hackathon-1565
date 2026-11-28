import React from "react";
import { Composition } from "remotion";
import { Demo, DURATION } from "./Demo";
import { FPS } from "./theme";

export const Root: React.FC = () => (
  <Composition
    id="DemoEmprio"
    component={Demo}
    durationInFrames={DURATION}
    fps={FPS}
    width={1920}
    height={1080}
  />
);
