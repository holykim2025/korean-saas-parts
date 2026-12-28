import test from "node:test"; import assert from "node:assert/strict"; import http from "node:http"; import https from "node:https"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync, spawn } from "node:child_process"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url";
import { createSolapiWebhook, splitRows, phoneDigits, classifyGroup } from "../skills/solapi-webhook/webhook.mjs";
import { fetchWithCompletedChain, isIncompleteChainError, isPrivateAddress, chainSafeFetch } from "../skills/tls-chain-fetch/tls-chain.mjs";
import { wrapKorean, stripEmoji, clampLines, ogCardSvg, renderPng } from "../skills/korean-og-card/og-card.mjs";
const S = (p) => fileURLToPath(new URL("../skills/" + p, import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ksp-"));

test("웹훅: 느린 처리에도 바로 답하고 140줄을 한 번에 넘김", async () => {
  const calls = [], jobs = []; const h = createSolapiWebhook({ token: "T", waitUntil: (p) => jobs.push(p), onReports: async (r) => { await new Promise((z) => setTimeout(z, 300)); calls.push(r.length); } });
  const body = JSON.stringify(Array.from({ length: 140 }, (_, i) => ({ messageId: "m" + i, statusCode: i % 2 ? "4000" : "3104", statusMessage: "실패" })));
  const t = Date.now(), r = await h(new Request("https://a.kr/h?token=T", { method: "POST", body })); assert.equal(r.status, 200); assert.ok(Date.now() - t < 150); await Promise.all(jobs); assert.deepEqual(calls, [140]);
  const bad = await h(new Request("https://a.kr/h?token=X", { method: "POST", body })); assert.equal(bad.status, 200); assert.deepEqual(calls, [140]);
  assert.equal((await h(new Request("https://a.kr/h?token=T"))).status, 200); assert.equal((await h(new Request("https://a.kr/h?token=T", { method: "POST", body: "" }))).status, 200);
});
test("웹훅: 처리 중 오류가 응답을 깨지 않음, 토큰 필수", async () => {
  let e = 0; const h = createSolapiWebhook({ token: "T", onReports: async () => { throw new Error("db"); }, onError: () => e++ });
  assert.equal((await h(new Request("https://a.kr/?token=T", { method: "POST", body: '{"messageId":"a","statusCode":"4000"}' }))).status, 200); assert.equal(e, 1); assert.throws(() => createSolapiWebhook({ onReports() {} }));
});
test("웹훅: 결과와 받은 문자 구분", () => {
  const r = splitRows([{ messageId: "a", statusCode: "2000" }, { messageId: "a", statusCode: "4000" }, { from: "+82 10-1234-5678", text: "안녕" }, {}]); assert.equal(r.reports.length, 1); assert.equal(r.reports[0].delivered, true); assert.equal(r.inbound[0].from, "01012345678"); assert.equal(r.inbound.length, 1);
  assert.equal(phoneDigits(null), ""); assert.equal(classifyGroup({ sentFailed: 1, sentReplacement: 1 }), "sms_replaced"); assert.equal(classifyGroup({ sentFailed: 1 }), "failed"); assert.equal(classifyGroup(), "pending");
});
test("솔라피 점검: 가짜 서버로 정상·오류 확인, 전화번호 가림", async () => {
  let fail = false; const srv = http.createServer((q, s) => { const p = q.url.split("?")[0]; s.setHeader("content-type", "application/json"); if (fail) { s.statusCode = 401; return s.end('{"errorCode":"Unauthorized"}'); } assert.match(q.headers.authorization, /^HMAC-SHA256 apiKey=K, date=.+, salt=\w{32}, signature=\w{64}$/);
    s.end(JSON.stringify({ "/cash/v1/balance": { balance: 500 }, "/senderid/v1/numbers": { senderIds: [{ phoneNumber: "0212345678", status: "ACTIVE" }] }, "/kakao/v2/channels": { channelList: [] }, "/kakao/v2/templates": { templateList: [{ name: "예약", status: "REJECTED", channelId: "P", comments: [{ content: "변수 과다" }] }, { name: "남", channelId: "Q" }] }, "/messages/v4/list": { messageList: { a: { type: "ATA", statusCode: "4000", to: "01012345678", text: "홍길동님 안내" } } } }[p])); }).listen(0); await new Promise((r) => srv.once("listening", r));
  const env = path.join(tmp, ".env"), out = path.join(tmp, "o.json"); fs.writeFileSync(env, 'SOLAPI_API_KEY="K"\nSOLAPI_API_SECRET=S\nSOLAPI_PFID=P\n');
  const run = () => new Promise((r) => { const c = spawn(process.execPath, [S("solapi-health-check/check.mjs"), env, out], { env: { ...process.env, SOLAPI_BASE: "http://127.0.0.1:" + srv.address().port } }); let o = ""; c.stdout.on("data", (d) => (o += d)); c.stderr.on("data", (d) => (o += d)); c.on("close", (code) => r({ code, o })); });
  let r = await run(); assert.equal(r.code, 0, r.o); const raw = fs.readFileSync(out, "utf8"), j = JSON.parse(raw); assert.equal(j.templates.length, 1); assert.equal(j.templates[0].lastComment, "변수 과다"); assert.equal(j.recent[0].to, "010****5678"); assert.ok(!raw.includes("홍길동") && !raw.includes("01012345678"));
  fail = true; r = await run(); assert.equal(r.code, 2); assert.match(r.o, /401/); srv.close();
});
test("중간 인증서: 빠진 사이트를 검증 켠 채 읽음", async () => {
  const d = path.join(tmp, "ca"); fs.mkdirSync(d); const o = (...a) => execFileSync("openssl", a, { cwd: d, stdio: "pipe" });
  const aia = http.createServer((_q, s) => s.end(fs.readFileSync(path.join(d, "int.der")))).listen(0, "127.0.0.1"); await new Promise((r) => aia.once("listening", r));
  o("req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", "root.key", "-out", "root.pem", "-subj", "/CN=Test Root", "-days", "5");
  const sign = (n, cn, ext, ca) => { fs.writeFileSync(path.join(d, n + ".ext"), ext); o("req", "-newkey", "rsa:2048", "-nodes", "-keyout", n + ".key", "-out", n + ".csr", "-subj", "/CN=" + cn); o("x509", "-req", "-in", n + ".csr", "-CA", ca + ".pem", "-CAkey", ca + ".key", "-CAcreateserial", "-out", n + ".pem", "-days", "5", "-extfile", n + ".ext"); };
  sign("int", "Test Int", "basicConstraints=critical,CA:TRUE\nkeyUsage=keyCertSign", "root"); o("x509", "-in", "int.pem", "-outform", "der", "-out", "int.der");
  sign("leaf", "localhost", `subjectAltName=DNS:localhost\nauthorityInfoAccess=caIssuers;URI:http://127.0.0.1:${aia.address().port}/int.der`, "int");
  const site = https.createServer({ key: fs.readFileSync(path.join(d, "leaf.key")), cert: fs.readFileSync(path.join(d, "leaf.pem")) }, (q, s) => { if (q.url === "/go") return s.writeHead(302, { location: "/ok" }).end(); s.setHeader("content-encoding", "gzip"); s.end(zlib.gzipSync("본문입니다")); }).listen(0, "localhost"); await new Promise((r) => site.once("listening", r));
  const url = `https://localhost:${site.address().port}`, extraRoots = [fs.readFileSync(path.join(d, "root.pem"), "utf8")];
  await assert.rejects(fetch(url), (e) => isIncompleteChainError(e));
  await assert.rejects(fetchWithCompletedChain(url, { extraRoots })); // 내부망은 기본 차단
  await assert.rejects(chainSafeFetch(url));
  const { resolveMissingIntermediates: rm } = await import("../skills/tls-chain-fetch/tls-chain.mjs"); assert.equal(await rm("localhost", site.address().port, { allowPrivate: true }), null, "모르는 루트는 믿지 않아야 한다");
  const m = await import("../skills/tls-chain-fetch/tls-chain.mjs?fresh"); const r = await m.fetchWithCompletedChain(url + "/go", { allowPrivate: true, extraRoots }); assert.equal(r.status, 200); assert.equal(await r.text(), "본문입니다"); assert.ok(r.url.endsWith("/ok"));
  assert.equal(isIncompleteChainError(new Error("CERT_HAS_EXPIRED")), false); for (const ip of ["127.0.0.1", "10.1.1.1", "169.254.169.254", "::1", "::ffff:10.0.0.1", "fd00::1", "x"]) assert.ok(isPrivateAddress(ip), ip); assert.ok(!isPrivateAddress("8.8.8.8")); aia.close(); site.close(); site.closeAllConnections();
});
test("공유 카드: 한글 줄바꿈과 그림", async () => {
  assert.deepEqual(wrapKorean("카카오톡 안에서 결제가 멈추는 이유", 10), ["카카오톡 안에서", "결제가 멈추는 이유"]); assert.deepEqual(wrapKorean("", 5), []); assert.ok(wrapKorean("가".repeat(30), 10).every((l) => l.length <= 10)); assert.equal(stripEmoji("할인 🎉 50% 1위 👨‍👩‍👧"), "할인 50% 1위"); assert.equal(clampLines(["가나", "다라", "마바"], 2)[1], "다…"); assert.ok(!ogCardSvg({ title: "<b>&" }).includes("<b>"));
  await assert.rejects(renderPng("<svg/>", { fontFiles: ["/none.ttf"] }), /글꼴 파일이 없습니다/);
  const font = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc";
  if (fs.existsSync(font)) { const f = "Noto Sans CJK KR"; for (const [n, title] of [["a", "카카오톡 안에서 카드 결제가 자꾸 멈추는 이유"], ["b", "비개발자가 포트원 정기결제를 붙일 때 가장 많이 막히는 다섯 가지 지점과 해결 방법을 처음부터 끝까지 정리했습니다"]]) { const p = await renderPng(ogCardSvg({ title, label: "결제 가이드", brand: "내 서비스", footer: "2026.12.28", font: f }), { fontFiles: [font], fontFamily: f }); assert.ok(p.length > 10000); fs.writeFileSync(path.join(tmp, `og-${n}.png`), p); } }
});
