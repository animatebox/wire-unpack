"use client";

/**
 * AnimateBox.dev — Wire Unpack (React)
 * https://animatebox.dev
 *
 * Thin client wrapper around createWireUnpack. Children must include
 * elements marked with data-line.
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

import { useEffect, useRef } from "react";
import { createWireUnpack } from "./wire-unpack.js";
import "./WireUnpack.css";

/**
 * @param {{
 *   children?: import("react").ReactNode,
 *   letter?: number,
 *   word?: number,
 *   line?: number,
 *   enter?: number,
 *   open?: number,
 *   slide?: number,
 *   slideStagger?: number,
 *   rise?: number,
 *   riseStagger?: number,
 *   punctuate?: number,
 *   drop?: number,
 *   land?: number,
 *   blurEnter?: number,
 *   blurSlide?: number,
 *   blurRise?: number,
 *   blurDrop?: number,
 *   autoplay?: boolean,
 *   replayOnClick?: boolean,
 *   color?: string | null,
 *   className?: string,
 *   as?: keyof HTMLElementTagNameMap,
 * }} props
 */
export function WireUnpack({
  children,
  letter = 0.015,
  word = 0.09,
  line = 0.3,
  enter = 0.35,
  open = 0.12,
  slide = 0.65,
  slideStagger = 0.025,
  rise = 0.15,
  riseStagger = 0.015,
  punctuate = 0.3,
  drop = 0.1,
  land = 0.45,
  blurEnter = 8,
  blurSlide = 4,
  blurRise = 6,
  blurDrop = 5,
  autoplay = true,
  replayOnClick = true,
  color = null,
  className = "",
  as: Tag = "div",
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const instance = createWireUnpack(root, {
      letter,
      word,
      line,
      enter,
      open,
      slide,
      slideStagger,
      rise,
      riseStagger,
      punctuate,
      drop,
      land,
      blurEnter,
      blurSlide,
      blurRise,
      blurDrop,
      autoplay,
      replayOnClick,
      color,
    });

    return () => instance.destroy();
  }, [
    letter,
    word,
    line,
    enter,
    open,
    slide,
    slideStagger,
    rise,
    riseStagger,
    punctuate,
    drop,
    land,
    blurEnter,
    blurSlide,
    blurRise,
    blurDrop,
    autoplay,
    replayOnClick,
    color,
    children,
  ]);

  return (
    <Tag
      ref={rootRef}
      className={`ab-wire-unpack ${className}`.trim()}
      data-animatebox="wire-unpack"
      data-ab-brand="AnimateBox.dev"
    >
      {children}
    </Tag>
  );
}

export default WireUnpack;
