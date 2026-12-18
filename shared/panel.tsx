import { createRoot } from "react-dom/client";
import type { ReactNode } from "react";
import { detectCaptcha } from "./captcha-detector";

declare const __SCRIPT_CSS__: string;
declare const game_data: {
  player?: { id?: number | string; sitter?: number };
  village?: { id?: number | string };
};

/** One manual invocation opens one panel. No persistent launcher on the game page. */
export function openPanel(id: string, reopenEvent: string, content: ReactNode, place?: (host: HTMLElement) => void,
  options?: { verifiedSitter: boolean }) {
  if (typeof game_data === "undefined" || !game_data.player?.id || !game_data.village?.id ||
      (Number(game_data.player.sitter) > 0 && !options?.verifiedSitter) || !document.body || detectCaptcha().found) return;
  const existing = document.getElementById(id);
  if (existing) {
    place?.(existing);
    existing.dispatchEvent(new Event(reopenEvent, { bubbles: true }));
    return;
  }
  const host = document.createElement("div");
  host.id = id;
  const mount = panelContent(host);
  if (place) place(host);
  else document.body.append(host);
  createRoot(mount).render(content);
}

/** Keep the game stylesheet and each part of the script independent. */
export function panelContent(host: HTMLElement) {
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = __SCRIPT_CSS__;
  const mount = document.createElement("div");
  shadow.append(style, mount);
  return mount;
}
