import { mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";

const scripts = Array.from(new Bun.Glob("*/script.json").scanSync({ cwd: "scripts" }))
  .map(file => file.split("/")[0]).sort();
const target = process.argv[2];
if (target && !scripts.includes(target)) throw Error("Unknown script " + target);

await mkdir("dist", { recursive: true });
const notices = await Bun.file("THIRD_PARTY_NOTICES.md").text();
for (const slug of target ? [target] : scripts) {
  const dir = "scripts/" + slug;
  const { name, version } = await Bun.file(dir + "/script.json").json();
  const css = Bun.spawnSync(["bun", "x", "--no-install", "tailwindcss", "-i", dir + "/styles.css", "--minify"]);
  if (css.exitCode !== 0 || !css.stdout.length) throw Error(css.stderr.toString());
  const built = await Bun.build({
    entrypoints: [dir + "/index.tsx"],
    target: "browser",
    format: "iife",
    minify: false,
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      __SCRIPT_CSS__: JSON.stringify(css.stdout.toString()),
    },
  });
  if (!built.success || built.outputs.length !== 1) throw Error(built.logs.join("\n"));
  const file = slug + ".js";
  const code = [
    "// " + name + " v" + version + " | https://github.com/micovi/tw",
    "// Independent community script. Check local approval before in-game use.",
    await built.outputs[0].text(),
    "/*\n" + notices.replaceAll("*/", "* /") + "\n*/\n",
  ].join("\n");
  const sum = createHash("sha256").update(code).digest("hex");
  await Bun.write("dist/" + file, code);
  await Bun.write("dist/" + file + ".sha256", sum + "  " + file + "\n");
  console.log(file, version, sum);
}
