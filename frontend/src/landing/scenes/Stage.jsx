"use client";
import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

const RemotionStage = dynamic(() => import("./RemotionStage"), { ssr: false });

/** Mede o contêiner e só carrega o Remotion quando a cena está perto da tela. */
export default function Stage({ label, ...props }) {
  const box = useRef(null);
  const [size, setSize] = useState(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = box.current;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (width && height) setSize({ width: Math.round(width), height: Math.round(height) });
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "100% 0px" });
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); };
  }, []);
  return (
    <div ref={box} className="stage" role="img" aria-label={label}>
      <div aria-hidden="true" className="stage-inner">
        {near && size ? <RemotionStage {...props} width={size.width} height={size.height} /> : null}
      </div>
    </div>
  );
}
