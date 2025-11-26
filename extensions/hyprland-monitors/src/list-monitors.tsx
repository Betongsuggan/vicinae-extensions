import { useEffect, useState, useCallback } from "react";
import {
  Action,
  ActionPanel,
  Color,
  Icon,
  List,
  Toast,
  showToast,
} from "@vicinae/api";
import { Hyprctl } from "@/hyprctl";
import { HyprlandMonitor, MonitorMode } from "@/types";

// Custom hook for managing monitors
function useMonitors() {
  const [monitors, setMonitors] = useState<HyprlandMonitor[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMonitors = useCallback(async (): Promise<HyprlandMonitor[]> => {
    try {
      const allMonitors = await Hyprctl.listMonitors();
      return allMonitors.sort((a, b) => a.name.localeCompare(b.name));
    } catch (error) {
      showToast({
        style: Toast.Style.Failure,
        title: "Failed to fetch monitors",
      });
      console.error(error);
      return [];
    }
  }, []);

  const refreshMonitors = useCallback(async () => {
    setLoading(true);
    const newMonitors = await fetchMonitors();
    setMonitors(newMonitors);
    setLoading(false);
  }, [fetchMonitors]);

  useEffect(() => {
    refreshMonitors();
  }, [refreshMonitors]);

  return { monitors, loading, refreshMonitors };
}

// Monitor detail component
function MonitorDetail({ monitor }: { monitor: HyprlandMonitor }) {
  const availableModes = Hyprctl.parseModes(monitor.availableModes);
  const currentMode = availableModes.find(
    (mode) =>
      mode.width === monitor.width &&
      mode.height === monitor.height &&
      Math.abs(mode.refreshRate - monitor.refreshRate) < 0.01
  );

  return (
    <List.Item.Detail
      metadata={
        <List.Item.Detail.Metadata>
          <List.Item.Detail.Metadata.Label
            title="Monitor Name"
            text={monitor.name}
          />
          <List.Item.Detail.Metadata.Label
            title="Description"
            text={monitor.description || "N/A"}
          />
          <List.Item.Detail.Metadata.Separator />
          <List.Item.Detail.Metadata.Label
            title="Status"
            text={monitor.disabled ? "Disabled" : "Enabled"}
            icon={{
              source: monitor.disabled ? Icon.XMarkCircle : Icon.CheckCircle,
              tintColor: monitor.disabled ? Color.Red : Color.Green,
            }}
          />
          <List.Item.Detail.Metadata.Label
            title="Focused"
            text={monitor.focused ? "Yes" : "No"}
            icon={{
              source: monitor.focused ? Icon.Eye : Icon.EyeDisabled,
              tintColor: monitor.focused ? Color.Green : Color.SecondaryText,
            }}
          />
          <List.Item.Detail.Metadata.Separator />
          <List.Item.Detail.Metadata.Label
            title="Resolution"
            text={`${monitor.width}x${monitor.height}`}
          />
          <List.Item.Detail.Metadata.Label
            title="Refresh Rate"
            text={`${monitor.refreshRate.toFixed(2)} Hz`}
          />
          <List.Item.Detail.Metadata.Label
            title="Scale"
            text={monitor.scale.toFixed(2)}
          />
          <List.Item.Detail.Metadata.Separator />
          <List.Item.Detail.Metadata.Label
            title="VRR (Variable Refresh Rate)"
            text={monitor.vrr ? "Enabled" : "Disabled"}
            icon={{
              source: monitor.vrr ? Icon.CheckCircle : Icon.XMarkCircle,
              tintColor: monitor.vrr ? Color.Green : Color.SecondaryText,
            }}
          />
          <List.Item.Detail.Metadata.Label
            title="DPMS Status"
            text={monitor.dpmsStatus ? "On" : "Off"}
          />
          <List.Item.Detail.Metadata.Separator />
          <List.Item.Detail.Metadata.Label
            title="Position"
            text={`X: ${monitor.x}, Y: ${monitor.y}`}
          />
          <List.Item.Detail.Metadata.Label
            title="Available Modes"
            text={`${availableModes.length} modes available`}
          />
        </List.Item.Detail.Metadata>
      }
    />
  );
}

// Action handler factory functions
function createMonitorActionHandler(
  action: () => Promise<void>,
  refreshMonitors: () => Promise<void>
) {
  return async () => {
    try {
      await action();
    } catch (error) {
      console.error("Monitor action failed:", error);
    } finally {
      await refreshMonitors();
    }
  };
}

// Resolution submenu component
function ResolutionSubmenu({
  monitor,
  refreshMonitors,
}: {
  monitor: HyprlandMonitor;
  refreshMonitors: () => Promise<void>;
}) {
  const availableModes = Hyprctl.parseModes(monitor.availableModes);

  // Group modes by resolution
  const modesByResolution = availableModes.reduce((acc, mode) => {
    const key = `${mode.width}x${mode.height}`;
    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(mode);
    return acc;
  }, {} as Record<string, MonitorMode[]>);

  // Sort resolutions by total pixel count (descending)
  const sortedResolutions = Object.entries(modesByResolution).sort(
    ([keyA], [keyB]) => {
      const [widthA, heightA] = keyA.split("x").map(Number);
      const [widthB, heightB] = keyB.split("x").map(Number);
      return widthB * heightB - widthA * heightA;
    }
  );

  return (
    <ActionPanel.Submenu title="Set Resolution" icon={Icon.Monitor}>
      {sortedResolutions.map(([resolution, modes]) => {
        // Sort refresh rates within each resolution (descending)
        const sortedModes = modes.sort(
          (a, b) => b.refreshRate - a.refreshRate
        );

        return sortedModes.map((mode) => {
          const isCurrent =
            mode.width === monitor.width &&
            mode.height === monitor.height &&
            Math.abs(mode.refreshRate - monitor.refreshRate) < 0.01;

          const title = `${mode.width}x${mode.height} @ ${mode.refreshRate.toFixed(
            2
          )} Hz`;

          return (
            <Action
              key={`${mode.width}x${mode.height}@${mode.refreshRate}`}
              title={isCurrent ? `${title} (Current)` : title}
              icon={isCurrent ? Icon.CheckCircle : Icon.Circle}
              onAction={createMonitorActionHandler(
                () =>
                  Hyprctl.setMonitorMode(
                    monitor.name,
                    mode.width,
                    mode.height,
                    mode.refreshRate
                  ),
                refreshMonitors
              )}
            />
          );
        });
      })}
    </ActionPanel.Submenu>
  );
}

// Monitor list item component
function MonitorListItem({
  monitor,
  showingDetail,
  refreshMonitors,
  toggleDetails,
}: {
  monitor: HyprlandMonitor;
  showingDetail: boolean;
  refreshMonitors: () => Promise<void>;
  toggleDetails: () => void;
}) {
  const statusIcon = monitor.disabled ? Icon.XMarkCircle : Icon.CheckCircle;
  const statusColor = monitor.disabled ? Color.Red : Color.Green;
  const focusIndicator = monitor.focused ? "●" : " ";

  return (
    <List.Item
      key={monitor.name}
      title={`${focusIndicator} ${monitor.description || monitor.name}`}
      subtitle={!showingDetail ? `${monitor.width}x${monitor.height}@${monitor.refreshRate.toFixed(2)}Hz` : undefined}
      icon={{ source: Icon.Monitor, tintColor: statusColor }}
      accessories={
        !showingDetail
          ? [
              {
                text: monitor.disabled
                  ? { value: "Disabled", color: Color.Red }
                  : { value: "Enabled", color: Color.Green },
                icon: statusIcon,
              },
              {
                text: monitor.vrr
                  ? { value: "VRR", color: Color.Blue }
                  : undefined,
                icon: monitor.vrr ? Icon.Wand : undefined,
              },
              {
                text: { value: monitor.name, color: Color.SecondaryText },
              },
            ]
          : undefined
      }
      detail={showingDetail ? <MonitorDetail monitor={monitor} /> : undefined}
      actions={
        <ActionPanel>
          {!monitor.disabled ? (
            <>
              <ResolutionSubmenu
                monitor={monitor}
                refreshMonitors={refreshMonitors}
              />
              <Action
                title="Disable Monitor"
                icon={Icon.XMarkCircle}
                style="destructive"
                shortcut={{ modifiers: ["cmd"], key: "d" }}
                onAction={createMonitorActionHandler(
                  () => Hyprctl.disableMonitor(monitor.name),
                  refreshMonitors
                )}
              />
            </>
          ) : (
            <Action
              title="Enable Monitor"
              icon={Icon.CheckCircle}
              shortcut={{ modifiers: ["cmd"], key: "e" }}
              onAction={createMonitorActionHandler(
                () => Hyprctl.enableMonitor(monitor.name),
                refreshMonitors
              )}
            />
          )}
          <Action
            title={monitor.vrr ? "Disable VRR" : "Enable VRR"}
            icon={Icon.Wand}
            shortcut={{ modifiers: ["cmd"], key: "v" }}
            onAction={createMonitorActionHandler(
              () => Hyprctl.setVRR(monitor.name, !monitor.vrr),
              refreshMonitors
            )}
          />
          <ActionPanel.Section>
            <Action
              title={showingDetail ? "Hide Details" : "Show Details"}
              icon={showingDetail ? Icon.EyeDisabled : Icon.Eye}
              onAction={toggleDetails}
              shortcut={{ modifiers: ["cmd"], key: "i" }}
            />
            <Action
              title="Refresh"
              icon={Icon.ArrowClockwise}
              shortcut={{ modifiers: ["cmd"], key: "r" }}
              onAction={refreshMonitors}
            />
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}

// Main component
export default function ListMonitors() {
  const { monitors, loading, refreshMonitors } = useMonitors();
  const [showingDetail, setShowingDetail] = useState(true);

  const toggleDetails = useCallback(() => {
    setShowingDetail(!showingDetail);
  }, [showingDetail]);

  if (monitors.length === 0 && !loading) {
    return (
      <List>
        <List.EmptyView
          icon={Icon.Monitor}
          title="No Monitors Found"
          description="No Hyprland monitors detected. Is Hyprland running?"
          actions={
            <ActionPanel>
              <Action
                title="Refresh"
                icon={Icon.ArrowClockwise}
                shortcut={{ modifiers: ["cmd"], key: "r" }}
                onAction={refreshMonitors}
              />
            </ActionPanel>
          }
        />
      </List>
    );
  }

  return (
    <List
      isLoading={loading}
      searchBarPlaceholder="Search monitors..."
      isShowingDetail={showingDetail}
      actions={
        <ActionPanel>
          <Action
            title="Refresh Monitors"
            icon={Icon.ArrowClockwise}
            shortcut={{ modifiers: ["cmd"], key: "r" }}
            onAction={refreshMonitors}
          />
        </ActionPanel>
      }
    >
      {monitors.map((monitor) => (
        <MonitorListItem
          key={monitor.name}
          monitor={monitor}
          showingDetail={showingDetail}
          refreshMonitors={refreshMonitors}
          toggleDetails={toggleDetails}
        />
      ))}
    </List>
  );
}
