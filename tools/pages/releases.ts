import { createHash } from "node:crypto";

export type Asset = { id: number; name: string; digest: string | null; state: string };
export type Release = { tag_name: string; draft: boolean; prerelease: boolean; assets: Asset[] };

export function versionsFor(slug: string, releases: Release[]) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw Error("Invalid script slug");
  const prefix = slug + "-v";
  return releases.filter(r => !r.draft && !r.prerelease && r.tag_name.startsWith(prefix))
    .map(r => ({ ...r, version: r.tag_name.slice(prefix.length) }))
    .filter(r => /^\d+\.\d+\.\d+$/.test(r.version))
    .sort((a, b) => Bun.semver.order(b.version, a.version));
}

function github(endpoint: string, ...args: string[]) {
  const request = Bun.spawnSync(["gh", "api", "repos/micovi/tw/releases" + endpoint, ...args],
    { maxBuffer: 32 * 1024 * 1024 });
  if (request.exitCode !== 0) throw Error(request.stderr.toString());
  return request.stdout;
}

export function allReleases(): Release[] {
  return JSON.parse(github("?per_page=100", "--paginate", "--slurp").toString()).flat();
}

export function verify(bytes: Uint8Array, digest: string | null) {
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (digest !== "sha256:" + hash) throw Error("Release digest mismatch");
  return hash;
}

// Never run a release asset during the build. Only publish the expected files.
export function fetchFiles(slug: string, release: Release) {
  const script = slug + ".js";
  const demo = slug + "-demo.html";
  const files = new Map<string, Buffer>();
  for (const name of [script, script + ".sha256", demo]) {
    const asset = release.assets.find(a => a.name === name);
    if (!asset && name === demo) continue;
    if (!asset || asset.state !== "uploaded" || !Number.isSafeInteger(asset.id)) {
      throw Error("Missing file " + name + " for " + release.tag_name);
    }
    const bytes = github("/assets/" + asset.id, "-H", "Accept: application/octet-stream");
    verify(bytes, asset.digest);
    files.set(name, bytes);
  }
  const expected = files.get(script + ".sha256")!.toString().trim().split(/\s+/);
  if (expected.length !== 2 || expected[1] !== script) throw Error("Invalid checksum file");
  verify(files.get(script)!, "sha256:" + expected[0]);
  return files;
}
