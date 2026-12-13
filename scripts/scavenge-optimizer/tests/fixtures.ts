export const sample = { spear: 850, sword: 320, axe: 240, archer: 0, light: 75, marcher: 0, heavy: 24, knight: 1 };

export function options() {
  return Object.fromEntries([0.1, 0.25, 0.5, 0.75].map((factor, index) => [index + 1, {
    base: { id: index + 1, loot_factor: factor },
    isLocked: (): boolean => false, isUnlocking: (): boolean => false, hasActiveSquad: (): boolean => false,
    calcDurationSeconds: (cap: number) => Math.round(1800 + (100 * (cap * factor) ** 2) ** 0.45),
  }]));
}
