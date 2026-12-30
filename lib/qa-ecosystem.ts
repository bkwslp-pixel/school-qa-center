// lib/qa-ecosystem.ts
// ระบบนิเวศการประกันคุณภาพการศึกษาครบวงจร (IQA & EQA Ecosystem)
// อ้างอิง:
//   1. กฎกระทรวงการประกันคุณภาพการศึกษา พ.ศ. ๒๕๖๑ (ออกตาม พ.ร.บ. การศึกษาแห่งชาติ พ.ศ. ๒๕๔๒)
//   2. มาตรฐานการศึกษาของชาติ พ.ศ. ๒๕๖๑ (Desired Outcomes of Education: DOE 3 ด้าน)
//   3. ประกาศกระทรวงศึกษาธิการ เรื่อง มาตรฐานการศึกษา ระดับปฐมวัย และ ระดับการศึกษาขั้นพื้นฐาน พ.ศ. ๒๕๖๑
//   4. มาตรฐานการศึกษาขององค์กรปกครองส่วนท้องถิ่น (กรมส่งเสริมการปกครองท้องถิ่น)
//   5. กรอบแนวทางการประเมินคุณภาพภายนอก สมศ. (พ.ศ. ๒๕๖๗ - ๒๕๗๑)
//   6. นโยบายการศึกษาชาติ ("เรียนดี มีความสุข" & ลดภาระครูและนักเรียน ด้วยระบบ One-Data / Single Entry)

export interface StatutoryStepDef {
  stepNumber: number;
  id: string;
  clauseRef: string; // อ้างอิงข้อกฎหมายในกฎกระทรวง พ.ศ. 2561
  pdcaPhase: "P" | "D" | "C" | "A";
  title: string;
  description: string;
  deliverable: string;
  linkedMenu: string;
}

export interface StatutoryStepProgress {
  stepId: string;
  status: "not_started" | "in_progress" | "completed";
  docRef: string; // เช่น เลขที่ประกาศ / เลขที่หนังสือส่งต้นสังกัด
  completedDate: string;
  note: string;
}

export interface SchoolStandardTarget {
  level: "early" | "basic";
  standardNumber: 1 | 2 | 3;
  standardTitle: string;
  targetLevel: 1 | 2 | 3 | 4 | 5; // ค่าเป้าหมายระดับคุณภาพ (1-5)
  targetPercent: number; // ค่าเป้าหมายร้อยละของผู้เรียน/ตัวชี้วัดที่บรรลุเกณฑ์ (เช่น 80%)
  rationale: string;
}

export interface QAProjectPDCA {
  id: string;
  academicYear: string;
  title: string;
  department: string;
  standardRef: "มาตรฐานที่ ๑" | "มาตรฐานที่ ๒" | "มาตรฐานที่ ๓";
  policyTag: string;
  pdcaStage: "Plan" | "Do" | "Check" | "Act";
  budgetAmount: number;
  kpiTarget: string;
  outcomeSummary: string;
  internalSupervisionDone: boolean;
}

export interface PolicyAndAchievementMetrics {
  academicYear: string;
  // ผลสัมฤทธิ์ระดับชาติและพัฒนาการปฐมวัย
  dspmPassPercent: number; // ร้อยละเด็กปฐมวัยมีพัฒนาการสมวัยครบ 4 ด้าน
  rtAvgScore: number; // คะแนนเฉลี่ย RT ป.1 (การอ่านรู้เรื่องและอ่านออกเสียง)
  ntAvgScore: number; // คะแนนเฉลี่ย NT ป.3 (คณิตศาสตร์ + ภาษาไทย)
  onetP6AvgScore: number; // คะแนนเฉลี่ย O-NET ป.6
  onetM3AvgScore: number; // คะแนนเฉลี่ย O-NET ม.3
  // ตัวชี้วัดตามนโยบายการศึกษา ("เรียนดี มีความสุข" & มาตรฐานชาติ DOE)
  activeLearningTeacherPercent: number; // ร้อยละครูที่จัดการเรียนรู้แบบ Active Learning
  plcHoursPerYear: number; // ชั่วโมงกิจกรรมชุมชนแห่งการเรียนรู้ทางวิชาชีพ (PLC) เฉลี่ย
  schoolSafetyScorePercent: number; // ดัชนีความปลอดภัยและสวัสดิการในสถานศึกษา (%)
  studentCareCoveragePercent: number; // ร้อยละผู้เรียนที่ได้รับการคัดกรองดูแลช่วยเหลือรายบุคคล/เยี่ยมบ้าน
  paperworkReductionNote: string; // แนวทางลดภาระงานเอกสารครู (One-Data Single Entry)
  localIdentityHighlight: string; // อัตลักษณ์สถานศึกษาและบูรณาการภูมิปัญญาท้องถิ่น (ทต.บ้านกลาง จ.ลำพูน)
  // ข้อมูลธรรมาภิบาลและการนำส่งตามกฎกระทรวงฯ ข้อ 3 วรรคสอง และข้อ 4
  boardApprovalDate: string; // วันที่คณะกรรมการสถานศึกษาขั้นพื้นฐานให้ความเห็นชอบ SAR
  boardChairmanName: string; // ชื่อประธานคณะกรรมการสถานศึกษาขั้นพื้นฐาน
  parentAgencyName: string; // หน่วยงานต้นสังกัด (เทศบาลตำบลบ้านกลาง / กรมส่งเสริมการปกครองท้องถิ่น)
  parentAgencyDocNo: string; // เลขที่หนังสือนำส่ง SAR ให้หน่วยงานต้นสังกัด
  parentAgencySentDate: string; // วันที่จัดส่ง SAR ให้หน่วยงานต้นสังกัด
  publicDisclosureChannel: string; // ช่องทางเปิดเผยรายงาน SAR ต่อสาธารณชน
}

