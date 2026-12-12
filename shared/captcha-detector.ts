export interface CaptchaResult {
  found: boolean;
  reason?: string;
}

export function detectCaptcha(): CaptchaResult {
  if (document.getElementById("popup_box_human_check")) {
    return { found: true, reason: "human-check popup" };
  }
  if (document.querySelector(".captcha")) {
    return { found: true, reason: "captcha element" };
  }
  // Bot-protect overlays sometimes use these
  if (document.getElementById("bot_check")) {
    return { found: true, reason: "bot_check popup" };
  }
  return { found: false };
}
