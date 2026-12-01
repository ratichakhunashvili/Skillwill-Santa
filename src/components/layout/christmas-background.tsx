"use client";

import { useEffect } from "react";

/**
 * Pauses the CSS animations while the tab is hidden by flagging <html data-tab-hidden="true">.
 * The only JavaScript of the background: one event listener, nothing per frame.
 */
function TabVisibility() {
  useEffect(() => {
    const root = document.documentElement;
    const sync = () => {
      if (document.hidden) root.setAttribute("data-tab-hidden", "true");
      else root.removeAttribute("data-tab-hidden");
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      root.removeAttribute("data-tab-hidden");
    };
  }, []);
  return null;
}

/**
 * Subtle Christmas ambience: three falling-snow layers behind the page and twinkling string lights along the top.
 * Six decorative nodes in total. All motion is CSS (transform and opacity only); see globals.css.
 */
export function ChristmasBackground() {
  return (
    <>
      <div className="xmas-bg" aria-hidden="true">
        <div className="snow snow-far" />
        <div className="snow snow-mid" />
        <div className="snow snow-near" />
      </div>
      <div className="xmas-lights" aria-hidden="true">
        <span className="xmas-wire" />
        <span className="xmas-bulbs-a" />
        <span className="xmas-bulbs-b" />
      </div>
      <TabVisibility />
    </>
  );
}