export interface IQAStandardIssue {
  code: string;
  title: string;
  doeOutcome: "ผู้เรียนรู้" | "ผู้ร่วมสร้างสรรค์นวัตกรรม" | "พลเมืองที่เข้มแข็ง";
  mappedEqaCodes: string[]; // รหัสตัวชี้วัด สมศ. 2567-2571 ที่เชื่อมโยงโดยตรง (One-Data Crosswalk)
  policyAlignment: string;
}

export interface IQAStandard2561Def {
  id: string;
  level: "early" | "basic";
  code: string;
  title: string;
  ministryRef: string;
  description: string;
  issues: IQAStandardIssue[];
}

// -----------------------------------------------------------------------------
// 1. วงจรระบบนิเวศการประกันคุณภาพ 7 องค์ประกอบ ตามกฎกระทรวงการประกันคุณภาพการศึกษา พ.ศ. 2561
// -----------------------------------------------------------------------------
export const STATUTORY_ECOSYSTEM_STEPS: StatutoryStepDef[] = [
  {
    stepNumber: 1,
    id: "step-1-standards",
    clauseRef: "ข้อ ๓ (๑) กฎกระทรวงฯ พ.ศ. ๒๕๖๑",
    pdcaPhase: "P",
    title: "กำหนดมาตรฐานการศึกษาและค่าเป้าหมายของสถานศึกษา",
    description:
      "สถานศึกษากำหนดมาตรฐานการศึกษาและประกาศค่าเป้าหมายความสำเร็จให้สอดคล้องกับมาตรฐานการศึกษาของชาติ มาตรฐาน ศธ./อปท. และอัตลักษณ์ของโรงเรียน",
    deliverable: "ประกาศสถานศึกษา เรื่อง มาตรฐานการศึกษาและค่าเป้าหมายความสำเร็จประจำปีการศึกษา",
    linkedMenu: "วงจร QA & นโยบาย",
  },
  {
    stepNumber: 2,
    id: "step-2-plan",
    clauseRef: "ข้อ ๓ (๒) กฎกระทรวงฯ พ.ศ. ๒๕๖๑",
    pdcaPhase: "P",
    title: "จัดทำแผนพัฒนาการจัดการศึกษาของสถานศึกษาที่มุ่งคุณภาพตามมาตรฐาน",
    description:
      "จัดทำแผนพัฒนาการศึกษา (๓-๕ ปี) และแผนปฏิบัติการประจำปี/โครงการ ที่ตอบสนองมาตรฐานสถานศึกษาและนโยบายการศึกษาโดยการมีส่วนร่วมของทุกฝ่าย",
    deliverable: "แผนพัฒนาการจัดการศึกษา และแผนปฏิบัติการประจำปีที่ผ่านความเห็นชอบคณะกรรมการสถานศึกษา",
    linkedMenu: "วงจร QA & นโยบาย",
  },
  {
    stepNumber: 3,
    id: "step-3-do",
    clauseRef: "ข้อ ๓ (๓) กฎกระทรวงฯ พ.ศ. ๒๕๖๑",
    pdcaPhase: "D",
    title: "ดำเนินการตามแผนและเก็บร่องรอยตามสภาพจริง (Single-Entry Evidence)",
    description:
      "บริหารจัดการและจัดกิจกรรมการเรียนรู้ Active Learning, PLC, ระบบดูแลช่วยเหลือนักเรียน พร้อมจัดเก็บร่องรอยจากการทำงานปกติโดยไม่สร้างภาระเอกสารซ้ำซ้อน",
    deliverable: "ร่องรอยหลักฐานเชิงประจักษ์ในคลังหลักฐานดิจิทัล และผลการดำเนินโครงการตามแผน",
    linkedMenu: "คลังหลักฐาน",
  },
  {
    stepNumber: 4,
    id: "step-4-check",
    clauseRef: "ข้อ ๓ (๔) กฎกระทรวงฯ พ.ศ. ๒๕๖๑",
    pdcaPhase: "C",
    title: "ประเมินผลและตรวจสอบคุณภาพการศึกษาภายในสถานศึกษา",
    description:
      "แต่งตั้งคณะกรรมการประเมินคุณภาพภายใน ดำเนินการนิเทศภายใน ติดตามตรวจสอบ และประเมินคุณภาพภายในตามมาตรฐานของสถานศึกษาอย่างน้อยปีละ ๑ ครั้ง",
    deliverable: "บันทึกการนิเทศภายใน และผลการประเมินตนเองรายตัวชี้วัด/มาตรฐาน",
    linkedMenu: "ผลการประเมิน",
  },
  {
    stepNumber: 5,
    id: "step-5-act",
    clauseRef: "ข้อ ๓ (๕) กฎกระทรวงฯ พ.ศ. ๒๕๖๑",
    pdcaPhase: "A",
    title: "ติดตามผลการดำเนินการเพื่อพัฒนาสถานศึกษาให้มีคุณภาพตามมาตรฐาน",
    description:
      "วิเคราะห์จุดเด่น จุดที่ควรพัฒนา ความเสี่ยง (Risk-R) และนำผลการประเมินไปปรับปรุงยกระดับคุณภาพอย่างต่อเนื่อง",
    deliverable: "แผนพัฒนาปรับปรุงยกระดับคุณภาพ (Improvement Plan) และนวัตกรรม Best Practice",
    linkedMenu: "งานติดตาม",
  },
  {
    stepNumber: 6,
    id: "step-6-sar-submission",
    clauseRef: "ข้อ ๓ วรรคสอง กฎกระทรวงฯ พ.ศ. ๒๕๖๑",
    pdcaPhase: "A",
    title: "เสนอคณะกรรมการสถานศึกษา จัดส่ง SAR ให้ต้นสังกัด และเปิดเผยต่อสาธารณะ",
    description:
      "จัดทำรายงานผลการประเมินตนเอง (SAR) เสนอคณะกรรมการสถานศึกษาให้ความเห็นชอบ จัดส่งหน่วยงานต้นสังกัด (เทศบาลตำบลบ้านกลาง/สถ.) เป็นประจำทุกปี และเผยแพร่ต่อสาธารณชน",
    deliverable: "เล่มรายงาน SAR ฉบับสมบูรณ์ หนังสือนำส่งต้นสังกัด และลิงก์เผยแพร่สาธารณะ",
    linkedMenu: "รายงาน",
  },
  {
    stepNumber: 7,
    id: "step-7-eqa-linkage",
    clauseRef: "ข้อ ๔ กฎกระทรวงฯ พ.ศ. ๒๕๖๑",
    pdcaPhase: "A",
    title: "เชื่อมโยงสู่การประกันคุณภาพภายนอก (สมศ.) และนำข้อเสนอแนะมาพัฒนาต่อ",
    description:
      "หน่วยงานต้นสังกัดส่งรายงาน SAR พร้อมประเด็นที่เกี่ยวข้องให้ สมศ. ใช้ประเมินและติดตามตรวจสอบคุณภาพภายนอก และสถานศึกษานำข้อเสนอแนะ สมศ. มาวางแผนพัฒนาในปีถัดไป",
    deliverable: "ความพร้อมรับการประเมินภายนอก สมศ. (พ.ศ. ๒๕๖๗-๒๕๗๑) และการติดตามหลังประเมิน",
    linkedMenu: "มาตรฐานและตัวชี้วัด",
  },
];

