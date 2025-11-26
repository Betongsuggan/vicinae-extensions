// Types matching Hyprland's monitor JSON structure
export interface HyprlandMonitor {
  id: number;
  name: string;
  description: string;
  width: number;
  height: number;
  refreshRate: number;
  x: number;
  y: number;
  activeWorkspace: WorkspaceInfo;
  reserved: [number, number, number, number];
  scale: number;
  transform: number;
  focused: boolean;
  dpmsStatus: boolean;
  vrr: boolean;
  disabled: boolean;
  availableModes: string[];
}

export interface WorkspaceInfo {
  id: number;
  name: string;
}

export interface MonitorMode {
  width: number;
  height: number;
  refreshRate: number;
}

export enum HyprctlLineType {
  Success = "Success",
  Failure = "Failure",
  Unknown = "Unknown"
}

export type HyprctlResult =
  | { type: HyprctlLineType.Success; message?: string }
  | { type: HyprctlLineType.Failure; reason: string }
  | { type: HyprctlLineType.Unknown; rawOutput: string };
