import fs from 'node:fs';
import path from 'node:path';
import { db, type BookRow } from './db.ts';

export const STORAGE_ROOT = process.env.STORAGE_DIR
  ? path.resolve(process.env.STORAGE_DIR)
  : path.resolve(process.cwd(), 'storage');
export const COVERS_DIR = path.join(STORAGE_ROOT, 'covers');
export const PDFS_DIR = path.join(STORAGE_ROOT, 'pdfs');

interface CoverSpec {
  filename: string;
  bg1: string;
  bg2: string;
  accent: string;
  tag: string;
  titleLines: string[];
  subtitle: string;
  motifSvg: string;
}

const COVER_SPECS: Record<string, CoverSpec> = {
  'ai-tools-for-excel': {
    filename: 'cover_excel_ai.svg',
    bg1: '#11223D',
    bg2: '#1C355A',
    accent: '#E07A4F',
    tag: 'PRODUCTIVITY',
    titleLines: ['AI Tools for', 'Excel Mastery'],
    subtitle: 'Formulas Without Memorising',
    motifSvg: `
      <rect x="42" y="260" width="216" height="98" rx="8" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
      <line x1="42" y1="292" x2="258" y2="292" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
      <line x1="42" y1="324" x2="258" y2="324" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      <line x1="114" y1="260" x2="114" y2="358" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
      <line x1="186" y1="260" x2="186" y2="358" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
      <rect x="120" y="298" width="60" height="20" rx="3" fill="#E07A4F" opacity="0.88"/>
      <text x="54" y="280" fill="rgba(255,255,255,0.72)" font-family="sans-serif" font-size="10.5">=XLOOKUP(A2, ...)</text>
    `,
  },
  'presentations-in-minutes-with-ai': {
    filename: 'cover_presentations_ai.svg',
    bg1: '#1E2D45',
    bg2: '#3B3442',
    accent: '#E89B72',
    tag: 'STORYTELLING',
    titleLines: ['Presentations', 'in Minutes'],
    subtitle: 'Executive Slides With AI',
    motifSvg: `
      <rect x="42" y="258" width="216" height="102" rx="8" fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
      <rect x="58" y="276" width="84" height="8" rx="3" fill="#E89B72"/>
      <rect x="58" y="293" width="118" height="5" rx="2.5" fill="rgba(255,255,255,0.4)"/>
      <rect x="58" y="314" width="30" height="32" rx="3" fill="rgba(255,255,255,0.22)"/>
      <rect x="98" y="304" width="30" height="42" rx="3" fill="#E07A4F"/>
      <rect x="138" y="320" width="30" height="26" rx="3" fill="rgba(255,255,255,0.32)"/>
      <circle cx="216" cy="314" r="22" fill="none" stroke="#E89B72" stroke-width="5" stroke-dasharray="96 42"/>
    `,
  },
  'linkedin-growth-playbook-with-ai': {
    filename: 'cover_linkedin_ai.svg',
    bg1: '#10243C',
    bg2: '#1F3E61',
    accent: '#93C5FD',
    tag: 'CAREER',
    titleLines: ['LinkedIn Growth', 'Playbook'],
    subtitle: 'Profile, Posts & Outreach',
    motifSvg: `
      <rect x="42" y="258" width="216" height="100" rx="8" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
      <circle cx="80" cy="294" r="18" fill="#E07A4F"/>
      <rect x="112" y="280" width="118" height="8" rx="4" fill="rgba(255,255,255,0.82)"/>
      <rect x="112" y="296" width="84" height="6" rx="3" fill="#93C5FD" opacity="0.72"/>
      <path d="M60 338 L104 326 L146 333 L192 314 L236 320" fill="none" stroke="#93C5FD" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="192" cy="314" r="4" fill="#E07A4F"/>
    `,
  },
  'interview-success-with-ai': {
    filename: 'cover_interview_ai.svg',
    bg1: '#15253F',
    bg2: '#273D5E',
    accent: '#E07A4F',
    tag: 'CAREER',
    titleLines: ['Interview', 'Success With AI'],
    subtitle: 'STAR Answers & Mock Drills',
    motifSvg: `
      <rect x="42" y="260" width="164" height="42" rx="8" fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.18)"/>
      <rect x="58" y="274" width="112" height="5" rx="2.5" fill="rgba(255,255,255,0.72)"/>
      <rect x="58" y="286" width="76" height="5" rx="2.5" fill="rgba(255,255,255,0.38)"/>
      <rect x="94" y="314" width="164" height="44" rx="8" fill="#E07A4F"/>
      <rect x="110" y="328" width="120" height="5" rx="2.5" fill="#0F1E36"/>
      <rect x="110" y="340" width="84" height="5" rx="2.5" fill="rgba(15,30,54,0.6)"/>
    `,
  },
  'ai-research-and-report-writing-handbook': {
    filename: 'cover_research_ai.svg',
    bg1: '#162133',
    bg2: '#3B2C2A',
    accent: '#E8A587',
    tag: 'RESEARCH',
    titleLines: ['AI Research &', 'Report Writing'],
    subtitle: 'PDF Synthesis & Fact-Checking',
    motifSvg: `
      <rect x="48" y="256" width="138" height="104" rx="8" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
      <rect x="64" y="274" width="90" height="7" rx="3" fill="#E8A587"/>
      <rect x="64" y="292" width="102" height="5" rx="2.5" fill="rgba(255,255,255,0.5)"/>
      <rect x="64" y="306" width="84" height="5" rx="2.5" fill="rgba(255,255,255,0.38)"/>
      <rect x="64" y="320" width="94" height="5" rx="2.5" fill="rgba(255,255,255,0.38)"/>
      <circle cx="212" cy="312" r="26" fill="#0F1E36" stroke="#E07A4F" stroke-width="3.5"/>
      <line x1="230" y1="330" x2="246" y2="346" stroke="#E07A4F" stroke-width="4" stroke-linecap="round"/>
    `,
  },
  'start-a-side-income-with-ai': {
    filename: 'cover_side_income_ai.svg',
    bg1: '#1B2438',
    bg2: '#46332C',
    accent: '#E9C46A',
    tag: 'SIDE INCOME',
    titleLines: ['Start a Side', 'Income With AI'],
    subtitle: 'Weekend Services Playbook',
    motifSvg: `
      <rect x="42" y="260" width="216" height="98" rx="8" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
      <rect x="62" y="322" width="34" height="24" rx="3" fill="rgba(255,255,255,0.28)"/>
      <rect x="108" y="306" width="34" height="40" rx="3" fill="rgba(255,255,255,0.45)"/>
      <rect x="154" y="288" width="34" height="58" rx="3" fill="#E07A4F"/>
      <rect x="200" y="274" width="34" height="72" rx="3" fill="#E9C46A"/>
    `,
  },
  'how-to-talk-to-girls': {
    filename: 'cover_love_talk.svg',
    bg1: '#3D1E26',
    bg2: '#6B3340',
    accent: '#E8B4BC',
    tag: 'LOVE & RELATIONSHIPS',
    titleLines: ['How to Talk', 'to Girls'],
    subtitle: 'Confidence & Natural Conversation',
    motifSvg: `
      <circle cx="150" cy="308" r="46" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
      <circle cx="172" cy="308" r="32" fill="none" stroke="#E8B4BC" stroke-width="1.5" opacity="0.8"/>
    `,
  },
  'the-art-of-flirting': {
    filename: 'cover_love_flirting.svg',
    bg1: '#2D1A2B',
    bg2: '#5B2A42',
    accent: '#F0B7A4',
    tag: 'LOVE & RELATIONSHIPS',
    titleLines: ['The Art of', 'Flirting'],
    subtitle: 'Playful & Respectful Communication',
    motifSvg: `
      <path d="M90 340 Q150 265 210 340" fill="none" stroke="#F0B7A4" stroke-width="2" opacity="0.85"/>
      <circle cx="150" cy="296" r="6" fill="#F0B7A4"/>
    `,
  },
  'understanding-love': {
    filename: 'cover_love_understanding.svg',
    bg1: '#2E1E21',
    bg2: '#5D3439',
    accent: '#E7CFC2',
    tag: 'LOVE & RELATIONSHIPS',
    titleLines: ['Understanding', 'Love'],
    subtitle: 'Attraction, Trust & Connection',
    motifSvg: `
      <rect x="108" y="274" width="38" height="72" rx="19" fill="rgba(231,207,194,0.85)"/>
      <rect x="154" y="288" width="38" height="58" rx="19" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.35)"/>
    `,
  },
  'long-distance-love': {
    filename: 'cover_love_distance.svg',
    bg1: '#1E1B31',
    bg2: '#4A2C46',
    accent: '#E8A8B6',
    tag: 'LOVE & RELATIONSHIPS',
    titleLines: ['Long-Distance', 'Love'],
    subtitle: 'Stay Strong Across Any Distance',
    motifSvg: `
      <circle cx="88" cy="312" r="8" fill="#E8A8B6"/>
      <circle cx="212" cy="312" r="8" fill="#E8A8B6"/>
      <path d="M96 312 Q150 272 204 312" fill="none" stroke="rgba(232,168,182,0.75)" stroke-width="2" stroke-dasharray="5 5"/>
    `,
  },
  'first-date-confidence': {
    filename: 'cover_love_first_date.svg',
    bg1: '#29201F',
    bg2: '#543A35',
    accent: '#E8D1BE',
    tag: 'LOVE & RELATIONSHIPS',
    titleLines: ['First Date', 'Confidence'],
    subtitle: 'Prepare Well & Leave a Warm Impression',
    motifSvg: `
      <rect x="92" y="276" width="116" height="68" rx="8" fill="none" stroke="#E8D1BE" stroke-width="1.5" opacity="0.7"/>
      <line x1="112" y1="300" x2="188" y2="300" stroke="rgba(255,255,255,0.45)" stroke-width="1.5"/>
      <line x1="126" y1="320" x2="174" y2="320" stroke="#E8D1BE" stroke-width="1.5"/>
    `,
  },
};