// -----------------------------------------------------------------------------
// 2. มาตรฐานการศึกษาภายใน (IQA พ.ศ. 2561) พร้อมตารางเชื่อมโยง EQA สมศ. 2567-2571 & DOE
// -----------------------------------------------------------------------------
export const IQA_EARLY_CHILDHOOD_2561: IQAStandard2561Def[] = [
  {
    id: "iqa-ec-1",
    level: "early",
    code: "มาตรฐานที่ ๑ (IQA ปฐมวัย)",
    title: "คุณภาพของเด็ก",
    ministryRef: "ประกาศ ศธ. เรื่อง มาตรฐานการศึกษา ระดับปฐมวัย พ.ศ. ๒๕๖๑",
    description: "เด็กปฐมวัยมีพัฒนาการสมดุลทั้งด้านร่างกาย อารมณ์ จิตใจ สังคม และสติปัญญาตามวัย",
    issues: [
      {
        code: "1.1",
        title: "มีพัฒนาการด้านร่างกาย แข็งแรง มีสุขนิสัยที่ดี และดูแลความปลอดภัยของตนเองได้",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["1.1", "2.8"],
        policyAlignment: "นโยบายสุขภาพ โภชนาการอาหารกลางวัน-นมโรงเรียน และความปลอดภัยผู้เรียน",
      },
      {
        code: "1.2",
        title: "มีพัฒนาการด้านอารมณ์ จิตใจ ควบคุมและแสดงออกทางอารมณ์ได้",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["1.4"],
        policyAlignment: "นโยบายเรียนดี มีความสุข (Happy Learning) และสุขภาพจิตเด็กปฐมวัย",
      },
      {
        code: "1.3",
        title: "มีพัฒนาการด้านสังคม ช่วยเหลือตนเอง และเป็นสมาชิกที่ดีของสังคม",
        doeOutcome: "พลเมืองที่เข้มแข็ง",
        mappedEqaCodes: ["1.5"],
        policyAlignment: "การปลูกฝังวินัย คุณธรรม จริยธรรม และความเป็นพลเมืองท้องถิ่น",
      },
      {
        code: "1.4",
        title: "มีพัฒนาการด้านสติปัญญา สื่อสารได้ มีทักษะการคิดพื้นฐาน และแสวงหาความรู้ได้",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["1.2", "1.3"],
        policyAlignment: "การส่งเสริมทักษะภาษา การคิดเชิงเหตุผล EF และจินตนาการสร้างสรรค์",
      },
    ],
  },
  {
    id: "iqa-ec-2",
    level: "early",
    code: "มาตรฐานที่ ๒ (IQA ปฐมวัย)",
    title: "กระบวนการบริหารและการจัดการ",
    ministryRef: "ประกาศ ศธ. เรื่อง มาตรฐานการศึกษา ระดับปฐมวัย พ.ศ. ๒๕๖๑",
    description: "การบริหารจัดการสถานพัฒนาเด็กปฐมวัยอย่างเป็นระบบ มีหลักสูตร บุคลากร สภาพแวดล้อม และภาคีเครือข่าย",
    issues: [
      {
        code: "2.1",
        title: "มีหลักสูตรครอบคลุมพัฒนาการทั้ง ๔ ด้าน สอดคล้องกับบริบทของท้องถิ่น",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["2.1", "3.1"],
        policyAlignment: "หลักสูตรสถานศึกษาปฐมวัยบูรณาการอัตลักษณ์ท้องถิ่นตำบลบ้านกลาง",
      },
      {
        code: "2.2",
        title: "จัดครูให้เพียงพอกับชั้นเรียน และพัฒนาครูให้มีความเชี่ยวชาญด้านการจัดประสบการณ์",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["2.3", "2.4"],
        policyAlignment: "การพัฒนาวิชาชีพครูผ่าน PLC และการคุ้มครองสวัสดิภาพเด็ก",
      },
      {
        code: "2.3",
        title: "จัดสภาพแวดล้อมและสื่อเพื่อการเรียนรู้ อย่างปลอดภัย และเพียงพอ",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["2.6", "2.7", "2.8"],
        policyAlignment: "มาตรการสถานศึกษาปลอดภัย (School Safety) และแหล่งเรียนรู้ปฐมวัย",
      },
      {
        code: "2.4",
        title: "ให้บริการสื่อเทคโนโลยีสารสนเทศและสื่อการเรียนรู้เพื่อสนับสนุนการจัดประสบการณ์",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["2.6"],
        policyAlignment: "สื่อการเรียนรู้ที่เหมาะสมกับพัฒนาการเด็กปฐมวัย",
      },
      {
        code: "2.5",
        title: "มีระบบบริหารคุณภาพที่เปิดโอกาสให้ผู้เกี่ยวข้องทุกฝ่ายมีส่วนร่วม",
        doeOutcome: "พลเมืองที่เข้มแข็ง",
        mappedEqaCodes: ["2.2", "2.5", "2.9", "2.10"],
        policyAlignment: "ธรรมาภิบาล โปร่งใส การนิเทศภายใน และเครือข่ายผู้ปกครอง-เทศบาล",
      },
    ],
  },
  {
    id: "iqa-ec-3",
    level: "early",
    code: "มาตรฐานที่ ๓ (IQA ปฐมวัย)",
    title: "การจัดประสบการณ์ที่เน้นเด็กเป็นสำคัญ",
    ministryRef: "ประกาศ ศธ. เรื่อง มาตรฐานการศึกษา ระดับปฐมวัย พ.ศ. ๒๕๖๑",
    description: "ครูจัดประสบการณ์ผ่านการเล่นและการลงมือปฏิบัติที่เหมาะสมกับพัฒนาการและประเมินเด็กต่อเนื่อง",
    issues: [
      {
        code: "3.1",
        title: "จัดประสบการณ์ที่ส่งเสริมให้เด็กมีพัฒนาการทุกด้านอย่างสมดุลเต็มศักยภาพ",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["3.1", "3.2"],
        policyAlignment: "การเรียนรู้ผ่านการเล่น (Play-Based Learning) โดยไม่เร่งรัดวิชาการเกินวัย",
      },
      {
        code: "3.2",
        title: "สร้างโอกาสให้เด็กได้รับประสบการณ์ตรง เล่นและปฏิบัติอย่างมีความสุข",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["1.2", "1.4", "3.1"],
        policyAlignment: "นโยบายเรียนดี มีความสุข ผ่านประสาทสัมผัสทั้ง ๕ และกิจกรรมเสรี",
      },
      {
        code: "3.3",
        title: "จัดบรรยากาศที่เอื้อต่อการเรียนรู้ ใช้สื่อและเทคโนโลยีที่เหมาะสมกับวัย",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["2.6", "2.7"],
        policyAlignment: "ห้องเรียนอบอุ่นปลอดภัยและมุมประสบการณ์หลากหลาย",
      },
      {
        code: "3.4",
        title: "ประเมินพัฒนาการเด็กตามสภาพจริง และนำผลประเมินไปพัฒนาเด็ก",
        doeOutcome: "พลเมืองที่เข้มแข็ง",
        mappedEqaCodes: ["2.9", "3.3"],
        policyAlignment: "การคัดกรองพัฒนาการ DSPM และการช่วยเหลือระยะแรกเริ่มร่วมกับผู้ปกครอง",
      },
    ],
  },
];

