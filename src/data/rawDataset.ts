import type { RawReview } from '../types/analytics';

/**
 * SYNTHETIC BENCHMARK DATASET (Kaggle Healthcare Reviews Schema Compatible)
 * -------------------------------------------------------------------------
 * Transparent Disclosure: Live external API download from Kaggle is not
 * available inside this sandbox environment. This dataset is synthetically
 * generated to mirror real public patient-experience review schemas and
 * intentionally includes realistic data-quality defects (duplicate IDs,
 * duplicate text, missing review bodies, inconsistent casing, mixed date
 * formats, HTML artifacts, and out-of-range ratings) to demonstrate Stage 1–2
 * ETL validation, cleaning, and deduplication end to end.
 */

interface SeedTemplate {
  text: string;
  department: string;
  rating: number;
}

const HOSPITALS = [
  { name: 'Metro General Hospital', location: 'Chicago, IL', casingVariants: ['Metro General Hospital', 'metro general hospital', 'Metro General Hospital '] },
  { name: 'St. Jude Medical Center', location: 'Boston, MA', casingVariants: ['St. Jude Medical Center', 'ST. JUDE MEDICAL CENTER', 'St. Jude Medical Center'] },
  { name: 'Lakeside Regional Hospital', location: 'Seattle, WA', casingVariants: ['Lakeside Regional Hospital', 'lakeside regional hospital', 'Lakeside Regional Hospital'] },
  { name: 'Harborview Health Clinic', location: 'Austin, TX', casingVariants: ['Harborview Health Clinic', 'Harborview health clinic', 'Harborview Health Clinic'] },
  { name: 'Summit Care Institute', location: 'Denver, CO', casingVariants: ['Summit Care Institute', 'Summit Care Institute', 'summit care institute'] },
];

const POSITIVE_TEMPLATES: SeedTemplate[] = [
  { text: 'Dr. Patel was extraordinarily attentive, listened patiently to every question, and explained the treatment plan in plain language without rushing us.', department: 'Cardiology', rating: 5 },
  { text: 'The nursing staff on the night shift were warm, compassionate, and checked in promptly whenever we pressed the call button. Truly grateful for their care.', department: 'Maternity', rating: 5 },
  { text: 'Online appointment scheduling was seamless and we were seen right on time with almost zero waiting time at the outpatient desk.', department: 'Outpatient Clinic', rating: 5 },
  { text: 'Hospital rooms and corridors were spotless, sanitized regularly, and smelled fresh. Our recovery ward felt calm and well maintained.', department: 'Orthopedics', rating: 5 },
  { text: 'Clear upfront cost estimate and transparent billing breakdown. The financial counselor walked through our insurance coverage patiently.', department: 'Cardiology', rating: 5 },
  { text: 'Pediatric nurses were gentle and reassuring with our anxious child. Dr. Alvarez turned a stressful visit into a comforting experience.', department: 'Pediatrics', rating: 5 },
  { text: 'From triage to discharge, the emergency team showed impressive responsiveness and coordinated smoothly across imaging and labs.', department: 'Emergency', rating: 5 },
  { text: 'Modern MRI infrastructure, bright waiting lounge, and fast digital check-in kiosks made our oncology follow-up remarkably smooth.', department: 'Oncology', rating: 5 },
  { text: 'Outstanding post-surgery physical therapy guidance. Every nurse and therapist treated my recovery with genuine kindness and professionalism.', department: 'Orthopedics', rating: 5 },
  { text: 'Follow-up portal messages were answered within two hours by the care coordinator. Very smooth prescription refill and appointment confirmation.', department: 'Outpatient Clinic', rating: 4 },
  { text: 'Dr. Chen took extra time to review our lab history and made sure both parents understood the next treatment steps clearly.', department: 'Pediatrics', rating: 5 },
  { text: 'Clean private suite, quiet floor, comfortable seating for family visitors, and reliable Wi-Fi during an overnight stay.', department: 'Maternity', rating: 5 },
  { text: 'The chemotherapy infusion nurses were supportive, attentive, and quick to manage side-effect comfort. Warm environment throughout.', department: 'Oncology', rating: 5 },
  { text: 'Billing department resolved an insurance coding question on the first call and sent an itemized receipt promptly. Much appreciated.', department: 'Outpatient Clinic', rating: 4 },
  { text: 'Fast emergency triage saved us hours of worry. The attending physician kept our family informed every twenty minutes.', department: 'Emergency', rating: 5 },
  { text: 'Kind receptionist staff, clean restrooms, easy parking garage access, and very little wait before seeing the specialist.', department: 'Cardiology', rating: 4 },
  { text: 'Surgeon and nursing team explained recovery milestones thoroughly. Pain management was attentive and effective all weekend.', department: 'Orthopedics', rating: 5 },
  { text: 'Impressive oncology treatment coordination between doctor, pharmacist, and nurse navigator. Never felt left in the dark.', department: 'Oncology', rating: 5 },
];

