import { useEffect } from "react";

export const UNSAVED_ZONE_MESSAGE = "لديك تغييرات غير محفوظة على المنطقة. هل تريد المغادرة دون حفظ؟";

/**
 * While `active`, asks for confirmation before following in-app anchor links
 * (BrowserRouter has no useBlocker). Programmatic navigate() calls are not intercepted.
 */
export function useUnsavedChangesGuard(active: boolean, message: string = UNSAVED_ZONE_MESSAGE) {
  useEffect(() => {
    if (!active) return;

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;

      const target = e.target as Element | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      if (!window.confirm(message)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [active, message]);
}
