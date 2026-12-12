const ro = document.documentElement.lang === "ro";
for (const group of document.querySelectorAll("[data-links]")) {
  const input = group.querySelector("textarea");
  const copy = group.querySelector("button");
  const status = group.querySelector("[role=status]");
  const version = group.querySelector("select");
  const article = group.closest("article");
  const demo = article.querySelector("a[data-demo]");
  const release = article.querySelector("[data-release]");
  const latest = release.href;
  function fit() {
    input.style.height = "auto";
    input.style.height = input.scrollHeight + 2 + "px";
  }
  window.addEventListener("resize", fit);
  let timer;
  input.addEventListener("click", () => input.select());
  function update() {
    const selected = Array.from(version.options).find(option => option.value === version.value)?.dataset ?? {};
    const url = new URL(version.value, "https://micovi.github.io/tw/" + (ro ? "ro/" : ""));
    input.value = url.href;
    article.querySelector("[data-download]").href = version.value;
    article.querySelector("[data-hash]").href = version.value + ".sha256";
    if (demo) {
      demo.hidden = selected.demo === "false";
      demo.href = version.value.replace(/\.js$/, "-demo.html");
    }
    release.href = selected.version ? latest.replace(/-v[\d.]+$/, "-v" + selected.version) : latest;
    fit();
    status.textContent = "";
  }
  update();
  version.addEventListener("change", update);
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
