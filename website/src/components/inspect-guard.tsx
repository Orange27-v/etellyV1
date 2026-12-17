"use client";

import { useEffect } from "react";

/**
 * Blocks common DevTools / inspect shortcuts (Ctrl+Shift+I/J/C, Cmd+Opt+I/J/C, F12, Ctrl+U)
 * and right-click context menu across the website without interfering with normal form inputs.
 */
export function InspectGuard() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = (e.key || "").toLowerCase();
      const code = e.code || "";

      const isDevToolsCombo =
        key === "f12" ||
        code === "F12" ||
        ((e.ctrlKey || e.metaKey) &&
          e.shiftKey &&
          (key === "i" || key === "j" || key === "c" || code === "KeyI" || code === "KeyJ" || code === "KeyC")) ||
        (e.metaKey && e.altKey && (key === "i" || key === "j" || key === "c" || key === "u")) ||
        ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (key === "u" || code === "KeyU"));

      if (isDevToolsCombo) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation?.();
        return false;
      }
      return undefined;
    };

    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      e.preventDefault();
    };

    const onDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === "IMG") {
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", onKeyDown, { capture: true });
    document.addEventListener("keydown", onKeyDown, { capture: true });
    document.addEventListener("contextmenu", onContextMenu, { capture: true });
    document.addEventListener("dragstart", onDragStart, { capture: true });

    return () => {
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      document.removeEventListener("keydown", onKeyDown, { capture: true });
      document.removeEventListener("contextmenu", onContextMenu, { capture: true });
      document.removeEventListener("dragstart", onDragStart, { capture: true });
    };
  }, []);

  return null;
}
