export type LegalCategoryId = 'rights' | 'pollution' | 'digital' | 'caution';

export interface LegalReferenceItem {
  id: string;
  category: LegalCategoryId;
  lawTitleTh: string;
  lawTitleEn: string;
  sectionLabelTh: string;
  sectionLabelEn: string;
  summaryTh: string;
  summaryEn: string;
  airtracePracticeTh: string;
  airtracePracticeEn: string;
  isCaution?: boolean;
}

export const LEGAL_DISCLAIMER_TH =
  'ข้อมูลนี้สรุปเพื่อความรู้เบื้องต้นสำหรับประชาชน ไม่ถือเป็นคำปรึกษาทางกฎหมาย หากมีข้อพิพาทหรือคดีความควรปรึกษาทนายความหรือหน่วยงานรัฐที่เกี่ยวข้อง';

export const LEGAL_DISCLAIMER_EN =
  'This summary is provided for general public awareness only and does not constitute legal advice. For disputes or formal legal proceedings, consult a qualified lawyer or the relevant authority.';

export const LEGAL_CATEGORIES: readonly {
  id: LegalCategoryId;
  labelTh: string;
  labelEn: string;
}[] = [
  { id: 'rights', labelTh: 'สิทธิในการร้องเรียนและสิ่งแวดล้อม', labelEn: 'Citizen & Environmental Rights' },
  { id: 'pollution', labelTh: 'ควบคุมมลพิษและเหตุรำคาญ', labelEn: 'Pollution & Nuisance Control' },
  { id: 'digital', labelTh: 'หลักฐานดิจิทัลและความเป็นส่วนตัว', labelEn: 'Digital Evidence & Privacy' },
  { id: 'caution', labelTh: 'ข้อควรระวังทางกฎหมายของผู้แจ้ง', labelEn: 'Legal Cautions for Reporters' },
] as const;