export const IQA_BASIC_EDUCATION_2561: IQAStandard2561Def[] = [
  {
    id: "iqa-be-1",
    level: "basic",
    code: "มาตรฐานที่ ๑ (IQA ขั้นพื้นฐาน)",
    title: "คุณภาพของผู้เรียน (๑.๑ ผลสัมฤทธิ์ทางวิชาการ และ ๑.๒ คุณลักษณะที่พึงประสงค์)",
    ministryRef: "ประกาศ ศธ. เรื่อง มาตรฐานการศึกษา ระดับการศึกษาขั้นพื้นฐาน พ.ศ. ๒๕๖๑",
    description: "ผู้เรียนมีความรู้ ทักษะ สมรรถนะ คุณลักษณะอันพึงประสงค์ และสุขภาวะที่ดีตามหลักสูตรสถานศึกษา",
    issues: [
      {
        code: "1.1.1",
        title: "มีความสามารถในการอ่าน การเขียน การสื่อสาร และการคิดคำนวณ",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["1.1", "1.4"],
        policyAlignment: "นโยบายอ่านออกเขียนได้ คิดเลขเป็น และการยกระดับผลทดสอบ RT / NT",
      },
      {
        code: "1.1.2",
        title: "มีความสามารถในการคิดวิเคราะห์ คิดอย่างมีวิจารณญาณ อภิปรายแลกเปลี่ยนความคิดเห็น และแก้ปัญหา",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["1.1"],
        policyAlignment: "การพัฒนาสมรรถนะการคิดขั้นสูงและฉลาดรู้ตามแนวทาง PISA",
      },
      {
        code: "1.1.3",
        title: "มีความสามารถในการสร้างนวัตกรรม",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["1.1", "3.1"],
        policyAlignment: "การจัดการเรียนรู้โครงงานฐานวิจัย/STEM และสร้างสรรค์นวัตกรรมผู้เรียน",
      },
      {
        code: "1.1.4",
        title: "มีความสามารถในการใช้เทคโนโลยีสารสนเทศและการสื่อสาร",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["1.1", "2.6", "3.2"],
        policyAlignment: "นโยบายทักษะดิจิทัล การรู้เท่าทันสื่อ และประยุกต์ใช้เทคโนโลยีอย่างปลอดภัย",
      },
      {
        code: "1.1.5",
        title: "มีผลสัมฤทธิ์ทางการเรียนตามหลักสูตรสถานศึกษา",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["1.4"],
        policyAlignment: "การยกระดับผลสัมฤทธิ์ทางการเรียน ๘ กลุ่มสาระฯ และผลการทดสอบ O-NET",
      },
      {
        code: "1.1.6",
        title: "มีความรู้ ทักษะพื้นฐาน และเจตคติที่ดีต่องานอาชีพ",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["1.1", "3.1"],
        policyAlignment: "นโยบายทักษะอาชีพ ทักษะชีวิต และการเรียนรู้คู่ชุมชนท้องถิ่น",
      },
      {
        code: "1.2.1",
        title: "การมีคุณลักษณะและค่านิยมที่ดีตามที่สถานศึกษากำหนด",
        doeOutcome: "พลเมืองที่เข้มแข็ง",
        mappedEqaCodes: ["1.2", "3.3"],
        policyAlignment: "คุณลักษณะอันพึงประสงค์ ๘ ประการ ค่านิยมหลัก และคุณธรรมจริยธรรม",
      },
      {
        code: "1.2.2",
        title: "ความภูมิใจในท้องถิ่นและความเป็นไทย",
        doeOutcome: "พลเมืองที่เข้มแข็ง",
        mappedEqaCodes: ["1.2", "3.1"],
        policyAlignment: "นโยบายประวัติศาสตร์ หน้าที่พลเมือง และสืบสานศิลปวัฒนธรรมล้านนา-บ้านกลาง",
      },
      {
        code: "1.2.3",
        title: "การยอมรับที่จะอยู่ร่วมกันบนความแตกต่างและหลากหลาย",
        doeOutcome: "พลเมืองที่เข้มแข็ง",
        mappedEqaCodes: ["1.2", "2.8"],
        policyAlignment: "การเรียนรวม (Inclusive Education) เคารพสิทธิมนุษยชน และปลอดการกลั่นแกล้ง (Zero Bullying)",
      },
      {
        code: "1.2.4",
        title: "สุขภาวะทางร่างกาย และจิตสังคม",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["1.3", "2.7"],
        policyAlignment: "นโยบายเรียนดี มีความสุข สุขภาพกาย-ใจ ห่างไกลยาเสพติดและอบายมุข",
      },
    ],
  },
  {
    id: "iqa-be-2",
    level: "basic",
    code: "มาตรฐานที่ ๒ (IQA ขั้นพื้นฐาน)",
    title: "กระบวนการบริหารและการจัดการ",
    ministryRef: "ประกาศ ศธ. เรื่อง มาตรฐานการศึกษา ระดับการศึกษาขั้นพื้นฐาน พ.ศ. ๒๕๖๑",
    description: "ผู้บริหารและสถานศึกษามีเป้าหมายชัดเจน บริหารเชิงกลยุทธ์แบบมีส่วนร่วม พัฒนาครู และจัดสภาพแวดล้อมปลอดภัย",
    issues: [
      {
        code: "2.1",
        title: "มีเป้าหมาย วิสัยทัศน์ และพันธกิจที่สถานศึกษากำหนดชัดเจน",
        doeOutcome: "พลเมืองที่เข้มแข็ง",
        mappedEqaCodes: ["2.1"],
        policyAlignment: "แผนพัฒนาคุณภาพการศึกษาสอดคล้องยุทธศาสตร์ชาติ นโยบาย ศธ. และแผนพัฒนาท้องถิ่น",
      },
      {
        code: "2.2",
        title: "มีระบบบริหารจัดการคุณภาพของสถานศึกษา",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["2.2", "2.3", "2.5"],
        policyAlignment: "ระบบประกันคุณภาพภายในตามกฎกระทรวงฯ พ.ศ. ๒๕๖๑ และหลักธรรมาภิบาล ๖ ประการ",
      },
      {
        code: "2.3",
        title: "ดำเนินงานพัฒนาวิชาการที่เน้นคุณภาพผู้เรียนรอบด้านตามหลักสูตรสถานศึกษา และทุกกลุ่มเป้าหมาย",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["2.8", "3.1"],
        policyAlignment: "การบริหารงานวิชาการและระบบดูแลช่วยเหลือผู้เรียนรายบุคคลทุกกลุ่มเป้าหมาย",
      },
      {
        code: "2.4",
        title: "พัฒนาครูและบุคลากรให้มีความเชี่ยวชาญทางวิชาชีพ",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["2.4", "2.5"],
        policyAlignment: "การพัฒนาครูผ่านชุมชนแห่งการเรียนรู้ทางวิชาชีพ (PLC) และการนิเทศกัลยาณมิตร",
      },
      {
        code: "2.5",
        title: "จัดสภาพแวดล้อมทางกายภาพและสังคมที่เอื้อต่อการจัดการเรียนรู้อย่างมีคุณภาพ",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["2.7"],
        policyAlignment: "นโยบายสถานศึกษาปลอดภัย (MOE Safety) อาคารสถานที่มั่นคงและสิ่งแวดล้อมสีเขียว",
      },
      {
        code: "2.6",
        title: "จัดระบบเทคโนโลยีสารสนเทศเพื่อสนับสนุนการบริหารจัดการและการจัดการเรียนรู้",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["2.6"],
        policyAlignment: "นโยบาย Digital Transformation ลดภาระงานเอกสารครูด้วยระบบดิจิทัล",
      },
    ],
  },
  {
    id: "iqa-be-3",
    level: "basic",
    code: "มาตรฐานที่ ๓ (IQA ขั้นพื้นฐาน)",
    title: "กระบวนการจัดการเรียนการสอนที่เน้นผู้เรียนเป็นสำคัญ",
    ministryRef: "ประกาศ ศธ. เรื่อง มาตรฐานการศึกษา ระดับการศึกษาขั้นพื้นฐาน พ.ศ. ๒๕๖๑",
    description: "ครูจัดการเรียนรู้เชิงรุก (Active Learning) บริหารชั้นเรียนเชิงบวก และวัดประเมินผลเพื่อพัฒนาผู้เรียน",
    issues: [
      {
        code: "3.1",
        title: "จัดการเรียนรู้ผ่านกระบวนการคิดและปฏิบัติจริง และสามารถนำไปประยุกต์ใช้ในชีวิตได้",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["3.1", "3.2"],
        policyAlignment: "นโยบาย Active Learning และการเรียนรู้ฐานสมรรถนะ",
      },
      {
        code: "3.2",
        title: "ใช้สื่อ เทคโนโลยีสารสนเทศ และแหล่งเรียนรู้ที่เอื้อต่อการเรียนรู้",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["2.6", "3.2"],
        policyAlignment: "การบูรณาการสื่อดิจิทัล นวัตกรรมการสอน และแหล่งเรียนรู้ในชุมชน",
      },
      {
        code: "3.3",
        title: "มีการบริหารจัดการชั้นเรียนเชิงบวก",
        doeOutcome: "พลเมืองที่เข้มแข็ง",
        mappedEqaCodes: ["3.2", "3.3"],
        policyAlignment: "นโยบายเรียนดี มีความสุข วินัยเชิงบวก และห้องเรียนปลอดภัย",
      },
      {
        code: "3.4",
        title: "ตรวจสอบและประเมินผู้เรียนอย่างเป็นระบบ และนำผลมาพัฒนาผู้เรียน",
        doeOutcome: "ผู้เรียนรู้",
        mappedEqaCodes: ["3.4"],
        policyAlignment: "การประเมินตามสภาพจริง (Authentic Assessment) และวิจัยในชั้นเรียน (CAR)",
      },
      {
        code: "3.5",
        title: "มีการแลกเปลี่ยนเรียนรู้และให้ข้อมูลสะท้อนกลับเพื่อพัฒนาและปรับปรุงการจัดการเรียนรู้",
        doeOutcome: "ผู้ร่วมสร้างสรรค์นวัตกรรม",
        mappedEqaCodes: ["2.5", "2.9", "3.4"],
        policyAlignment: "วงจร PLC เปิดชั้นเรียน สะท้อนคิดร่วมกับผู้ปกครองและภาคีเครือข่าย",
      },
    ],
  },
];

