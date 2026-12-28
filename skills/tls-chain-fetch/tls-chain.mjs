// 브라우저에서는 열리는데 서버에서만 UNABLE_TO_VERIFY_LEAF_SIGNATURE 로 막히는 사이트를 읽는다.
// 원인은 그 사이트가 중간 인증서를 빠뜨린 것. 인증서에 적힌 주소(AIA)에서 받아 채운 뒤 검증을 켠 채로 읽는다.
import tls from "node:tls";
import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";
import dns from "node:dns";
import net from "node:net";
import { X509Certificate } from "node:crypto";

const TIMEOUT = 8000, MAX_BODY = 8 * 1024 * 1024;
const CODES = ["unable_to_verify_leaf_signature", "unable_to_get_issuer_cert_locally", "unable_to_get_issuer_cert"];

/** 중간 인증서 누락 오류인가 (만료·도메인 불일치·자체 서명은 아니다) */
export function isIncompleteChainError(e) {
  const s = [e?.message, e?.code, e?.cause?.code, e?.cause?.message].join(" ").toLowerCase();
  return CODES.some((c) => s.includes(c));
}

// 인증서에 적힌 주소와 이동 주소는 상대가 정한다. 내부망으로 유도되지 않게 막는다
const blocked = new net.BlockList();
for (const [a, p] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.168.0.0", 16], ["224.0.0.0", 3]]) blocked.addSubnet(a, p, "ipv4");
for (const [a, p] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]]) blocked.addSubnet(a, p, "ipv6");
export function isPrivateAddress(ip) {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (v4) ip = v4;
  const f = net.isIP(ip);
  return f === 0 ? true : blocked.check(ip, f === 4 ? "ipv4" : "ipv6");
}
const safeLookup = (host, opts, cb) => dns.lookup(host, { ...opts, all: true }, (err, list) => {
  if (err) return cb(err);
  if (!list.length || list.some((a) => isPrivateAddress(a.address))) return cb(new Error("내부망 주소는 읽지 않습니다"));
  return opts.all ? cb(null, list) : cb(null, list[0].address, list[0].family);
});
function netOptions(hostname, allowPrivate) {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (allowPrivate) return {};
  if (net.isIP(host) && isPrivateAddress(host)) throw new Error("내부망 주소는 읽지 않습니다");
  return { lookup: safeLookup };
}

