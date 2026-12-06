import type { PollutionCategory } from '../../types/incident';

// ข้อมูลอาการจากฝุ่นควันและแนวทางดูแลตัวเองเบื้องต้น (รูปประกอบอยู่ใน public/images/symptoms/)

export type SymptomUrgency = 'mild' | 'moderate' | 'urgent';

export interface SymptomGuideItem {
  id: string;
  symptomKey?: string; // ตรงกับ DEFAULT_SYMPTOM_IDS เพื่อให้กดบันทึกอาการลงเหตุการณ์ได้ทันที
  titleTh: string;
  titleEn: string;
  shortDescTh: string;
  shortDescEn: string;
  urgency: SymptomUrgency;
  relatedPollution: PollutionCategory[];
  imageUrl: string;
  imageAltTh: string;
  imageAltEn: string;
  imageCredit?: string;
  immediateStepsTh: string[];
  immediateStepsEn: string[];
  avoidStepsTh: string[];
  avoidStepsEn: string[];
  warningSignsTh: string[];
  warningSignsEn: string[];
  recommendedGearTh: string[];
  recommendedGearEn: string[];
  call1669: boolean;
}

export const SYMPTOM_GUIDES: SymptomGuideItem[] = [
  {
    id: 'eye-burn',
    symptomKey: 'eye_burn',
    titleTh: 'แสบตา ตาแดง น้ำตาไหล',
    titleEn: 'Burning, Red, or Watery Eyes',
    shortDescTh: 'มักเกิดจากการสัมผัสควันเผาไหม้ ขี้เถ้า หรือฝุ่น PM2.5 ความเข้มข้นสูงกลางแจ้ง',
    shortDescEn: 'Commonly triggered by open burning smoke, ash, or high outdoor PM2.5.',
    urgency: 'mild',
    relatedPollution: ['burn', 'dust', 'pm25'],
    imageUrl: './images/symptoms/eye-burn.jpg',
    imageAltTh: 'ภาพประกอบการล้างตาด้วยน้ำเกลือสะอาดเมื่อแสบตาจากควันฝุ่น',
    imageAltEn: 'Rinsing eyes with sterile saline after smoke exposure',
    immediateStepsTh: [
      'รีบเข้าที่ร่มหรือในบ้านที่มีอากาศถ่ายเทสะอาด',
      'ล้างตาด้วยน้ำเกลือสะอาด (Normal Saline) หรือหยอดน้ำตาเทียม',
      'หลับตาพักสายตา 10–15 นาทีเพื่อลดการระคายเคือง',
    ],
    immediateStepsEn: [
      'Move indoors away from smoke and dust immediately.',
      'Rinse gently with sterile saline or use preservative-free artificial tears.',
      'Rest eyes closed for 10–15 minutes.',
    ],
    avoidStepsTh: [
      'ห้ามขยี้ตาเด็ดขาด เพราะเศษฝุ่นเล็กๆ จะขูดกระจกตาเป็นแผลได้',
      'เลี่ยงการใส่คอนแทคเลนส์ช่วงที่มีควันหนา',
    ],
    avoidStepsEn: [
      'Do not rub your eyes — fine grit can scratch the cornea.',
      'Avoid wearing contact lenses during heavy smoke.',
    ],
    warningSignsTh: [
      'ตามัว มองเห็นภาพซ้อน หรือปวดตาอย่างรุนแรง',
      'ตาแดงจัดและมีขี้ตาเขียว/เหลืองไม่ทุเลาใน 24 ชม.',
    ],
    warningSignsEn: [
      'Blurred vision, double vision, or sharp eye pain.',
      'Severe redness or discharge lasting over 24 hours.',
    ],
    recommendedGearTh: ['แว่นตากันลม/กันฝุ่นแบบมีขอบปิด', 'น้ำเกลือล้างตา / น้ำตาเทียม'],
    recommendedGearEn: ['Wrap-around protective glasses', 'Sterile saline / eye drops'],
    call1669: false,
  },
  {
    id: 'nose-throat',
    symptomKey: 'nose_throat',
    titleTh: 'แสบจมูก ระคายคอ มีเสมหะ',
    titleEn: 'Irritated Nose, Sore Throat, or Phlegm',
    shortDescTh: 'พบได้บ่อยจากควันโรงงาน กลิ่นเหม็นไหม้ และฝุ่นก่อสร้างที่สูดเข้าไปโดยตรง',
    shortDescEn: 'Frequently caused by factory smoke, chemical odor, and construction dust.',
    urgency: 'moderate',
    relatedPollution: ['factory', 'dust', 'odor', 'pm25'],
    imageUrl: './images/symptoms/nose-throat.jpg',
    imageAltTh: 'ภาพประกอบการใส่หน้ากาก N95 และการล้างจมูกด้วยน้ำเกลือ',
    imageAltEn: 'Wearing an N95 mask and saline nasal rinse',
    immediateStepsTh: [
      'จิบน้ำอุ่นบ่อยๆ และกลั้วคอด้วยน้ำสะอาดเพื่อชะล้างฝุ่นที่เกาะคอ',
      'ล้างจมูกด้วยน้ำเกลืออุ่นหากมีน้ำมูกหรือคัดจมูกมาก',
      'ปิดประตูหน้าต่างด้านที่ลมพัดควันเข้ามา',
    ],
    immediateStepsEn: [
      'Sip warm water and gargle with clean water to clear throat irritation.',
      'Rinse nasal passages with saline if congested.',
      'Close windows on the upwind side.',
    ],
    avoidStepsTh: [
      'เลี่ยงการออกกำลังกายกลางแจ้งหรือสูดหายใจแรงๆ ในพื้นที่ที่มีควัน',
      'ไม่ใช้หน้ากากผ้าธรรมดาแทน N95 เมื่อค่า PM2.5 สูง',
    ],
    avoidStepsEn: [
      'Avoid outdoor exercise while smoke or dust is present.',
      'Do not rely on plain cloth masks during high PM2.5.',
    ],
    warningSignsTh: [
      'เสียงแหบเฉียบพลัน กลืนน้ำลายลำบาก หรือมีเลือดปนในเสมหะ',
      'มีไข้สูงร่วมกับอาการไอรุนแรงต่อเนื่องหลายวัน',
    ],
    warningSignsEn: [
      'Sudden hoarseness, trouble swallowing, or blood in phlegm.',
      'High fever combined with worsening cough.',
    ],
    recommendedGearTh: ['หน้ากาก N95 ที่แนบกระชับใบหน้า', 'ชุดล้างจมูกน้ำเกลือ'],
    recommendedGearEn: ['Well-fitted N95 respirator', 'Saline nasal rinse kit'],
    call1669: false,
  },
  {
    id: 'cough-breath',
    symptomKey: 'cough_breath',
    titleTh: 'ไอหนัก แน่นหน้าอก หายใจลำบาก',
    titleEn: 'Severe Cough, Chest Tightness, or Trouble Breathing',
    shortDescTh: 'อาการเตือนสำคัญจากฝุ่นละเอียดหรือก๊าซพิษ ต้องรีบออกจากพื้นที่เสี่ยงทันที',
    shortDescEn: 'Critical warning sign from fine particulates or toxic fumes — leave the area immediately.',
    urgency: 'urgent',
    relatedPollution: ['factory', 'burn', 'pm25'],
    imageUrl: './images/symptoms/cough-breath.jpg',
    imageAltTh: 'ภาพประกอบการเข้าห้องปลอดฝุ่นและโทรสายด่วนการแพทย์ฉุกเฉิน 1669',
    imageAltEn: 'Moving to clean indoor air and calling emergency 1669',
    immediateStepsTh: [
      'หยุดกิจกรรมทันทีและย้ายเข้าห้องปิดที่มีเครื่องฟอกอากาศหรือเปิดแอร์โหมดหมุนเวียนอากาศภายใน',
      'นั่งตัวตรง ผ่อนลมหายใจช้าๆ หากร่างกายมียาพ่นหอบหืดประจำตัวให้ใช้ตามแพทย์สั่ง',
      'หากอาการไม่ทุเลาภายใน 10–15 นาที ให้รีบไปโรงพยาบาลหรือโทร 1669',
    ],
    immediateStepsEn: [
      'Stop activity immediately and move into a closed room with filtered/recirculated air.',
      'Sit upright, breathe slowly, and use prescribed rescue inhaler if you have asthma.',
      'If symptoms do not ease within 10–15 minutes, seek medical care or call 1669.',
    ],
    avoidStepsTh: [
      'ห้ามฝืนทนอยู่ในพื้นที่ที่มีควันหรือกลิ่นสารเคมีเด็ดขาด',
      'ห้ามขับรถคนเดียวหากเริ่มเวียนหัวหรือหายใจหอบ',
    ],
    avoidStepsEn: [
      'Never stay in smoke or chemical haze hoping it will pass.',
      'Do not drive yourself if feeling lightheaded or short of breath.',
    ],
    warningSignsTh: [
      'หายใจมีเสียงวี้ด พูดเป็นประโยคไม่จบ หรือริมฝีปากเริ่มคล้ำ',
      'เจ็บแน่นหน้าอกร้าวไปแขนหรือกราม ใจสั่นมาก',
    ],
    warningSignsEn: [
      'Wheezing, unable to speak full sentences, or bluish lips.',
      'Severe chest pain or rapid heart pounding.',
    ],
    recommendedGearTh: ['เครื่องฟอกอากาศแผ่นกรอง HEPA', 'ยาพ่นประจำตัว (สำหรับผู้มีโรคประจำตัว)', 'สายด่วนฉุกเฉิน 1669'],
    recommendedGearEn: ['HEPA air purifier', 'Prescribed rescue inhaler', 'Emergency hotline 1669'],
    call1669: true,
  },
  {
    id: 'dizzy-nausea',
    symptomKey: 'dizzy_nausea',
    titleTh: 'เวียนหัว ปวดหัว คลื่นไส้จากกลิ่นสารเคมี',
    titleEn: 'Dizziness, Headache, or Nausea from Fumes',
    shortDescTh: 'มักพบเวลาลมพัดกลิ่นโรงงาน กลิ่นขยะเน่า หรือควันเผาพลาสติกเข้ามาในบ้าน',
    shortDescEn: 'Often triggered by chemical plant fumes, landfill gases, or burning plastic.',
    urgency: 'urgent',
    relatedPollution: ['odor', 'factory', 'burn'],
    imageUrl: './images/symptoms/dizzy-nausea.jpg',
    imageAltTh: 'ภาพประกอบการย้ายไปพื้นที่เหนือลมที่อากาศถ่ายเทสะดวก',
    imageAltEn: 'Moving upwind to fresh air after chemical odor exposure',
    immediateStepsTh: [
      'ย้ายออกจากห้องหรือจุดที่ได้กลิ่นไปยังฝั่งเหนือลมที่มีอากาศสะอาดกว่า',
      'คลายเสื้อผ้าที่รัดแน่น นั่งพัก และจิบน้ำเปล่าสะอาด',
      'เปิดพัดลมดูดอากาศเฉพาะตอนที่กลิ่นด้านนอกจางลงแล้ว',
    ],
    immediateStepsEn: [
      'Leave the affected area and move upwind to cleaner air.',
      'Loosen tight clothing, sit down, and drink clean water.',
      'Ventilate indoors only after outdoor odor has cleared.',
    ],
    avoidStepsTh: [
      'ห้ามจุดธูป เทียน หรือสเปรย์ดับกลิ่นเพื่อกลบกลิ่นสารเคมี เพราะยิ่งเพิ่มฝุ่นและสารระเหยในห้อง',
    ],
    avoidStepsEn: [
      'Do not burn incense/candles or spray air fresheners to mask chemical smells — it worsens indoor air.',
    ],
    warningSignsTh: [
      'อาเจียนไม่หยุด หน้ามืดคล้ายจะเป็นลม สับสน หรือหมดสติ',
      'คนในบ้านหลายคนเกิดอาการเดียวกันพร้อมๆ กัน',
    ],
    warningSignsEn: [
      'Persistent vomiting, fainting, confusion, or loss of consciousness.',
      'Multiple household members experiencing the same symptoms at once.',
    ],
    recommendedGearTh: ['หน้ากากกรองกลิ่น/คาร์บอน (กรณีจำเป็นต้องผ่านพื้นที่)', 'น้ำสะอาด'],
    recommendedGearEn: ['Activated-carbon respirator mask', 'Clean drinking water'],
    call1669: true,
  },
  {
    id: 'skin-rash',
    symptomKey: 'skin_rash',
    titleTh: 'ผื่นคัน ผิวหนังระคายเคือง',
    titleEn: 'Itchy Rash or Skin Irritation',
    shortDescTh: 'เกิดจากละอองฝุ่น เขม่า หรือสารเคมีในอากาศมาเกาะผิวหนัง โดยเฉพาะเด็กและคนผิวแพ้ง่าย',
    shortDescEn: 'Triggered by soot, dust, or airborne irritants settling on sensitive skin.',
    urgency: 'mild',
    relatedPollution: ['dust', 'factory', 'burn'],
    imageUrl: './images/symptoms/skin-rash.jpg',
    imageAltTh: 'ภาพประกอบการอาบน้ำทำความสะอาดผิวหลังสัมผัสฝุ่นควัน',
    imageAltEn: 'Showering and changing clothes after dust exposure',
    immediateStepsTh: [
      'รีบอาบน้ำสระผมด้วยสบู่อ่อนๆ และเปลี่ยนเสื้อผ้าชุดใหม่ทันทีหลังกลับเข้าบ้าน',
      'ซับผิวเบาๆ แล้วทาโลชั่นเพิ่มความชุ่มชื้นสูตรไม่มีน้ำหอม',
      'ประคบเย็นบริเวณที่คันเพื่อลดอาการบวมแดง',
    ],
    immediateStepsEn: [
      'Shower with mild soap, wash hair, and change into clean clothes right away.',
      'Pat dry and apply fragrance-free moisturizer.',
      'Apply a cool compress to calm itchy areas.',
    ],
    avoidStepsTh: [
      'ห้ามเกาจนผิวถลอก และเลี่ยงการอาบน้ำร้อนจัดเพราะจะยิ่งทำให้ผิวแห้งคัน',
      'หลีกเลี่ยงการตากผ้ากลางแจ้งในวันที่เห็นเขม่าหรือควันลอยชัด',
    ],
    avoidStepsEn: [
      'Avoid scratching or very hot showers that dry out irritated skin.',
      'Avoid drying laundry outdoors during visible smoke or soot.',
    ],
    warningSignsTh: [
      'ผื่นลมพิษลามเร็วทั่วตัว ร่วมกับปากบวม ตาบวม หรือหายใจติดขัด (อาการแพ้รุนแรง)',
    ],
    warningSignsEn: [
      'Rapidly spreading hives with swollen lips/eyes or breathing trouble (anaphylaxis).',
    ],
    recommendedGearTh: ['เสื้อแขนยาวเมื่อออกนอกบ้าน', 'โลชั่นสูตรอ่อนโยนไม่มีน้ำหอม'],
    recommendedGearEn: ['Long-sleeved clothing outdoors', 'Fragrance-free gentle lotion'],
    call1669: false,
  },
  {
    id: 'vulnerable-groups',
    titleTh: 'การดูแลเด็กเล็ก ผู้สูงอายุ และหญิงตั้งครรภ์',
    titleEn: 'Protecting Children, Older Adults & Pregnant Women',
    shortDescTh: 'กลุ่มเสี่ยงที่รับผลกระทบจาก PM2.5 และควันได้เร็วกว่าคนทั่วไปแม้ค่าฝุ่นยังไม่สูงมาก',
    shortDescEn: 'High-risk groups affected faster by PM2.5 and smoke even at moderate levels.',
    urgency: 'moderate',
    relatedPollution: ['pm25', 'burn', 'factory', 'odor', 'dust'],
    imageUrl: './images/symptoms/vulnerable-groups.jpg',
    imageAltTh: 'ภาพประกอบการจัดห้องปลอดฝุ่นสำหรับเด็กและผู้สูงอายุในบ้าน',
    imageAltEn: 'Setting up a clean-air room at home for children and seniors',
    immediateStepsTh: [
      'จัดห้องนอน 1 ห้องเป็น "ห้องปลอดฝุ่น" ปิดรอยรั่วขอบประตูด้วยผ้าชุบน้ำหมาดๆ และเปิดเครื่องฟอกอากาศ',
      'สังเกตอาการผิดปกติอย่างใกล้ชิด เช่น เด็กหายใจแรง ซึมลง หรือผู้สูงอายุเหนื่อยง่ายกว่าปกติ',
      'เตรียมยาประจำตัว (โรคหัวใจ หอบหืด ความดัน) ให้พร้อมใช้งานเสมอ',
    ],
    immediateStepsEn: [
      'Designate one bedroom as a clean-air room with sealed door gaps and a HEPA purifier.',
      'Watch closely for rapid breathing in children or unusual fatigue in seniors.',
      'Keep regular heart/asthma medications stocked and ready.',
    ],
    avoidStepsTh: [
      'งดพาเด็กเล็กและผู้สูงอายุเดินเล่นนอกบ้านในช่วงที่ค่า PM2.5 เกิน 37.5 µg/m³',
      'หลีกเลี่ยงการเปิดพัดลมเป่าตรงจากหน้าต่างที่รับลมฝั่งมีควัน',
    ],
    avoidStepsEn: [
      'Skip outdoor walks for children and seniors whenever PM2.5 exceeds 37.5 µg/m³.',
      'Do not pull smoky outdoor air straight through window fans.',
    ],
    warningSignsTh: [
      'เด็กหายใจอกบุ๋ม ปากเขียว หรือผู้สูงอายุสับสน เจ็บหน้าอก เหนื่อยหอบเฉียบพลัน',
    ],
    warningSignsEn: [
      'Labored breathing in children, or sudden confusion/chest pain in older adults.',
    ],
    recommendedGearTh: ['หน้ากากขนาดสำหรับเด็กที่แนบหน้า', 'เครื่องฟอกอากาศ HEPA / พัดลมติดแผ่นกรอง DIY'],
    recommendedGearEn: ['Child-sized particulate mask', 'HEPA air purifier or clean-air fan'],
    call1669: true,
  },
];