const GENERATED_LOVE_COVERS: Record<string, { target: string; sourcePrefix: string }> = {
  'how-to-talk-to-girls': { target: 'cover_love_talk_art.jpg', sourcePrefix: 'love_talk_cover_art_' },
  'the-art-of-flirting': { target: 'cover_love_flirting_art.jpg', sourcePrefix: 'love_flirting_cover_art_' },
  'understanding-love': { target: 'cover_love_understanding_art.jpg', sourcePrefix: 'love_understanding_cover_art_' },
  'long-distance-love': { target: 'cover_love_distance_art.jpg', sourcePrefix: 'love_distance_cover_art_' },
  'first-date-confidence': { target: 'cover_love_first_date_art.jpg', sourcePrefix: 'love_first_date_cover_art_' },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildCoverSvg(spec: CoverSpec): string {
  const startY = spec.titleLines.length >= 3 ? 128 : 146;
  const stepY = spec.titleLines.length >= 3 ? 32 : 35;
  const titleMarkup = spec.titleLines
    .map(
      (line, idx) =>
        `<text x="36" y="${startY + idx * stepY}" fill="#FFFFFF" font-family="Georgia, 'Times New Roman', serif" font-size="${spec.titleLines.length >= 3 ? 25 : 27}" font-weight="600" letter-spacing="-0.3">${escapeXml(line)}</text>`
    )
    .join('\n  ');

  const subtitleY = startY + spec.titleLines.length * stepY + 10;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450" width="1024" height="1536" role="img" aria-label="${escapeXml(spec.titleLines.join(' '))}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${spec.bg1}"/>
      <stop offset="100%" stop-color="${spec.bg2}"/>
    </linearGradient>
  </defs>
  <rect width="300" height="450" rx="10" fill="url(#bg)"/>
  <rect x="0" y="0" width="10" height="450" fill="rgba(0,0,0,0.24)"/>
  <rect x="36" y="42" width="36" height="3" rx="1.5" fill="${spec.accent}"/>
  <text x="36" y="68" fill="${spec.accent}" font-family="system-ui, -apple-system, sans-serif" font-size="10.5" font-weight="600" letter-spacing="1.4">${escapeXml(spec.tag)}</text>
  ${titleMarkup}
  <text x="36" y="${subtitleY}" fill="rgba(255,255,255,0.78)" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="400">${escapeXml(spec.subtitle)}</text>
  <g transform="translate(0, 36)">
    ${spec.motifSvg}
  </g>
  <text x="36" y="426" fill="rgba(255,255,255,0.58)" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="600" letter-spacing="1">WE10X DIGITAL EDITION</text>
</svg>`;
}

function escapePdfText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, '-');
}

function wrapText(text: string, maxChars = 76): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > maxChars) {
      if (current) lines.push(current.trim());
      current = w;
    } else {
      current = (current + ' ' + w).trim();
    }
  }
  if (current) lines.push(current.trim());
  return lines;
}

export function buildDigitalBookPdf(book: {
  title: string;
  subtitle: string;
  category: string;
  description: string;
  page_count: number;
  is_combo?: number;
}): Buffer {
  const pagesContent: string[] = [];

  const isLoveBook = book.category.toLowerCase().includes('love') || book.category.toLowerCase().includes('relationship');

  // Page 1: Cover / Title Page
  const p1Lines = [
    'BT',
    '/F2 12 Tf 56 750 Td (WE10X DIGITAL EDITION  |  ' + escapePdfText(book.category.toUpperCase()) + ') Tj',
    '/F2 22 Tf 0 -44 Td (' + escapePdfText(book.title) + ') Tj',
    '/F1 12 Tf 0 -28 Td (' + escapePdfText(book.subtitle || (isLoveBook ? 'Practical Guide to Confidence & Meaningful Connection' : 'Practical AI Guide for Working Professionals')) + ') Tj',
    '/F1 11 Tf 0 -34 Td (About This Edition:) Tj',
  ];
  for (const line of wrapText(book.description, 78)) {
    p1Lines.push('0 -16 Td (' + escapePdfText(line) + ') Tj');
  }
  p1Lines.push('0 -30 Td (Licensed exclusively to the verified purchaser via WE10X.) Tj');
  p1Lines.push('0 -18 Td (Full structured length: ' + book.page_count + ' practical pages & real-life examples.) Tj');
  p1Lines.push('ET');
  pagesContent.push(p1Lines.join('\n'));

  // Page 2: Tailored Core Framework
  const p2Lines = isLoveBook
    ? [
        'BT',
        '/F2 16 Tf 56 740 Td (Core Communication & Confidence Principles) Tj',
        '/F1 11 Tf 0 -26 Td (1. Be Calm, Genuine, and Present) Tj',
        '0 -16 Td (Real confidence comes from relaxing into the moment and listening closely,) Tj',
        '0 -16 Td (not from memorizing scripted lines or trying to impress too hard.) Tj',
        '0 -28 Td (2. Lead With Curiosity & Respect) Tj',
        '0 -16 Td (- Ask simple open questions tied to what you both share in the moment.) Tj',
        '0 -16 Td (- Notice comfort, tone, and body language - respectful space builds trust.) Tj',
        '0 -16 Td (- Keep humor light, warm, and never at the other person\'s expense.) Tj',
        '0 -30 Td (3. Reflection Checklist Before You Reach Out or Meet) Tj',
        '0 -16 Td (- Am I communicating clearly and honestly about what I feel?) Tj',
        '0 -16 Td (- Am I giving space for a relaxed two-way conversation?) Tj',
        '0 -16 Td (- Am I showing up consistently in small everyday moments?) Tj',
        'ET',
      ]
    : [
        'BT',
        '/F2 16 Tf 56 740 Td (Core Workflow & Copy-Paste Prompts) Tj',
        '/F1 11 Tf 0 -26 Td (1. Define the Outcome Clearly) Tj',
        '0 -16 Td (Start every AI prompt with your role, your target audience, and the exact output format.) Tj',
        '0 -28 Td (2. Reusable Prompt Template:) Tj',
        '/F2 10 Tf 0 -18 Td ("Act as an experienced specialist in ' + escapePdfText(book.category) + '. I need to complete:) Tj',
        '0 -15 Td ([Insert your specific task]. Here is my context: [paste raw notes or columns].) Tj',
        '0 -15 Td (Provide a step-by-step output I can use immediately without technical jargon.") Tj',
        '/F1 11 Tf 0 -30 Td (3. Verification Checklist Before Sending) Tj',
        '0 -16 Td (- Verify numbers, rupee amounts, and dates against your source file.) Tj',
        '0 -16 Td (- Adapt tone so it sounds natural and concise for workplace communication.) Tj',
        '0 -16 Td (- Save working prompts in your personal team cheat sheet for repeat tasks.) Tj',
        'ET',
      ];
  pagesContent.push(p2Lines.join('\n'));

  // Assemble clean valid PDF 1.4
  const objects: string[] = [];
  const pageObjIds: number[] = [];
  let nextObjId = 5;
  for (let i = 0; i < pagesContent.length; i++) {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjIds.push(pageId);
    const stream = pagesContent[i];
    objects.push(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`);
    objects.push(`${contentId} 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`);
  }

  const headerObjs = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`,
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`,
  ];

  const allObjs = [...headerObjs, ...objects].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

  const chunks: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let bytePos = Buffer.byteLength(chunks[0], 'utf8');

  for (const obj of allObjs) {
    offsets.push(bytePos);
    chunks.push(obj);
    bytePos += Buffer.byteLength(obj, 'utf8');
  }

  const xrefOffset = bytePos;
  const totalObjs = allObjs.length + 1;
  let xref = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  const trailer = `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(xref, trailer);

  return Buffer.from(chunks.join(''), 'utf8');
}

export function buildSampleChapterPdf(book: {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  description: string;
  page_count: number;
}): Buffer {
  const sampleChapters: Record<
    string,
    { toc: string[]; excerptTitle: string; excerptLines: string[]; promptSample: string[] }
  > = {
    'ai-tools-for-excel': {
      toc: [
        'Chapter 1: Plain-English Formulas Without Memorising Syntax (p. 4)',
        'Chapter 2: XLOOKUP, INDEX-MATCH & Multi-Sheet Merging (p. 22)',
        'Chapter 3: Cleaning Messy Exports, Dates & Currency Formats (p. 44)',
        'Chapter 4: Instant Pivot Summaries & Weekly MIS Reports (p. 68)',
        'Chapter 5: Debugging #N/A, #VALUE! & Broken References (p. 90)',
      ],
      excerptTitle: 'Sample Page: Writing Accurate XLOOKUP Formulas in 20 Seconds',
      excerptLines: [
        'Stop guessing column indices or debugging nested IF blocks by hand.',
        'Describe your exact sheet layout in three short sentences: tab names,',
        'matching ID column, and what value to return when a row is missing.',
      ],
      promptSample: [
        'Prompt Template:',
        '"I have Sheet1 (col A: Employee ID, col D: Gross CTC) and Sheet2 (col B: ID).',
        'Write an Excel XLOOKUP formula for Sheet2 col E that fetches Gross CTC',
        'from Sheet1 and returns "Pending" if the ID is missing. Explain how to drag it down."',
      ],
    },
    'presentations-in-minutes-with-ai': {
      toc: [
        'Chapter 1: The 5-Slide Executive Storyline Framework (p. 5)',
        'Chapter 2: Turning Raw Meeting Notes into Slide Outlines (p. 24)',
        'Chapter 3: Tightening Cluttered Bullets into Action Titles (p. 42)',
        'Chapter 4: Chart Callouts & Quarterly Review Decks (p. 64)',
        'Chapter 5: Pre-Meeting Q&A Prep & Speaker Notes (p. 80)',
      ],
      excerptTitle: 'Sample Page: Converting Meeting Notes into a 10-Slide QBR Outline',
      excerptLines: [
        'Great decks lead with the takeaway in every slide title, not generic labels',
        'like "Overview" or "Metrics". Paste your raw notes and ask AI to output',
        '10 action-led slide titles with three crisp bullets and one visual cue each.',
      ],
      promptSample: [
        'Prompt Template:',
        '"Convert these rough notes into a 10-slide monthly review outline for leadership.',
        'For each slide provide: (1) an insight-led headline, (2) max 3 bullets under 12 words,',
        'and (3) what chart or table belongs on the right half of the slide."',
      ],
    },
    'linkedin-growth-playbook-with-ai': {
      toc: [
        'Chapter 1: Recruiter-Ready Headline & About Section Positioning (p. 4)',
        'Chapter 2: Turning Daily Work Wins into Natural LinkedIn Posts (p. 26)',
        'Chapter 3: Authentic Hooks Without Cringe or Buzzwords (p. 48)',
        'Chapter 4: Non-Spammy Referral & Hiring Manager DMs (p. 72)',
        'Chapter 5: 30-Minute Weekly Consistency System (p. 88)',
      ],
      excerptTitle: 'Sample Page: Rewriting Your Headline So Recruiters Find You Faster',
      excerptLines: [
        'Most Indian professionals list only their job title. Pair your role with',
        'the core tools you use and the measurable business outcome you support,',
        'using keywords hiring managers actually type into LinkedIn search.',
      ],
      promptSample: [
        'Prompt Template:',
        '"Here is my current role, key skills, and 3 achievements: [paste details].',
        'Write 5 LinkedIn headline options under 180 characters tailored for Indian recruiters.',
        'Keep the tone direct, credible, and free of buzzwords like "visionary" or "guru"."',
      ],
    },
    'interview-success-with-ai': {
      toc: [
        'Chapter 1: Mapping Your Resume to Any Job Description in 5 Mins (p. 5)',
        'Chapter 2: Building Crisp STAR Stories from Real Projects (p. 28)',
        'Chapter 3: Running Realistic AI Mock Interviews (HR & Manager) (p. 54)',
        'Chapter 4: Handling Tricky Questions: Gaps, Switches & Failures (p. 82)',
        'Chapter 5: Calm CTC & Joining Bonus Negotiation Scripts (p. 102)',
      ],
      excerptTitle: 'Sample Page: Structuring a 90-Second STAR Answer That Lands',
      excerptLines: [
        'Interviewers lose interest when answers ramble for four minutes on background.',
        'Spend 20% of your answer on Situation & Task, 50% on your specific Action,',
        'and 30% on the concrete business Result.',
      ],
      promptSample: [
        'Prompt Template:',
        '"Act as a hiring manager for [Role] at a mid-size Indian tech/services firm.',
        'Turn my rough project notes below into a tight 90-second STAR answer,',
        'then ask me 2 tough follow-up questions I should prepare for."',
      ],
    },
    'ai-research-and-report-writing-handbook': {
      toc: [
        'Chapter 1: Digesting 40-Page PDFs & Policy Docs in Minutes (p. 6)',
        'Chapter 2: Structured Competitor & Market Brief Templates (p. 32)',
        'Chapter 3: Executive Memo Formatting for Busy Managers (p. 58)',
        'Chapter 4: Fact-Checking Numbers & Eliminating AI Hallucinations (p. 84)',
        'Chapter 5: Reusable Weekly Research Workflows (p. 106)',
      ],
      excerptTitle: 'Sample Page: Zero-Guesswork Verification Checklist for Reports',
      excerptLines: [
        'Never paste AI numbers or citations straight into a client document.',
        'Force the model to quote exact page numbers or flag missing data as',
        '"[Verify Source]" before you send any report to leadership.',
      ],
      promptSample: [
        'Prompt Template:',
        '"Read the attached report excerpt and extract: (1) top 5 takeaways, (2) key INR/percentage',
        'figures with the exact sentence they came from, and (3) open risks.',
        'If a figure is missing from the text, write [NOT SPECIFIED] instead of guessing."',
      ],
    },
    'how-to-talk-to-girls': {
      toc: [
        'Chapter 1: Staying Calm & Grounded Before You Say Hello (p. 4)',
        'Chapter 2: Natural Conversation Openers Anywhere (p. 24)',
        'Chapter 3: Moving Smoothly Past Small Talk (p. 48)',
        'Chapter 4: Active Listening & Confident Body Language (p. 72)',
        'Chapter 5: Reading Comfort Levels & Respectful Space (p. 92)',
      ],
      excerptTitle: 'Sample Page: Starting a Conversation Without Scripted Lines',
      excerptLines: [
        'The easiest conversations begin with something you both genuinely notice',
        'in the moment. Keep your voice relaxed, smile naturally, and ask one',
        'simple open question instead of trying to sound overly rehearsed.',
      ],
      promptSample: [
        'Quick Practice Checklist:',
        '- Make a relaxed observation about the place, event, or shared context.',
        '- Listen closely to the answer and respond to a detail she mentioned.',
        '- Pay attention to comfort and tone - graceful warmth always stands out.',
      ],
    },
    'the-art-of-flirting': {
      toc: [
        'Chapter 1: What Makes Playful Energy Feel Safe & Warm (p. 4)',
        'Chapter 2: Sincere Compliments That Actually Stand Out (p. 24)',
        'Chapter 3: Light Banter & Teasing Without Crossing Lines (p. 46)',
        'Chapter 4: Building Chemistry Over Text Naturally (p. 68)',
        'Chapter 5: Eye Contact, Timing & Reading the Room (p. 86)',
      ],
      excerptTitle: 'Sample Page: Giving a Compliment That Feels Genuine',
      excerptLines: [
        'Skip generic lines anyone could say. Notice something intentional -',
        'her sense of humor, energy, style choice, or perspective - and say it',
        'simply without expecting anything in return.',
      ],
      promptSample: [
        'Respectful Flirting Rule:',
        '- Keep humor light, playful, and never at the other person\'s expense.',
        '- Match her energy and pace so both of you feel comfortable.',
        '- A relaxed pause and genuine smile say more than ten clever lines.',
      ],
    },
    'understanding-love': {
      toc: [
        'Chapter 1: How Attraction Turns Into Emotional Safety (p. 6)',
        'Chapter 2: Everyday Trust Without Guessing or Insecurity (p. 30)',
        'Chapter 3: Speaking Your Feelings Calmly & Clearly (p. 56)',
        'Chapter 4: Handling Disagreements Without Hurting Each Other (p. 82)',
        'Chapter 5: Healthy Boundaries That Build Lasting Care (p. 104)',
      ],
      excerptTitle: 'Sample Page: Why Consistency Builds Deeper Trust Than Grand Gestures',
      excerptLines: [
        'Lasting love rarely comes from one dramatic moment. It grows from',
        'keeping small promises, listening without rushing to fix everything,',
        'and staying respectful even when you disagree.',
      ],
      promptSample: [
        'Relationship Reflection Check:',
        '- Do I express appreciation clearly during ordinary weekdays?',
        '- When something bothers me, do I speak calmly instead of shutting down?',
        '- Are we both making room for honest, judgment-free conversations?',
      ],
    },
    'long-distance-love': {
      toc: [
        'Chapter 1: Setting Communication Rhythms That Fit Both Schedules (p. 4)',
        'Chapter 2: Meaningful Video Calls Beyond "How Was Your Day?" (p. 28)',
        'Chapter 3: Stopping Text Misunderstandings & Overthinking (p. 52)',
        'Chapter 4: Keeping Trust & Warmth Across Different Cities (p. 76)',
        'Chapter 5: Planning Visits & A Clear Shared Future (p. 96)',
      ],
      excerptTitle: 'Sample Page: Fixing Misunderstandings Before They Grow Over Text',
      excerptLines: [
        'Short text messages hide tone and warmth. When a sensitive topic comes up,',
        'pause the long typing thread and switch to a quick voice note or calm',
        'five-minute call so you hear each other clearly.',
      ],
      promptSample: [
        'Weekly Distance Habit:',
        '- Pick one unhurried weekly call to talk about life, not just logistics.',
        '- Share small photo moments from your ordinary day to stay connected.',
        '- Always keep one realistic next visit or milestone on the calendar.',
      ],
    },
    'first-date-confidence': {
      toc: [
        'Chapter 1: Picking a Comfortable Spot & Simple Outfit (p. 4)',
        'Chapter 2: Calming Pre-Date Nerves in 10 Minutes (p. 22)',
        'Chapter 3: Easy Conversation Topics That Flow Naturally (p. 44)',
        'Chapter 4: Polite Etiquette & Leaving a Warm Impression (p. 66)',
        'Chapter 5: Natural Follow-Up Texts After the Date (p. 84)',
      ],
      excerptTitle: 'Sample Page: Turning First-Date Nerves Into Calm Curiosity',
      excerptLines: [
        'Instead of worrying "Will she like me?", shift your focus to a simpler,',
        'calmer question: "Do we enjoy talking together?" That mindset removes',
        'pressure instantly and helps your real personality shine.',
      ],
      promptSample: [
        'Before You Head Out:',
        '- Arrive 5 minutes early so you feel settled and unhurried.',
        '- Put your phone face down on silent and stay fully present.',
        '- End with a clear, warm thank-you and a simple honest follow-up text.',
      ],
    },
  };

  const isLoveSample =
    book.category.toLowerCase().includes('love') || book.category.toLowerCase().includes('relationship');

  const fallbackSample = isLoveSample
    ? {
        toc: [
          'Chapter 1: Calm Confidence & Respectful Communication (p. 5)',
          'Chapter 2: Starting Natural Conversations With Ease (p. 28)',
          'Chapter 3: Building Trust & Emotional Connection (p. 54)',
          'Chapter 4: Practical Reflection Checklists (p. 80)',
        ],
        excerptTitle: 'Sample Page: Calm, Genuine Connection',
        excerptLines: [
          'Real confidence comes from staying relaxed, curious, and respectful -',
          'never from memorizing awkward scripts or pretending to be someone else.',
        ],
        promptSample: [
          'Key Takeaway:',
          '- Listen closely and speak clearly about what matters to you.',
          '- Give both people comfortable space for an easy two-way conversation.',
        ],
      }
    : {
        toc: [
          'Chapter 1: Core Workplace Foundations & Prompt Structure (p. 5)',
          'Chapter 2: Step-by-Step Daily Workflows & Templates (p. 28)',
          'Chapter 3: Real Indian Workplace Case Walkthroughs (p. 54)',
          'Chapter 4: Quality & Accuracy Verification Checklists (p. 80)',
        ],
        excerptTitle: 'Sample Page: The 3-Part Outcome Prompt Formula',
        excerptLines: [
          'Every high-quality AI output starts with clear context, role framing,',
          'and explicit formatting rules so you spend less time editing drafts.',
        ],
        promptSample: [
          'Prompt Template:',
          '"Act as a senior specialist. Here is my task, audience, and raw notes.',
          'Give me a structured draft in plain English with clear action bullets."',
        ],
      };

  const meta = sampleChapters[book.slug] || fallbackSample;

  const p1 = [
    'BT',
    '/F2 11 Tf 56 760 Td (WE10X FREE SAMPLE CHAPTER  |  ' + escapePdfText(book.category.toUpperCase()) + ') Tj',
    '/F2 20 Tf 0 -40 Td (' + escapePdfText(book.title) + ') Tj',
    '/F1 11.5 Tf 0 -24 Td (' + escapePdfText(book.subtitle || (isLoveSample ? 'Practical Guide to Confidence & Meaningful Connection' : 'Practical AI Guide for Indian Professionals')) + ') Tj',
    '/F2 13 Tf 0 -40 Td (Table of Contents (Full Edition: ' + book.page_count + ' Pages)) Tj',
  ];
  for (const ch of meta.toc) {
    p1.push('/F1 10.5 Tf 0 -20 Td (' + escapePdfText(ch) + ') Tj');
  }
  p1.push('/F1 10 Tf 0 -36 Td (Unlock the complete edition at we10x.tech) Tj');
  p1.push('ET');

  const p2 = [
    'BT',
    '/F2 14 Tf 56 750 Td (' + escapePdfText(meta.excerptTitle) + ') Tj',
  ];
  for (const line of meta.excerptLines) {
    p2.push('/F1 11 Tf 0 -20 Td (' + escapePdfText(line) + ') Tj');
  }
  p2.push('/F2 12 Tf 0 -34 Td (' + escapePdfText(meta.promptSample[0] || 'Prompt Template:') + ') Tj');
  for (const pLine of meta.promptSample.slice(1)) {
    p2.push('/F1 10.5 Tf 0 -18 Td (' + escapePdfText(pLine) + ') Tj');
  }
  p2.push('/F1 10 Tf 0 -40 Td (WE10X Sample Preview - Visit we10x.tech for instant digital access after payment.) Tj');
  p2.push('ET');

  const pagesContent = [p1.join('\n'), p2.join('\n')];
  const objects: string[] = [];
  const pageObjIds: number[] = [];
  let nextObjId = 5;
  for (let i = 0; i < pagesContent.length; i++) {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjIds.push(pageId);
    const stream = pagesContent[i];
    objects.push(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`);
    objects.push(`${contentId} 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`);
  }

  const headerObjs = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`,
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n`,
  ];

  const allObjs = [...headerObjs, ...objects].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  const chunks: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let bytePos = Buffer.byteLength(chunks[0], 'utf8');

  for (const obj of allObjs) {
    offsets.push(bytePos);
    chunks.push(obj);
    bytePos += Buffer.byteLength(obj, 'utf8');
  }

  const xrefOffset = bytePos;
  const totalObjs = allObjs.length + 1;
  let xref = `xref\n0 ${totalObjs}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    xref += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  const trailer = `trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(xref, trailer);

  return Buffer.from(chunks.join(''), 'utf8');
}

