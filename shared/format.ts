export const format = new Intl.NumberFormat("en-US").format;
export function duration(seconds: number) {
  const d = Math.floor(seconds / 86400);
  const time = [seconds / 3600 % 24, seconds / 60 % 60, seconds % 60]
    .map(n => String(Math.floor(n)).padStart(2, "0")).join(":");
  return (d ? d + "d " : "") + time;
}