const NEUTRAL_TEMPLATES: SeedTemplate[] = [
  { text: 'The doctor was competent and explained the basic next steps, though the consultation felt brief. Facility looked average and parking was okay.', department: 'Outpatient Clinic', rating: 3 },
  { text: 'Waited about forty minutes past the scheduled appointment time, but the nursing staff were polite and the exam room was reasonably clean.', department: 'Cardiology', rating: 3 },
  { text: 'Treatment itself went as expected without complications. Standard check-in process and typical hospital billing timeline.', department: 'Orthopedics', rating: 3 },
  { text: 'Mixed experience: the pediatrician was very kind, yet appointment rescheduling over the phone took three separate calls.', department: 'Pediatrics', rating: 3 },
  { text: 'Emergency triage was organized, though the waiting room seating was crowded during the evening shift. Staff were professional overall.', department: 'Emergency', rating: 3 },
  { text: 'Received the lab results through the patient portal on time. Room cleanliness was acceptable, though hallway signage could be clearer.', department: 'Oncology', rating: 3 },
  { text: 'Standard outpatient visit. Doctor seemed knowledgeable, reception staff were neutral, and the copay process matched the estimate.', department: 'Outpatient Clinic', rating: 3 },
  { text: 'The maternity room had adequate space and helpful daytime nurses, while the night shift seemed stretched thin with slower responses.', department: 'Maternity', rating: 3 },
  { text: 'Average experience overall. Infrastructure is slightly dated in the older wing, though diagnostic imaging equipment looked modern.', department: 'Cardiology', rating: 3 },
  { text: 'Follow-up scheduling worked eventually. Costs were in line with insurance expectations, nothing exceptional either way.', department: 'Orthopedics', rating: 3 },
];

const NEGATIVE_TEMPLATES: SeedTemplate[] = [
  { text: 'Waited over four hours in the emergency waiting room with no updates from the front desk. Extremely frustrating and disorganized wait time management.', department: 'Emergency', rating: 1 },
  { text: 'Received a surprise billing charge two months after discharge with zero explanation. Calling the billing department left me on hold for 50 minutes.', department: 'Billing' as string, rating: 1 },
  { text: 'Doctor seemed rushed, barely made eye contact, and dismissed my questions in under five minutes. Very disappointing bedside manner and poor communication.', department: 'Outpatient Clinic', rating: 2 },
  { text: 'Hospital room bathroom was dirty with overflowing trash bins and stained floor tiles. Housekeeping did not clean the room for over 24 hours.', department: 'Emergency', rating: 1 },
  { text: 'My cardiology appointment was cancelled twice without advance notice and the scheduling desk could not book another slot for six weeks.', department: 'Cardiology', rating: 1 },
  { text: 'Pressed the nurse call button multiple times for pain medication and waited nearly an hour before anyone responded. Clearly understaffed floor.', department: 'Orthopedics', rating: 2 },
  { text: 'Confusing insurance billing invoice with duplicate facility fee charges. Nobody in finance returned my voicemail for an entire week.', department: 'Outpatient Clinic', rating: 1 },
  { text: 'Long waiting time at check-in, overcrowded lobby, broken elevator to the third floor, and outdated waiting chairs. Infrastructure badly needs upgrades.', department: 'Orthopedics', rating: 2 },
  { text: 'Staff at the reception desk were curt and unresponsive when asked about wait times. No communication regarding the two-hour appointment delay.', department: 'Pediatrics', rating: 2 },
  { text: 'Billing errors forced me to dispute the statement three times. Unacceptable hidden fees for routine outpatient lab work and consultation.', department: 'Cardiology', rating: 1 },
  { text: 'Discharge instructions were rushed and contradictory. No nurse checked back to clarify follow-up medication timing before we were sent home.', department: 'Maternity', rating: 2 },
  { text: 'The oncology infusion room ran ninety minutes behind schedule with cramped seating and a cold hallway. Exhausting delay for recovering patients.', department: 'Oncology', rating: 2 },
  { text: 'Emergency room floor had dirty linens left near the triage counter and poor restroom hygiene. Needs much stricter cleanliness supervision.', department: 'Emergency', rating: 1 },
  { text: 'Appointment portal crashed twice and phone lines kept dropping. Booking a basic pediatric follow-up took far too much effort.', department: 'Pediatrics', rating: 2 },
  { text: 'Terrible billing transparency — charged out-of-network facility fees at an in-network clinic. Extremely stressful and expensive mistake.', department: 'Emergency', rating: 1 },
  { text: 'Long waiting time in the pharmacy pickup line and slow nursing responsiveness during shift change. Overall treatment coordination felt fragmented.', department: 'Oncology', rating: 2 },
  { text: 'Doctor interrupted repeatedly and seemed annoyed by my questions about side effects. Lacked empathy and basic patient respect.', department: 'Cardiology', rating: 2 },
  { text: 'Parking garage was poorly lit, signage was confusing, and air conditioning barely worked in the outpatient wing during summer.', department: 'Outpatient Clinic', rating: 2 },
  { text: 'Waited three hours past my scheduled time only to be told the lab report had not arrived yet. Very poor appointment management.', department: 'Orthopedics', rating: 1 },
  { text: 'Nursing staff were visibly overworked and forgot to bring water and updated discharge paperwork twice before shift change.', department: 'Maternity', rating: 2 },
];

