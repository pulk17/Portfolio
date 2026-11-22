// Run: node src/lib/geo.check.ts
import assert from "node:assert/strict";
import { sphereDist, spheroidDist } from "./geo.ts";

const dms = (d: number, m: number, s: number) => Math.sign(d) * (Math.abs(d) + m / 60 + s / 3600);

// Vincenty's own worked example: Flinders Peak → Buninyong = 54,972.271 m
const fb = spheroidDist(dms(-37, 57, 3.7203), dms(144, 25, 29.5244), dms(-37, 39, 10.1561), dms(143, 55, 35.3839));
assert.ok(Math.abs(fb - 54972.271) < 0.01, `Flinders→Buninyong ${fb}`);

// quarter meridian (equator → pole) on WGS84 = 10,001,965.729 m
assert.ok(Math.abs(spheroidDist(0, 0, 90, 0) - 10001965.729) < 0.01);

// sphere: same points, mean radius → πR/2
assert.ok(Math.abs(sphereDist(0, 0, 90, 0) - (Math.PI * 6371008.8) / 2) < 1e-6);
assert.equal(spheroidDist(10, 20, 10, 20), 0);

// ClickHouse#127764's own test row: London → Paris → Berlin = 1,223,596.207 m
const lpb = spheroidDist(51.5072, -0.1276, 48.8566, 2.3522) + spheroidDist(48.8566, 2.3522, 52.52, 13.405);
assert.ok(Math.abs(lpb - 1223596.207) < 0.01, `LPB ${lpb}`);

console.log("geo ok");
