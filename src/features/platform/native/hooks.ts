// React hooks for Android-native behaviours: hardware back navigation,
// app lifecycle (release camera in background), and immersive chrome.
import { useCallback, useEffect, useRef, useState } from "react";
import { getCapabilities, isNative } from "./capabilities";
import { applyImmersiveChrome, exitApp, minimizeApp } from "./bridge";
import type { AppLifecycleState } from "./types";

type BackHandler = () => boolean | void;

const backStack: Array<{ id: number; handler: BackHandler }> = [];
let nextId = 1;
let listenerBound = false;
let unbind: (() => void) | null = null;

function runBackStack() {
  for (let i = backStack.length - 1; i >= 0; i--) {
    const handled = backStack[i].handler();
    if (handled) return true;
  }
  return false;
}

async function ensureBackListener() {
  if (listenerBound || !isNative()) return;
  listenerBound = true;
  try {
    const { App } = await import("@capacitor/app");
    const sub = await App.addListener("backButton", ({ canGoBack }) => {
      if (runBackStack()) return;
      if (canGoBack && typeof window !== "undefined" && window.history.length > 1) {
        window.history.back();
        return;
      }
      // Root screen: minimise instead of killing the process so a returning
      // user lands straight back in the viewfinder.
      void minimizeApp();
    });
    unbind = () => {
      void sub.remove();
      listenerBound = false;
      unbind = null;
    };
  } catch {
    listenerBound = false;
  }
}

/**
 * Registers a hardware-back handler. Return `true` to consume the event
 * (e.g. close an open panel); return falsy to let the next handler run.
 * Handlers are LIFO, so the most recently opened surface wins.
 */
export function useAndroidBackButton(handler: BackHandler, enabled = true) {
  const ref = useRef(handler);
  ref.current = handler;

  useEffect(() => {
    if (!enabled) return;
    void ensureBackListener();
    const entry = { id: nextId++, handler: () => ref.current() };
    backStack.push(entry);
    return () => {
      const i = backStack.findIndex((e) => e.id === entry.id);
      if (i >= 0) backStack.splice(i, 1);
      if (backStack.length === 0 && unbind) unbind();
    };
  }, [enabled]);
}

/** Explicit exit, for a confirmed "leave the app" action. */
export function useExitApp() {
  return useCallback(() => void exitApp(), []);
}

/** Tracks foreground/background so the camera stream can be released. */
export function useAppLifecycle(onChange?: (state: AppLifecycleState) => void): AppLifecycleState {
  const [state, setState] = useState<AppLifecycleState>("active");
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    let remove: (() => void) | null = null;
    let disposed = false;
    const apply = (next: AppLifecycleState) => {
      if (disposed) return;
      setState(next);
      cb.current?.(next);
    };

    if (isNative()) {
      void (async () => {
        try {
          const { App } = await import("@capacitor/app");
          const sub = await App.addListener("appStateChange", ({ isActive }) =>
            apply(isActive ? "active" : "background"),
          );
          if (disposed) void sub.remove();
          else remove = () => void sub.remove();
        } catch {
          /* fall back to visibility */
        }
      })();
    }

    const onVis = () => apply(document.hidden ? "background" : "active");
    document.addEventListener("visibilitychange", onVis);
    onVis();
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVis);
      remove?.();
    };
  }, []);

  return state;
}

/** Applies immersive, cutout-aware chrome once on native startup. */
export function useImmersiveChrome() {
  useEffect(() => {
    void applyImmersiveChrome();
    if (typeof document === "undefined") return;
    const caps = getCapabilities(true);
    if (caps.platform !== "android" || !caps.isNative) return;
    const root = document.documentElement;
    root.classList.add("native-android");
    return () => root.classList.remove("native-android");
  }, []);
}

/** Capability snapshot for conditional UI. */
export function useNativeCapabilities() {
  const [caps, setCaps] = useState(() => getCapabilities());
  useEffect(() => setCaps(getCapabilities(true)), []);
  return caps;
}
