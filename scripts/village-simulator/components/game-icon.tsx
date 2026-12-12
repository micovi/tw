import { createContext, useContext, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { Building, Unit } from "../core/building-unit-calculator";
import { RESOURCE_KEYS } from "../../../shared/game";

type Resource = typeof RESOURCE_KEYS[number];
type ImageProps = { building: Building } | { unit: Unit } | { resource: Resource };

function graphicRoot(src: string) {
  try {
    const url = new URL(src, location.href);
    if (url.origin !== location.origin && !(url.protocol === "https:" && url.hostname.endsWith(".innogamescdn.com"))) return;
    const prefix = url.pathname.match(/^.*?\/graphic\//)?.[0];
    if (prefix) return url.origin + prefix;
  } catch { /* An incomplete page can still render the labels. */ }
}

function readGraphics() {
  // Follow the asset version of this world instead of pinning a CDN release.
  const base = (window as Window & { image_base?: string }).image_base;
  let root = typeof base === "string" ? graphicRoot(base + "/") : undefined;
  const images = new Map<string, string>();
  for (const img of document.querySelectorAll<HTMLImageElement>('img[src*="/graphic/"]')) {
    const src = img.currentSrc || img.src;
    const prefix = graphicRoot(src);
    if (!prefix) continue;
    root ||= prefix;
    const path = new URL(src, location.href).pathname.split("/graphic/")[1];
    const icon = path?.match(/^(buildings\/[a-z_]+|unit\/unit_[a-z_]+)\d*\.(?:webp|png|gif)$/);
    if (icon) images.set(icon[1], src);
  }

  // Resource icons are CSS sprites in the game. Its styles don't cross the shadow root.
  const sprites = new Map<Resource, CSSProperties>();
  for (const key of RESOURCE_KEYS) {
    const element = document.querySelector(".icon.header." + key);
    if (!element) continue;
    const { backgroundImage, backgroundPosition, backgroundSize, width, height } = getComputedStyle(element);
    if (backgroundImage && backgroundImage !== "none" && parseFloat(width) && parseFloat(height)) {
      sprites.set(key, { backgroundImage, backgroundPosition, backgroundSize, width, height, backgroundRepeat: "no-repeat" });
    }
  }
  return { root, images, sprites };
}

const Graphics = createContext<ReturnType<typeof readGraphics> | null>(null);

export function GameGraphics({ children }: { children: ReactNode }) {
  const value = useMemo(readGraphics, []);
  return <Graphics.Provider value={value}>{children}</Graphics.Provider>;
}

export function GameIcon(props: ImageProps & { size?: number }) {
  const graphics = useContext(Graphics);
  if (!graphics) return null;
  if ("resource" in props) {
    const sprite = graphics.sprites.get(props.resource);
    if (sprite) return <span aria-hidden="true" className="inline-block shrink-0" style={sprite} />;
  }
  const path = "unit" in props ? "unit/unit_" + props.unit
    : "buildings/" + ("resource" in props ? props.resource : props.building);
  const src = graphics.images.get(path) || (graphics.root && graphics.root + path + ".webp");
  return src ? <NativeImage key={src} src={src} size={props.size ?? 18} /> : null;
}

function NativeImage({ src, size }: { src: string; size: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img alt="" src={src} width={size} height={size} draggable={false}
    className="inline-block shrink-0 object-contain" style={{ width: size, height: size }} onError={() => setFailed(true)} />;
}