interface DefaultBookSeed {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  highlights?: string;
  category: string;
  original_price: number;
  discounted_price: number;
  page_count: number;
  is_bestseller: number;
  is_combo: number;
}

const DEFAULT_BOOKS: DefaultBookSeed[] = [
  {
    slug: 'ai-tools-for-excel',
    title: 'AI Tools for Excel: Formulas Without Memorising',
    subtitle: 'Clean messy sheets, build dashboards & automate reports in minutes',
    description:
      'Stop hunting through forums for nested XLOOKUP, IF, or Pivot logic. This practical guide gives you plain-English AI workflows and copy-paste prompts to write accurate Excel formulas, clean raw exports, and build weekly MIS reports faster.',
    category: 'Productivity',
    original_price: 499,
    discounted_price: 99,
    page_count: 112,
    is_bestseller: 1,
    is_combo: 0,
  },
  {
    slug: 'presentations-in-minutes-with-ai',
    title: 'Presentations in Minutes with AI',
    subtitle: 'Turn raw notes into crisp executive decks without late nights',
    description:
      'Learn how to structure compelling business storylines, convert meeting notes into slide-by-slide outlines, tighten cluttered bullet points, and generate clean visual hierarchy for reviews, pitches, and client updates.',
    category: 'Productivity',
    original_price: 499,
    discounted_price: 99,
    page_count: 96,
    is_bestseller: 0,
    is_combo: 0,
  },
  {
    slug: 'linkedin-growth-playbook-with-ai',
    title: 'LinkedIn Growth Playbook with AI',
    subtitle: 'Sharper profile positioning, authentic posts & recruiter outreach',
    description:
      'Build a standout LinkedIn profile and weekly content habit without sounding robotic. Includes headline frameworks, authentic post templates tailored for Indian professionals, and non-spammy DM outreach scripts.',
    category: 'Career',
    original_price: 499,
    discounted_price: 99,
    page_count: 104,
    is_bestseller: 1,
    is_combo: 0,
  },
  {
    slug: 'interview-success-with-ai',
    title: 'Interview Success with AI',
    subtitle: 'STAR story builders, realistic mock drills & salary negotiation scripts',
    description:
      'Walk into HR and hiring manager rounds prepared. Use structured AI mock interview prompts to sharpen your STAR answers, map your resume to any job description, and practice confident CTC negotiation.',
    category: 'Career',
    original_price: 499,
    discounted_price: 99,
    page_count: 118,
    is_bestseller: 1,
    is_combo: 0,
  },
  {
    slug: 'ai-research-and-report-writing-handbook',
    title: 'AI Research and Report Writing Handbook',
    subtitle: 'Synthesise long PDFs, verify claims & draft executive summaries',
    description:
      'Cut hours off market research, competitor teardowns, and policy summaries. Includes repeatable prompts for digesting lengthy documents, structuring clear executive memos, and running fast accuracy checks before you hit send.',
    category: 'Productivity',
    original_price: 499,
    discounted_price: 99,
    page_count: 124,
    is_bestseller: 0,
    is_combo: 0,
  },
  {
    slug: 'start-a-side-income-with-ai',
    title: 'Start a Side Income with AI',
    subtitle: 'Practical weekend service ideas, client proposals & delivery systems',
    description:
      'A grounded blueprint for working professionals and students who want to offer real AI-assisted services—content, decks, research, and spreadsheet automation—with pricing guides, outreach templates, and delivery checklists.',
    category: 'Side Income',
    original_price: 499,
    discounted_price: 99,
    page_count: 132,
    is_bestseller: 0,
    is_combo: 0,
  },
  // Love & Relationships Collection (kept separate from AI Books)
  {
    slug: 'how-to-talk-to-girls',
    title: 'How to Talk to Girls',
    subtitle: 'Build confidence and start conversations naturally.',
    description:
      'Stop overthinking what to say first. This practical, respectful guide teaches you how to stay calm, read social cues, start natural conversations anywhere, keep things flowing past small talk, and speak with genuine confidence—without awkward scripts or fake lines.',
    highlights:
      'Build real everyday confidence before you say hello\nNatural openers for college, cafes, and social events\nHow to listen actively and avoid awkward silences\nReading comfort levels and body language respectfully',
    category: 'Love & Relationships',
    original_price: 499,
    discounted_price: 99,
    page_count: 108,
    is_bestseller: 1,
    is_combo: 0,
  },
  {
    slug: 'the-art-of-flirting',
    title: 'The Art of Flirting',
    subtitle: 'Learn playful and respectful communication.',
    description:
      'Good flirting feels light, warm, and comfortable for both people. Learn how to give sincere compliments, use playful banter naturally, hold confident eye contact, create chemistry over text, and always stay respectful and grounded.',
    highlights:
      'Playful banter techniques that never feel forced\nHow to give genuine compliments that stand out\nWarm texting tips to keep spark alive between meetings\nClear boundaries for respectful, comfortable flirting',
    category: 'Love & Relationships',
    original_price: 499,
    discounted_price: 99,
    page_count: 102,
    is_bestseller: 1,
    is_combo: 0,
  },
  {
    slug: 'understanding-love',
    title: 'Understanding Love',
    subtitle: 'Learn attraction, trust and emotional connection.',
    description:
      'Move beyond surface attraction and understand what makes relationships truly last. This easy-to-read guide breaks down emotional safety, building deep trust, communicating feelings calmly during disagreements, and nurturing lasting care.',
    highlights:
      'How real attraction grows into deep emotional connection\nBuilding everyday trust without insecurity or guessing\nSimple ways to handle disagreements calmly\nHealthy boundaries that protect both partners',
    category: 'Love & Relationships',
    original_price: 499,
    discounted_price: 99,
    page_count: 124,
    is_bestseller: 1,
    is_combo: 0,
  },
  {
    slug: 'long-distance-love',
    title: 'Long-Distance Love',
    subtitle: 'Keep relationships strong across distances.',
    description:
      'Distance tests communication, patience, and trust—but with the right habits it can bring two people closer. Discover practical routines for meaningful video calls, overcoming overthinking, planning memorable visits, and building a clear shared future.',
    highlights:
      'Weekly call & messaging habits that keep you close\nHandling misunderstandings over text before they grow\nRebuilding reassurance and trust across different cities\nMaking visits and future plans stress-free',
    category: 'Love & Relationships',
    original_price: 499,
    discounted_price: 99,
    page_count: 112,
    is_bestseller: 0,
    is_combo: 0,
  },
  {
    slug: 'first-date-confidence',
    title: 'First Date Confidence',
    subtitle: 'Prepare for dates and make a good impression.',
    description:
      'Walk into your first date feeling relaxed, prepared, and genuinely yourself. Covers picking a comfortable venue, simple dressing tips, calming pre-date nerves, fun conversation topics, polite etiquette, and natural follow-up texts afterward.',
    highlights:
      'Choosing the right date spot and simple outfit\nQuick habits to calm nerves before you arrive\nEasy conversation topics that build instant comfort\nNatural follow-up messages after a great first date',
    category: 'Love & Relationships',
    original_price: 499,
    discounted_price: 99,
    page_count: 98,
    is_bestseller: 0,
    is_combo: 0,
  },
];