export const LEGAL_REFERENCES: readonly LegalReferenceItem[] = [
  // 1. สิทธิในการร้องเรียนและสิ่งแวดล้อม
  {
    id: 'constitution-2560-s41',
    category: 'rights',
    lawTitleTh: 'รัฐธรรมนูญแห่งราชอาณาจักรไทย พ.ศ. 2560',
    lawTitleEn: 'Constitution of the Kingdom of Thailand (B.E. 2560 / 2017)',
    sectionLabelTh: 'มาตรา 41',
    sectionLabelEn: 'Section 41',
    summaryTh:
      'รับรองสิทธิของบุคคลและชุมชนในการได้รับทราบและเข้าถึงข้อมูลหรือข่าวสารสาธารณะในครอบครองของหน่วยงานของรัฐ รวมถึงสิทธิเสนอเรื่องราวร้องทุกข์ต่อหน่วยงานของรัฐและได้รับแจ้งผลการพิจารณาโดยรวดเร็ว',
    summaryEn:
      'Guarantees individual and community rights to access public information held by state agencies, submit petitions/complaints, and receive timely outcomes.',
    airtracePracticeTh:
      'AIRTRACE ช่วยรวบรวมข้อเท็จจริงและสร้างหนังสือนำส่งคำร้องเรียนพร้อมตัวติดตามเลขรับเรื่อง (เตือนเมื่อเงียบเกิน 7 วัน) เพื่อใช้สิทธิตามมาตรา 41 อย่างเป็นระบบ',
    airtracePracticeEn:
      'AIRTRACE organizes chronological citizen petitions and tracks case reference numbers (alerting after 7 days with no response).',
  },
  {
    id: 'env-act-2535-s6',
    category: 'rights',
    lawTitleTh: 'พ.ร.บ. ส่งเสริมและรักษาคุณภาพสิ่งแวดล้อมแห่งชาติ พ.ศ. 2535',
    lawTitleEn: 'Enhancement and Conservation of National Environmental Quality Act B.E. 2535 (1992)',
    sectionLabelTh: 'มาตรา 6',
    sectionLabelEn: 'Section 6',
    summaryTh:
      'บัญญัติสิทธิและหน้าที่ของบุคคลในการมีส่วนร่วมส่งเสริมและรักษาคุณภาพสิ่งแวดล้อม เช่น สิทธิรับทราบข้อมูลข่าวสารด้านสิ่งแวดล้อม สิทธิร้องเรียนกล่าวโทษผู้กระทำผิด และหน้าที่ให้ความร่วมมือช่วยเหลือเจ้าพนักงาน',
    summaryEn:
      'Establishes citizen rights and duties to participate in environmental protection, access environmental information, report violations, and assist officials.',
    airtracePracticeTh:
      'การบันทึกเหตุการณ์พร้อมค่าฝุ่น Air4Thai และทิศลมต้นทางช่วยให้ประชาชนส่งข้อมูลเชิงประจักษ์ที่เจ้าพนักงานนำไปวางแผนตรวจสอบแหล่งกำเนิดได้ตรงจุด',
    airtracePracticeEn:
      'Structured citizen logs paired with Air4Thai and upwind wind data give officers actionable empirical context for field inspection.',
  },

  // 2. กฎหมายควบคุมมลพิษและเหตุรำคาญ
  {
    id: 'public-health-2535-s25-28',
    category: 'pollution',
    lawTitleTh: 'พ.ร.บ. การสาธารณสุข พ.ศ. 2535 (และฉบับที่ 3 พ.ศ. 2560)',
    lawTitleEn: 'Public Health Act B.E. 2535 (and Amendment No. 3 B.E. 2560)',
    sectionLabelTh: 'หมวด 5 มาตรา 25–28',
    sectionLabelEn: 'Chapter 5, Sections 25–28',
    summaryTh:
      'กำหนดให้การกระทำใดๆ ที่ก่อให้เกิดกลิ่น แสง รังสี เสียง ความร้อน สิ่งมีพิษ ความสั่นสะเทือน ฝุ่น ละออง เขม่า เถ้า จนอาจเป็นอันตรายต่อสุขภาพหรือก่อความเดือดร้อนรำคาญแก่ผู้อยู่อาศัยใกล้เคียงเป็น "เหตุรำคาญ" โดยให้อำนาจเจ้าพนักงานท้องถิ่น (อบต./เทศบาล/กทม.) ออกคำสั่งระงับหรือแก้ไขได้',
    summaryEn:
      'Defines odor, dust, soot, ash, smoke, and toxic emissions causing health hazards or nuisance to nearby residents, empowering local municipalities/SAOs to issue abatement orders.',
    airtracePracticeTh:
      'การบันทึกความถี่ ระดับความรุนแรง ระยะเวลา และอาการสุขภาพ (FIDOL) ช่วยแสดงหลักฐานความเดือดร้อนรำคาญต่อเนื่องให้เจ้าพนักงานท้องถิ่นสั่งระงับเหตุได้รวดเร็วขึ้น',
    airtracePracticeEn:
      'Recording recurrence, severity, duration, and health symptoms (FIDOL) substantiates ongoing nuisance for local authority abatement.',
  },
  {
    id: 'factory-act-2535-s37-39',
    category: 'pollution',
    lawTitleTh: 'พ.ร.บ. โรงงาน พ.ศ. 2535',
    lawTitleEn: 'Factory Act B.E. 2535 (1992)',
    sectionLabelTh: 'มาตรา 37 และ 39',
    sectionLabelEn: 'Sections 37 & 39',
    summaryTh:
      'ให้อำนาจพนักงานเจ้าหน้าที่สั่งให้ผู้ประกอบกิจการโรงงานระงับการกระทำที่ฝ่าฝืน แก้ไขปรับปรุงระบบกำจัดมลพิษ หรือในกรณีที่ก่อให้เกิดอันตรายหรือความเดือดร้อนรำคาญอย่างร้ายแรง ปลัดกระทรวงหรือผู้ได้รับมอบหมายมีอำนาจสั่งหยุดประกอบกิจการทั้งหมดหรือบางส่วนได้',
    summaryEn:
      'Empowers officials to order factories to rectify pollution violations or suspend operations partially/wholly when causing severe harm or public nuisance.',
    airtracePracticeTh:
      'เมื่อผู้ใช้เลือกหมวด "ควันจากโรงงาน" ระบบจะเปิดตารางเทียบความทึบควัน Ringelmann 0–5 และชี้ทิศลมต้นทาง พร้อมเลือกจ่าหน้าหนังสือถึง "อธิบดีกรมโรงงานอุตสาหกรรม" ได้โดยตรง',
    airtracePracticeEn:
      'Selecting "Factory Smoke" enables Ringelmann 0–5 opacity logging, upwind analysis, and direct addressing to the Director-General of DIW.',
  },

  // 3. พยานหลักฐานดิจิทัลและความเป็นส่วนตัว
  {
    id: 'eta-2544-s11',
    category: 'digital',
    lawTitleTh: 'พ.ร.บ. ว่าด้วยธุรกรรมทางอิเล็กทรอนิกส์ พ.ศ. 2544',
    lawTitleEn: 'Electronic Transactions Act B.E. 2544 (2001)',
    sectionLabelTh: 'มาตรา 11',
    sectionLabelEn: 'Section 11',
    summaryTh:
      'ห้ามปฏิเสธการรับฟังข้อมูลอิเล็กทรอนิกส์เป็นพยานหลักฐานเพียงเพราะอยู่ในรูปข้อมูลอิเล็กทรอนิกส์ โดยการชั่งน้ำหนักความน่าเชื่อถือให้คำนึงถึงความน่าเชื่อถือของวิธีการสร้าง เก็บรักษา หรือสื่อสารข้อมูล และลักษณะของวิธีการรักษาความครบถ้วนของข้อความไม่ให้เปลี่ยนแปลง',
    summaryEn:
      'Prohibits denying admissibility of electronic data solely for being electronic; evidential weight depends on reliability of generation, storage, and integrity preservation.',
    airtracePracticeTh:
      'AIRTRACE คำนวณรหัสแฮช SHA-256 ครบ 64 หลักทันทีหลังล้าง EXIF และแนบเครื่องมือตรวจสอบความแท้ของภาพ (Verifier) พร้อมบล็อก QA Methodology เพื่อเสริมความโปร่งใสในการรักษาความครบถ้วนของไฟล์',
    airtracePracticeEn:
      'AIRTRACE computes full 64-character SHA-256 digests immediately upon capture and provides an offline verifier plus QAPP methodology block.',
  },
  {
    id: 'pdpa-2562-s4',
    category: 'digital',
    lawTitleTh: 'พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA)',
    lawTitleEn: 'Personal Data Protection Act B.E. 2562 (2019 / PDPA)',
    sectionLabelTh: 'มาตรา 4',
    sectionLabelEn: 'Section 4',
    summaryTh:
      'กำหนดข้อยกเว้นไม่ใช้บังคับแก่การเก็บรวบรวม ใช้ หรือเปิดเผยข้อมูลส่วนบุคคลที่ทำเพื่อประโยชน์ส่วนตนหรือเพื่อกิจกรรมในครอบครัวของบุคคลนั้นเท่านั้น อย่างไรก็ตามหากมีการนำภาพไปเผยแพร่ต่อสาธารณะหรือบุคคลภายนอก ควรหลีกเลี่ยงการถ่ายติดข้อมูลที่ระบุตัวบุคคลอื่นโดยไม่ได้รับความยินยอม',
    summaryEn:
      'Exempts personal or household-only data handling, while advising caution not to capture or publish identifiable third-party personal data (faces, license plates) without lawful basis.',
    airtracePracticeTh:
      'แอปทำงานแบบ Local-First บนเครื่องผู้ใช้ ไม่มีเซิร์ฟเวอร์เก็บข้อมูลบุคคลอื่น, ล้าง EXIF อัตโนมัติ, ใช้ Donut Geomasking ซ่อนบ้านผู้แจ้ง และเตือนก่อนถ่ายไม่ให้ติดใบหน้าหรือป้ายทะเบียนรถ',
    airtracePracticeEn:
      'Strictly Local-First with zero central database, automatic EXIF stripping, Donut Geomasking, and photo reminders against capturing faces or license plates.',
  },

  // 4. ข้อควรระวังทางกฎหมายของผู้แจ้ง
  {
    id: 'criminal-code-s326-329',
    category: 'caution',
    lawTitleTh: 'ประมวลกฎหมายอาญา',
    lawTitleEn: 'Thai Criminal Code',
    sectionLabelTh: 'มาตรา 326 และ 329',
    sectionLabelEn: 'Sections 326 & 329',
    summaryTh:
      'มาตรา 326 กำหนดความผิดฐานหมิ่นประมาทเมื่อใส่ความผู้อื่นต่อบุคคลที่สามจนน่าจะเสียชื่อเสียง ขณะที่มาตรา 329 ให้ข้อยกเว้นความผิดหากเป็นการแสดงความคิดเห็นหรือข้อความโดยสุจริต เพื่อความชอบธรรม ป้องกันตน หรือป้องกันส่วนได้เสียเกี่ยวกับตนตามคลองธรรม',
    summaryEn:
      'Section 326 penalizes defamation before third parties, while Section 329 provides good-faith protection for fair statements made legitimately to defend one’s lawful interests.',
    airtracePracticeTh:
      'ควรบันทึกเฉพาะข้อเท็จจริงที่สังเกตเห็น (วันเวลา สีควัน ทิศลม อาการ ค่าฝุ่นอ้างอิง) โดยหลีกเลี่ยงการกล่าวหาเจาะจงชื่อบุคคลหรือโรงงานโดยไม่มีหลักฐานยืนยัน และใช้ส่งตรงให้หน่วยงานรัฐผู้มีอำนาจแทนการโพสต์ประจาน',
    airtracePracticeEn:
      'Record objective observations (time, smoke density, wind direction, symptoms, station PM2.5) without unverified accusations, and submit directly to competent authorities.',
    isCaution: true,
  },
  {
    id: 'criminal-code-s137-172',
    category: 'caution',
    lawTitleTh: 'ประมวลกฎหมายอาญา',
    lawTitleEn: 'Thai Criminal Code',
    sectionLabelTh: 'มาตรา 137 และ 172',
    sectionLabelEn: 'Sections 137 & 172',
    summaryTh:
      'มาตรา 137 ห้ามแจ้งข้อความอันเป็นเท็จแก่เจ้าพนักงานซึ่งอาจทำให้ผู้อื่นหรือประชาชนเสียหาย และมาตรา 172 ห้ามแจ้งข้อความอันเป็นเท็จเกี่ยวกับความผิดอาญาแก่พนักงานสอบสวนหรือเจ้าพนักงานผู้มีอำนาจสืบสวนคดีอาญา',
    summaryEn:
      'Section 137 prohibits giving false statements to officials causing harm, and Section 172 penalizes false reports of criminal offenses to investigators.',
    airtracePracticeTh:
      'ระบบแยกรายการจำลอง (Demo Mode) ออกจากเอกสาร PDF จริงโดยอัตโนมัติ และบังคับกดยืนยันการบันทึกข้อเท็จจริงโดยสุจริตในหน้า Legal Consent ก่อนเริ่มใช้งาน',
    airtracePracticeEn:
      'AIRTRACE strictly excludes Demo Mode items from PDFs and requires good-faith factual reporting acknowledgement in the Pre-Entry Legal Consent Gate.',
    isCaution: true,
  },
  {
    id: 'garuda-act-2534-s13',
    category: 'caution',
    lawTitleTh: 'พ.ร.บ. เครื่องหมายครุฑพ่าห์ พ.ศ. 2534',
    lawTitleEn: 'Garuda Emblem Act B.E. 2534 (1991)',
    sectionLabelTh: 'มาตรา 13',
    sectionLabelEn: 'Section 13',
    summaryTh:
      'ห้ามผู้ใดทำหรือใช้เครื่องหมายครุฑพ่าห์โดยไม่มีสิทธิหรือไม่ได้รับอนุญาต ซึ่งมีโทษทางอาญา เอกสารร้องเรียนที่จัดทำโดยประชาชนจึงต้องไม่มีตราครุฑและไม่แอบอ้างเลขหนังสือราชการ',
    summaryEn:
      'Prohibits unauthorized use or reproduction of the Royal Garuda emblem under criminal penalty; citizen petitions must never include the Garuda or official government serial headers.',
    airtracePracticeTh:
      'เอกสาร A4 PDF ของ AIRTRACE ออกแบบตามขนบหนังสือร้องเรียนภาคประชาชนอย่างถูกต้อง ไม่มีตราครุฑ ไม่มีคำว่า "OFFICIAL" และไม่มีเลขหนังสือราชการ (ใช้เฉพาะรหัสอ้างอิงระบบ AT-...)',
    airtracePracticeEn:
      'AIRTRACE A4 PDFs strictly omit the Garuda emblem, "OFFICIAL" headers, and government serial numbers, using only citizen system reference IDs (AT-...).',
    isCaution: true,
  },
] as const;
