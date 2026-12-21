/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, AlertTriangle, ShieldCheck, Cpu } from "lucide-react";
import { GestureType, ModelStatus, CameraStatus, ThemeConfig, HandLandmark } from "../types";
import { FilesetResolver, GestureRecognizer } from "@mediapipe/tasks-vision";

interface WebcamViewProps {
  theme: ThemeConfig;
  onGestureDetected: (gesture: GestureType, indexFingerTip: { x: number; y: number } | null, confidence: number) => void;
  onModelStatusChange: (status: ModelStatus) => void;
  onCameraStatusChange: (status: CameraStatus) => void;
  modelStatus: ModelStatus;
  cameraStatus: CameraStatus;
  activeGesture: GestureType;
}

// MediaPipe hand joint connections mapping to draw structural hand bone lines
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8], // Index
  [9, 10], [10, 11], [11, 12],     // Middle (note: connected from wrist via palm base below)
  [13, 14], [14, 15], [15, 16],    // Ring
  [0, 17], [17, 18], [18, 19], [19, 20], // Pinky
  // Palm base connectivity
  [5, 9], [9, 13], [13, 17]
];

export default function WebcamView({
  theme,
  onGestureDetected,
  onModelStatusChange,
  onCameraStatusChange,
  modelStatus,
  cameraStatus,
  activeGesture,
}: WebcamViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognizerRef = useRef<GestureRecognizer | null>(null);
  const animationIdRef = useRef<number | null>(null);
  
  const [fps, setFps] = useState<number>(0);
  const [modelProgress, setModelProgress] = useState<string>("Initializing...");
  const [errorMsg, setErrorMsg] = useState<string>("");

  // Step 1: Pre-load the MediaPipe Gesture Recognizer WASM model as a background action on load
  useEffect(() => {
    let active = true;

    async function loadModel() {
      try {
        if (recognizerRef.current) return; // already loaded
        onModelStatusChange("loading");
        setModelProgress("Downloading vision bundle...");
        
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm"
        );
        
        if (!active) return;
        setModelProgress("Compiling TensorFlow assemblies...");
        
        const recognizer = await GestureRecognizer.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 1
        });
        
        if (!active) {
          recognizer.close();
          return;
        }

        recognizerRef.current = recognizer;
        onModelStatusChange("ready");
      } catch (err) {
        console.error("Failed to load Mediapipe model:", err);
        if (active) {
          setErrorMsg("Could not load neural model. Please check internet connection.");
          onModelStatusChange("error");
        }
      }
    }

    loadModel();

    return () => {
      active = false;
    };
  }, []);

  // Step 2: Request Web camera permissions and setup streams
  const handleStartCamera = async () => {
    onCameraStatusChange("requesting");
    setErrorMsg("");

    try {
      const constraints = {
        audio: false,
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user"
        }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          onCameraStatusChange("active");
        };
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      let friendlyError = "Camera blocked. Please grant permission in browser address bar.";
      if (err.name === "NotAllowedError") {
        friendlyError = "Camera access denied. Enable permissions in your browser URL settings.";
      } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
        friendlyError = "No webcam device detected on your desktop system.";
      }
      setErrorMsg(friendlyError);
      onCameraStatusChange("denied");
    }
  };

  const handleStopCamera = () => {
    if (animationIdRef.current) {
      cancelAnimationFrame(animationIdRef.current);
      animationIdRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    onCameraStatusChange("idle");
    onGestureDetected("None", null, 0);
  };

  // Run the detection loop as long as camera is active & model is ready
  useEffect(() => {
    if (cameraStatus !== "active" || modelStatus !== "ready" || !recognizerRef.current) {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
        animationIdRef.current = null;
      }
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let lastVideoTime = -1;
    let frameCount = 0;
    let lastFpsUpdateTime = Date.now();

    const processFrame = () => {
      if (!video || video.paused || video.ended) {
        animationIdRef.current = requestAnimationFrame(processFrame);
        return;
      }

      // Check stream dimension synchronization
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
      }

      const w = canvas.width;
      const h = canvas.height;

      // 1. Draw web-camera frame flipped horizontally for natural mirror behavior
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, w, h);
      ctx.restore();

      // Overlap real-time dark mesh screen scanlines to make webcam look like retro cyber interface
      ctx.fillStyle = "rgba(15, 23, 42, 0.4)";
      ctx.fillRect(0, 0, w, h);

      // Frame Rate counters
      frameCount++;
      const now = Date.now();
      if (now - lastFpsUpdateTime >= 1000) {
        setFps(Math.round((frameCount * 1000) / (now - lastFpsUpdateTime)));
        frameCount = 0;
        lastFpsUpdateTime = now;
      }

      // 2. Perform hand gesture recognition
      if (video.currentTime !== lastVideoTime && recognizerRef.current) {
        lastVideoTime = video.currentTime;
        
        try {
          // Send timestamp to recognizer matching video playtime
          const result = recognizerRef.current.recognizeForVideo(video, now);
          
          if (result && result.gestures && result.gestures.length > 0) {
            const topGesture = result.gestures[0][0];
            const detectedName = topGesture.categoryName as GestureType;
            const score = topGesture.score;
            const landmarks = result.landmarks ? result.landmarks[0] : null;

            // Report to parent
            let indexFingerTip = null;
            if (landmarks && landmarks[8]) {
              indexFingerTip = { x: landmarks[8].x, y: landmarks[8].y };
            }
            onGestureDetected(detectedName, indexFingerTip, score);

            // 3. Render neon hand skeleton tracker overlay on mirroring canvas
            if (landmarks) {
              drawSkeleton(ctx, landmarks, w, h);
            }
          } else {
            // No hands in viewport
            onGestureDetected("None", null, 0);
          }
        } catch (inferenceErr) {
          console.error("Frame recognition failure:", inferenceErr);
        }
      }

      animationIdRef.current = requestAnimationFrame(processFrame);
    };

    // Helper to draw skeleton connecting bone segments
    const drawSkeleton = (ctx: CanvasRenderingContext2D, landmarks: HandLandmark[], w: number, h: number) => {
      ctx.save();
      
      // Setup skeleton colors (Cyan glow)
      ctx.shadowColor = theme.primary;
      ctx.shadowBlur = 8;
      ctx.lineWidth = 3;
      
      // Draw connection lines
      HAND_CONNECTIONS.forEach(([startIdx, endIdx]) => {
        const pt1 = landmarks[startIdx];
        const pt2 = landmarks[endIdx];
        if (pt1 && pt2) {
          ctx.beginPath();
          // Mirror horizontal coordinates to match camera horizontal mirror flipping
          ctx.moveTo((1 - pt1.x) * w, pt1.y * h);
          ctx.lineTo((1 - pt2.x) * w, pt2.y * h);
          ctx.strokeStyle = theme.secondary;
          ctx.stroke();
        }
      });

      // Draw knuckles/landmark joint nodes
      landmarks.forEach((pt, index) => {
        const mappedX = (1 - pt.x) * w;
        const mappedY = pt.y * h;

        ctx.beginPath();
        ctx.arc(mappedX, mappedY, index === 8 ? 7 : 4, 0, Math.PI * 2);

        if (index === 8) {
          // Target tracking node (Index finger tip)
          ctx.fillStyle = "#ffffff";
          ctx.strokeStyle = theme.primary;
          ctx.lineWidth = 3;
          ctx.fill();
          ctx.stroke();
          
          // Outer tracking ripple
          ctx.strokeStyle = theme.primary;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(mappedX, mappedY, 15 + Math.sin(Date.now() * 0.01) * 3, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = theme.primary;
          ctx.fill();
        }
      });

      ctx.restore();
    };

    animationIdRef.current = requestAnimationFrame(processFrame);

    return () => {
      if (animationIdRef.current) {
        cancelAnimationFrame(animationIdRef.current);
      }
    };
  }, [cameraStatus, modelStatus, theme]);

  // Clean layout allocation on component unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (recognizerRef.current) {
        recognizerRef.current.close();
      }
    };
  }, []);

  return (
    <div className="flex flex-col h-full w-full justify-between gap-4">
      
      {/* Video & Canvas container frame */}
      <div className="relative flex-1 min-h-[300px] rounded-2xl overflow-hidden glass-panel flex flex-col items-center justify-center border border-slate-800/80 group">
        
        {/* Hidden video element acting as MediaPipe input buffer */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="hidden"
        />

        {/* Real-time canvas overlay rendering video frame and neon skeleton */}
        {cameraStatus === "active" ? (
          <div className="relative w-full h-full">
            <canvas
              ref={canvasRef}
              className="w-full h-full object-cover aspect-video rounded-2xl"
            />
            {/* Immersive Theme laser scan line overlay */}
            <div className="absolute top-0 left-0 w-full h-[2.5px] bg-cyan-400 shadow-[0_0_15px_#22d3ee] opacity-35 laser-scan pointer-events-none" />
            
            {/* Camera Overlay HUD */}
            <div className="absolute top-16 left-4 flex gap-2 z-20 pointer-events-none">
              <span className="px-2 py-0.5 bg-cyan-500/20 text-[9px] font-mono uppercase tracking-widest border border-cyan-500/50 text-cyan-300">Input 01</span>
              <span className="px-2 py-0.5 bg-red-500/20 text-[9px] font-mono uppercase tracking-widest border border-red-500/50 animate-pulse text-red-200">Rec</span>
            </div>
          </div>
        ) : (
          /* Empty/Fallback camera banner status states */
          <div className="absolute inset-0 flex flex-col items-center justify-center p-8 bg-slate-950/20 text-center gap-4 select-none">
            <div className="p-4 rounded-full bg-slate-900/80 border border-slate-700/50 relative">
              <Camera className="w-10 h-10 text-slate-400 group-hover:scale-105 transition-transform duration-300" />
              {cameraStatus === "requesting" && (
                <div className="absolute inset-0 border-2 border-dashed border-cyan-500 rounded-full animate-spin" />
              )}
            </div>

            <div className="max-w-xs flex flex-col gap-1">
              <h3 className="text-sm font-semibold text-slate-100 uppercase tracking-wider font-display">
                {cameraStatus === "idle" && "WEBCAM INACTIVE"}
                {cameraStatus === "requesting" && "CONNECTING VIDEO FEED"}
                {cameraStatus === "denied" && "CAMERA PERMISSION BLOCKED"}
                {cameraStatus === "error" && "HARDWARE FAULT"}
              </h3>
              <p className="text-xs text-slate-400 font-sans leading-relaxed">
                {cameraStatus === "idle" && "Enable camera access to interact with the neural hand tracking system."}
                {cameraStatus === "requesting" && "Grant standard hardware parameters in your operating panel."}
                {cameraStatus === "denied" && "Click the camera padlock icon in the search bar and refresh."}
                {cameraStatus === "error" && "No camera interface could be authenticated on this desktop workstation."}
              </p>
            </div>

            {/* Quick visual setup info bar */}
            <div className="mt-2 text-slate-500 font-mono text-[9px] flex gap-4 bg-slate-900/60 py-1.5 px-3 rounded-lg border border-slate-800/80">
              <span className="flex items-center gap-1"><Cpu className="w-3 h-3" /> MODEL: MEDIAPIPE AI</span>
              <span className="flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> SANDBOX: OK</span>
            </div>
          </div>
        )}

        {/* Real-time monitoring details floating badge overlay (only when camera is active) */}
        {cameraStatus === "active" && (
          <div className="absolute top-4 left-4 inline-flex items-center gap-2 bg-slate-950/80 backdrop-blur-md border border-slate-800 rounded-full px-3 py-1 font-mono text-[10px] tracking-wider text-slate-300">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>LIVE CAM STEREOSCOPIC FEED</span>
            <span className="text-slate-500">|</span>
            <span className="text-cyan-400 font-bold">{fps} FPS</span>
          </div>
        )}

        {/* Neural load progression popup or absolute overlay */}
        {modelStatus === "loading" && (
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-8 z-30 text-center gap-3">
            <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin" />
            <h4 className="text-xs font-semibold text-slate-100 font-mono tracking-widest uppercase">
              DECODING NEURAL GRAPHS
            </h4>
            <span className="text-[11px] font-mono text-slate-400 bg-slate-900/80 px-3 py-1 rounded border border-slate-800">
              {modelProgress}
            </span>
          </div>
        )}
      </div>

      {/* Gesture Legend Table */}
      <div className="grid grid-cols-5 gap-2 select-none my-1">
        <div className={`border rounded-lg p-3 flex flex-col items-center justify-center text-center transition-all duration-300 ${
          activeGesture === "Open_Palm" 
            ? "bg-cyan-950/45 border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.25)] text-white scale-[1.02]" 
            : "bg-white/5 border-white/10 text-white/60"
        }`}>
          <span className="text-xs font-mono text-cyan-400">[1]</span>
          <span className="text-[9px] uppercase tracking-widest mt-1 font-semibold block leading-tight">Open Palm</span>
        </div>
        <div className={`border rounded-lg p-3 flex flex-col items-center justify-center text-center transition-all duration-300 ${
          activeGesture === "Closed_Fist" 
            ? "bg-cyan-950/45 border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.25)] text-white scale-[1.02]" 
            : "bg-white/5 border-white/10 text-white/60"
        }`}>
          <span className="text-xs font-mono text-cyan-400">[2]</span>
          <span className="text-[9px] uppercase tracking-widest mt-1 font-semibold block leading-tight">Fist</span>
        </div>
        <div className={`border rounded-lg p-3 flex flex-col items-center justify-center text-center transition-all duration-300 ${
          activeGesture === "Thumb_Up" 
            ? "bg-cyan-950/45 border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.25)] text-white scale-[1.02]" 
            : "bg-white/5 border-white/10 text-white/60"
        }`}>
          <span className="text-xs font-mono text-cyan-400">[3]</span>
          <span className="text-[9px] uppercase tracking-widest mt-1 font-semibold block leading-tight">Thumbs Up</span>
        </div>
        <div className={`border rounded-lg p-3 flex flex-col items-center justify-center text-center transition-all duration-300 ${
          activeGesture === "Victory" 
            ? "bg-cyan-950/45 border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.25)] text-white scale-[1.02]" 
            : "bg-white/5 border-white/10 text-white/60"
        }`}>
          <span className="text-xs font-mono text-cyan-400">[4]</span>
          <span className="text-[9px] uppercase tracking-widest mt-1 font-semibold block leading-tight">Victory</span>
        </div>
        <div className={`border rounded-lg p-3 flex flex-col items-center justify-center text-center transition-all duration-300 ${
          activeGesture === "Pointing_Up" 
            ? "bg-cyan-950/45 border-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.25)] text-white scale-[1.02]" 
            : "bg-white/5 border-white/10 text-white/60"
        }`}>
          <span className="text-xs font-mono text-cyan-400">[5]</span>
          <span className="text-[9px] uppercase tracking-widest mt-1 font-semibold block leading-tight">Pointing Up</span>
        </div>
      </div>

      {/* Controller Buttons Bar */}
      <div className="flex flex-col gap-3">
        {errorMsg && (
          <div className="flex items-start gap-2 bg-red-950/30 border border-red-900/50 p-3 rounded-xl text-xs text-red-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <p className="font-sans leading-normal">{errorMsg}</p>
          </div>
        )}

        <div className="flex items-center gap-3">
          {cameraStatus === "active" ? (
            <button
              id="btn-stop-camera"
              onClick={handleStopCamera}
              className="flex-1 py-3 px-4 rounded-xl font-display text-xs font-bold uppercase tracking-wider bg-red-950/40 hover:bg-red-900/40 border border-red-900/60 text-red-300 transition-all duration-200 cursor-pointer text-center"
            >
              TERMINATE LINK
            </button>
          ) : (
            <button
              id="btn-start-camera"
              onClick={handleStartCamera}
              disabled={modelStatus === "loading"}
              className="flex-1 py-3.5 px-6 rounded-xl font-display text-xs font-bold uppercase tracking-widest bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 glow-cyan hover:shadow-[0_0_20px_rgba(6,182,212,0.6)] active:scale-[0.98] transition-all duration-200 cursor-pointer text-center"
            >
              START CAMERA
            </button>
          )}
        </div>
      </div>
      
    </div>
  );
}