// -----------------------------------------------------------------------------
// 3. นโยบายการศึกษาหลักที่ใช้ยึดโยงโครงการและการประกันคุณภาพ
// -----------------------------------------------------------------------------
export const EDUCATION_POLICY_PILLARS = [
  {
    id: "happy-learning",
    title: "นโยบาย “เรียนดี มีความสุข” (Happy Learning & Well-being)",
    agency: "กระทรวงศึกษาธิการ",
    focus: "จัดการเรียนรู้เชิงรุกที่ผู้เรียนมีความสุข สุขภาวะกาย-จิตดี มีระบบดูแลช่วยเหลือนักเรียนรายบุคคล",
  },
  {
    id: "reduce-burden",
    title: "นโยบายลดภาระครูและบุคลากรทางการศึกษา (One-Data Single Entry)",
    agency: "กระทรวงศึกษาธิการ & สมศ.",
    focus: "เก็บข้อมูลและร่องรอยจากการทำงานตามสภาพจริงครั้งเดียว เชื่อมโยงทั้ง IQA และ EQA ไม่สร้างเอกสารใหม่เพื่อรับการประเมิน",
  },
  {
    id: "school-safety",
    title: "นโยบายสถานศึกษาปลอดภัยและสวัสดิการผู้เรียน (School Safety & Welfare)",
    agency: "ศธ. & กรมส่งเสริมการปกครองท้องถิ่น",
    focus: "ความปลอดภัยอาคารสถานที่ ป้องกันภัยคุกคาม/ยาเสพติด/การกลั่นแกล้ง และโภชนาการอาหารกลางวันคุณภาพ",
  },
  {
    id: "competency-literacy",
    title: "การยกระดับสมรรถนะ การอ่านออกเขียนได้ และผลสัมฤทธิ์ (RT / NT / O-NET / PISA)",
    agency: "สพฐ. & สถ.",
    focus: "พัฒนาความฉลาดรู้ด้านภาษา คณิตศาสตร์ วิทยาศาสตร์ ดิจิทัล และทักษะการคิดขั้นสูง",
  },
  {
    id: "local-excellence",
    title: "การจัดการศึกษาเพื่อพัฒนาท้องถิ่นและอัตลักษณ์ชุมชน (Local Governance Education)",
    agency: "เทศบาลตำบลบ้านกลาง จ.ลำพูน",
    focus: "บูรณาการหลักสูตรท้องถิ่น ศิลปวัฒนธรรมล้านนา จิตอาสา และการมีส่วนร่วมของชุมชนและผู้ปกครอง",
  },
];