function request(url, { method = "GET", headers = {}, ca, timeout = TIMEOUT, max = MAX_BODY, signal, allowPrivate }) {
  return new Promise((resolve, reject) => {
    const secure = url.protocol === "https:";
    if (!secure && url.protocol !== "http:") throw new Error("http(s) 주소만 읽습니다");
    const req = (secure ? https : http).request(url, { method, headers, signal, agent: false, ...(secure ? { ca } : {}), ...netOptions(url.hostname, allowPrivate) }, (res) => {
      const chunks = []; let size = 0;
      res.on("data", (c) => { size += c.length; if (size > max) req.destroy(new Error("응답이 너무 큽니다")); else chunks.push(c); });
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on("error", reject);
    });
    const timer = setTimeout(() => req.destroy(new Error("시간 초과")), timeout);
    req.on("close", () => clearTimeout(timer));
    req.on("error", reject);
    req.end();
  });
}
function handshake(host, port, opts, allowPrivate) {
  return new Promise((resolve) => {
    let s;
    const end = (v) => { s?.destroy(); resolve(v); };
    try {
      s = tls.connect({ host, port, servername: net.isIP(host) ? undefined : host, rejectUnauthorized: false, ...netOptions(host, allowPrivate), ...opts },
        () => end({ ok: s.authorized, cert: s.getPeerCertificate(false) }));
    } catch { return resolve(null); }
    s.setTimeout(TIMEOUT, () => end(null));
    s.on("error", () => end(null));
  });
}
const parseCert = (buf) => { try { return new X509Certificate(buf); } catch { return null; } };
const issuerUrls = (cert) => [...(cert.infoAccess ?? "").matchAll(/CA Issuers - URI:(\S+)/g)].map((m) => m[1].replace(/^"|"$/g, "")).filter((u) => /^https?:\/\//i.test(u));

async function download(u, opts, hops = 2) {
  try {
    const url = new URL(u), r = await request(url, { ...opts, max: 256 * 1024 });
    if (r.status >= 300 && r.status < 400 && r.headers.location && hops > 0) return download(new URL(r.headers.location, url).href, opts, hops - 1);
    return r.status === 200 ? parseCert(r.body) : null;
  } catch { return null; }
}
/** 빠진 중간 인증서(PEM 목록). 채워서 검증까지 통과한 경우만, 아니면 null */
export async function resolveMissingIntermediates(host, port = 443, { allowPrivate = false, extraRoots = [] } = {}) {
  const roots = [...tls.rootCertificates, ...extraRoots];
  const first = await handshake(host, port, {}, allowPrivate); // 인증서만 받는다. 내용은 주고받지 않는다
  let cert = first?.cert?.raw ? parseCert(first.cert.raw) : null;
  const pems = [];
  for (let depth = 0; cert && depth < 3; depth++) {
    let next = null;
    for (const u of issuerUrls(cert)) if ((next = await download(u, { allowPrivate, ca: roots }))) break;
    if (!next || next.subject === next.issuer) break;
    pems.push(next.toString());
    if ((await handshake(host, port, { ca: [...roots, ...pems] }, allowPrivate))?.ok) return pems;
    cert = next;
  }
  return null;
}
const cache = new Map();
function cached(host, port, opts) {
  const k = `${host}:${port}`, hit = cache.get(k);
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.p;
  if (cache.size > 500) cache.clear();
  const p = resolveMissingIntermediates(host, port, opts).catch(() => null);
  cache.set(k, { at: Date.now(), p });
  return p;
}
function decode({ headers, body }) {
  try {
    const e = String(headers["content-encoding"] ?? "").trim().toLowerCase(), o = { maxOutputLength: MAX_BODY * 4 };
    if (e === "gzip") return zlib.gunzipSync(body, o);
    if (e === "br") return zlib.brotliDecompressSync(body, o);
    if (e === "deflate") return zlib.inflateSync(body, o);
  } catch (err) { throw new Error("압축을 풀지 못했습니다: " + err.message); }
  return body;
}
/** 읽기 전용(GET/HEAD) fetch. 결과는 표준 Response. 채우지 못하면 오류를 던진다 */
export async function fetchWithCompletedChain(url, { method = "GET", headers, signal, timeoutMs = 12000, allowPrivate = false, extraRoots = [] } = {}) {
  if (!["GET", "HEAD"].includes(method)) throw new Error("GET 과 HEAD 만 됩니다");
  let cur = new URL(url);
  if (cur.protocol !== "https:") throw new Error("https 주소만 보완할 수 있습니다");
  const pems = await cached(cur.hostname, Number(cur.port || 443), { allowPrivate, extraRoots });
  if (!pems) throw new Error("중간 인증서를 채우지 못했습니다");
  const ca = [...tls.rootCertificates, ...extraRoots, ...pems];
  const h = Object.fromEntries(new Headers(headers ?? {}));
  h["accept-encoding"] ??= "gzip, br";
  for (let hop = 0; hop <= 5; hop++) {
    const raw = await request(cur, { method, headers: h, ca, signal, timeout: timeoutMs, allowPrivate });
    if ([301, 302, 303, 307, 308].includes(raw.status) && raw.headers.location) {
      const next = new URL(raw.headers.location, cur);
      if (next.host !== cur.host) { delete h.authorization; delete h.cookie; }
      cur = next;
      continue;
    }
    const rh = new Headers();
    for (const [k, v] of Object.entries(raw.headers)) if (v != null && !["content-encoding", "content-length", "transfer-encoding"].includes(k)) for (const x of [].concat(v)) rh.append(k, x);
    const empty = method === "HEAD" || [204, 205, 304].includes(raw.status);
    const res = new Response(empty ? null : decode(raw), { status: raw.status, headers: rh });
    Object.defineProperty(res, "url", { value: cur.href });
    return res;
  }
  throw new Error("이동이 너무 많습니다");
}
/** 평소에는 그냥 fetch, 중간 인증서 누락일 때만 보완 */
export async function chainSafeFetch(url, init) {
  try { return await fetch(url, init); } catch (e) {
    if (!isIncompleteChainError(e)) throw e;
    return fetchWithCompletedChain(url, init);
  }
}
