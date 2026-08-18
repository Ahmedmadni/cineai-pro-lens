import type { CapacitorConfig } from "@capacitor/cli";

/**
 * CineAI Camera Pro — Android native shell configuration.
 *
 * The React/TypeScript camera app stays the primary experience; Capacitor only
 * provides the native shell + hardware bridges. Everything stays on-device:
 * no login, no database, no cloud services.
 */
const config: CapacitorConfig = {
  appId: "com.cineai.camerapro",
  appName: "CineAI Camera Pro",
  // Static client build output produced by `bun run build`.
  webDir: "dist/client",
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
    backgroundColor: "#0B0B0D",
  },
  plugins: {
    CapacitorHttp: { enabled: false },
  },
};

export default config;
