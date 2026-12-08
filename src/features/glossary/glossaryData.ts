export type GlossaryCategoryId = 'environment' | 'privacy' | 'evidence';

export interface GlossaryEntry {
  id: string;
  category: GlossaryCategoryId;
  term: string;
  termTh: string;
  unitOrCode?: string;
  /** คำอธิบายเข้าใจง่าย 1-2 ประโยคสำหรับประชาชนทั่วไป */
  plainTh: string;
  plainEn: string;
  /** นิยามเชิงเทคนิค สูตร หรือหลักการสำหรับเจ้าหน้าที่/ผู้เชี่ยวชาญ */
  technicalTh: string;
  technicalEn: string;
  /** มาตรฐานหรือแหล่งอ้างอิง */
  reference: string;
  keywords: string[];
  hasRingelmannVisual?: boolean;
}

export const GLOSSARY_CATEGORIES: readonly {
  id: GlossaryCategoryId;
  labelTh: string;
  labelEn: string;
}[] = [
  { id: 'environment', labelTh: 'สิ่งแวดล้อมและสภาพอากาศ', labelEn: 'Environment & Air Quality' },
  { id: 'privacy', labelTh: 'ความเป็นส่วนตัวและข้อมูล', labelEn: 'Privacy & Data Architecture' },
  { id: 'evidence', labelTh: 'มาตรฐานหลักฐาน', labelEn: 'Evidence Standards' },
] as const;