// Deterministic pseudo-random generator for reproducible benchmark builds
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatDateVariant(year: number, month: number, day: number, variant: number): string {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  switch (variant) {
    case 0:
    case 1:
    case 2:
    case 3:
      return `${year}-${mm}-${dd}`;
    case 4:
      return `${mm}/${dd}/${year}`;
    case 5:
      return `${year}/${mm}/${dd}`;
    default:
      return `${monthsShort[month - 1]} ${day}, ${year}`;
  }
}

export function generateSyntheticRawDataset(): RawReview[] {
  const rand = mulberry32(20260412);
  const rows: RawReview[] = [];
  const totalUnique = 156;

  // Weight recent months (Oct–Dec 2026) slightly heavier on Billing & Waiting Time complaints
  // so Stage 7 "Emerging Complaints" detects real, meaningful upward trends!
  for (let i = 1; i <= totalUnique; i++) {
    const id = `REV-${String(1000 + i)}`;
    const month = Math.min(12, Math.floor(rand() * 12) + 1);
    const day = Math.floor(rand() * 27) + 1;

    // Select sentiment distribution that varies realistically by month and hospital
    const hospitalIndex = Math.floor(rand() * HOSPITALS.length);
    const hospital = HOSPITALS[hospitalIndex];

    let negThreshold = 0.28;
    let neuThreshold = 0.48;
    if (month >= 10) {
      // Q4 surge in operational complaints (realistic trend story for analytics)
      negThreshold = 0.41;
      neuThreshold = 0.59;
    } else if (hospitalIndex === 0 || hospitalIndex === 2) {
      negThreshold = 0.34;
      neuThreshold = 0.53;
    } else if (hospitalIndex === 1) {
      negThreshold = 0.20;
      neuThreshold = 0.38;
    }

    const r = rand();
    let tpl: SeedTemplate;
    if (r < negThreshold) {
      // Slightly boost wait time & billing in Q4
      if (month >= 10 && rand() < 0.55) {
        const q4Pool = NEGATIVE_TEMPLATES.filter((t) =>
          /wait|billing|hold|charge|invoice|appointment|delay/i.test(t.text)
        );
        tpl = q4Pool[Math.floor(rand() * q4Pool.length)];
      } else {
        tpl = NEGATIVE_TEMPLATES[Math.floor(rand() * NEGATIVE_TEMPLATES.length)];
      }
    } else if (r < neuThreshold) {
      tpl = NEUTRAL_TEMPLATES[Math.floor(rand() * NEUTRAL_TEMPLATES.length)];
    } else {
      tpl = POSITIVE_TEMPLATES[Math.floor(rand() * POSITIVE_TEMPLATES.length)];
    }

    const VISIT_CONTEXTS = [
      'During my morning visit,',
      'On our weekday appointment,',
      'At the recent follow-up,',
      'Visiting with my family,',
      'During an urgent afternoon check-in,',
      'Following a specialist referral,',
      'On our first trip here,',
      'After being transferred upstairs,',
    ];
    const VISIT_CLOSERS_POS = [
      'Would happily return if needed.',
      'Left feeling reassured and informed.',
      'My family truly appreciated the effort.',
      'Easily one of our best clinic visits.',
      'Everything stayed organized from start to finish.',
      'Thank you to the entire care team.',
    ];
    const VISIT_CLOSERS_NEU = [
      'Met basic expectations for the visit.',
      'A fairly typical hospital visit overall.',
      'Some parts went well while others need polish.',
      'Adequate service for a routine checkup.',
    ];
    const VISIT_CLOSERS_NEG = [
      'Hope hospital administration reviews this soon.',
      'I plan to look for another facility next time.',
      'Very frustrating situation for patients and families.',
      'Needs immediate operational attention.',
      'Left feeling exhausted and unheard.',
    ];

    const opener = VISIT_CONTEXTS[(i * 3 + Math.floor(rand() * VISIT_CONTEXTS.length)) % VISIT_CONTEXTS.length];
    const closerPool =
      r < negThreshold ? VISIT_CLOSERS_NEG : r < neuThreshold ? VISIT_CLOSERS_NEU : VISIT_CLOSERS_POS;
    const closer = closerPool[(i + hospitalIndex) % closerPool.length];
    const visitMonthRef = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][month - 1];

    // Normalize weird dept label intentionally to showcase Stage 2 canonicalization
    let dept = tpl.department === 'Billing' ? 'Outpatient Clinic' : tpl.department;
    if (i % 19 === 0) dept = dept.toLowerCase() + '  ';
    if (i % 27 === 0) dept = dept.toUpperCase();

    // Build unique natural review body for each base record
    const bodyStart = tpl.text.startsWith('Dr.') ? tpl.text : `${tpl.text.charAt(0).toLowerCase()}${tpl.text.slice(1)}`;
    let reviewText = `${opener} ${bodyStart} ${closer}`;
    if (i % 4 === 0) reviewText = `${reviewText} [Ref: ${visitMonthRef} #${i}]`;

    // Introduce minor HTML/whitespace artifacts on a few rows for ETL demonstration
    if (i % 17 === 0) reviewText = `  <p>${reviewText}</p>   `;
    if (i % 23 === 0) reviewText = reviewText.replace(/\./g, '!! ');
    if (i % 31 === 0) reviewText = `${reviewText} ###`;

    // Vary hospital casing
    const hospitalVariant = hospital.casingVariants[i % hospital.casingVariants.length];

    // Rating defects on a small subset
    let ratingVal: string | number = tpl.rating;
    if (i === 42) ratingVal = 6; // out of range -> clamp to 5
    else if (i === 78) ratingVal = 0; // out of range -> clamp to 1
    else if (i === 115) ratingVal = ''; // missing rating -> null
    else if (i === 134) ratingVal = '4.5'; // float string -> normalize to 5

    // Slight natural date variation
    const dateStr = formatDateVariant(2026, month, day, i % 7);

    rows.push({
      Review_ID: id,
      Patient_Review: reviewText,
      Hospital_Name: hospitalVariant,
      Department: dept,
      Review_Date: dateStr,
      Rating: ratingVal,
      Location: hospital.location,
      Data_Source: 'Synthetic Benchmark',
      isSynthetic: true,
    });
  }

  // Inject intentional dirty records to prove Stage 1 & Stage 2 robustness
  // 1) Duplicate Review_IDs (4 records)
  rows.push({ ...rows[4] });
  rows.push({ ...rows[19] });
  rows.push({ ...rows[55] });
  rows.push({ ...rows[92] });

  // 2) Duplicate review text under a different ID (3 records)
  rows.push({
    ...rows[12],
    Review_ID: 'REV-9001',
    Patient_Review: `  ${rows[12].Patient_Review.trim()}  `,
  });
  rows.push({
    ...rows[38],
    Review_ID: 'REV-9002',
    Patient_Review: rows[38].Patient_Review.replace(/<[^>]+>/g, ''),
  });
  rows.push({
    ...rows[71],
    Review_ID: 'REV-9003',
    Patient_Review: rows[71].Patient_Review.toLowerCase(),
  });

  // 3) Missing / empty / whitespace-only review text (4 records)
  rows.push({
    Review_ID: 'REV-9101',
    Patient_Review: '',
    Hospital_Name: 'Metro General Hospital',
    Department: 'Emergency',
    Review_Date: '2026-07-14',
    Rating: 2,
    Location: 'Chicago, IL',
    Data_Source: 'Synthetic Benchmark',
    isSynthetic: true,
  });
  rows.push({
    Review_ID: 'REV-9102',
    Patient_Review: '   \n\t  ',
    Hospital_Name: 'St. Jude Medical Center',
    Department: 'Cardiology',
    Review_Date: '2026-08-03',
    Rating: 4,
    Location: 'Boston, MA',
    Data_Source: 'Synthetic Benchmark',
    isSynthetic: true,
  });
  rows.push({
    Review_ID: 'REV-9103',
    Patient_Review: 'N/A',
    Hospital_Name: 'Lakeside Regional Hospital',
    Department: 'Orthopedics',
    Review_Date: '2026-09-22',
    Rating: 3,
    Location: 'Seattle, WA',
    Data_Source: 'Synthetic Benchmark',
    isSynthetic: true,
  });
  rows.push({
    Review_ID: 'REV-9104',
    Patient_Review: '---',
    Hospital_Name: 'Harborview Health Clinic',
    Department: 'Pediatrics',
    Review_Date: '2026-10-11',
    Rating: 1,
    Location: 'Austin, TX',
    Data_Source: 'Synthetic Benchmark',
    isSynthetic: true,
  });

  return rows;
}

export const SYNTHETIC_RAW_REVIEWS: RawReview[] = generateSyntheticRawDataset();
