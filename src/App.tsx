/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { Hand, Moon, HelpCircle, Power, RotateCcw, Cpu, RefreshCw, Terminal, Eye, Heart } from "lucide-react";
import { GestureType, ModelStatus, CameraStatus, ThemeConfig, THEMES } from "./types";
import WebcamView from "./components/WebcamView";
import PortalCanvas from "./components/PortalCanvas";
import HUDControl from "./components/HUDControl";
import WorkspaceSection from "./components/WorkspaceSection";

export default function App() {
  const [activeGesture, setActiveGesture] = useState<GestureType>("None");
  const [confidence, setConfidence] = useState<number>(1.0);
  const [source, setSource] = useState<"camera" | "keyboard" | "none">("none");
  const [indexFingerTip, setIndexFingerTip] = useState<{ x: number; y: number } | null>(null);
  
  const [activeTheme, setActiveTheme] = useState<ThemeConfig>(THEMES.cyberTeal);
  const [modelStatus, setModelStatus] = useState<ModelStatus>("idle");
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("idle");
  const [mouseCoords, setMouseCoords] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.5 });

  const lastGestureRef = useRef<GestureType>("None");
  const appContainerRef = useRef<HTMLDivElement | null>(null);

  // Dynamic system clock telemetry
  const [systemTime, setSystemTime] = useState<string>("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setSystemTime(now.toISOString().replace("T", " // ").substring(0, 24));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Theme Cycler helper
  const handleCycleTheme = () => {
    const keys = Object.keys(THEMES);
    const currentIndex = keys.indexOf(activeTheme.id);
    const nextIndex = (currentIndex + 1) % keys.length;
    const nextTheme = THEMES[keys[nextIndex]];
    setActiveTheme(nextTheme);
  };

  // Safe gesture change interceptor to handle physical and virtual triggers
  const handleSetGesture = (gesture: GestureType, confidenceVal: number, sourceVal: "camera" | "keyboard" | "none") => {
    setActiveGesture(gesture);
    setConfidence(confidenceVal);
    setSource(sourceVal);
  };

  // Detect Thumb_Up and automatically cycle theme colors in real-time
  useEffect(() => {
    if (activeGesture === "Thumb_Up" && lastGestureRef.current !== "Thumb_Up") {
      handleCycleTheme();
    }
    lastGestureRef.current = activeGesture;
  }, [activeGesture]);

  // Capture ambient mouse movements across app viewport to act as simulated cursor for Pointing_Up (in keyboard simulation)
  const handleMouseMove = (e: React.MouseEvent) => {
    if (!appContainerRef.current) return;
    const rect = appContainerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    
    // Smooth boundary mapping
    setMouseCoords({ x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) });
  };

  // Keyboard fallbacks event listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore keys during standard input streams (safety precaution)
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        return;
      }

      const key = e.key;
      let targetGesture: GestureType | null = null;

      switch (key) {
        case "1":
          targetGesture = "Open_Palm";
          break;
        case "2":
          targetGesture = "Closed_Fist";
          break;
        case "3":
          targetGesture = "Thumb_Up";
          break;
        case "4":
          targetGesture = "Victory";
          break;
        case "5":
          targetGesture = "Pointing_Up";
          break;
        case "0":
        case "Escape":
          handleSetGesture("None", 1.0, "none");
          setIndexFingerTip(null);
          return;
        default:
          return;
      }

      if (targetGesture) {
        e.preventDefault();
        // Toggle gesture on repeated taps for convenient testing
        if (activeGesture === targetGesture && source === "keyboard") {
          handleSetGesture("None", 1.0, "none");
          setIndexFingerTip(null);
        } else {
          handleSetGesture(targetGesture, 1.0, "keyboard");
          if (targetGesture === "Pointing_Up") {
            setIndexFingerTip(mouseCoords);
          } else {
            setIndexFingerTip(null);
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeGesture, source, mouseCoords]);

  // Keep simulated pointing coordinate updated to follow cursor
  useEffect(() => {
    if (activeGesture === "Pointing_Up" && source === "keyboard") {
      setIndexFingerTip(mouseCoords);
    }
  }, [mouseCoords, activeGesture, source]);

  // Webcam-sourced detection feedback
  const handleWebcamGestureDetected = (
    gesture: GestureType,
    fingerTip: { x: number; y: number } | null,
    score: number
  ) => {
    // Only accept camera detections if keyboard is not overriding active state
    if (source === "keyboard" && gesture !== "None") {
      return;
    }
    
    // Clear keyboard override if camera returns non-trivial states
    if (gesture !== "None") {
      handleSetGesture(gesture, score, "camera");
      setIndexFingerTip(fingerTip);
    } else if (source === "camera") {
      handleSetGesture("None", 1.0, "none");
      setIndexFingerTip(null);
    }
  };

  const handleResetMatrix = () => {
    handleSetGesture("None", 1.0, "none");
    setIndexFingerTip(null);
  };

  return (
    <div 
      ref={appContainerRef}
      onMouseMove={handleMouseMove}
      className="min-h-screen bg-[#050B18] flex flex-col justify-between selection:bg-cyan-500/30 selection:text-cyan-200 transition-colors duration-1000 overflow-hidden relative"
    >
      {/* Dynamic abstract radial atmospheric background blur */}
      <div className="absolute top-1/4 left-1/4 -translate-y-1/2 -translate-x-1/2 w-[35rem] h-[35rem] rounded-full bg-cyan-950/15 blur-[120px] pointer-events-none z-0" />
      <div className="absolute bottom-1/4 right-1/4 translate-y-1/2 translate-x-1/2 w-[35rem] h-[35rem] rounded-full bg-indigo-950/20 blur-[120px] pointer-events-none z-0" />

      {/* HEADER BAR */}
      <header className="relative z-10 w-full bg-[#050B18]/80 backdrop-blur-md border-b border-cyan-900/30 py-4 px-6 md:px-12 flex flex-col md:flex-row items-center justify-between gap-4 select-none">
        <div className="flex items-center gap-4">
          {/* Twin-ring Logo Badge */}
          <div className="relative w-8 h-8 rounded-full border-2 border-cyan-500/30 flex items-center justify-center p-0.5 animate-[pulse_3s_infinite]">
            <div className="w-5 h-5 rounded-full border-2 border-cyan-400 flex items-center justify-center">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
            </div>
          </div>
          <div className="flex flex-col">
            <h1 className="font-display text-sm font-bold tracking-[0.25em] text-cyan-100 uppercase flex items-center gap-2">
              Gesture Portal
              <span className="text-[9px] bg-cyan-950/65 text-cyan-400 font-mono py-0.5 px-2 rounded-full border border-cyan-800/40 font-medium">CORE.v2</span>
            </h1>
            <p className="font-mono text-[8px] text-cyan-500/70 tracking-widest uppercase">
              Optical Neural Spatial Controller Interface
            </p>
          </div>
        </div>

        {/* Diagnostic clock telemetry section */}
        <div className="flex items-center gap-6 font-mono text-[10px] text-slate-400">
          <div className="hidden md:flex flex-col text-right">
            <span className="text-cyan-400/60 uppercase tracking-wider text-[8px]">System Status</span>
            <span className="text-emerald-400 font-bold tracking-widest mt-0.5">CORE_LINK // ACTIVE</span>
          </div>
          
          <div className="hidden lg:flex flex-col text-right">
            <span className="text-cyan-400/60 uppercase tracking-wider text-[8px]">Neural Clock</span>
            <span className="text-cyan-300 font-semibold">{systemTime || "LOADING CLOCKS..."}</span>
          </div>

          {/* Quick Manual Reset button */}
          <button 
            onClick={handleResetMatrix}
            title="Reset active gesture state"
            className="py-1.5 px-3 rounded bg-cyan-950/40 border border-cyan-500/50 hover:bg-cyan-900/40 text-cyan-300 transition-all cursor-pointer flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider"
          >
            <RotateCcw className="w-3 h-3 text-cyan-400" />
            <span>RESET</span>
          </button>
        </div>
      </header>

      {/* MAIN BODY GRID PLATFORM */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto p-4 md:p-8 flex flex-col justify-center gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          
          {/* LEFT COLUMN PANEL: Hardware feed preview */}
          <section className="h-full flex flex-col justify-between gap-4">
            <div className="flex-1 flex flex-col">
              <div className="flex items-center justify-between pb-3 pl-1 font-display">
                <span className="text-xs font-bold uppercase tracking-widest text-slate-200 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-cyan-400" />
                  OPTICAL INPUT CAPTURE
                </span>
                
                {/* Visual model-connected pill */}
                {modelStatus === "ready" ? (
                  <span className="text-[9px] font-mono font-semibold py-0.5 px-2 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800/40 flex items-center gap-1 select-none animate-pulse">
                    <span>MEDIAPIPE READY</span>
                  </span>
                ) : (
                  <span className="text-[9px] font-mono font-semibold py-0.5 px-2 rounded-full bg-amber-950 text-amber-400 border border-amber-800/40 flex items-center gap-1 select-none animate-bounce">
                    <span>DECODING GRAPHS...</span>
                  </span>
                )}
              </div>

              {/* Mounted child webcam component */}
              <WebcamView
                theme={activeTheme}
                onGestureDetected={handleWebcamGestureDetected}
                onModelStatusChange={setModelStatus}
                onCameraStatusChange={setCameraStatus}
                modelStatus={modelStatus}
                cameraStatus={cameraStatus}
                activeGesture={activeGesture}
              />
            </div>
          </section>

          {/* RIGHT COLUMN PANEL: The Spatial Holographic Portal & Dashboard HUD */}
          <section className="flex flex-col gap-6 justify-between">
            
            {/* The Celestial Portal frame */}
            <div className="glass-panel rounded-2xl border border-cyan-500/20 overflow-hidden relative flex-1 flex flex-col justify-center shadow-[0_0_40px_rgba(6,182,212,0.03)] group min-h-[400px]">
              {/* Outer structural metal-frame neon borders with subtle interactive shading */}
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent" />
              
              <div className="absolute top-4 left-4 inline-flex items-center gap-2 bg-slate-950/80 border border-slate-800/80 px-3 py-1 rounded-full font-mono text-[9px] text-slate-300 pointer-events-none select-none z-20 shadow-md">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
                <span>CYBERNETIC VIEWPORT GATE</span>
              </div>
              
              {/* Mounted holographic particles canvas */}
              <PortalCanvas
                activeGesture={activeGesture}
                theme={activeTheme}
                indexFingerTip={indexFingerTip}
              />

              {/* HUD Label Layer floating at bottom of particles canvas area */}
              <div className="absolute bottom-6 inset-x-6 z-20 pointer-events-none font-display">
                <div className="backdrop-blur-xl bg-[#050B18]/85 border border-cyan-500/30 rounded-2xl p-5 flex items-center justify-between shadow-[0_0_50px_rgba(5,11,24,0.8)]">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-cyan-400/60 uppercase tracking-[0.4em] font-semibold mb-1">Detected Gesture</span>
                    <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.4)]">
                      {activeGesture === "None" ? "Ambient Drift" : activeGesture.replace("_", " ")}
                    </h2>
                  </div>
                  <div className="h-10 w-[1.5px] bg-cyan-500/20 mx-4"></div>
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] text-cyan-400/60 uppercase tracking-widest mb-1">Confidence</span>
                    <span className="text-xl font-mono text-cyan-400 font-bold">
                      {activeGesture === "None" ? "1.000" : confidence.toFixed(3)}
                    </span>
                  </div>
                </div>
              </div>

            </div>

            {/* Comprehensive companion Telemetry HUD component */}
            <HUDControl
              activeGesture={activeGesture}
              confidence={confidence}
              source={source}
              activeTheme={activeTheme}
              onThemeCycle={handleCycleTheme}
              indexFingerTip={indexFingerTip}
            />

          </section>

        </div>

        {/* Neural Workspace Automation Desk */}
        <WorkspaceSection
          activeGesture={activeGesture}
          confidence={confidence}
          activeThemeName={activeTheme.name}
        />
      </main>

      {/* FOOTER METRICS BAR */}
      <footer className="h-12 bg-black relative z-10 w-full flex items-center justify-between px-8 text-[10px] text-white/40 uppercase tracking-widest font-mono">
        <div className="flex gap-6">
          <span>FPS: 60.0</span>
          <span>Latency: 14ms</span>
          <span>Model: MP_V3_ULTRA</span>
        </div>
        <div className="flex gap-6">
          <span>Local Node: 127.0.0.1</span>
          <span className="text-cyan-400 font-semibold animate-pulse">Ready for Input</span>
        </div>
      </footer>
    </div>
  );
}