// -----------------------------------------------------------------------------
// 4. Default Initial Values & Local Storage Persistence Layer
// -----------------------------------------------------------------------------
export function getDefaultStepProgress(): Record<string, StatutoryStepProgress> {
  return {
    "step-1-standards": {
      stepId: "step-1-standards",
      status: "completed",
      docRef: "ประกาศสถานศึกษา เรื่อง มาตรฐานและค่าเป้าหมายการประกันคุณภาพภายใน",
      completedDate: "",
      note: "กำหนดมาตรฐานปฐมวัย ๓ มาตรฐาน และขั้นพื้นฐาน ๓ มาตรฐาน สอดคล้องประกาศ ศธ. และ อปท.",
    },
    "step-2-plan": {
      stepId: "step-2-plan",
      status: "completed",
      docRef: "แผนพัฒนาคุณภาพการศึกษา และแผนปฏิบัติการประจำปี",
      completedDate: "",
      note: "บรรจุโครงการพัฒนาคุณภาพผู้เรียน พัฒนาครู และสภาพแวดล้อมตามวงจร PDCA",
    },
    "step-3-do": {
      stepId: "step-3-do",
      status: "in_progress",
      docRef: "คลังหลักฐานดิจิทัล School QA Bkms1",
      completedDate: "",
      note: "ครูอัปโหลดร่องรอยจากการปฏิบัติงานจริงครั้งเดียว เชื่อมโยงทั้ง IQA และ EQA",
    },
    "step-4-check": {
      stepId: "step-4-check",
      status: "in_progress",
      docRef: "คำสั่งแต่งตั้งคณะกรรมการประเมินคุณภาพภายในสถานศึกษา",
      completedDate: "",
      note: "ดำเนินการนิเทศภายในและประเมินตนเองตามมาตรฐานสถานศึกษา",
    },
    "step-5-act": {
      stepId: "step-5-act",
      status: "in_progress",
      docRef: "สรุปข้อค้นพบและแผนยกระดับคุณภาพ ๔ มิติ",
      completedDate: "",
      note: "ติดตามการปรับปรุงพัฒนาตามข้อสังเกตจากการประเมินภายใน",
    },
    "step-6-sar-submission": {
      stepId: "step-6-sar-submission",
      status: "not_started",
      docRef: "",
      completedDate: "",
      note: "รอเสนอคณะกรรมการสถานศึกษาขั้นพื้นฐานให้ความเห็นชอบ และจัดส่งกองการศึกษา ทต.บ้านกลาง",
    },
    "step-7-eqa-linkage": {
      stepId: "step-7-eqa-linkage",
      status: "not_started",
      docRef: "",
      completedDate: "",
      note: "ต้นสังกัดนำส่ง SAR เข้าสู่ระบบ สมศ. เพื่อใช้ประเมินภายนอกตามกรอบ พ.ศ. ๒๕๖๗-๒๕๗๑",
    },
  };
}

