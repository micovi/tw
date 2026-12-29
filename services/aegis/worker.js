import { DurableObject } from "cloudflare:workers";

const ttl = 15 * 60_000;
const maxBytes = 192 * 1024;
const token = /^[A-Za-z0-9_-]{43}$/;
const reply = (status, data) => Response.json(data, { status });
const game = /^https:\/\/[a-z0-9-]+\.(?:tribalwars\.net|triburile\.ro|tribalwars\.works)$/;

// Each object only sees opaque snapshots. Room capabilities stay in POST bodies.
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (!game.test(origin) || new URL(request.url).pathname !== "/v1") return new Response(null, {status:403});
    const headers = {
      "Access-Control-Allow-Origin": origin, "Vary":"Origin", "Cache-Control":"no-store",
      "Content-Type":"application/json", "X-Content-Type-Options":"nosniff"
    };
    const reject = status => new Response("{}", {status, headers});
    if (request.method !== "POST") return reject(405);
    const size = Number(request.headers.get("Content-Length"));
    if (!(size > 0 && size <= maxBytes + 512)) return reject(413);
    let value;
    try { value = await request.json(); } catch { return reject(400); }
    const { room, action, writer, blob } = value ?? {};
    if (typeof room !== "string" || !token.test(room) || !["read","put","remove"].includes(action)) return reject(400);
    if (action !== "read" && (typeof writer !== "string" || !token.test(writer))) return reject(400);
    if (action === "put" && (typeof blob !== "string" || blob.length > maxBytes || !/^[A-Za-z0-9_-]{40,}$/.test(blob))) return reject(400);
    const slot = action === "read" ? "" : await crypto.subtle.digest("SHA-256",new TextEncoder().encode(writer));
    const stub = env.ROOMS.get(env.ROOMS.idFromName(room));
    const r = await stub.fetch("https://room.internal/", {method:"POST",
      body:JSON.stringify({action, slot:slot && btoa(String.fromCharCode(...new Uint8Array(slot))), blob:action==="put"?blob:null})});
    return new Response(r.body, {status:r.status,headers});
  }
};

export class AegisRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = ctx.storage.sql;
    this.db.exec("CREATE TABLE IF NOT EXISTS reports(slot TEXT PRIMARY KEY, updated INTEGER, blob TEXT)");
  }
  async fetch(request) {
    const { action, slot, blob } = await request.json();
    const now = Date.now();
    const cutoff = now - ttl;
    if (action === "put") {
      const row = this.db.exec("SELECT updated FROM reports WHERE slot=?", slot).toArray()[0];
      if (row && now-row.updated < 2000) return reply(429,{});
      const stats = this.db.exec("SELECT COUNT(*) AS n, COALESCE(SUM(length(blob)),0) AS bytes FROM reports WHERE updated>? AND slot<>?",cutoff,slot).one();
      if (stats.n >= 150 || stats.bytes + blob.length > 4*1024*1024) return reply(413,{});
      this.db.exec("INSERT OR REPLACE INTO reports VALUES (?,?,?)",slot,now,blob);
      if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(now+ttl);
    } else if (action === "remove") {
      this.db.exec("DELETE FROM reports WHERE slot=?",slot);
      return reply(200,{items:[]});
    }
    const items = this.db.exec("SELECT blob,updated FROM reports WHERE updated>? ORDER BY updated DESC",cutoff).toArray();
    return reply(200,{items,now});
  }
  async alarm() {
    this.db.exec("DELETE FROM reports WHERE updated<=?",Date.now()-ttl);
    const next = this.db.exec("SELECT MIN(updated) AS t FROM reports").one().t;
    if (next != null) await this.ctx.storage.setAlarm(Math.max(Date.now()+1000, next+ttl));
  }
}