export function ensureSeededStorageAndAssets(): void {
  fs.mkdirSync(COVERS_DIR, { recursive: true });
  fs.mkdirSync(PDFS_DIR, { recursive: true });

  const insertStmt = db.prepare(
    `
    INSERT INTO books (
      slug, title, subtitle, description, highlights, category,
      original_price, discounted_price, page_count, cover_path, published, is_bestseller, is_combo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '', 1, ?, ?)
  `
  );

  // Remove legacy 5-book combo records safely without deleting historical customer orders
  const legacyCombos = db
    .prepare(`SELECT id, cover_path, pdf_filename FROM books WHERE is_combo = 1 OR slug = 'complete-5-book-ai-combo'`)
    .all() as unknown as Array<{ id: number; cover_path: string; pdf_filename: string | null }>;
  for (const comboRow of legacyCombos) {
    const orderRefCount = db
      .prepare('SELECT COUNT(*) AS count FROM orders WHERE book_id = ?')
      .get(comboRow.id) as { count: number };
    if (orderRefCount.count === 0) {
      db.prepare('DELETE FROM books WHERE id = ?').run(comboRow.id);
      if (comboRow.cover_path && comboRow.cover_path.startsWith('/api/covers/')) {
        const covFile = path.join(COVERS_DIR, path.basename(comboRow.cover_path));
        if (fs.existsSync(covFile)) {
          try { fs.unlinkSync(covFile); } catch { /* ignore */ }
        }
      }
      if (comboRow.pdf_filename) {
        const pdfPath = path.join(PDFS_DIR, path.basename(comboRow.pdf_filename));
        if (fs.existsSync(pdfPath)) {
          try { fs.unlinkSync(pdfPath); } catch { /* ignore */ }
        }
      }
    } else {
      db.prepare("UPDATE books SET published = 0, is_combo = 1, updated_at = datetime('now') WHERE id = ?").run(comboRow.id);
    }
  }

  // Ensure every default book slug exists (preserving existing rows & admin edits)
  const existingSlugs = new Set<string>(
    (db.prepare('SELECT slug FROM books').all() as Array<{ slug: string }>).map((r) => r.slug)
  );
  for (const item of DEFAULT_BOOKS) {
    if (!existingSlugs.has(item.slug)) {
      insertStmt.run(
        item.slug,
        item.title,
        item.subtitle,
        item.description,
        item.highlights || '',
        item.category,
        item.original_price,
        item.discounted_price,
        item.page_count,
        item.is_bestseller,
        item.is_combo
      );
    }
  }

  // Ensure generated editorial JPEG art for Love & Relationships covers is synced to storage/covers
  const assetsImgDir = path.resolve(process.cwd(), 'src', 'assets', 'images');
  const assetFiles = fs.existsSync(assetsImgDir) ? fs.readdirSync(assetsImgDir) : [];
  for (const loveMeta of Object.values(GENERATED_LOVE_COVERS)) {
    const destPath = path.join(COVERS_DIR, loveMeta.target);
    if (!fs.existsSync(destPath)) {
      const match = assetFiles.find((f) => f.startsWith(loveMeta.sourcePrefix) && f.endsWith('.jpg'));
      if (match) {
        fs.copyFileSync(path.join(assetsImgDir, match), destPath);
      }
    }
  }

  const books = db.prepare('SELECT * FROM books WHERE is_combo = 0').all() as unknown as BookRow[];

  for (const book of books) {
    const spec = COVER_SPECS[book.slug];
    const loveArt = GENERATED_LOVE_COVERS[book.slug];
    const loveArtPath = loveArt ? `/api/covers/${loveArt.target}` : '';
    const loveArtFile = loveArt ? path.join(COVERS_DIR, loveArt.target) : '';

    // Prefer bespoke generated editorial photo artwork for Love books when present
    if (loveArt && fs.existsSync(loveArtFile) && !book.cover_path) {
      db.prepare("UPDATE books SET cover_path = ?, updated_at = datetime('now') WHERE id = ?").run(
        loveArtPath,
        book.id
      );
      book.cover_path = loveArtPath;
    } else {
      // Ensure unique 2:3 (1024x1536) cover exists, upgrading legacy 3:4 seeded SVGs without touching custom admin uploads
      const seededCoverPath = `/api/covers/${spec?.filename || ''}`;
      const targetCoverFile = spec ? path.join(COVERS_DIR, spec.filename) : '';
      const isLegacySeededSvg =
        Boolean(spec) &&
        book.cover_path === seededCoverPath &&
        fs.existsSync(targetCoverFile) &&
        fs.readFileSync(targetCoverFile, 'utf8').includes('viewBox="0 0 300 400"');

      const needsCoverSeed =
        !book.cover_path ||
        book.cover_path.startsWith('/src/assets/images/') ||
        (book.cover_path.startsWith('/api/covers/') &&
          !fs.existsSync(path.join(COVERS_DIR, path.basename(book.cover_path)))) ||
        isLegacySeededSvg;

      if (needsCoverSeed && spec) {
        fs.writeFileSync(targetCoverFile, buildCoverSvg(spec), 'utf8');
        db.prepare("UPDATE books SET cover_path = ?, updated_at = datetime('now') WHERE id = ?").run(
          seededCoverPath,
          book.id
        );
      }
    }

    // Ensure private PDF exists for seeded books if pdf_filename is null or missing on disk
    const expectedSeedPdf = `book-${book.slug}.pdf`;
    const missingSeededPdf =
      !book.pdf_filename ||
      (book.pdf_filename === expectedSeedPdf && !fs.existsSync(path.join(PDFS_DIR, expectedSeedPdf)));

    if (missingSeededPdf) {
      const pdfFile = expectedSeedPdf;
      const targetPdfPath = path.join(PDFS_DIR, pdfFile);
      const pdfBuffer = buildDigitalBookPdf(book);
      fs.writeFileSync(targetPdfPath, pdfBuffer);
      db.prepare(
        `UPDATE books SET pdf_filename = ?, pdf_original_name = ?, pdf_size_bytes = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(pdfFile, `${book.slug}.pdf`, pdfBuffer.length, book.id);
    }
  }
}
