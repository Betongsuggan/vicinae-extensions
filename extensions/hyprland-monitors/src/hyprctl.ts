import { Toast, showToast } from "@vicinae/api";
import { exec } from "child_process";
import * as util from "util";
import { HyprlandMonitor, MonitorMode } from "@/types";

const execAsync = util.promisify(exec);

export class Hyprctl {
  // Check if Hyprland is running
  static async isAvailable(): Promise<boolean> {
    try {
      await execAsync("hyprctl version");
      return true;
    } catch {
      return false;
    }
  }

  // List all monitors with their current configuration
  static async listMonitors(): Promise<HyprlandMonitor[]> {
    try {
      const { stdout } = await execAsync("hyprctl monitors all -j");
      const monitors: HyprlandMonitor[] = JSON.parse(stdout);
      return monitors;
    } catch (error) {
      console.error("Error running hyprctl monitors:", error);
      await showToast({
        style: Toast.Style.Failure,
        title: "Failed to fetch monitors",
        message: "Is Hyprland running?",
      });
      return [];
    }
  }

  // Parse available modes from the mode string format
  static parseModes(modeStrings: string[]): MonitorMode[] {
    return modeStrings
      .map((modeStr) => {
        // Format: "1920x1080@60.00Hz"
        const parts = modeStr.split("@");
        if (parts.length !== 2) return null;

        const [resolution, refreshStr] = parts;
        const resParts = resolution.split("x");
        if (resParts.length !== 2) return null;

        const width = parseInt(resParts[0], 10);
        const height = parseInt(resParts[1], 10);
        const refreshRate = parseFloat(refreshStr.replace("Hz", ""));

        if (isNaN(width) || isNaN(height) || isNaN(refreshRate)) {
          return null;
        }

        return { width, height, refreshRate };
      })
      .filter((mode): mode is MonitorMode => mode !== null);
  }

  // Set monitor resolution and refresh rate
  static async setMonitorMode(
    monitorName: string,
    width: number,
    height: number,
    refreshRate: number
  ): Promise<void> {
    await showToast({
      style: Toast.Style.Animated,
      title: `Configuring ${monitorName}`,
      message: `Setting ${width}x${height}@${refreshRate.toFixed(2)}Hz`,
    });

    try {
      const modeStr = `${width}x${height}@${refreshRate.toFixed(2)}`;
      const monitorConfig = `${monitorName},${modeStr},auto,1`;

      await execAsync(`hyprctl keyword monitor "${monitorConfig}"`);

      await showToast({
        style: Toast.Style.Success,
        title: "Monitor Configured",
        message: `Set ${monitorName} to ${width}x${height}@${refreshRate.toFixed(2)}Hz`,
      });
    } catch (error) {
      console.error("Failed to set monitor mode:", error);
      await showToast({
        style: Toast.Style.Failure,
        title: "Configuration Failed",
        message: `Could not set mode for ${monitorName}`,
      });
      throw error;
    }
  }

  // Enable a monitor
  static async enableMonitor(monitorName: string): Promise<void> {
    await showToast({
      style: Toast.Style.Animated,
      title: `Enabling ${monitorName}`,
    });

    try {
      await execAsync(`hyprctl keyword monitor "${monitorName},preferred,auto,1"`);

      await showToast({
        style: Toast.Style.Success,
        title: "Monitor Enabled",
        message: `${monitorName} is now enabled`,
      });
    } catch (error) {
      console.error("Failed to enable monitor:", error);
      await showToast({
        style: Toast.Style.Failure,
        title: "Enable Failed",
        message: `Could not enable ${monitorName}`,
      });
      throw error;
    }
  }

  // Disable a monitor
  static async disableMonitor(monitorName: string): Promise<void> {
    await showToast({
      style: Toast.Style.Animated,
      title: `Disabling ${monitorName}`,
    });

    try {
      await execAsync(`hyprctl keyword monitor "${monitorName},disable"`);

      await showToast({
        style: Toast.Style.Success,
        title: "Monitor Disabled",
        message: `${monitorName} is now disabled`,
      });
    } catch (error) {
      console.error("Failed to disable monitor:", error);
      await showToast({
        style: Toast.Style.Failure,
        title: "Disable Failed",
        message: `Could not disable ${monitorName}`,
      });
      throw error;
    }
  }

  // Toggle VRR for a monitor
  static async setVRR(monitorName: string, enabled: boolean): Promise<void> {
    await showToast({
      style: Toast.Style.Animated,
      title: `Configuring VRR for ${monitorName}`,
    });

    try {
      const vrrValue = enabled ? "1" : "0";
      await execAsync(`hyprctl keyword monitor "${monitorName},vrr,${vrrValue}"`);

      await showToast({
        style: Toast.Style.Success,
        title: "VRR Configured",
        message: `VRR ${enabled ? "enabled" : "disabled"} for ${monitorName}`,
      });
    } catch (error) {
      console.error("Failed to set VRR:", error);
      await showToast({
        style: Toast.Style.Failure,
        title: "VRR Configuration Failed",
        message: `Could not set VRR for ${monitorName}`,
      });
      throw error;
    }
  }
}
