const ro = document.documentElement.lang === "ro";
for (const group of document.querySelectorAll("[data-links]")) {
  const command = group.querySelector("code");
  const url = command.querySelector("[data-url]");
  const status = group.querySelector("[role=status]");
  const version = group.querySelector("select");
  const article = group.closest("article");
  const demo = article.querySelector("a[data-demo]");
  const release = article.querySelector("[data-release]");
  const latest = release.href;
  const latestLabel = release.textContent;
  const base = new URL(ro ? "ro/" : "./", url.textContent);
  let timer;

  function update() {
    const selected = Array.from(version.options).find(option => option.value === version.value)?.dataset ?? {};
    url.textContent = new URL(version.value, base).href;
    article.querySelector("[data-direct]").href = version.value;
    article.querySelector("[data-hash]").href = version.value + ".sha256";
    if (demo) {
      demo.hidden = selected.demo === "false";
      demo.href = version.value.replace(/\.js$/, "-demo.html");
    }
    release.href = selected.version ? latest.replace(/-v[\d.]+$/, "-v" + selected.version) : latest;
    release.textContent = selected.version ? "v" + selected.version : latestLabel;
    status.textContent = "";
  }
  update();
  version.addEventListener("change", update);
  for (const button of group.querySelectorAll("[data-copy]")) {
    const isUrl = button.dataset.copy === "url";
    const source = isUrl ? url : command;
    button.addEventListener("click", async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(source.textContent);
        status.textContent = isUrl
          ? (ro ? "Link copiat" : "Link copied")
          : (ro ? "Comandă copiată" : "Command copied");
        timer = setTimeout(() => { status.textContent = ""; }, 3000);
      } catch {
        command.focus();
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = ro ? "Copiază selecția cu Ctrl+C sau ⌘C." : "Press Ctrl+C or ⌘C to copy.";
      }
    });
  }
}
