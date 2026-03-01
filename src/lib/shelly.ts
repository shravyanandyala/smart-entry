/**
 * Shelly Cloud API: trigger the relay (electric strike) to unlock the door.
 * Requires SHELLY_HOST, SHELLY_AUTH_KEY, SHELLY_DEVICE_ID.
 */
function getShellyConfig(): { host: string; authKey: string; deviceId: string } | { error: string } {
  const host = process.env.SHELLY_HOST;
  const authKey = process.env.SHELLY_AUTH_KEY;
  const deviceId = process.env.SHELLY_DEVICE_ID;
  if (!host?.trim() || !authKey?.trim() || !deviceId?.trim()) {
    return {
      error: "Shelly is not configured (missing SHELLY_HOST, SHELLY_AUTH_KEY, or SHELLY_DEVICE_ID)",
    };
  }
  return { host: host.trim(), authKey: authKey.trim(), deviceId: deviceId.trim() };
}

/** Check device reachability via Shelly Cloud API get-state. Does not trigger the relay. */
export async function checkDoorDevice(): Promise<{
  success: boolean;
  error?: string;
}> {
  const config = getShellyConfig();
  if ("error" in config) return { success: false, error: config.error };

  const url = `${config.host}/v2/devices/api/get?auth_key=${config.authKey}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ids: [config.deviceId],
        select: ["status"],
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const msg = errorData?.error ?? errorData?.data?.messages?.[0] ?? `Shelly API returned ${response.status}`;
      return { success: false, error: msg };
    }

    const data = (await response.json()) as Array<{ id?: string; online?: 0 | 1 }>;
    const device = Array.isArray(data) ? data[0] : null;
    if (!device) {
      return { success: false, error: "No device in response" };
    }
    if (device.online !== 1) {
      return { success: false, error: "Device offline" };
    }
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/** Turn switch on for toggleAfterSeconds then off (door unlock duration). */
export async function unlockDoor(toggleAfterSeconds = 5): Promise<{
  success: boolean;
  error?: string;
}> {
  const config = getShellyConfig();
  if ("error" in config) return { success: false, error: config.error };

  const url = `${config.host}/v2/devices/api/set/switch?auth_key=${config.authKey}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: config.deviceId,
        on: true,
        toggle_after: toggleAfterSeconds,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      return {
        success: false,
        error:
          errorData?.error ||
          `Shelly API returned ${response.status}`,
      };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
