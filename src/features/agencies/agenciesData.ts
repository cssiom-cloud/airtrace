import type { PollutionCategory } from '../../types/incident';

export interface AgencyInfo {
  id: string;
  nameTh: string;
  nameEn: string;
  /** ตำแหน่งผู้รับหนังสือตามขนบงานสารบรรณไทยสำหรับหัวข้อ "เรียน" */
  recipientTitleTh: string;
  recipientTitleEn: string;
  logoUrl: string;
  hotline: string;
  url: string;
  channelLabelTh: string;
  channelLabelEn: string;
  descTh: string;
  descEn: string;
  prepareTh: string[];
  prepareEn: string[];
  responseTimeTh: string;
  responseTimeEn: string;
  bestFor: PollutionCategory[];
}

export const THAI_AGENCIES: AgencyInfo[] = [
  {
    id: 'pcd-1650',
    nameTh: 'กรมควบคุมมลพิษ (คพ.)',
    nameEn: 'Pollution Control Department (PCD)',
    recipientTitleTh: 'อธิบดีกรมควบคุมมลพิษ',
    recipientTitleEn: 'Director-General, Pollution Control Department (PCD)',
    logoUrl: './agency-logos/pcd-logo.png',
    hotline: '1650',
    url: 'https://www.pcd.go.th',
    channelLabelTh: 'สายด่วน 1650 / เว็บไซต์ คพ.',
    channelLabelEn: 'Hotline 1650 / PCD Website',
    descTh: 'เหมาะกับควันปล่องโรงงาน กลิ่นสารเคมี กลิ่นบ่อขยะ และปัญหามลพิษเรื้อรังที่เกิดซ้ำหลายวัน',
    descEn: 'Best for factory stack smoke, chemical/landfill odor, and recurring air pollution.',
    prepareTh: [
      'วัน-เวลาที่เกิดเหตุ และความถี่ที่เจอซ้ำ (เช่น 3 ครั้งใน 1 สัปดาห์)',
      'เอกสาร PDF หรือรูปหลักฐานที่บันทึกไว้ใน AIRTRACE',
      'ชื่อตำบล/อำเภอ และทิศทางลมช่วงที่เกิดกลิ่นหรือควัน',
    ],
    prepareEn: [
      'Date/time and recurrence pattern (e.g., 3 times this week)',
      'AIRTRACE PDF report or evidence photos',
      'Subdistrict/district and wind direction during the incident',
    ],
    responseTimeTh: 'มักประสานงานพื้นที่ภายใน 3–7 วันทำการ',
    responseTimeEn: 'Usually coordinates local inspection within 3–7 business days',
    bestFor: ['factory', 'odor', 'pm25'],
  },
  {
    id: 'damrongdhama-1567',
    nameTh: 'ศูนย์ดำรงธรรม (กระทรวงมหาดไทย)',
    nameEn: 'Damrongdhama Center (Ministry of Interior)',
    recipientTitleTh: 'ผู้ว่าราชการจังหวัด / ผู้อำนวยการศูนย์ดำรงธรรมจังหวัด',
    recipientTitleEn: 'Provincial Governor / Director of Provincial Damrongdhama Center',
    logoUrl: './agency-logos/damrongdhama-logo.png',
    hotline: '1567',
    url: 'https://www.damrongdhama.moi.go.th',
    channelLabelTh: 'สายด่วน 1567 ตลอด 24 ชม.',
    channelLabelEn: '24/7 Hotline 1567',
    descTh: 'เหมาะกับการเผาขยะ เผาเศษเกษตรซ้ำซาก ฝุ่นก่อสร้าง หรือกรณีแจ้งท้องถิ่นไปแล้วเรื่องยังเงียบ',
    descEn: 'Best for repeated burning, site dust, or escalating stalled local complaints.',
    prepareTh: [
      'สรุปเหตุการณ์ที่เกิดซ้ำจากหน้า Dashboard หรือ PDF',
      'แจ้งได้โดยขอสงวนชื่อผู้ร้องเรียนเพื่อความปลอดภัย',
      'จดเลขรับเรื่องไว้กรอกในแท็บ "ติดตามเรื่องที่แจ้งแล้ว"',
    ],
    prepareEn: [
      'Recurring pattern summary from Dashboard or PDF',
      'You may request reporter confidentiality',
      'Save the case number into the Case Tracker tab',
    ],
    responseTimeTh: 'ส่งต่อจังหวัด/อำเภอภายใน 1–3 วัน',
    responseTimeEn: 'Routes to provincial/district office within 1–3 days',
    bestFor: ['burn', 'dust', 'odor', 'factory'],
  },
  {
    id: 'traffy-fondue',
    nameTh: 'Traffy Fondue (แจ้งเหตุผ่าน LINE)',
    nameEn: 'Traffy Fondue (LINE Reporting)',
    recipientTitleTh: 'หัวหน้าหน่วยงานผู้รับผิดชอบพื้นที่ (ผ่านระบบ Traffy Fondue)',
    recipientTitleEn: 'Responsible Local Authority (via Traffy Fondue)',
    logoUrl: './agency-logos/traffy-fondue-logo.jpg',
    hotline: '',
    url: 'https://landing.traffy.in.th',
    channelLabelTh: 'LINE @traffyfondue',
    channelLabelEn: 'LINE @traffyfondue',
    descTh: 'ส่งรูปและพิกัดคร่าวๆ ผ่าน LINE ได้ทันที ระบบออกเลขติดตามให้และส่งตรงถึงเทศบาล/อบต./กทม.',
    descEn: 'Send photos and approximate location directly via LINE with automated municipal tracking.',
    prepareTh: [
      'ใช้ปุ่ม "สร้างรูปสรุปส่งเข้า LINE" หรือรูปที่ลบพิกัดบ้านแล้ว',
      'กดปักหมุดบริเวณถนน/ปากซอยแทนจุดบ้านตัวเอง',
      'คัดลอกเลขรหัสเรื่องจากบอทมาเก็บไว้ติดตามต่อ',
    ],
    prepareEn: [
      'Use the LINE summary image or GPS-stripped evidence photo',
      'Pin the nearby road/alley rather than your exact doorstep',
      'Copy the bot reference ID into Case Tracker',
    ],
    responseTimeTh: 'ตอบรับอัตโนมัติทันที และแจ้งความคืบหน้าผ่าน LINE',
    responseTimeEn: 'Instant auto-acknowledgment with LINE status updates',
    bestFor: ['burn', 'dust', 'odor', 'pm25'],
  },
  {
    id: 'diw-1564',
    nameTh: 'กรมโรงงานอุตสาหกรรม',
    nameEn: 'Department of Industrial Works (DIW)',
    recipientTitleTh: 'อธิบดีกรมโรงงานอุตสาหกรรม',
    recipientTitleEn: 'Director-General, Department of Industrial Works (DIW)',
    logoUrl: './agency-logos/diw-logo.png',
    hotline: '1564',
    url: 'https://www.diw.go.th',
    channelLabelTh: 'สายด่วน 1564',
    channelLabelEn: 'Hotline 1564',
    descTh: 'เจาะจงเรื่องปล่องควันโรงงาน ก๊าซพิษ กลิ่นโรงงานคัดแยก/รีไซเคิล และฝุ่นอุตสาหกรรม',
    descEn: 'Handles factory stacks, industrial gas emissions, and recycling/sorting plants.',
    prepareTh: [
      'สีของควัน/เขม่า และเวลาที่มักปล่อยควัน (เช่น ช่วงค่ำหรือดึก)',
      'อาการที่คนในชุมชนพบ เช่น แสบตา แสบจมูก เวียนหัว',
      'ภาพถ่ายปล่องควันหรือทิศที่ลมพัดเข้ามาจากแผนที่',
    ],
    prepareEn: [
      'Smoke color/soot and typical discharge hours',
      'Community health symptoms noticed',
      'Stack photos and upwind direction from the map',
    ],
    responseTimeTh: 'ส่งสำนักงานอุตสาหกรรมจังหวัดเข้าตรวจ 3–7 วัน',
    responseTimeEn: 'Provincial industrial office inspection in 3–7 days',
    bestFor: ['factory', 'odor'],
  },
  {
    id: 'reo-env',
    nameTh: 'สำนักงานสิ่งแวดล้อมและควบคุมมลพิษ (สคพ.)',
    nameEn: 'Regional Environment & Pollution Control Office (EPO)',
    recipientTitleTh: 'ผู้อำนวยการสำนักงานสิ่งแวดล้อมและควบคุมมลพิษ',
    recipientTitleEn: 'Director, Regional Environment and Pollution Control Office',
    logoUrl: './agency-logos/pcd-logo.png',
    hotline: '1650',
    url: 'https://www.pcd.go.th',
    channelLabelTh: 'สำนักงานสิ่งแวดล้อมฯ ภาค / สายด่วน 1650',
    channelLabelEn: 'Regional EPO / Hotline 1650',
    descTh: 'หน่วยงานตรวจวัดคุณภาพอากาศและตรวจสอบแหล่งกำเนิดมลพิษระดับภูมิภาคในพื้นที่จังหวัด',
    descEn: 'Regional environmental monitoring and pollution source inspection authority.',
    prepareTh: [
      'หนังสือร้องเรียนพร้อมเอกสารแนบท้ายหลักฐานและทิศทางลมต้นทาง',
      'ระบุช่วงเวลาที่เกิดเหตุซ้ำเพื่อให้เจ้าหน้าที่เข้าตรวจวัดตรงเวลา',
    ],
    prepareEn: [
      'Complaint letter with attached evidence dossier and upwind direction',
      'Specify peak recurrence hours for targeted field inspection',
    ],
    responseTimeTh: 'ประสานงานตรวจวัดและเก็บตัวอย่างในพื้นที่ 3–7 วันทำการ',
    responseTimeEn: 'Coordinates regional air sampling within 3–7 business days',
    bestFor: ['factory', 'odor', 'pm25', 'burn'],
  },
  {
    id: 'local-admin',
    nameTh: 'อบต. / เทศบาลในพื้นที่ (หรือ กทม. 1555)',
    nameEn: 'Local Municipality / SAO (BKK: 1555)',
    recipientTitleTh: 'นายกเทศมนตรี / นายกองค์การบริหารส่วนตำบล',
    recipientTitleEn: 'Mayor / Chief Executive of Subdistrict Administrative Organization',
    logoUrl: './agency-logos/dla-logo.png',
    hotline: '1555',
    url: 'https://www.dla.go.th',
    channelLabelTh: 'กองสาธารณสุขฯ ท้องถิ่น / กทม. 1555',
    channelLabelEn: 'Local Public Health Division / BKK 1555',
    descTh: 'มีอำนาจสั่งระงับเหตุรำคาญตาม พ.ร.บ.การสาธารณสุข ได้ไวที่สุด เช่น เผาขยะ ฝุ่นรถบรรทุก ไซต์ก่อสร้าง',
    descEn: 'Fastest legal authority under the Public Health Act for local burning and dust nuisances.',
    prepareTh: [
      'รายละเอียดลักษณะความเดือดร้อนรำคาญและระยะเวลาที่เกิดเหตุ',
      'หากมีหลายบ้านได้รับผลกระทบ ให้รวบรวมเอกสาร PDF แนบพร้อมกัน',
    ],
    prepareEn: [
      'Description of nuisance and duration',
      'Attach combined PDF evidence if multiple neighbors are affected',
    ],
    responseTimeTh: 'ลงพื้นที่ตรวจสอบได้ภายใน 1–3 วันทำการ',
    responseTimeEn: 'Can inspect on-site within 1–3 business days',
    bestFor: ['burn', 'dust', 'odor'],
  },
  {
    id: 'forest-fire-1362',
    nameTh: 'สายด่วนไฟป่าและการเผาในที่โล่ง (กรมอุทยานฯ)',
    nameEn: 'Wildfire & Open Burning Hotline (DNP)',
    recipientTitleTh: 'อธิบดีกรมอุทยานแห่งชาติ สัตว์ป่า และพันธุ์พืช',
    recipientTitleEn: 'Director-General, Department of National Parks, Wildlife and Plant Conservation',
    logoUrl: './agency-logos/dnp-forest-badge.jpg',
    hotline: '1362',
    url: 'https://portal.dnp.go.th',
    channelLabelTh: 'สายด่วน 1362 ตลอด 24 ชม.',
    channelLabelEn: '24/7 Hotline 1362',
    descTh: 'สำหรับไฟไหม้ป่า ไฟลามทุ่ง หรือการเผาพื้นที่เกษตรขนาดใหญ่ที่ทำให้หมอกควันปกคลุมวงกว้าง',
    descEn: 'For wildfires, field fires, or large-scale agricultural open burning causing widespread haze.',
    prepareTh: [
      'จุดสังเกตแนวไฟหรือทิศทางกลุ่มควันใหญ่',
      'แจ้งทันทีขณะเกิดเหตุเพื่อให้ชุดดับไฟเข้าควบคุมได้ทัน',
    ],
    prepareEn: [
      'Visible smoke plume direction and nearby landmark',
      'Report immediately while fire is active',
    ],
    responseTimeTh: 'ประสานชุดดับไฟป่าในพื้นที่ทันที',
    responseTimeEn: 'Immediate dispatch coordination with local fire units',
    bestFor: ['burn', 'pm25'],
  },
];
