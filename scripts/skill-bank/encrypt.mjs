// skill-bank.json(답 포함)을 SKILL_KEY(Vercel 환경변수, 32바이트 hex)로 암호화해 공개 저장소에 올린다.
// 사용법: SKILL_KEY=... node scripts/skill-bank/encrypt.mjs skill-bank.json > lib/data/skill-bank.enc.ts
import crypto from "crypto"; import fs from "fs"; import zlib from "zlib";
const key = Buffer.from(process.env.SKILL_KEY ?? "", "hex");
if (key.length !== 32) throw new Error("SKILL_KEY must be 32-byte hex");
const iv = crypto.randomBytes(12);
const c = crypto.createCipheriv("aes-256-gcm", key, iv);
const enc = Buffer.concat([c.update(zlib.gzipSync(fs.readFileSync(process.argv[2]))), c.final()]);
const out = Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
process.stdout.write(`// 실력검사 문항 은행(암호화). 만들기: scripts/skill-bank/README.md\nconst data = "${out}";\nexport default data;\n`);
