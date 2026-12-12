const ro = document.documentElement.lang === "ro";
for (const group of document.querySelectorAll("[data-links]")) {
  const input = group.querySelector("input");
  const copy = group.querySelector("button");
  const status = group.querySelector("[role=status]");
  const version = group.querySelector("select");
  let timer;
  input.addEventListener("click", () => input.select());
  version.addEventListener("change", () => {
    input.value = new URL(version.value, document.baseURI).href;
    status.textContent = "";
  });
  copy.addEventListener("click", async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(input.value);
      status.textContent = ro ? "Link copiat" : "Link copied";
      timer = setTimeout(() => { status.textContent = ""; }, 3000);
    } catch {
      input.focus();
      input.select();
      status.textContent = ro ? "Copiază selecția cu Ctrl+C sau ⌘C." : "Press Ctrl+C or ⌘C to copy.";
    }
  });
}
