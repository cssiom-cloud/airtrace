import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs/promises';
import os from 'node:os';
import { build } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

async function loadTsModule(relPath) {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'airtrace-test-'));
  const outFile = path.join(tmpDir, 'mod.mjs');
  await build({
    entryPoints: [path.join(rootDir, relPath)],
    bundle: true,
    format: 'esm',
    platform: 'node',
    outfile: outFile,
    plugins: [
      {
        name: 'stub-browser-deps',
        setup(b) {
          b.onResolve({ filter: /(\/db\/database|\/platform$|^dexie$|^@capacitor\/)/ }, (args) => ({
            path: args.path,
            namespace: 'stub',
          }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
            contents: 'export const db = {}; export const shareContent = async () => "downloaded"; export default {};',
            loader: 'js',
          }));
        },
      },
    ],
    logLevel: 'silent',
  });
  const mod = await import(pathToFileURL(outFile).href);
  return { mod, cleanup: () => fs.rm(tmpDir, { recursive: true, force: true }) };
}

async function main() {
  const geoBundle = await loadTsModule('src/lib/geo.ts');
  const analyticsBundle = await loadTsModule('src/lib/analytics.ts');
  const communityBundle = await loadTsModule('src/lib/community.ts');

  try {
    const {
      donutGeomask,
      blurCoordinates,
      haversineDistanceM,
      classifyUpwindSector,
      COMMUNITY_DONUT_MASK,
      getDonutRangeForRadius,
    } = geoBundle.mod;
    const { analyzeEvidencePattern, buildPatternSummaryText } = analyticsBundle.mod;
    const { buildCommunityPackPayload } = communityBundle.mod;

    // -----------------------------------------------------------------------
    // TEST 1: Donut Geomasking (Hampton et al., 2010) — Random & Seeded
    // -----------------------------------------------------------------------
    const rawLat = 13.536712;
    const rawLng = 99.817145;

    const testSuites = [
      { label: 'Map Default [120m, 400m]', rMinM: 120, rMaxM: 400, runs: 1500, seeded: false },
      { label: 'Community Export [200m, 500m]', rMinM: 200, rMaxM: 500, runs: 1500, seeded: false },
      { label: 'Blur Preset 300m [90m, 300m]', ...getDonutRangeForRadius(300), runs: 500, seeded: true },
      { label: 'Blur Preset 500m [150m, 500m]', ...getDonutRangeForRadius(500), runs: 500, seeded: true },
    ];

    for (const suite of testSuites) {
      let minObserved = Infinity;
      let maxObserved = -Infinity;
      const distances = [];
      const sectorHits = new Set();

      for (let i = 0; i < suite.runs; i++) {
        const res = donutGeomask(rawLat, rawLng, {
          rMinM: suite.rMinM,
          rMaxM: suite.rMaxM,
          seed: suite.seeded ? `seed-${suite.rMaxM}-${i}` : undefined,
        });

        // ต้องไม่คืนพิกัดเดิมเด็ดขาด
        assert.ok(
          res.lat !== rawLat || res.lng !== rawLng,
          `[${suite.label}] Iteration ${i} returned raw coordinates!`
        );

        const actualDistM = haversineDistanceM(rawLat, rawLng, res.lat, res.lng);
        assert.ok(
          actualDistM >= suite.rMinM && actualDistM <= suite.rMaxM,
          `[${suite.label}] Iteration ${i}: distance ${actualDistM.toFixed(2)}m outside [${suite.rMinM}, ${suite.rMaxM}]`
        );

        assert.equal(res.meta.method, 'donut-hampton-2010');
        assert.equal(res.meta.rMinM, suite.rMinM);
        assert.equal(res.meta.rMaxM, suite.rMaxM);

        distances.push(actualDistM);
        if (actualDistM < minObserved) minObserved = actualDistM;
        if (actualDistM > maxObserved) maxObserved = actualDistM;
        sectorHits.add(classifyUpwindSector(res.bearingDeg).id);
      }

      // ตรวจการกระจายรอบวงแหวนครบทั้ง 8 ทิศ และค่าเฉลี่ยรัศมีสอดคล้อง Area-Uniform Annulus
      assert.equal(sectorHits.size, 8, `[${suite.label}] Expected all 8 compass sectors covered`);
      distances.sort((a, b) => a - b);
      const median = distances[Math.floor(distances.length / 2)];
      const theoreticalMedian = Math.sqrt((suite.rMinM ** 2 + suite.rMaxM ** 2) / 2);
      assert.ok(
        Math.abs(median - theoreticalMedian) < 25,
        `[${suite.label}] Median ${median.toFixed(1)}m drifted too far from area-uniform ${theoreticalMedian.toFixed(1)}m`
      );

      console.log(
        `PASS  ${suite.label}: ${suite.runs} runs | dist=${minObserved.toFixed(1)}m..${maxObserved.toFixed(1)}m | median=${median.toFixed(1)}m (expected ~${theoreticalMedian.toFixed(1)}m) | 8/8 sectors`
      );
    }

    // ตรวจ blurCoordinates wrapper (ความคงที่เมื่อส่ง seed เดิม)
    const b1 = blurCoordinates(rawLat, rawLng, 400, 'inc-stable-01');
    const b2 = blurCoordinates(rawLat, rawLng, 400, 'inc-stable-01');
    assert.deepEqual(b1, b2, 'Seeded blurCoordinates must be deterministic');
    const bDist = haversineDistanceM(rawLat, rawLng, b1.lat, b1.lng);
    assert.ok(bDist >= 120 && bDist <= 400, `blurCoordinates(400) distance ${bDist} outside [120, 400]`);
    console.log(`PASS  blurCoordinates wrapper deterministic check: dist=${bDist.toFixed(1)}m, meta=${JSON.stringify(b1.meta)}`);

    // -----------------------------------------------------------------------
    // TEST 2: Community JSON Export Sanitization & Donut [200m, 500m]
    // -----------------------------------------------------------------------
    const sampleLogs = [
      {
        id: 'real-1',
        shortCode: 'R001',
        createdAt: new Date(2026, 11, 7, 22, 30).toISOString(),
        updatedAt: new Date(2026, 11, 7, 22, 30).toISOString(),
        category: 'factory',
        severity: 4,
        symptoms: ['nose_throat', 'cough_breath'],
        notes: 'ควันดำหนาแน่นจากโซนโรงงานช่วงกลางคืน (ข้อมูลส่วนตัวไม่ควรออกไฟล์ชุมชน)',
        areaLabel: 'โซนโรงงานฝั่งตะวันออก',
        blurredLat: 13.5398,
        blurredLng: 99.8214,
        blurRadiusM: 400,
        geomaskMeta: { method: 'donut-hampton-2010', rMinM: 120, rMaxM: 400 },
        locationSource: 'gps',
        durationMinutes: 120,
        receptorType: 'vulnerable_home',
        ringelmannLevel: 3,
        photoIds: ['photo-secret-1'],
        airSnapshot: {
          stationId: '26t',
          stationNameTh: 'สถานีราชบุรี',
          stationNameEn: 'Ratchaburi',
          pm25: 44,
          pm10: 71,
          aqi: 118,
          aqiLevel: 4,
          wind: { speedKmh: 12, directionDeg: 80 },
          fetchedAt: new Date(2026, 11, 7, 22, 30).toISOString(),
          source: 'live',
        },
        isDraft: false,
        isDemo: false,
      },
      {
        id: 'demo-skip',
        shortCode: 'DEMO',
        createdAt: new Date(2026, 11, 7, 21, 0).toISOString(),
        updatedAt: new Date(2026, 11, 7, 21, 0).toISOString(),
        category: 'burn',
        severity: 5,
        symptoms: ['eye_burn'],
        notes: 'Demo item must never be exported',
        areaLabel: 'Demo',
        blurredLat: 13.53,
        blurredLng: 99.81,
        blurRadiusM: 400,
        locationSource: 'default',
        photoIds: [],
        airSnapshot: {
          stationId: '26t',
          stationNameTh: 'สถานีราชบุรี',
          stationNameEn: 'Ratchaburi',
          pm25: 50,
          pm10: 80,
          aqi: 130,
          aqiLevel: 4,
          fetchedAt: new Date().toISOString(),
          source: 'fallback',
        },
        isDraft: false,
        isDemo: true,
      },
    ];

    const pack = buildCommunityPackPayload(sampleLogs, 'ชุมชนหมู่ 4');
    assert.equal(pack.version, 2);
    assert.equal(pack.geomasking.method, 'donut-hampton-2010');
    assert.equal(pack.geomasking.rMinM, COMMUNITY_DONUT_MASK.rMinM);
    assert.equal(pack.geomasking.rMaxM, COMMUNITY_DONUT_MASK.rMaxM);
    assert.equal(pack.points.length, 1, 'Demo logs must be excluded from community pack');
    const pt = pack.points[0];
    assert.equal('notes' in pt, false, 'notes must never appear in community JSON');
    assert.equal('photoIds' in pt, false, 'photoIds must never appear in community JSON');
    assert.equal('symptoms' in pt, false, 'symptoms must never appear in community JSON');
    const commDist = haversineDistanceM(
      sampleLogs[0].blurredLat,
      sampleLogs[0].blurredLng,
      pt.blurredLat,
      pt.blurredLng
    );
    assert.ok(
      commDist >= 200 && commDist <= 500,
      `Community re-mask distance ${commDist.toFixed(1)}m outside [200, 500]`
    );
    console.log(`PASS  Community Pack v2 sanitization & Donut [200m, 500m]: dist=${commDist.toFixed(1)}m, stripped private fields`);

    // -----------------------------------------------------------------------
    // TEST 3: Upwind 8-Sector & Symptom Pattern Correlation (Smell Pittsburgh)
    // -----------------------------------------------------------------------
    assert.equal(classifyUpwindSector(0).id, 'N');
    assert.equal(classifyUpwindSector(350).id, 'N');
    assert.equal(classifyUpwindSector(75).id, 'E');
    assert.equal(classifyUpwindSector(110).id, 'E');
    assert.equal(classifyUpwindSector(220).id, 'SW');

    const now = new Date(2026, 11, 8, 12, 0).getTime();
    const patternLogs = [
      sampleLogs[0],
      {
        ...sampleLogs[0],
        id: 'real-2',
        shortCode: 'R002',
        createdAt: new Date(2026, 11, 6, 23, 15).toISOString(),
        symptoms: ['nose_throat', 'eye_burn'],
        ringelmannLevel: 4,
        receptorType: 'school',
        airSnapshot: { ...sampleLogs[0].airSnapshot, wind: { speedKmh: 10, directionDeg: 95 } },
      },
      {
        ...sampleLogs[0],
        id: 'real-3',
        shortCode: 'R003',
        createdAt: new Date(2026, 11, 5, 1, 20).toISOString(),
        symptoms: ['nose_throat'],
        ringelmannLevel: 2,
        receptorType: 'vulnerable_home',
        airSnapshot: { ...sampleLogs[0].airSnapshot, wind: { speedKmh: 14, directionDeg: 75 } },
      },
      {
        ...sampleLogs[0],
        id: 'real-4',
        shortCode: 'R004',
        createdAt: new Date(2026, 11, 4, 14, 0).toISOString(),
        category: 'odor',
        symptoms: ['dizzy_nausea'],
        ringelmannLevel: undefined,
        receptorType: 'residential',
        airSnapshot: { ...sampleLogs[0].airSnapshot, wind: { speedKmh: 8, directionDeg: 225 } },
      },
    ];

    const pattern = analyzeEvidencePattern(patternLogs, 30, now);
    assert.ok(pattern, 'Pattern analysis should not be null');
    assert.equal(pattern.totalIncidents, 4);
    assert.equal(pattern.dominantSector.sector.id, 'E');
    assert.equal(pattern.dominantSector.count, 3);
    assert.equal(pattern.dominantSector.sharePct, 75);
    assert.equal(pattern.peakTimeWindow.id, 'night_20_04');
    assert.equal(pattern.peakTimeWindow.count, 3);
    assert.equal(pattern.topSymptoms[0].symptomId, 'nose_throat');
    assert.equal(pattern.topSymptoms[0].count, 3);
    assert.equal(pattern.vulnerableReceptorCount, 3);
    assert.equal(pattern.ringelmannDenseCount, 3);
    assert.equal(pattern.maxRingelmannLevel, 4);

    const mockT = (k) => k;
    const summaryTh = buildPatternSummaryText(patternLogs, 'th', mockT, 30);
    assert.ok(summaryTh.includes('ทิศตะวันออก (E'), 'Thai summary should include dominant E sector');
    assert.ok(summaryTh.includes('20:00–04:00'), 'Thai summary should include night window');
    assert.ok(summaryTh.includes('Ringelmann ≥ เบอร์ 1'), 'Thai summary should include Ringelmann dense count');

    console.log(
      `PASS  Upwind & Symptom Pattern Correlation: dominant=${pattern.dominantSector.sector.id} (${pattern.dominantSector.sharePct}%), peak=${pattern.peakTimeWindow.id} (${pattern.peakTimeWindow.count}/4), topSym=${pattern.topSymptoms[0].symptomId}, denseSmoke=${pattern.ringelmannDenseCount}, maxR=#${pattern.maxRingelmannLevel}`
    );
    console.log('\nALL SCIENTIFIC RIGOR TESTS PASSED (100%)');
  } finally {
    await Promise.all([
      geoBundle.cleanup(),
      analyticsBundle.cleanup(),
      communityBundle.cleanup(),
    ]);
  }
}

main().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