export function getDefaultSchoolTargets(): SchoolStandardTarget[] {
  return [
    {
      level: "early",
      standardNumber: 1,
      standardTitle: "มาตรฐานที่ ๑ คุณภาพของเด็ก / ผลลัพธ์คุณภาพของเด็กปฐมวัย",
      targetLevel: 4,
      targetPercent: 85,
      rationale: "มุ่งเน้นพัฒนาการสมวัยครบ ๔ ด้าน ไม่น้อยกว่าร้อยละ ๘๕",
    },
    {
      level: "early",
      standardNumber: 2,
      standardTitle: "มาตรฐานที่ ๒ กระบวนการบริหารและการจัดการสถานพัฒนาเด็กปฐมวัย",
      targetLevel: 4,
      targetPercent: 85,
      rationale: "บริหารตามหลักธรรมาภิบาล สถานศึกษาปลอดภัย โภชนาการดี",
    },
    {
      level: "early",
      standardNumber: 3,
      standardTitle: "มาตรฐานที่ ๓ การจัดประสบการณ์ที่เน้นเด็กเป็นสำคัญ",
      targetLevel: 4,
      targetPercent: 85,
      rationale: "จัดประสบการณ์ผ่านการเล่นและประเมินพัฒนาการรายบุคคลต่อเนื่อง",
    },
    {
      level: "basic",
      standardNumber: 1,
      standardTitle: "มาตรฐานที่ ๑ คุณภาพของผู้เรียน / ผลลัพธ์ของการเรียนรู้",
      targetLevel: 4,
      targetPercent: 80,
      rationale: "ยกระดับผลสัมฤทธิ์ทางการเรียน สมรรถนะ และคุณลักษณะอันพึงประสงค์",
    },
    {
      level: "basic",
      standardNumber: 2,
      standardTitle: "มาตรฐานที่ ๒ กระบวนการบริหารและการจัดการสถานศึกษา",
      targetLevel: 4,
      targetPercent: 85,
      rationale: "บริหารแบบมีส่วนร่วม ส่งเสริม PLC และความปลอดภัยรอบด้าน",
    },
    {
      level: "basic",
      standardNumber: 3,
      standardTitle: "มาตรฐานที่ ๓ กระบวนการจัดการเรียนการสอนที่เน้นผู้เรียนเป็นสำคัญ",
      targetLevel: 4,
      targetPercent: 85,
      rationale: "ครูจัดการเรียนรู้ Active Learning และวัดประเมินผลตามสภาพจริง",
    },
  ];
}