export const GLOSSARY_ENTRIES: readonly GlossaryEntry[] = [
  {
    id: 'pm25-pm10',
    category: 'environment',
    term: 'PM2.5 & PM10',
    termTh: 'ฝุ่นละอองขนาดเล็กไม่เกิน 2.5 และ 10 ไมครอน',
    unitOrCode: 'µg/m³',
    plainTh:
      'ฝุ่นขนาดจิ๋วที่มองไม่เห็นด้วยตาเปล่า PM2.5 เล็กกว่าเส้นผมประมาณ 25–30 เท่า จึงเล็ดลอดลงไปถึงถุงลมปอดและกระแสเลือดได้ ส่วน PM10 คือฝุ่นหยาบกว่า เช่น ฝุ่นดินหรือฝุ่นก่อสร้างที่มักระคายเคืองจมูกและลำคอ',
    plainEn:
      'Microscopic airborne particles measured in µg/m³. PM2.5 is tiny enough to penetrate deep into lung alveoli and the bloodstream, while PM10 includes coarser construction or road dust irritating the nose and throat.',
    technicalTh:
      'ความเข้มข้นมวลสารแขวนลอยที่มีเส้นผ่านศูนย์กลางอากาศพลศาสตร์ ≤ 2.5 µm และ ≤ 10 µm (หน่วยไมโครกรัมต่อลูกบาศก์เมตร: µg/m³) เกณฑ์มาตรฐานเฉลี่ย 24 ชั่วโมงของกรมควบคุมมลพิษไทย (คพ.) อยู่ที่ 37.5 µg/m³ ส่วนเกณฑ์แนะนำขององค์การอนามัยโลก (WHO 2021 AQG) อยู่ที่ 15 µg/m³',
    technicalEn:
      'Mass concentration of particulate matter with aerodynamic diameter ≤ 2.5 µm and ≤ 10 µm (µg/m³). Thailand PCD 24-hour standard is 37.5 µg/m³, whereas the stricter WHO 2021 Air Quality Guideline (AQG) is 15 µg/m³.',
    reference: 'กรมควบคุมมลพิษ (คพ.) · WHO Global Air Quality Guidelines (2021)',
    keywords: ['pm2.5', 'pm10', 'ฝุ่น', 'ไมครอน', 'who', '37.5', '15', 'คพ'],
  },
  {
    id: 'aqi',
    category: 'environment',
    term: 'AQI (Air Quality Index)',
    termTh: 'ดัชนีคุณภาพอากาศประเทศไทย',
    unitOrCode: '0 – 200+',
    plainTh:
      'ตัวเลขคะแนนภาพรวมที่แปลงค่ามลพิษอากาศหลายชนิดให้เข้าใจง่ายด้วยสี 5 ระดับ ตั้งแต่สีฟ้า (อากาศดีมาก) ไปจนถึงสีแดง (มีผลกระทบต่อสุขภาพ)',
    plainEn:
      'A unified 5-tier color-coded index converting pollutant readings into a quick health scale from Very Good (blue) to Unhealthy (red).',
    technicalTh:
      'ดัชนีคุณภาพอากาศตามเกณฑ์ Air4Thai ของกรมควบคุมมลพิษ คำนวณจากค่าดัชนีย่อยสูงสุดของสารมลพิษ 6 ชนิด (PM2.5, PM10, O3, CO, NO2, SO2) โดยระดับ 101 ขึ้นไปหมายถึงค่าฝุ่น PM2.5 เกินมาตรฐานไทย (> 37.5 µg/m³ เฉลี่ย 24 ชม.)',
    technicalEn:
      'Thailand PCD Air4Thai composite index taking the maximum sub-index across 6 criteria pollutants (PM2.5, PM10, O3, CO, NO2, SO2). AQI ≥ 101 corresponds to PM2.5 exceeding Thailand’s 37.5 µg/m³ 24-hour threshold.',
    reference: 'Air4Thai · กรมควบคุมมลพิษ กระทรวงทรัพยากรธรรมชาติและสิ่งแวดล้อม',
    keywords: ['aqi', 'air4thai', 'ดัชนี', 'สีส้ม', 'สีแดง', '101', '112'],
  },
  {
    id: 'upwind-cone',
    category: 'environment',
    term: 'Upwind Cone',
    termTh: 'กรวยลมต้นทางและทิศทางลม (Bearing)',
    unitOrCode: '0°–360° · ±22.5°',
    plainTh:
      'รูปกรวยเส้นประบนแผนที่ที่ชี้ไปทาง "ทิศที่ลมพัดมา" เพื่อช่วยคาดคะเนว่าควันหรือกลิ่นที่ลอยเข้าบ้านน่าจะพัดมาจากฝั่งไหนของชุมชน',
    plainEn:
      'A dashed cone pointing into the incoming wind direction to help estimate which upwind direction smoke or odor is drifting from.',
    technicalTh:
      'ทิศทางลมทางอุตุนิยมวิทยา (Wind Bearing) ระบุเป็นองศาจากทิศเหนือตามเข็มนาฬิกา (0° = เหนือ, 90° = ตะวันออก, 180° = ใต้, 270° = ตะวันตก) โดยระบบวาดกรวยความกว้างครึ่งมุม ±22.5° (แบ่ง 8 ทิศหลัก) ควบคู่ความเร็วลม (กม./ชม.) และใช้วิเคราะห์ความถี่ทิศลมต้นทางย้อนหลัง 7–30 วัน (แนวคิด Smell Pittsburgh)',
    technicalEn:
      'Meteorological wind bearing specifies incoming direction clockwise from true north (0° N, 90° E, 180° S, 270° W). AIRTRACE projects a ±22.5° upwind sector cone (8 compass sectors) with wind speed (km/h) and aggregates 7–30 day recurrence patterns (inspired by Smell Pittsburgh).',
    reference: 'Open-Meteo Meteorological Bearing · Smell Pittsburgh (CMU CREATE Lab, 2020)',
    keywords: ['upwind', 'cone', 'กรวยลม', 'ทิศลม', 'bearing', 'smell pittsburgh', '8 ทิศ'],
  },
  {
    id: 'nasa-firms',
    category: 'environment',
    term: 'NASA FIRMS (Hotspot)',
    termTh: 'จุดความร้อนจากดาวเทียมตรวจจับไฟป่า',
    unitOrCode: 'VIIRS 375m / FRP (MW)',
    plainTh:
      'จุดสีส้มบนแผนที่ที่ดาวเทียมตรวจพบความร้อนสูงผิดปกติบนพื้นดิน เช่น การเผาในที่โล่งหรือไฟป่า ช่วยดูภาพรวมการเผารอบพื้นที่ในรอบ 24 ชั่วโมงที่ผ่านมา',
    plainEn:
      'Satellite-detected thermal anomalies showing active open burning or wildfires across Thailand within the past 24 hours.',
    technicalTh:
      'ข้อมูลจากเซ็นเซอร์ VIIRS (ความละเอียดพิกเซล ~375 ม.) และ MODIS (~1 กม.) พร้อมค่ากำลังการแผ่รังสีไฟ FRP (Fire Radiative Power หน่วยเมกะวัตต์: MW) ข้อจำกัดสำคัญคือตรวจจับได้เฉพาะรอบเวลาที่ดาวเทียมโคจรผ่าน, อาจถูกเมฆหนาบดบัง, และมักไม่จับการเผาขนาดเล็กหรือควันปล่องโรงงานที่มีความร้อนพื้นผิวต่ำ',
    technicalEn:
      'Active fire detections from VIIRS (~375m pixel) and MODIS (~1km) sensors with Fire Radiative Power (FRP, MW). Key limitations: depends on satellite overpass timing, can be obscured by thick cloud cover, and may miss small backyard fires or low-heat industrial stacks.',
    reference: 'NASA FIRMS (Fire Information for Resource Management System)',
    keywords: ['nasa', 'firms', 'hotspot', 'จุดความร้อน', 'ไฟป่า', 'viirs', 'modis', 'frp'],
  },
  {
    id: 'ringelmann-scale',
    category: 'evidence',
    term: 'Ringelmann Scale (0–5)',
    termTh: 'มาตราเทียบความทึบแสงควันด้วยสายตา',
    unitOrCode: '0% – 100% Opacity',
    plainTh:
      'ตารางเทียบความเข้มของควัน 6 ระดับ ตั้งแต่เบอร์ 0 (อากาศใส) ไปจนถึงเบอร์ 5 (ควันดำทึบ 100%) หากพบควันตั้งแต่เบอร์ 1 (20%) ขึ้นไปถือเป็นควันทึบที่ควรจดบันทึกซ้ำต่อเนื่อง',
    plainEn:
      'A 6-level visual smoke opacity chart from #0 (clear) to #5 (100% opaque black). Level #1 (≥20%) or above indicates dense visible smoke worth logging repeatedly.',
    technicalTh:
      'มาตราความทึบแสงควันอ้างอิงวิธีประเมินด้วยสายตา (Visual Opacity) ของ US EPA Visible Emissions (Method 9) แบ่งระดับตามสัดส่วนความทึบแสงทีละ 20% (#0 = 0%, #1 = 20%, #2 = 40%, #3 = 60%, #4 = 80%, #5 = 100%) ใช้เป็นหลักฐานคัดกรองเบื้องต้นก่อนเจ้าหน้าที่เข้าตรวจวัดจริงตามกฎหมาย',
    technicalEn:
      'Visual smoke opacity scale aligned with US EPA Visible Emissions (Method 9) in 20% increments (#0=0%, #1=20%, #2=40%, #3=60%, #4=80%, #5=100%). Serves as structured citizen screening evidence prior to official regulatory inspection.',
    reference: 'US EPA Method 9 · Visual Determination of the Opacity of Emissions',
    keywords: ['ringelmann', 'ควันดำ', 'ความทึบควัน', 'opacity', 'method 9', 'epa', 'เบอร์ 1'],
    hasRingelmannVisual: true,
  },
  {
    id: 'fidol',
    category: 'evidence',
    term: 'FIDOL Framework',
    termTh: 'กรอบประเมินผลกระทบด้านกลิ่น 5 มิติ',
    unitOrCode: 'F · I · D · O · L',
    plainTh:
      'หลักสากล 5 ข้อที่ใช้อธิบายว่ากลิ่นรบกวนหนักแค่ไหน ได้แก่ เกิดบ่อยแค่ไหน รุนแรงแค่ไหน นานแค่ไหน กลิ่นประเภทใด และพื้นที่ที่ได้รับผลกระทบมีกลุ่มเปราะบางหรือไม่',
    plainEn:
      'An internationally used 5-factor checklist describing odor nuisance: how often it occurs, how strong it is, how long it lasts, what kind of odor it is, and how sensitive the affected area is.',
    technicalTh:
      'ประกอบด้วย 5 ปัจจัย: Frequency (ความถี่การเกิดซ้ำ — คำนวณอัตโนมัติจากประวัติในเครื่อง), Intensity (ระดับความรุนแรง 1–5), Duration (ระยะเวลาสัมผัส <15 นาที ถึง >3 ชม.), Offensiveness (ประเภท/ลักษณะกลิ่นมลพิษ), และ Location / Receptor Sensitivity (บ้านพัก โรงเรียน สถานพยาบาล หรือบ้านที่มีกลุ่มเสี่ยง)',
    technicalEn:
      'Five standardized odor impact factors: Frequency (auto-computed from local Dexie logs), Intensity (1–5 scale), Duration (<15m to >3h), Offensiveness (pollution/odor category), and Location/Receptor sensitivity (residential, school, hospital, vulnerable home).',
    reference: 'International Odor Impact Assessment Standards (EPA / NZ MfE / DEFRA)',
    keywords: ['fidol', 'กลิ่น', 'frequency', 'intensity', 'duration', 'offensiveness', 'location', 'receptor'],
  },
  {
    id: 'donut-geomasking',
    category: 'privacy',
    term: 'Donut Geomasking',
    termTh: 'การเบลอพิกัดแบบสุ่มเลื่อนในวงแหวนโดนัท',
    unitOrCode: 'r_min – r_max (ม.)',
    plainTh:
      'วิธีซ่อนตำแหน่งบ้านผู้แจ้งโดยสุ่มขยับจุดศูนย์กลางวงกลมออกไปให้ห่างจากบ้านจริงเสมอ ทำให้จุดกึ่งกลางวงบนแผนที่ไม่ตรงกับบ้านเลขที่ผู้บันทึก แต่ยังเห็นบริเวณชุมชนที่เกิดปัญหาชัดเจน',
    plainEn:
      'A location-privacy method that shifts the circle center randomly inside a ring away from your actual home so the center never pinpoints your house while preserving neighborhood patterns.',
    technicalTh:
      'อ้างอิงอัลกอริทึม Hampton et al. (2010) สุ่มมุม θ ∈ [0, 2π) และระยะรัศมีแบบสม่ำเสมอตามพื้นที่วงแหวน r = √(r_min² + u·(r_max² − r_min²)) โดยใช้ช่วง 120–400 ม. สำหรับบันทึกบนแผนที่ (ค่าเริ่มต้น) และ 200–500 ม. สำหรับไฟล์รวมชุมชน .json พร้อมคำนวณจุดปลายทางบนทรงกลมโลก (Spherical Geodesic) ไม่บันทึกพิกัดจริงลงฐานข้อมูล',
    technicalEn:
      'Based on Hampton et al. (2010): draws random bearing θ ∈ [0, 2π) and area-uniform radius r = √(r_min² + u·(r_max² − r_min²)) using spherical geodesic displacement. Defaults to 120–400m on local maps and 200–500m on exported community packs; raw coordinates are never persisted.',
    reference: 'Hampton et al. (2010), Int. J. Health Geographics — Donut Method Geomasking',
    keywords: ['donut', 'geomasking', 'เบลอพิกัด', 'hampton', '120', '400', '200', '500', 'ความเป็นส่วนตัว'],
  },
  {
    id: 'exif-canvas-redraw',
    category: 'privacy',
    term: 'EXIF Metadata & Canvas Redraw',
    termTh: 'การล้างข้อมูลแฝงในภาพถ่ายผ่าน HTML5 Canvas',
    unitOrCode: 'EXIF 0%',
    plainTh:
      'รูปจากกล้องมือถือมักฝังพิกัด GPS และรุ่นเครื่องซ่อนไว้ในไฟล์ แอปจะวาดรูปนั้นขึ้นมาใหม่เป็นไฟล์สะอาดเพื่อล้างข้อมูลแฝงทั้งหมดออกก่อนบันทึกเก็บไว้',
    plainEn:
      'Phone photos often hide exact GPS coordinates and camera metadata inside the file. AIRTRACE redraws every photo onto a fresh canvas to strip hidden metadata before saving.',
    technicalTh:
      'การถอดรหัสพิกเซลแล้ววาดใหม่ลง HTML5 <canvas> พร้อมเข้ารหัส JPEG ใหม่ (Canvas Redraw) จะตัดส่วนหัว EXIF / XMP / IPTC (เช่น GPSLatitude, GPSLongitude, Make, Model) ออก 100% บนอุปกรณ์ผู้ใช้โดยตรง (Client-side) โดยไม่มีการอัปโหลดภาพต้นฉบับออกนอกเครื่อง',
    technicalEn:
      'Decoding pixels and re-encoding via HTML5 <canvas> (Canvas Redraw) drops 100% of EXIF, XMP, and IPTC header blocks (including GPS tags and device identifiers) strictly client-side without uploading originals.',
    reference: 'HTML5 Canvas 2D Specification · Privacy-by-Design Media Sanitization',
    keywords: ['exif', 'canvas', 'redraw', 'metadata', 'ล้างพิกัด', 'gps', 'ภาพถ่าย'],
  },
  {
    id: 'sha256-hash',
    category: 'evidence',
    term: 'SHA-256 Hash',
    termTh: 'รหัสลายนิ้วมือดิจิทัล 64 หลักสำหรับตรวจความแท้ของภาพ',
    unitOrCode: '256-bit · 64 Hex Chars',
    plainTh:
      'รหัสตัวอักษรและตัวเลข 64 ตัวที่สร้างขึ้นเฉพาะตัวสำหรับภาพหลักฐานแต่ละใบ หากภาพถูกตัดต่อหรือปรับแก้แม้แต่พิกเซลเดียว รหัสนี้จะเปลี่ยนไปทันที ทำให้เจ้าหน้าที่ตรวจพิสูจน์ย้อนหลังได้',
    plainEn:
      'A unique 64-character digital fingerprint calculated for each evidence photo. Even a 1-pixel edit completely changes the code, enabling independent tamper verification.',
    technicalTh:
      'ฟังก์ชันแฮชทางวิทยาการเข้ารหัส SHA-256 (FIPS 180-4) คำนวณผ่าน Web Crypto API (crypto.subtle.digest) จากไบต์ของไฟล์ภาพหลังล้าง EXIF และประทับลายน้ำแล้ว พิมพ์แสดงครบทั้ง 64 หลักในเอกสาร A4 PDF และรองรับการตรวจเทียบกลับในหน้า Verifier เพื่อสนับสนุนน้ำหนักความน่าเชื่อถือตาม ม.11 พ.ร.บ.ธุรกรรมทางอิเล็กทรอนิกส์',
    technicalEn:
      'Cryptographic hash function (FIPS 180-4) computed via Web Crypto API over the sanitized photo bytes. Printed in full 64-character hex in A4 reports and verifiable locally to support electronic evidence integrity.',
    reference: 'NIST FIPS 180-4 (SHA-256) · Web Crypto API',
    keywords: ['sha-256', 'sha256', 'hash', 'แฮช', 'ลายนิ้วมือ', '64', 'ตัดต่อ', 'verify'],
  },
  {
    id: 'epa-qapp',
    category: 'evidence',
    term: 'EPA QAPP',
    termTh: 'กรอบมาตรฐานประกันคุณภาพข้อมูลวิทยาศาสตร์พลเมือง',
    unitOrCode: 'Quality Assurance Project Plan',
    plainTh:
      'แนวทางสากลในการอธิบายอย่างโปร่งใสว่า "เก็บหลักฐานอย่างไร ตรวจความถูกต้องอย่างไร และมีข้อจำกัดอะไร" เพื่อให้เอกสารของประชาชนมีมาตรฐานและน่าเชื่อถือเวลาส่งให้หน่วยงานรัฐ',
    plainEn:
      'An internationally recognized framework documenting how citizen data is collected, verified, and bounded so officials can evaluate its reliability transparently.',
    technicalTh:
      'Quality Assurance Project Plan สำหรับ Citizen Science ของ US EPA มุ่งเน้นการระบุที่มาข้อมูล (Provenance), วิธีตรวจสอบความสมบูรณ์ (Data Integrity เช่น SHA-256), การเทียบเคียงสถานีอ้างอิงภาครัฐ (Air4Thai/Open-Meteo) และการเปิดเผยระเบียบวิธีอย่างชัดเจนในท้ายเอกสารร้องเรียน A4 PDF',
    technicalEn:
      'US EPA Citizen Science Quality Assurance Project Plan guidelines emphasizing transparent provenance, integrity checks (SHA-256), reference benchmarking (Air4Thai/Open-Meteo), and explicit methodology disclosure in reports.',
    reference: 'US EPA Handbook for Citizen Science Quality Assurance and Documentation',
    keywords: ['qapp', 'epa', 'qa', 'methodology', 'มาตรฐาน', 'วิทยาศาสตร์พลเมือง'],
  },
  {
    id: 'local-first-pwa',
    category: 'privacy',
    term: 'Local-First / PWA / IndexedDB (Dexie)',
    termTh: 'สถาปัตยกรรมเก็บข้อมูลในเครื่องและทำงานออฟไลน์',
    unitOrCode: 'Zero Central Server',
    plainTh:
      'แอปนี้เก็บข้อมูลและรูปภาพทั้งหมดไว้ในหน่วยความจำเครื่องของคุณเอง ไม่ต้องสมัครสมาชิก ไม่ส่งประวัติไปเก็บที่เซิร์ฟเวอร์กลาง และเปิดจดบันทึกตอนไม่มีอินเทอร์เน็ตได้',
    plainEn:
      'All records and photos live solely on your device with no accounts or central server, working even without internet access.',
    technicalTh:
      'Progressive Web App (PWA) ที่แคชโค้ดและฟอนต์ Sarabun ไว้ในเครื่องผ่าน Service Worker (Workbox) ใช้ IndexedDB ผ่านไลบรารี Dexie.js เป็นฐานข้อมูลหลักในอุปกรณ์ และคอมไพล์เป็น Android APK ผ่าน Capacitor 7 โดยเชื่อมต่อภายนอกเฉพาะการอ่านค่าฝุ่น/ลม/จุดความร้อนสาธารณะเท่านั้น',
    technicalEn:
      'Offline-capable Progressive Web App precaching assets and Sarabun fonts via Workbox Service Worker, storing structured records and blobs in browser IndexedDB (Dexie.js), and packaging to Android via Capacitor 7 with zero backend database.',
    reference: 'W3C IndexedDB API · Progressive Web Apps · Ink & Switch Local-First Software',
    keywords: ['local-first', 'pwa', 'indexeddb', 'dexie', 'offline', 'capacitor', 'ออฟไลน์', 'เซิร์ฟเวอร์'],
  },
] as const;
