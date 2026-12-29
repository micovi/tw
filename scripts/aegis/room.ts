import { valid, type Report } from "./game";

export const endpoint = "https://micovi-tw-aegis.lola-bradora-srl-36f.workers.dev/v1";
const encode = (s: string) => new TextEncoder().encode(s);
function b64(bytes: Uint8Array) {
  let s = "";
  for (let i=0;i<bytes.length;i+=8192) s += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
}
function decode(s: string) {
  return Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")), c => c.charCodeAt(0));
}
export const token = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (value: string) => new Uint8Array(await crypto.subtle.digest("SHA-256",encode(value)));
export async function connect(context: string, invite?: string, writer = token()) {
  const secret = invite === undefined ? token() : invite.split(".")[1];
  const scoped = context + ":" + secret;
  const code = "AE1." + secret + "." + b64(await hash("check:" + scoped)).slice(0,8);
  if (!secret || !/^[\w-]{43}$/.test(secret) || (invite !== undefined && invite !== code)) throw Error("Check the invite, world and tribe.");
  const room = b64(await hash("room:" + scoped));
  const key = await crypto.subtle.importKey("raw",await hash("key:" + scoped),"AES-GCM",false,["encrypt","decrypt"]);
  return {room,code,key,writer};
}
export type Room = Awaited<ReturnType<typeof connect>>;
export type Snapshot = Report & { seen:number };
export async function seal(room: Room, report: Report) {
  if (!valid(report)) throw Error("Cannot verify this report.");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encode(room.room)},
    room.key,encode(JSON.stringify(report))));
  const bytes = new Uint8Array(iv.length+ciphertext.length);
  bytes.set(iv);
  bytes.set(ciphertext,iv.length);
  const blob = b64(bytes);
  if (blob.length > 192*1024) throw Error("Too many attacks for one report. Try the village view.");
  return blob;
}
export async function unseal(room: Room, blob:string): Promise<Report> {
  const bytes = decode(blob);
  const data = await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12),additionalData:encode(room.room)},room.key,bytes.slice(12));
  const report = JSON.parse(new TextDecoder().decode(data));
  if (!valid(report)) throw Error("Invalid report.");
  return report;
}
export async function sync(room: Room, action: "read"|"put"|"remove", report?: Report) {
  const body = JSON.stringify({room:room.room,action,writer:action === "read" ? undefined : room.writer,
    blob:action === "put" && report ? await seal(room,report) : undefined});
  const response = await fetch(endpoint,{method:"POST",body,credentials:"omit",referrerPolicy:"no-referrer",
    redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw Error(response.status === 413 ? "Room or report too large." : response.status === 429 ?
    "Wait two seconds before updating." : "Room unavailable. Try again.");
  const result = await response.json() as {now:number;items:{updated:number;blob:string}[]};
  const reports = new Map<string,Snapshot>();
  let invalid = 0;
  for (const item of result.items) {
    try {
      const report = await unseal(room,item.blob);
      if (!reports.has(report.owner)) reports.set(report.owner,{...report,seen:Date.now()-(result.now-item.updated)});
    } catch { invalid++; }
  }
  return {reports:Array.from(reports.values()),invalid};
}