export function getDefaultPDCAProjects(academicYear: string): QAProjectPDCA[] {
  return [
    {
      id: "proj-1",
      academicYear,
      title: "โครงการยกระดับผลสัมฤทธิ์ทางการเรียนและส่งเสริมสมรรถนะผู้เรียนด้วย Active Learning",
      department: "กลุ่มบริหารงานวิชาการ",
      standardRef: "มาตรฐานที่ ๑",
      policyTag: "การยกระดับสมรรถนะ การอ่านออกเขียนได้ และผลสัมฤทธิ์ (RT / NT / O-NET / PISA)",
      pdcaStage: "Do",
      budgetAmount: 85000,
      kpiTarget: "ผู้เรียนร้อยละ ๘๐ มีผลสัมฤทธิ์และสมรรถนะการอ่านคิดวิเคราะห์ผ่านเกณฑ์ค่าเป้าหมาย",
      outcomeSummary: "ดำเนินการจัดค่ายวิชาการและซ่อมเสริมการอ่านเขียนรายบุคคลต่อเนื่อง",
      internalSupervisionDone: true,
    },
    {
      id: "proj-2",
      academicYear,
      title: "โครงการพัฒนาวิชาชีพครูผ่านชุมชนแห่งการเรียนรู้ (PLC) และการนิเทศภายในเชิงกัลยาณมิตร",
      department: "กลุ่มบริหารงานบุคคล / วิชาการ",
      standardRef: "มาตรฐานที่ ๓",
      policyTag: "นโยบาย “เรียนดี มีความสุข” (Happy Learning & Well-being)",
      pdcaStage: "Check",
      budgetAmount: 40000,
      kpiTarget: "ครูร้อยละ ๑๐๐ ร่วมวง PLC และได้รับการนิเทศชั้นเรียนอย่างน้อยภาคเรียนละ ๑ ครั้ง",
      outcomeSummary: "ครูนวัตกรออกแบบแผน Active Learning และสะท้อนคิดร่วมกันทุกกลุ่มสาระฯ",
      internalSupervisionDone: true,
    },
    {
      id: "proj-3",
      academicYear,
      title: "โครงการสถานศึกษาปลอดภัย ระบบดูแลช่วยเหลือนักเรียน และโภชนาการอาหารกลางวันคุณภาพ",
      department: "กลุ่มบริหารงานทั่วไป",
      standardRef: "มาตรฐานที่ ๒",
      policyTag: "นโยบายสถานศึกษาปลอดภัยและสวัสดิการผู้เรียน (School Safety & Welfare)",
      pdcaStage: "Check",
      budgetAmount: 120000,
      kpiTarget: "นักเรียนร้อยละ ๑๐๐ ได้รับการคัดกรองดูแล เยี่ยมบ้าน และมีความปลอดภัยในสถานศึกษา",
      outcomeSummary: "ตรวจสภาพความปลอดภัยอาคาร/สนามเด็กเล่น ซ้อมแผนเผชิญเหตุ และจัดอาหารตาม Thai School Lunch",
      internalSupervisionDone: true,
    },
  ];
}

export function getDefaultPolicyMetrics(academicYear: string): PolicyAndAchievementMetrics {
  return {
    academicYear,
    dspmPassPercent: 92,
    rtAvgScore: 76.5,
    ntAvgScore: 68.4,
    onetP6AvgScore: 54.2,
    onetM3AvgScore: 51.8,
    activeLearningTeacherPercent: 95,
    plcHoursPerYear: 50,
    schoolSafetyScorePercent: 96,
    studentCareCoveragePercent: 100,
    paperworkReductionNote:
      "ใช้ระบบคลังหลักฐานดิจิทัล School QA Bkms1 บันทึกร่องรอยจากการปฏิบัติงานปกติครั้งเดียว เชื่อมโยงทั้ง IQA พ.ศ. 2561 และ EQA สมศ. 2567-2571",
    localIdentityHighlight:
      "ส่งเสริมอัตลักษณ์ผู้เรียนรักษ์ศิลปวัฒนธรรมล้านนา จิตอาสาพัฒนาชุมชน ร่วมกับเทศบาลตำบลบ้านกลาง จังหวัดลำพูน",
    boardApprovalDate: "",
    boardChairmanName: "",
    parentAgencyName: "กองการศึกษา เทศบาลตำบลบ้านกลาง (กรมส่งเสริมการปกครองท้องถิ่น)",
    parentAgencyDocNo: "",
    parentAgencySentDate: "",
    publicDisclosureChannel: "เว็บไซต์สถานศึกษา ระบบ School QA Bkms1 และบอร์ดประชาสัมพันธ์โรงเรียน",
  };
}

export interface StoredEcosystemBundle {
  steps: Record<string, StatutoryStepProgress>;
  targets: SchoolStandardTarget[];
  projects: QAProjectPDCA[];
  policyMetrics: PolicyAndAchievementMetrics;
  updatedAt?: string;
}

function ecosystemKey(academicYear: string): string {
  return `qa_ecosystem_2561_${academicYear}`;
}

export function loadEcosystemBundle(academicYear: string): StoredEcosystemBundle {
  const fallback: StoredEcosystemBundle = {
    steps: getDefaultStepProgress(),
    targets: getDefaultSchoolTargets(),
    projects: getDefaultPDCAProjects(academicYear),
    policyMetrics: getDefaultPolicyMetrics(academicYear),
  };

  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(ecosystemKey(academicYear));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredEcosystemBundle>;
    return {
      steps: { ...fallback.steps, ...(parsed.steps ?? {}) },
      targets: Array.isArray(parsed.targets) && parsed.targets.length > 0 ? parsed.targets : fallback.targets,
      projects: Array.isArray(parsed.projects) ? parsed.projects : fallback.projects,
      policyMetrics: { ...fallback.policyMetrics, ...(parsed.policyMetrics ?? {}) },
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return fallback;
  }
}

export function saveEcosystemBundle(academicYear: string, bundle: StoredEcosystemBundle): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      ecosystemKey(academicYear),
      JSON.stringify({
        ...bundle,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}
