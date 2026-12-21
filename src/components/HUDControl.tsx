/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Hand, Keyboard, Info, RotateCcw, Heart, Eye } from "lucide-react";
import { GestureType, ThemeConfig, GESTURE_GUIDES, GESTURE_GUIDES as GUIDES, THEMES } from "../types";

interface HUDControlProps {
  activeGesture: GestureType;
  confidence: number;
  source: "camera" | "keyboard" | "none";
  activeTheme: ThemeConfig;
  onThemeCycle: () => void;
  indexFingerTip: { x: number; y: number } | null;
}

export default function HUDControl({
  activeGesture,
  confidence,
  source,
  activeTheme,
  onThemeCycle,
  indexFingerTip,
}: HUDControlProps) {
  
  // Custom styling helper matching colors to current active gesture theme
  const getGlowTextClass = (g: GestureType) => {
    switch (g) {
      case "Open_Palm": return "text-orange-400 text-glow-orange drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]";
      case "Closed_Fist": return "text-slate-400 drop-shadow-[0_0_5px_rgba(255,255,255,0.2)]";
      case "Thumb_Up": return "text-cyan-400 text-glow-cyan drop-shadow-[0_0_10px_rgba(6,182,212,0.5)]";
      case "Victory": return "text-pink-400 drop-shadow-[0_0_10px_rgba(236,72,153,0.5)]";
      case "Pointing_Up": return "text-purple-400 drop-shadow-[0_0_10px_rgba(168,85,247,0.5)]";
      default: return "text-emerald-400 drop-shadow-[0_0_5px_rgba(16,185,129,0.3)]";
    }
  };

  const getGestureTitle = (g: GestureType) => {
    return GESTURE_GUIDES[g]?.label || "No Active Gesture";
  };

  const getGestureAction = (g: GestureType) => {
    return GESTURE_GUIDES[g]?.action || "Monitoring Ambient Flow";
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
      
      {/* LEFT: Gesture Matrices Guide */}
      <div className="md:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800/80 flex flex-col gap-4 justify-between">
        
        <div className="flex justify-between items-center pb-2 border-b border-cyan-950/35">
          <h3 className="font-display text-xs font-bold uppercase tracking-widest text-slate-200 flex items-center gap-2">
            <Hand className="w-4 h-4 text-cyan-400" />
            MATRIX PATTERN MAPS
          </h3>
          
          {/* Theme Palette cycle utility */}
          <button
            onClick={onThemeCycle}
            className="group flex items-center gap-1.5 text-[10px] font-mono text-slate-400 bg-slate-900/80 hover:bg-slate-850 hover:text-white border border-slate-800/80 hover:border-slate-700 py-1.5 px-3 rounded-lg transition-all duration-200 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-cyan-400 group-hover:rotate-180 transition-transform duration-300" />
            <span>CYCLE PALETTE</span>
          </button>
        </div>

        {/* Vertical list of gestures & descriptions */}
        <div className="flex flex-col gap-2.5 max-h-[180px] overflow-y-auto pr-1">
          {Object.entries(GESTURE_GUIDES).map(([key, item]) => {
            const castType = key as GestureType;
            const isCurrent = activeGesture === castType;
            
            return (
              <div 
                key={key}
                className={`py-1.5 px-2.5 rounded-xl border transition-all duration-300 flex items-start justify-between gap-3 ${
                  isCurrent 
                    ? "bg-cyan-950/25 border-cyan-500/40 shadow-[0_0_12px_rgba(6,182,212,0.06)]"
                    : "bg-slate-900/20 border-slate-800/20 hover:bg-slate-900/40"
                }`}
              >
                <div className="flex flex-col gap-0.5">
                  <span className={`text-[10px] font-bold uppercase tracking-wider font-display ${
                    isCurrent ? "text-cyan-400" : "text-slate-300"
                  }`}>
                    {item.label}
                  </span>
                  <p className="text-[9px] text-slate-400 font-sans leading-relaxed">
                    {item.desc}
                  </p>
                </div>
                
                <div className="flex flex-col items-end shrink-0 font-mono">
                  <span className={`text-[8px] font-bold uppercase py-0.5 px-1.5 rounded tracking-widest ${
                    isCurrent ? "bg-cyan-500 text-slate-950" : "bg-slate-800/60 text-slate-500"
                  }`}>
                    {item.action}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Telemetry info tracking coordinate stats */}
        <div className="bg-slate-950/80 border border-slate-900/60 p-2 rounded-xl font-mono text-[9px] text-slate-400 flex justify-between items-center select-none">
          <div className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-slate-500" />
            <span>SINGULARITY CURSOR:</span>
          </div>
          <div>
            {indexFingerTip ? (
              <span className="text-cyan-400 font-semibold">
                X: {(indexFingerTip.x).toFixed(3)} | Y: {(indexFingerTip.y).toFixed(3)}
              </span>
            ) : (
              <span className="text-slate-600">STANDBY // LOCKS IDLE</span>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Keyboard Fallback Matrix */}
      <div className="md:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800/80 flex flex-col gap-3 justify-between">
        <div className="flex flex-col gap-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-widest text-slate-200 flex items-center gap-2 pb-2 border-b border-cyan-950/35">
            <Keyboard className="w-4 h-4 text-cyan-400" />
            KEYBOARD SIMULATION
          </h3>
          
          <p className="text-[10px] text-slate-400 font-sans leading-normal">
            No webcam? Tap keys <kbd className="bg-slate-900 text-slate-200 px-1 py-0.5 rounded border border-slate-800 inline-block font-mono text-[9px]">1</kbd> to <kbd className="bg-slate-900 text-slate-200 px-1 py-0.5 rounded border border-slate-800 inline-block font-mono text-[9px]">5</kbd> to simulate gestures:
          </p>
        </div>
        
        <div className="grid grid-cols-5 gap-1.5 font-mono">
          {Object.entries(GESTURE_GUIDES)
            .filter(([key]) => key !== "None")
            .map(([key, item]) => {
              const castType = key as GestureType;
              const isCurrent = activeGesture === castType && source === "keyboard";
              
              return (
                <div 
                  key={key} 
                  className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl border transition-all duration-200 select-none ${
                    isCurrent 
                      ? "bg-purple-900/30 border-purple-500/80 text-purple-400 shadow-[0_0_10px_rgba(168,85,247,0.3)] animate-pulse" 
                      : "bg-slate-900/40 border-slate-800/60 text-slate-400 hover:bg-slate-850"
                  }`}
                >
                  <span className="text-xs font-bold block">{item.key}</span>
                  <span className="text-[7px] text-center uppercase tracking-tighter mt-1 leading-none font-medium">
                    {key.replace("_", " ")}
                  </span>
                </div>
              );
            })}
        </div>

        {/* Channel Indicator */}
        <div className="font-mono text-[8px] text-slate-500 border-t border-slate-900/50 pt-2 flex justify-between">
          <span>SOURCE CHANNEL: {source.toUpperCase()}</span>
          <span>SYSTEM_LINK // OK</span>
        </div>
      </div>

    </div>
  );
}
