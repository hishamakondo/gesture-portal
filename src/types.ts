/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GestureType = 
  | "None"
  | "Open_Palm"
  | "Closed_Fist"
  | "Thumb_Up"
  | "Victory"
  | "Pointing_Up";

export type GestureSource = "camera" | "keyboard" | "none";

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export type ModelStatus = "idle" | "loading" | "ready" | "error";

export type CameraStatus = "idle" | "requesting" | "active" | "denied" | "error";

export interface LandmarkPoint {
  x: number;
  y: number;
}

export interface GestureDetection {
  gesture: GestureType;
  confidence: number;
  handLandmarks: HandLandmark[] | null;
  timestamp: number;
  source: GestureSource;
}

export interface ThemeConfig {
  id: string;
  name: string;
  primary: string; // Hex/RGB representation for draw operations
  secondary: string;
  glow: string;
  bgGlowClass: string;
  particleColors: string[];
}

export const THEMES: Record<string, ThemeConfig> = {
  cyberTeal: {
    id: "cyberTeal",
    name: "Cyber Teal & Blue",
    primary: "rgba(6, 182, 212, 1)", // cyan-500
    secondary: "rgba(59, 130, 246, 1)", // blue-500
    glow: "rgba(6, 182, 212, 0.4)",
    bgGlowClass: "from-cyan-950/20 via-slate-950 to-slate-950",
    particleColors: ["#06b6d4", "#0891b2", "#3b82f6", "#60a5fa", "#22d3ee"]
  },
  neonAurora: {
    id: "neonAurora",
    name: "Neon Aurora",
    primary: "rgba(34, 197, 94, 1)", // green-500
    secondary: "rgba(6, 182, 212, 1)", // cyan-500
    glow: "rgba(34, 197, 94, 0.4)",
    bgGlowClass: "from-emerald-950/20 via-slate-950 to-slate-950",
    particleColors: ["#22c55e", "#10b981", "#06b6d4", "#14b8a6", "#4ade80"]
  },
  solarPlasma: {
    id: "solarPlasma",
    name: "Solar Plasma",
    primary: "rgba(245, 158, 11, 1)", // amber-500
    secondary: "rgba(239, 68, 68, 1)", // red-500
    glow: "rgba(245, 158, 11, 0.4)",
    bgGlowClass: "from-amber-950/20 via-slate-950 to-slate-950",
    particleColors: ["#f59e0b", "#d97706", "#ef4444", "#f97316", "#facc15"]
  },
  cosmicVelvet: {
    id: "cosmicVelvet",
    name: "Cosmic Velvet",
    primary: "rgba(168, 85, 247, 1)", // purple-500
    secondary: "rgba(236, 72, 153, 1)", // pink-500
    glow: "rgba(168, 85, 247, 0.4)",
    bgGlowClass: "from-purple-950/20 via-slate-950 to-slate-950",
    particleColors: ["#a855f7", "#c084fc", "#ec4899", "#f43f5e", "#818cf8"]
  }
};

export const GESTURE_GUIDES: Record<GestureType, { label: string; action: string; key: string, desc: string }> = {
  None: {
    label: "No Gesture",
    action: "Normal flow",
    key: "0",
    desc: "Floating cosmic dust drifting through space."
  },
  Open_Palm: {
    label: "Open Palm",
    action: "Expand Matrix",
    key: "1",
    desc: "Emits a high-velocity radial solar wind wave, pushing particles outwards."
  },
  Closed_Fist: {
    label: "Closed Fist",
    action: "Chronos Freeze",
    key: "2",
    desc: "Stops time inside the portal, freezing all particles completely in place."
  },
  Thumb_Up: {
    label: "Thumb Up",
    action: "Theme Shift",
    key: "3",
    desc: "Toggles between 4 cyberpunk theme palettes (Teal, Aurora, Plasma, Velvet)."
  },
  Victory: {
    label: "Victory (V-Sign)",
    action: "Confetti Cascade",
    key: "4",
    desc: "Triggers a high-density, swirling gravity chain reaction of glitter and multi-colored confetti."
  },
  Pointing_Up: {
    label: "Pointing Up",
    action: "Singularity Orb",
    key: "5",
    desc: "Spawns a massive neon gravity orb following your index fingertip."
  }
};
