import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  MessageSquareWarning,
  Plus,
  ShieldCheck,
  Star,
  UserX,
} from 'lucide-react';
import type { Book, PurchasedBook, SiteSettings } from '../types.ts';
import { BookCover } from './BookCover.tsx';
import { DiscountBadge } from './DiscountBadge.tsx';
import { HeroBookShowcase } from './HeroBookShowcase.tsx';

/* ============================================================================
 * LAUNCH CHECKLIST PLACEHOLDERS — REPLACE WITH YOUR REAL DETAILS BEFORE ADS
 * ============================================================================
 * 1. PRICES: Live prices come from /admin or src/server/seedAssets.ts.
 *    (5 individual books @ ₹99 each = ₹495; Combo = ₹449; MRP = ₹2,495).
 * 2. RAZORPAY KEY: Set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in `.env`.
 * 3. ANALYTICS: Replace G-XXXXXXXXXX & YOUR_CLARITY_ID in index.html.
 * 4. WHATSAPP SUPPORT LINK: Update wa.me/919999999999 in src/App.tsx footer.
 * 5. READER COUNT, TESTIMONIALS & AUTHOR: Update the constants directly below.
 * ============================================================================ */

// PLACEHOLDER: Replace with your real reader count & rating before scaling ads
const TRUST_STRIP_CONFIG = {
  readerCountText: '[500+ readers across India]', // <-- PLACEHOLDER: Replace with real verified reader count
  fallbackRating: '4.9',
  ratingLabel: 'Reader Rating',
};

// PLACEHOLDER: Replace all 4 starter testimonials, names & results with real customer stories
const TESTIMONIAL_ITEMS = [
  {
    name: 'Ananya Sharma [Sample]',
    role: 'Financial Analyst · Bengaluru',
    result: 'Cut weekly MIS reporting time from 4 hours to 35 minutes',
    quote:
      'I used to dread Friday pivot and XLOOKUP errors. The copy-paste Excel prompts let me clean raw GST sheets in minutes without asking IT for help.',
    cardTheme: 'bg-[#ECFDF5]/90 border-[#10B981]/30',
    resultColor: 'text-[#047857]',
  },
  {
    name: 'Rohan Deshmukh [Sample]',
    role: 'Growth Manager · Pune',
    result: 'Turned rough meeting notes into a 12-slide QBR deck in 25 mins',
    quote:
      'Most AI guides sound robotic. The Presentations playbook gave me a clear structure for leadership slides that actually reads like a senior manager wrote it.',
    cardTheme: 'bg-[#FFF7ED]/90 border-[#F97316]/30',
    resultColor: 'text-[#C2410C]',
  },
  {
    name: 'Priya Nair [Sample]',
    role: 'Final-Year MBA Student · Kochi',
    result: 'Rewrote LinkedIn profile & built 8 structured STAR answers',
    quote:
      'Before campus placements, I used the Interview & LinkedIn guides every evening. Having crisp Indian salary negotiation scripts made a huge difference.',
    cardTheme: 'bg-[#EFF6FF]/90 border-[#3B82F6]/30',
    resultColor: 'text-[#1D4ED8]',
  },
  {
    name: 'Vikram Kulkarni [Sample]',
    role: 'Operations Lead · Hyderabad',
    result: 'Summarises 40-page vendor reports with zero guesswork',
    quote:
      'Simple English, zero technical jargon. I read the Research handbook on my phone during my commute and used the verification checklist that afternoon.',
    cardTheme: 'bg-[#F5F3FF]/90 border-[#8B5CF6]/30',
    resultColor: 'text-[#6D28D9]',
  },
];

// PLACEHOLDER: Replace author bio, credentials & social profile URLs with your real details
const AUTHOR_PROFILE = {
  name: 'Aarav Mehta', // <-- PLACEHOLDER: Replace with your real author/founder name
  title: 'Founder & Lead Author · WE10X Editorial',
  bio: 'After spending over 8 years working alongside Indian finance, operations, and product teams, I noticed the biggest AI gap was never technical coding—it was everyday clarity. Most working professionals do not have time for 20-hour video courses. I created WE10X as concise, practical PDF playbooks you can keep open next to Excel, PowerPoint, or LinkedIn and apply in ten minutes.',
  credentials: [
    '8+ years training business analysts, managers, and graduates across India',
    'Workflows tested on real Indian workplace tasks: MIS sheets, QBRs, and CTC rounds',
    'Written in plain English—zero Python, zero APIs, and zero prompt hype',
  ],
  socialLinks: [
    // PLACEHOLDER SOCIAL URLS: Update href values to your real profiles
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/your-profile' },
    { label: 'X / Twitter', href: 'https://x.com/your-handle' },
    { label: 'Instagram', href: 'https://www.instagram.com/your-handle' },
    { label: 'YouTube', href: 'https://www.youtube.com/@your-channel' },
  ],
};

interface BookThemeStyle {
  cardClass: string;
  labelClass: string;
  checkClass: string;
  tabActiveClass: string;
  tabHoverClass: string;
  previewBorderClass: string;
  previewPromptClass: string;
}

const DEFAULT_BOOK_THEME: BookThemeStyle = {
  cardClass: 'bg-[#EFF6FF]/80 border-[#3B82F6]/25',
  labelClass: 'text-[#1D4ED8]',
  checkClass: 'text-[#1D4ED8]',
  tabActiveClass: 'bg-[#1D4ED8] text-white border-[#1D4ED8]',
  tabHoverClass: 'hover:border-[#3B82F6]/45',
  previewBorderClass: 'border-[#3B82F6]/25 bg-[#EFF6FF]/65',
  previewPromptClass: 'border-[#3B82F6]/20 bg-white',
};

const BOOK_COLOR_THEMES: Record<string, BookThemeStyle> = {
  'ai-tools-for-excel': {
    cardClass: 'bg-[#ECFDF5]/80 border-[#10B981]/30',
    labelClass: 'text-[#047857]',
    checkClass: 'text-[#059669]',
    tabActiveClass: 'bg-[#047857] text-white border-[#047857]',
    tabHoverClass: 'hover:border-[#10B981]/50',
    previewBorderClass: 'border-[#10B981]/25 bg-[#ECFDF5]/70',
    previewPromptClass: 'border-[#10B981]/25 bg-white',
  },
  'presentations-in-minutes-with-ai': {
    cardClass: 'bg-[#FFF7ED]/85 border-[#F97316]/30',
    labelClass: 'text-[#C2410C]',
    checkClass: 'text-[#EA580C]',
    tabActiveClass: 'bg-[#C2410C] text-white border-[#C2410C]',
    tabHoverClass: 'hover:border-[#F97316]/50',
    previewBorderClass: 'border-[#F97316]/25 bg-[#FFF7ED]/75',
    previewPromptClass: 'border-[#F97316]/25 bg-white',
  },
  'linkedin-growth-playbook-with-ai': {
    cardClass: 'bg-[#EFF6FF]/85 border-[#3B82F6]/30',
    labelClass: 'text-[#1D4ED8]',
    checkClass: 'text-[#2563EB]',
    tabActiveClass: 'bg-[#1D4ED8] text-white border-[#1D4ED8]',
    tabHoverClass: 'hover:border-[#3B82F6]/50',
    previewBorderClass: 'border-[#3B82F6]/25 bg-[#EFF6FF]/75',
    previewPromptClass: 'border-[#3B82F6]/25 bg-white',
  },
  'interview-success-with-ai': {
    cardClass: 'bg-[#F5F3FF]/85 border-[#8B5CF6]/30',
    labelClass: 'text-[#6D28D9]',
    checkClass: 'text-[#7C3AED]',
    tabActiveClass: 'bg-[#6D28D9] text-white border-[#6D28D9]',
    tabHoverClass: 'hover:border-[#8B5CF6]/50',
    previewBorderClass: 'border-[#8B5CF6]/25 bg-[#F5F3FF]/75',
    previewPromptClass: 'border-[#8B5CF6]/25 bg-white',
  },
  'ai-research-and-report-writing-handbook': {
    cardClass: 'bg-[#F0FDFA]/85 border-[#14B8A6]/30',
    labelClass: 'text-[#0F766E]',
    checkClass: 'text-[#0D9488]',
    tabActiveClass: 'bg-[#0F766E] text-white border-[#0F766E]',
    tabHoverClass: 'hover:border-[#14B8A6]/50',
    previewBorderClass: 'border-[#14B8A6]/25 bg-[#F0FDFA]/75',
    previewPromptClass: 'border-[#14B8A6]/25 bg-white',
  },
};

// BOOK LEARNING OUTCOMES FOR THE 5-BOOK SOLUTION GRID (keyed by book slug)
const BOOK_LEARNING_OUTCOMES: Record<string, { benefit: string; bullets: string[] }> = {
  'ai-tools-for-excel': {
    benefit: 'Clean messy spreadsheets and build accurate formulas without memorising syntax.',
    bullets: [
      'Write XLOOKUP, INDEX-MATCH & nested IF formulas in plain English',
      'Clean broken dates, mixed Indian rupee formats & duplicate rows fast',
      'Automate weekly MIS summaries and fix #N/A or #VALUE! errors quickly',
    ],
  },
  'presentations-in-minutes-with-ai': {
    benefit: 'Turn raw meeting notes into structured, leadership-ready slide decks.',
    bullets: [
      'Convert messy call notes into a 10-slide executive storyline',
      'Rewrite dense paragraphs into crisp action titles & bullet hierarchy',
      'Generate clear speaker notes and tough leadership Q&A preparation',
    ],
  },
  'linkedin-growth-playbook-with-ai': {
    benefit: 'Upgrade your profile visibility and write authentic posts without sounding robotic.',
    bullets: [
      'Craft recruiter-searchable headlines and strong About sections',
      'Turn daily work learnings into concise posts in 20 minutes a week',
      'Send polite, high-reply referral and hiring manager DM scripts',
    ],
  },
  'interview-success-with-ai': {
    benefit: 'Walk into HR and hiring manager rounds with crisp stories and calm answers.',
    bullets: [
      'Map your resume bullets directly to any job description in minutes',
      'Structure 90-second STAR answers for project, leadership & gap questions',
      'Run realistic mock interviews and prepare grounded CTC negotiations',
    ],
  },
  'ai-research-and-report-writing-handbook': {
    benefit: 'Digest long PDFs rapidly and draft accurate executive memos.',
    bullets: [
      'Extract key findings from 40-page industry or policy PDFs safely',
      'Build repeatable competitor briefs and market sizing outlines',
      'Use a zero-hallucination fact-check list before sending any report',
    ],
  },
};

// TABLE OF CONTENTS + 3 SAMPLE PAGES PER BOOK FOR THE INTERACTIVE PREVIEW SECTION
interface SamplePagePreview {
  pageNumber: string;
  sectionLabel: string;
  heading: string;
  body: string;
  promptSnippet: string;
}

interface BookPreviewContent {
  shortTab: string;
  toc: string[];
  pages: [SamplePagePreview, SamplePagePreview, SamplePagePreview];
}

const BOOK_PREVIEWS: Record<string, BookPreviewContent> = {
  'ai-tools-for-excel': {
    shortTab: '1. Excel',
    toc: [
      'Ch 1 · Describing Your Sheet Layout Clearly (p. 4)',
      'Ch 2 · XLOOKUP, SUMIFS & Multi-Tab Merges (p. 22)',
      'Ch 3 · Fixing Messy Dates, Text & Rupee Exports (p. 44)',
      'Ch 4 · Weekly MIS Pivots in 10 Minutes (p. 68)',
      'Ch 5 · Fixing #N/A, #REF! & Broken Formulas (p. 90)',
    ],
    pages: [
      {
        pageNumber: 'Page 14',
        sectionLabel: 'Formula Builder',
        heading: 'Write exact XLOOKUPs without memorising brackets',
        body: 'State your sheet names, lookup ID column, and fallback text once. Copy the generated formula straight into row 2.',
        promptSnippet:
          '"Sheet1 col A = Emp ID, col D = Gross Pay. Return Gross Pay in Sheet2 col E matching B2, or show Pending."',
      },
      {
        pageNumber: 'Page 46',
        sectionLabel: 'Data Cleanup',
        heading: 'Standardise mixed DD-MM-YYYY and text dates',
        body: 'ERP and bank CSV exports often mix text and date serials. Use one helper formula to normalise thousands of rows.',
        promptSnippet:
          '"Column C has mixed text dates like 04/09/25 and 4-Sep-2025. Give one Excel formula to parse cleanly."',
      },
      {
        pageNumber: 'Page 92',
        sectionLabel: 'Debugging',
        heading: 'Spot trailing spaces breaking your VLOOKUP',
        body: '90% of false #N/A errors come from invisible trailing spaces or number-stored-as-text mismatches.',
        promptSnippet:
          '"My XLOOKUP returns #N/A even though the ID matches visually. Wrap with TRIM and VALUE checks."',
      },
    ],
  },
  'presentations-in-minutes-with-ai': {
    shortTab: '2. Slides',
    toc: [
      'Ch 1 · The 5-Slide Executive Storyline (p. 5)',
      'Ch 2 · Meeting Notes to Clean Deck Outline (p. 24)',
      'Ch 3 · Action Headlines Over Generic Titles (p. 42)',
      'Ch 4 · Chart Callouts & QBR Deck Templates (p. 64)',
      'Ch 5 · Anticipated Questions & Speaker Notes (p. 80)',
    ],
    pages: [
      {
        pageNumber: 'Page 18',
        sectionLabel: 'Deck Outline',
        heading: 'Turn 2 pages of rough notes into 10 crisp slides',
        body: 'Never open a blank PowerPoint first. Structure the logical arc—Context, Bottleneck, Decision, Next Steps—in text first.',
        promptSnippet:
          '"Convert these call notes into 10 slides. Give each an insight-led title, 3 bullets (max 10 words), and chart idea."',
      },
      {
        pageNumber: 'Page 45',
        sectionLabel: 'Slide Editing',
        heading: 'Cut cluttered 80-word slide blocks by half',
        body: 'Replace dense paragraphs with scannable 3-part bullets leadership can read in under 5 seconds.',
        promptSnippet:
          '"Tighten this slide text to 3 punchy bullets focusing on cost saved and timeline impact. Remove filler."',
      },
      {
        pageNumber: 'Page 82',
        sectionLabel: 'Meeting Prep',
        heading: 'Predict the 5 hardest questions your boss will ask',
        body: 'Paste your final slide outline and rehearse concise 30-second answers before entering the conference room.',
        promptSnippet:
          '"Review this QBR summary as a sceptical VP Finance. List 5 likely objections and concise answers."',
      },
    ],
  },
  'linkedin-growth-playbook-with-ai': {
    shortTab: '3. LinkedIn',
    toc: [
      'Ch 1 · Recruiter-Ready Headline & About Section (p. 4)',
      'Ch 2 · Daily Work Wins into Natural Posts (p. 26)',
      'Ch 3 · Credible Hooks Without Cringe Buzzwords (p. 48)',
      'Ch 4 · Polite Referral & Hiring Manager DMs (p. 72)',
      'Ch 5 · 30-Minute Weekly Consistency Plan (p. 88)',
    ],
    pages: [
      {
        pageNumber: 'Page 9',
        sectionLabel: 'Profile SEO',
        heading: 'Headline formula recruiters actually search',
        body: 'Pair your target role + top 2 domain tools + concrete work focus so you rank higher in Indian recruiter filters.',
        promptSnippet:
          '"Write 5 LinkedIn headlines under 170 chars for a Senior Analyst skilled in SQL, Excel, and Power BI. No fluff."',
      },
      {
        pageNumber: 'Page 31',
        sectionLabel: 'Authentic Posts',
        heading: 'Write like a thoughtful colleague, not a bot',
        body: 'Ban generic openers like "In today’s fast-paced world". Lead with one real problem you solved at work this week.',
        promptSnippet:
          '"Turn these 4 bullet notes about an inventory fix into a calm 150-word post. Avoid emojis and clichés."',
      },
      {
        pageNumber: 'Page 74',
        sectionLabel: 'Outreach',
        heading: '3-sentence referral DM that gets replies',
        body: 'Respect busy managers’ time: state why you fit, link the exact role ID, and keep your ask easy to answer.',
        promptSnippet:
          '"Draft a polite 60-word LinkedIn note to a hiring manager highlighting my 3 years in ops analytics."',
      },
    ],
  },
  'interview-success-with-ai': {
    shortTab: '4. Interviews',
    toc: [
      'Ch 1 · Matching Your CV to Any Job Description (p. 5)',
      'Ch 2 · Building Tight 90-Second STAR Stories (p. 28)',
      'Ch 3 · Realistic Mock HR & Manager Rounds (p. 54)',
      'Ch 4 · Explaining Career Gaps & Switches Calmly (p. 82)',
      'Ch 5 · Practical CTC & Offer Negotiation Scripts (p. 102)',
    ],
    pages: [
      {
        pageNumber: 'Page 11',
        sectionLabel: 'JD Alignment',
        heading: 'Spot missing keywords in 2 minutes flat',
        body: 'Compare your resume against the target job description side by side so you emphasise relevant experience upfront.',
        promptSnippet:
          '"Compare my resume below with this JD. List the top 5 priorities they care about and gaps I must explain."',
      },
      {
        pageNumber: 'Page 34',
        sectionLabel: 'STAR Framework',
        heading: 'Keep answers sharp at 90 seconds',
        body: 'Spend 50% of your answer on your personal decision and action—not long company background.',
        promptSnippet:
          '"Turn my rough project notes into a tight 90-second STAR answer, then ask 2 tough follow-up questions."',
      },
      {
        pageNumber: 'Page 104',
        sectionLabel: 'Salary Talk',
        heading: 'Respond professionally when asked expected CTC',
        body: 'Use calm benchmark-based phrasing instead of underselling yourself or sounding defensive.',
        promptSnippet:
          '"Give me 3 polite Indian HR email scripts to negotiate a better fixed CTC component with market context."',
      },
    ],
  },
  'ai-research-and-report-writing-handbook': {
    shortTab: '5. Research',
    toc: [
      'Ch 1 · Digesting 40-Page PDFs in Minutes (p. 6)',
      'Ch 2 · Competitor & Market Brief Frameworks (p. 32)',
      'Ch 3 · Executive Memo Structure That Lands (p. 58)',
      'Ch 4 · Eliminating AI Guessing & Hallucinations (p. 84)',
      'Ch 5 · Weekly Research Workflow Checklists (p. 106)',
    ],
    pages: [
      {
        pageNumber: 'Page 12',
        sectionLabel: 'PDF Synthesis',
        heading: 'Extract exact figures without fabricated stats',
        body: 'Force AI to cite exact quotes or mark missing metrics clearly so you never send unverified data.',
        promptSnippet:
          '"Extract top 5 findings and INR/percentage figures with exact source lines. Write [NOT FOUND] if missing."',
      },
      {
        pageNumber: 'Page 38',
        sectionLabel: 'Competitor Brief',
        heading: 'One-page competitor teardown table',
        body: 'Organise pricing, positioning, strengths, and gaps into a crisp comparison ready for client or founder reviews.',
        promptSnippet:
          '"Summarise these 3 competitor product pages into a 5-row comparison matrix: Target User, Pricing, Hook, Gap."',
      },
      {
        pageNumber: 'Page 86',
        sectionLabel: 'Verification',
        heading: 'The 3-minute accuracy check before hitting send',
        body: 'Every number, date, and regulatory reference gets checked against source documents in one repeatable pass.',
        promptSnippet:
          '"List every factual claim and numeric stat in my draft memo below so I can verify each against source PDFs."',
      },
    ],
  },
};

const PAYMENT_METHODS = [
  { name: 'UPI', style: 'bg-[#ECFDF5] text-[#047857] border-[#10B981]/40' },
  { name: 'GPay', style: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#3B82F6]/40' },
  { name: 'PhonePe', style: 'bg-[#F5F3FF] text-[#5B21B6] border-[#8B5CF6]/40' },
  { name: 'Visa', style: 'bg-[#EFF6FF] text-[#1E3A8A] border-[#2563EB]/40' },
  { name: 'Mastercard', style: 'bg-[#FFF7ED] text-[#C2410C] border-[#F97316]/40' },
];

interface StorefrontHomeProps {
  books: Book[];
  loadingBooks: boolean;
  settings: SiteSettings;
  ownedByBookId: Record<number, PurchasedBook>;
  onSelectBook: (slug: string) => void;
  onBuyBook: (slug: string) => void;
  onDownloadOwned: (orderRef: string) => void;
  onGoBooks: () => void;
  onGoCombo: () => void;
  onGoFaq: () => void;
}

export function StorefrontHome({
  books,
  loadingBooks,
  settings,
  ownedByBookId,
  onSelectBook,
  onBuyBook,
  onDownloadOwned,
  onGoBooks,
  onGoCombo,
  onGoFaq,
}: StorefrontHomeProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedPreviewSlug, setSelectedPreviewSlug] = useState<string>('ai-tools-for-excel');
  const [activeOutcomeIndex, setActiveOutcomeIndex] = useState<number>(0);
  const outcomesTrackRef = useRef<HTMLDivElement | null>(null);

  // Identify the 5-Book Combo & the 5 core individual books included inside it
  const comboBook = useMemo(() => books.find((b) => Boolean(b.is_combo)) || null, [books]);

  const fiveCoreBooks = useMemo(() => {
    const coreOrder = [
      'ai-tools-for-excel',
      'presentations-in-minutes-with-ai',
      'linkedin-growth-playbook-with-ai',
      'interview-success-with-ai',
      'ai-research-and-report-writing-handbook',
    ];
    const singles = books.filter((b) => !b.is_combo);
    const ordered: Book[] = [];
    for (const slug of coreOrder) {
      const match = singles.find((b) => b.slug === slug);
      if (match) ordered.push(match);
    }
    for (const b of singles) {
      if (ordered.length >= 5) break;
      if (!ordered.some((item) => item.id === b.id)) ordered.push(b);
    }
    return ordered.slice(0, 5);
  }, [books]);

  // Dynamic numbers synced from SQLite catalog
  const comboPrice = comboBook?.discounted_price ?? 449;
  const comboMrp = comboBook?.original_price ?? 2495;
  const comboSlug = comboBook?.slug ?? 'complete-5-book-ai-combo';
  const comboOwned = comboBook ? ownedByBookId[comboBook.id] : undefined;

  const individualOfferTotal = useMemo(
    () => fiveCoreBooks.reduce((sum, b) => sum + Number(b.discounted_price || 99), 0) || 495,
    [fiveCoreBooks]
  );
  const individualMrpTotal = useMemo(
    () => fiveCoreBooks.reduce((sum, b) => sum + Number(b.original_price || 499), 0) || 2495,
    [fiveCoreBooks]
  );
  const savingsVsOffer = Math.max(0, individualOfferTotal - comboPrice);
  const savingsVsMrp = Math.max(0, comboMrp - comboPrice);

  // Aggregate real reader rating if reviews exist in SQLite
  const { totalReviews, avgRating } = useMemo(() => {
    let count = 0;
    let weighted = 0;
    for (const b of books) {
      const rCount = Number(b.review_count || 0);
      const rAvg = Number(b.avg_rating || 0);
      if (rCount > 0 && rAvg > 0) {
        count += rCount;
        weighted += rAvg * rCount;
      }
    }
    return {
      totalReviews: count,
      avgRating: count > 0 ? (weighted / count).toFixed(1) : TRUST_STRIP_CONFIG.fallbackRating,
    };
  }, [books]);

  const activePreviewBook = useMemo(() => {
    return (
      fiveCoreBooks.find((b) => b.slug === selectedPreviewSlug) ||
      fiveCoreBooks[0] || {
        id: 0,
        slug: 'ai-tools-for-excel',
        title: 'AI Tools for Excel: Formulas Without Memorising',
        subtitle: 'Clean messy sheets, build dashboards & automate reports in minutes',
        description: '',
        highlights: '',
        meta_title: '',
        meta_description: '',
        category: 'Productivity',
        original_price: 499,
        discounted_price: 99,
        page_count: 112,
        cover_path: '/api/covers/cover_excel_ai.svg',
        published: 1,
        is_bestseller: 1,
        is_combo: 0,
        created_at: '',
        updated_at: '',
      }
    );
  }, [fiveCoreBooks, selectedPreviewSlug]);

  const activePreviewData =
    BOOK_PREVIEWS[activePreviewBook.slug] || BOOK_PREVIEWS['ai-tools-for-excel'];
  const activePreviewTheme = BOOK_COLOR_THEMES[activePreviewBook.slug] || DEFAULT_BOOK_THEME;

  const homeFaqs = settings.faqs.slice(0, 7);

  function handlePrimaryComboBuy() {
    if (comboOwned) {
      onDownloadOwned(comboOwned.order_ref);
      return;
    }
    onBuyBook(comboSlug);
  }

  function scrollToOutcomeSlide(nextIndex: number) {
    const clamped =
      (nextIndex + TESTIMONIAL_ITEMS.length) % TESTIMONIAL_ITEMS.length;
    setActiveOutcomeIndex(clamped);
    const track = outcomesTrackRef.current;
    if (!track) return;
    const child = track.children[clamped] as HTMLElement | undefined;
    if (child) {
      track.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
    }
  }

  function handleOutcomesScroll() {
    const track = outcomesTrackRef.current;
    if (!track) return;
    const children = Array.from(track.children) as HTMLElement[];
    if (children.length === 0) return;
    let closestIdx = 0;
    let minDist = Infinity;
    for (let i = 0; i < children.length; i++) {
      const dist = Math.abs(children[i].offsetLeft - track.scrollLeft);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = i;
      }
    }
    setActiveOutcomeIndex(closestIdx);
  }

  return (
    <div className="overflow-x-clip">
      {/* ====================================================================
          SECTION 1: HERO — Vibrant Sunlit Tri-Color Canvas, Price & Instant Buy
         ==================================================================== */}
      <section className="relative py-10 sm:py-14 lg:py-18 border-b border-[#0066FF]/12 bg-[linear-gradient(135deg,#EAF2FF_0%,#FFF6ED_52%,#E9FBF3_100%)]">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 min-w-0">
            <p className="text-[13px] font-bold tracking-wide uppercase text-[#0052CC] mb-3">
              {settings.heroKicker || '5-Book AI & Career PDF Bundle · India Edition'}
            </p>

            <h1 className="font-display text-[2rem] sm:text-[2.75rem] lg:text-[3.25rem] font-medium leading-[1.12] tracking-[-0.02em] text-[#0F1E36] text-balance mb-4">
              {settings.heroHeadline}
            </h1>

            <p className="text-[16px] sm:text-[17px] text-[#334155] leading-[1.65] max-w-[560px] mb-7">
              {settings.heroSubheadline}
            </p>

            {/* Colorful Price Anchor + Primary Buy CTA Card */}
            <div className="bg-white border border-[#0066FF]/15 rounded-2xl overflow-hidden shadow-[0_18px_42px_-20px_rgba(10,29,86,0.22)] max-w-[540px] mb-5">
              <div className="h-1.5 bg-gradient-to-r from-[#0A1D56] via-[#0066FF] to-[#FF5500]" />
              <div className="p-5 sm:p-6">
                {/* CUSTOMIZE: Update real combo price & MRP in /admin or src/server/seedAssets.ts */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4 tabular-nums">
                  <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-3">
                    <span className="text-[34px] sm:text-[38px] font-bold text-[#0F1E36] leading-none">
                      ₹{comboPrice}
                    </span>
                    {comboMrp > comboPrice && (
                      <span className="text-[17px] text-[#526071] line-through">₹{comboMrp}</span>
                    )}
                    <DiscountBadge
                      originalPrice={comboMrp}
                      discountedPrice={comboPrice}
                      variant="accent"
                    />
                  </div>
                  <span className="text-[12.5px] font-semibold text-[#0052CC]">
                    One-time payment · All 5 PDFs
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={handlePrimaryComboBuy}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[50px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#C84B17] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-[15.5px] font-semibold shadow-[0_10px_24px_-10px_rgba(234,88,12,0.75)] transition-all whitespace-nowrap cursor-pointer"
                  >
                    {comboOwned ? (
                      <>
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Download 5-Book Combo PDF</span>
                      </>
                    ) : (
                      <>
                        <span>{settings.heroPrimaryCta || 'Buy Now'} — ₹{comboPrice}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>

                <p className="text-[13px] text-[#334155] mt-3.5 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#059669] shrink-0" aria-hidden="true" />
                  <span>Instant PDF download &bull; UPI / GPay / PhonePe / Cards &bull; 7-day refund</span>
                </p>
              </div>
            </div>
          </div>

          {/* Interactive 5-Book Combo Cover Showcase */}
          <div className="lg:col-span-5 min-w-0">
            <HeroBookShowcase books={books} onSelectBook={onSelectBook} />
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 2: TRUST STRIP — Rich Navy Band & Color-Matched Payment Tiles
         ==================================================================== */}
      <section
        aria-label="Reader trust and accepted Indian payment methods"
        className="bg-gradient-to-r from-[#0A1D56] via-[#133273] to-[#0F1E36] text-white py-5 border-b border-white/10"
      >
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-white tabular-nums">
            {/* PLACEHOLDER: Reader count text is controlled in TRUST_STRIP_CONFIG above */}
            <span className="font-semibold">{TRUST_STRIP_CONFIG.readerCountText}</span>

            <span className="inline-flex items-center gap-1.5" aria-label={`Rated ${avgRating} out of 5`}>
              <span className="inline-flex items-center text-[#FBBF24]" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star key={star} className="w-3.5 h-3.5 fill-current" />
                ))}
              </span>
              <span className="font-semibold text-[#FBBF24]">{avgRating}/5</span>
              <span className="text-[#CBD5E1]">
                {totalReviews > 0 ? `(${totalReviews} verified reviews)` : TRUST_STRIP_CONFIG.ratingLabel}
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 font-semibold text-[#6EE7B7]">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Secure checkout</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-bold">
            <span className="text-[#CBD5E1] font-medium mr-1">Pay with:</span>
            {PAYMENT_METHODS.map((method) => (
              <span
                key={method.name}
                className={`px-2.5 py-1 rounded-md border tracking-wide ${method.style}`}
              >
                {method.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 3: PROBLEM SECTION — 3 Distinct Tinted Pain-Point Cards
         ==================================================================== */}
      <section className="py-14 sm:py-18 bg-white" id="problem">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="max-w-[660px] mb-10">
            <p className="text-[13px] font-bold uppercase tracking-wide text-[#EA580C] mb-2">
              Why most professionals feel stuck
            </p>
            <h2 className="font-display text-[1.7rem] sm:text-[2.2rem] font-medium text-[#0F1E36] leading-tight text-balance">
              Working long hours, yet manual tasks still eat your evenings?
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="bg-[#ECFDF5]/85 border border-[#10B981]/30 rounded-2xl p-6">
              <div className="w-11 h-11 rounded-xl bg-[#059669] text-white flex items-center justify-center mb-4">
                <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-[17px] font-semibold text-[#0F1E36] mb-2">
                Wasting hours stuck in Excel
              </h3>
              <p className="text-[14.5px] text-[#334155] leading-relaxed">
                Searching forums for XLOOKUP syntax, fixing broken #N/A formulas, and cleaning raw CSV exports manually before every weekly review.
              </p>
            </article>

            <article className="bg-[#EFF6FF]/90 border border-[#3B82F6]/30 rounded-2xl p-6">
              <div className="w-11 h-11 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center mb-4">
                <UserX className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-[17px] font-semibold text-[#0F1E36] mb-2">
                An invisible LinkedIn profile
              </h3>
              <p className="text-[14.5px] text-[#334155] leading-relaxed">
                Doing strong work quietly while outdated headlines keep recruiters from finding you—and staring at blank screens whenever you try posting.
              </p>
            </article>

            <article className="bg-[#FFF7ED]/90 border border-[#F97316]/30 rounded-2xl p-6">
              <div className="w-11 h-11 rounded-xl bg-[#EA580C] text-white flex items-center justify-center mb-4">
                <MessageSquareWarning className="w-5 h-5" aria-hidden="true" />
              </div>
              <h3 className="text-[17px] font-semibold text-[#0F1E36] mb-2">
                Struggling in crucial interviews
              </h3>
              <p className="text-[14.5px] text-[#334155] leading-relaxed">
                Knowing the job inside out, yet rambling through unstructured answers or freezing when HR asks about career switches and expected CTC.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 4: SOLUTION — 5 Domain-Colored Book Cards + Gradient Combo Card
         ==================================================================== */}
      <section
        className="py-14 sm:py-20 bg-gradient-to-b from-[#F8FAFC] via-[#EFF6FF]/55 to-[#FFF7ED]/45 border-y border-[#0F1E36]/8"
        id="solution"
      >
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-[620px]">
              <p className="text-[13px] font-bold uppercase tracking-wide text-[#0052CC] mb-2">
                What is inside the 5-Book AI Combo
              </p>
              <h2 className="font-display text-[1.75rem] sm:text-[2.25rem] font-medium text-[#0F1E36] leading-tight text-balance">
                Five focused playbooks for the exact skills that get you noticed
              </h2>
            </div>

            <button
              type="button"
              onClick={onGoBooks}
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0052CC] hover:text-[#EA580C] transition-colors self-start md:self-auto cursor-pointer"
            >
              <span>Browse full catalog</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {loadingBooks ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-[380px] rounded-2xl bg-white animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {fiveCoreBooks.map((book, index) => {
                const outcome = BOOK_LEARNING_OUTCOMES[book.slug] || {
                  benefit: book.subtitle || book.description,
                  bullets: [
                    'Step-by-step plain-English workplace workflows',
                    'Copy-paste prompt templates tested for daily tasks',
                    'Quick verification checklists to avoid errors',
                  ],
                };
                const theme = BOOK_COLOR_THEMES[book.slug] || DEFAULT_BOOK_THEME;
                const ownedOrder = ownedByBookId[book.id];

                return (
                  <article
                    key={book.id}
                    className={`border rounded-2xl p-5 sm:p-6 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 ${theme.cardClass}`}
                  >
                    <div>
                      <div className="flex items-start gap-4 mb-5">
                        <button
                          type="button"
                          onClick={() => onSelectBook(book.slug)}
                          className="w-[92px] shrink-0 cursor-pointer block"
                          aria-label={`View details for ${book.title}`}
                        >
                          <BookCover
                            src={book.cover_path}
                            title={book.title}
                            category={book.category}
                          />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className={`text-[12px] font-bold mb-1 tabular-nums ${theme.labelClass}`}>
                            Book {index + 1} of 5 &middot; {book.page_count} pages
                          </p>
                          <h3 className="text-[17px] font-semibold text-[#0F1E36] leading-snug mb-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectBook(book.slug)}
                              className="text-left hover:text-[#EA580C] transition-colors cursor-pointer"
                            >
                              {book.title}
                            </button>
                          </h3>
                          <p className="text-[13.5px] text-[#334155] leading-snug">
                            {outcome.benefit}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-[#0F1E36]/10 pt-4 mb-5">
                        <p className="text-[12px] font-bold uppercase tracking-wide text-[#0F1E36] mb-2.5">
                          What you&apos;ll learn
                        </p>
                        <ul className="space-y-2 text-[13.5px] text-[#334155] leading-snug">
                          {outcome.bullets.map((bullet, bIdx) => (
                            <li key={bIdx} className="flex items-start gap-2">
                              <Check
                                className={`w-4 h-4 shrink-0 mt-0.5 ${theme.checkClass}`}
                                aria-hidden="true"
                              />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#0F1E36]/10 flex items-center justify-between gap-3 tabular-nums">
                      <div>
                        <span className="text-[18px] font-bold text-[#0F1E36]">
                          ₹{book.discounted_price}
                        </span>
                        {book.original_price > book.discounted_price && (
                          <span className="text-[13px] text-[#526071] line-through ml-1.5">
                            ₹{book.original_price}
                          </span>
                        )}
                        <span className={`block text-[11.5px] font-semibold ${theme.labelClass}`}>
                          Included in Combo
                        </span>
                      </div>

                      {ownedOrder ? (
                        <button
                          type="button"
                          onClick={() => onDownloadOwned(ownedOrder.order_ref)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#0F1E36] hover:bg-[#1B3154] text-white text-[13px] font-semibold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Download</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onBuyBook(book.slug)}
                          className="inline-flex items-center justify-center px-3.5 py-2 min-h-[40px] rounded-lg border border-[#0F1E36]/20 bg-white hover:border-[#0F1E36] text-[#0F1E36] text-[13px] font-semibold transition-colors cursor-pointer"
                        >
                          Buy Single
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}

              {/* 6th Card inside 3-col Grid: Vibrant Gradient 5-Book Combo Bundle */}
              <div className="bg-gradient-to-br from-[#0A1D56] via-[#17357D] to-[#312E81] text-white rounded-2xl p-6 flex flex-col justify-between shadow-[0_20px_40px_-20px_rgba(10,29,86,0.65)]">
                <div>
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <p className="text-[12px] font-bold uppercase tracking-wide text-[#FF9B6A]">
                      Best Value Bundle
                    </p>
                    <DiscountBadge
                      originalPrice={comboMrp}
                      discountedPrice={comboPrice}
                      variant="gold"
                    />
                  </div>
                  <h3 className="font-display text-[1.5rem] font-medium leading-snug mb-3">
                    Get all 5 books together for ₹{comboPrice}
                  </h3>
                  <p className="text-[14px] text-[#E2E8F0] leading-relaxed mb-5">
                    Why buy one guide at ₹{fiveCoreBooks[0]?.discounted_price ?? 99} when you get the entire 5-book career &amp; productivity library ({comboBook?.page_count ?? 554} pages) and save ₹{savingsVsMrp}?
                  </p>
                </div>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handlePrimaryComboBuy}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#FF5500] hover:from-[#C2410C] hover:to-[#EA580C] text-white text-[14.5px] font-semibold shadow-lg transition-all cursor-pointer"
                  >
                    <span>
                      {comboOwned ? 'Download Combo PDF' : `Buy 5-Book Combo — ₹${comboPrice}`}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <p className="text-[12px] text-[#CBD5E1] text-center">
                    Instant PDF download &bull; 7-day money-back guarantee
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ====================================================================
          SECTION 5: PREVIEW — Dynamic Color-Synced Tabs & Sample Pages
         ==================================================================== */}
      <section className="py-14 sm:py-20 bg-[#FFFDF9]" id="preview">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="max-w-[660px] mb-8">
            <p className="text-[13px] font-bold uppercase tracking-wide text-[#0F766E] mb-2">
              Look inside before you buy
            </p>
            <h2 className="font-display text-[1.75rem] sm:text-[2.25rem] font-medium text-[#0F1E36] leading-tight text-balance mb-3">
              Table of contents &amp; sample pages from each book
            </h2>
            <p className="text-[15px] text-[#334155] leading-relaxed">
              Switch between all 5 guides below to read the table of contents and 3 sample pages inside each book.
            </p>
          </div>

          {/* 5-Book Interactive Tab Selector (Color-Coded Per Book) */}
          <div
            role="tablist"
            aria-label="Preview each of the 5 e-books"
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 mb-8"
          >
            {fiveCoreBooks.map((book) => {
              const previewInfo = BOOK_PREVIEWS[book.slug];
              const tabTheme = BOOK_COLOR_THEMES[book.slug] || DEFAULT_BOOK_THEME;
              const isSelected = activePreviewBook.slug === book.slug;
              return (
                <button
                  key={book.slug}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedPreviewSlug(book.slug)}
                  className={`px-3.5 py-2.5 min-h-[44px] rounded-xl text-[13px] font-semibold border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? tabTheme.tabActiveClass
                      : `bg-white text-[#0F1E36] border-[#0F1E36]/15 ${tabTheme.tabHoverClass}`
                  }`}
                >
                  {previewInfo?.shortTab || book.title}
                </button>
              );
            })}
          </div>

          {/* Active Preview Panel: ToC + Instant Buy CTA on Left, 3 Sample Pages on Right */}
          <div className="bg-white border border-[#0F1E36]/12 rounded-2xl p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start shadow-[0_14px_36px_-24px_rgba(15,30,54,0.2)]">
            <div className="lg:col-span-5 min-w-0">
              <div className={`flex items-center gap-2 text-[12px] font-bold mb-2 ${activePreviewTheme.labelClass}`}>
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Table of Contents</span>
              </div>
              <h3 className="font-display text-[1.35rem] font-medium text-[#0F1E36] leading-snug mb-4">
                {activePreviewBook.title}
              </h3>

              <ol className="space-y-2.5 border-y border-[#0F1E36]/10 py-4 mb-6 text-[13.5px] text-[#0F1E36]">
                {activePreviewData.toc.map((chapter, idx) => (
                  <li key={idx} className="leading-snug">
                    {chapter}
                  </li>
                ))}
              </ol>

              <button
                type="button"
                onClick={handlePrimaryComboBuy}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#C84B17] hover:from-[#C2410C] hover:to-[#9A3412] text-white text-[14.5px] font-semibold shadow-sm transition-all cursor-pointer tabular-nums"
              >
                <span>
                  {comboOwned ? 'Download 5-Book Combo PDF' : `Get All 5 Books in Combo — ₹${comboPrice}`}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <p className="text-[12px] text-[#526071] mt-2.5 text-center">
                Includes this full PDF plus all 4 companion guides
              </p>
            </div>

            {/* 3 Sample Page Previews */}
            <div className="lg:col-span-7 min-w-0">
              <p className="text-[12.5px] font-bold uppercase tracking-wide text-[#526071] mb-3">
                3 Sample Pages Inside This Book
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {activePreviewData.pages.map((sample) => (
                  <div
                    key={sample.pageNumber}
                    className={`border rounded-xl p-4 flex flex-col justify-between ${activePreviewTheme.previewBorderClass}`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#334155] pb-2 mb-2.5 border-b border-[#0F1E36]/10">
                        <span className={activePreviewTheme.labelClass}>{sample.sectionLabel}</span>
                        <span className="tabular-nums">{sample.pageNumber}</span>
                      </div>
                      <h4 className="text-[14px] font-semibold text-[#0F1E36] leading-snug mb-2">
                        {sample.heading}
                      </h4>
                      <p className="text-[12.5px] text-[#334155] leading-relaxed mb-3">
                        {sample.body}
                      </p>
                    </div>

                    <div
                      className={`border rounded-lg p-2.5 text-[11.5px] text-[#0F1E36] leading-relaxed ${activePreviewTheme.previewPromptClass}`}
                    >
                      <span
                        className={`block text-[10px] font-bold uppercase tracking-wide mb-1 ${activePreviewTheme.labelClass}`}
                      >
                        Included Prompt
                      </span>
                      {sample.promptSnippet}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 6: COMBO VS BUYING SEPARATELY — Clean Comparison Table & Offer
         ==================================================================== */}
      <section
        className="py-14 sm:py-20 bg-gradient-to-br from-[#FFF7ED] via-[#FFFFFF] to-[#EFF6FF] border-y border-[#0F1E36]/8"
        id="combo-offer"
      >
        <div className="max-w-[1040px] mx-auto px-4 sm:px-6">
          <div className="max-w-[660px] mx-auto text-center mb-10">
            <p className="text-[13px] font-bold uppercase tracking-wide text-[#EA580C] mb-2">
              Combo vs buying separately
            </p>
            <h2 className="font-display text-[1.75rem] sm:text-[2.3rem] font-medium text-[#0F1E36] leading-tight text-balance mb-3">
              Compare individual prices against the 5-Book AI Combo
            </h2>
            <p className="text-[15.5px] text-[#334155] leading-relaxed">
              See the exact difference before you buy. Every book is yours as a clean offline PDF.
            </p>
          </div>

          {/* Semantic Comparison Table (Mobile-Ready) */}
          <div className="bg-white border border-[#0F1E36]/12 rounded-2xl overflow-hidden shadow-[0_18px_42px_-24px_rgba(10,29,86,0.22)] mb-8">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13.5px] sm:text-[14.5px] tabular-nums">
                <thead>
                  <tr className="bg-[#0A1D56] text-white">
                    <th scope="col" className="py-3.5 px-4 sm:px-6 font-semibold">
                      What you get
                    </th>
                    <th scope="col" className="py-3.5 px-3 sm:px-5 font-semibold text-right whitespace-nowrap">
                      Single Price
                    </th>
                    <th scope="col" className="py-3.5 px-3 sm:px-6 font-semibold text-right bg-[#17357D] text-[#FBBF24] whitespace-nowrap">
                      5-Book Combo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0F1E36]/10">
                  {fiveCoreBooks.map((book, idx) => (
                    <tr key={book.id} className={idx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                      <td className="py-3.5 px-4 sm:px-6 text-[#0F1E36] font-medium">
                        {book.title}
                        <span className="block text-[12px] font-normal text-[#526071]">
                          {book.page_count} pages &middot; Searchable PDF
                        </span>
                      </td>
                      <td className="py-3.5 px-3 sm:px-5 text-right text-[#334155] font-semibold">
                        ₹{book.discounted_price}
                      </td>
                      <td className="py-3.5 px-3 sm:px-6 text-right bg-[#EFF6FF]/65 font-semibold text-[#047857]">
                        Included
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-white">
                    <td className="py-3.5 px-4 sm:px-6 text-[#0F1E36] font-medium">
                      Instant PDF download + email backup + My Library
                    </td>
                    <td className="py-3.5 px-3 sm:px-5 text-right text-[#526071]">Per order</td>
                    <td className="py-3.5 px-3 sm:px-6 text-right bg-[#EFF6FF]/65 font-semibold text-[#047857]">
                      All 5 in 1 click
                    </td>
                  </tr>
                </tbody>
                <tfoot className="border-t-2 border-[#0F1E36]/15">
                  <tr className="bg-[#FFF7ED]/70">
                    <th scope="row" className="py-4 px-4 sm:px-6 text-[#0F1E36] font-bold">
                      Total Price (MRP ₹{individualMrpTotal})
                    </th>
                    <td className="py-4 px-3 sm:px-5 text-right text-[#526071] font-bold line-through">
                      ₹{individualOfferTotal}
                    </td>
                    <td className="py-4 px-3 sm:px-6 text-right bg-[#0A1D56] text-white">
                      <span className="text-[22px] font-bold text-[#FBBF24]">₹{comboPrice}</span>
                      <span className="block text-[11.5px] font-semibold text-[#6EE7B7]">
                        {savingsVsOffer > 0
                          ? `Save ₹${savingsVsOffer} vs singles (₹${savingsVsMrp} off MRP)`
                          : `Save ₹${savingsVsMrp} off MRP`}
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Highlighted Combo CTA Banner */}
          <div className="bg-gradient-to-br from-[#0A1D56] via-[#133273] to-[#1E3A8A] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-[0_24px_48px_-20px_rgba(10,29,86,0.55)]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3 mb-2.5">
                <p className="text-[12.5px] font-bold uppercase tracking-wide text-[#FF9B6A]">
                  Complete 5-Book AI Combo
                </p>
                <DiscountBadge
                  originalPrice={comboMrp}
                  discountedPrice={comboPrice}
                  variant="gold"
                />
              </div>
              <h3 className="font-display text-[1.45rem] sm:text-[1.75rem] font-medium text-white mb-1.5">
                Get all 5 guides for ₹{comboPrice}{' '}
                <span className="text-[16px] text-[#CBD5E1] line-through font-sans ml-1">
                  ₹{comboMrp}
                </span>
              </h3>
              <p className="text-[14px] text-[#E2E8F0]">
                {comboBook?.page_count ?? 554} total pages &bull; One-time payment &bull; 7-day money-back guarantee
              </p>
            </div>

            <div className="shrink-0 flex flex-col sm:items-end gap-2">
              <button
                type="button"
                onClick={handlePrimaryComboBuy}
                className="inline-flex items-center justify-center gap-2 px-7 py-4 min-h-[52px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#FF5500] hover:from-[#C2410C] hover:to-[#EA580C] text-white text-[15.5px] font-semibold shadow-lg transition-all whitespace-nowrap cursor-pointer"
              >
                <span>
                  {comboOwned ? 'Download Your Combo PDF' : `Buy Combo Now — ₹${comboPrice}`}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onGoCombo}
                className="text-[12.5px] text-[#CBD5E1] underline hover:text-white text-center sm:text-right cursor-pointer"
              >
                See full bundle details
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 7: READER OUTCOMES SLIDER (No Customer Images)
         ==================================================================== */}
      {/* PLACEHOLDER: Replace starter testimonials & results in TESTIMONIAL_ITEMS above */}
      <section
        className="py-14 sm:py-20 bg-gradient-to-b from-[#F0F9FF]/70 to-[#FFFBEB]/55"
        id="testimonials"
        aria-roledescription="carousel"
        aria-label="Reader outcomes slider"
      >
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="max-w-[620px]">
              <p className="text-[13px] font-bold uppercase tracking-wide text-[#0052CC] mb-2">
                Reader outcomes
              </p>
              <h2 className="font-display text-[1.75rem] sm:text-[2.2rem] font-medium text-[#0F1E36] leading-tight text-balance">
                How professionals &amp; students use WE10X
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollToOutcomeSlide(activeOutcomeIndex - 1)}
                aria-label="Previous reader outcome"
                className="w-10 h-10 rounded-xl border border-[#0F1E36]/15 bg-white hover:border-[#0066FF] hover:text-[#0052CC] text-[#0F1E36] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToOutcomeSlide(activeOutcomeIndex + 1)}
                aria-label="Next reader outcome"
                className="w-10 h-10 rounded-xl border border-[#0F1E36]/15 bg-white hover:border-[#0066FF] hover:text-[#0052CC] text-[#0F1E36] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            ref={outcomesTrackRef}
            onScroll={handleOutcomesScroll}
            className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-2"
          >
            {TESTIMONIAL_ITEMS.map((item) => (
              <article
                key={item.name}
                className={`w-[88%] sm:w-[70%] md:w-[calc(50%-10px)] shrink-0 snap-start border rounded-2xl p-6 flex flex-col justify-between ${item.cardTheme}`}
              >
                <div>
                  <div className="flex items-center gap-1 text-[#F59E0B] mb-3" aria-label="5 out of 5 stars">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-4 h-4 fill-current" aria-hidden="true" />
                    ))}
                  </div>
                  <p className={`text-[14.5px] font-bold mb-2.5 ${item.resultColor}`}>{item.result}</p>
                  <p className="text-[15px] text-[#0F1E36] leading-relaxed mb-6">
                    &ldquo;{item.quote}&rdquo;
                  </p>
                </div>

                <div className="pt-4 border-t border-[#0F1E36]/10">
                  <p className="text-[14.5px] font-semibold text-[#0F1E36]">{item.name}</p>
                  <p className="text-[12.5px] text-[#526071]">{item.role}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="flex items-center justify-center gap-2 mt-5" aria-label="Slider pagination">
            {TESTIMONIAL_ITEMS.map((item, idx) => {
              const active = activeOutcomeIndex === idx;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => scrollToOutcomeSlide(idx)}
                  aria-label={`View reader outcome ${idx + 1}`}
                  aria-current={active ? 'true' : undefined}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    active ? 'w-7 bg-[#0052CC]' : 'w-2.5 bg-[#0F1E36]/20 hover:bg-[#0F1E36]/40'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 8: ABOUT THE AUTHOR — Editorial Bio, Credibility & Socials (No Image)
         ==================================================================== */}
      {/* PLACEHOLDER: Replace author name, bio, credentials & social URLs in AUTHOR_PROFILE above */}
      <section
        className="py-14 sm:py-20 bg-gradient-to-r from-[#FFFFFF] via-[#F8FAFC] to-[#FFF7ED]/70 border-y border-[#0F1E36]/8"
        id="author"
      >
        <div className="max-w-[820px] mx-auto px-4 sm:px-6">
          <div className="bg-white border border-[#0F1E36]/10 rounded-2xl p-6 sm:p-10 shadow-[0_14px_36px_-24px_rgba(10,29,86,0.2)]">
            <p className="text-[13px] font-bold uppercase tracking-wide text-[#EA580C] mb-2">
              About the Author
            </p>
            <h2 className="font-display text-[1.75rem] sm:text-[2.1rem] font-medium text-[#0F1E36] leading-tight mb-1.5">
              {AUTHOR_PROFILE.name}
            </h2>
            <p className="text-[14px] font-semibold text-[#0052CC] mb-4">{AUTHOR_PROFILE.title}</p>
            <p className="text-[15.5px] text-[#334155] leading-[1.7] mb-5">{AUTHOR_PROFILE.bio}</p>

            <ul className="space-y-2.5 text-[14px] text-[#0F1E36] mb-6">
              {AUTHOR_PROFILE.credentials.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#D1FAE5] text-[#047857] flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#0F1E36]/10">
              <span className="text-[12.5px] font-semibold text-[#526071]">Connect:</span>
              {AUTHOR_PROFILE.socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F1E36]/15 bg-white hover:border-[#0066FF] text-[12.5px] font-semibold text-[#0F1E36] hover:text-[#0052CC] transition-colors"
                >
                  <span>{social.label}</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 9: GUARANTEE — Rich Emerald & Teal 7-Day Guarantee Banner
         ==================================================================== */}
      <section className="py-12 sm:py-16 bg-white" id="guarantee">
        <div className="max-w-[920px] mx-auto px-4 sm:px-6">
          <div className="bg-gradient-to-r from-[#065F46] via-[#047857] to-[#0F766E] text-white rounded-2xl p-6 sm:p-10 flex flex-col sm:flex-row items-start gap-6 shadow-[0_20px_40px_-20px_rgba(6,95,70,0.55)]">
            <div className="w-14 h-14 rounded-2xl bg-white/15 text-[#A7F3D0] flex items-center justify-center shrink-0 border border-white/20">
              <ShieldCheck className="w-8 h-8" aria-hidden="true" />
            </div>

            <div className="min-w-0">
              <p className="text-[12.5px] font-bold uppercase tracking-wide text-[#A7F3D0] mb-1">
                Zero-Risk Purchase
              </p>
              <h2 className="font-display text-[1.5rem] sm:text-[1.85rem] font-medium text-white leading-snug mb-2.5">
                7-Day Money-Back Guarantee
              </h2>
              <p className="text-[15px] text-[#ECFDF5] leading-relaxed">
                Read the 5-Book AI Combo and try the workflows at work for a full week. If you have any trouble downloading the PDFs—or feel the guides aren&apos;t practical for your role—email{' '}
                <a
                  href={`mailto:${settings.supportEmail}`}
                  className="font-semibold text-[#FDE68A] underline hover:text-white"
                >
                  {settings.supportEmail}
                </a>{' '}
                within 7 days of purchase with your Order Reference for a prompt, straightforward refund.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 10: FAQ ACCORDION — Format, Delivery, Devices, Refunds, Pay, Lang
         ==================================================================== */}
      <section className="py-14 sm:py-20 bg-[#F5F7FF] border-t border-[#0F1E36]/8" id="faq">
        <div className="max-w-[780px] mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[13px] font-bold uppercase tracking-wide text-[#0052CC] mb-2">
                Questions answered clearly
              </p>
              <h2 className="font-display text-[1.7rem] sm:text-[2.1rem] font-medium text-[#0F1E36]">
                {settings.faqHeading}
              </h2>
            </div>
            <button
              type="button"
              onClick={onGoFaq}
              className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#0052CC] hover:text-[#EA580C] transition-colors cursor-pointer"
            >
              <span>All FAQs &amp; Support</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-3">
            {homeFaqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.id || `${item.question}-${idx}`}
                  className={`rounded-xl border transition-colors ${
                    isOpen
                      ? 'bg-white border-[#0066FF]/30 shadow-xs'
                      : 'bg-white/80 border-[#0F1E36]/10 hover:border-[#0066FF]/25'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-[15.5px] font-semibold text-[#0F1E36] hover:text-[#0052CC] transition-colors cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <Plus
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-45 text-[#EA580C]' : 'text-[#0052CC]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-[14.5px] text-[#334155] leading-relaxed pr-8 whitespace-pre-line">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 11: FINAL CALL TO ACTION — Bold Royal-Navy Gradient Showcase
         ==================================================================== */}
      <section className="py-14 sm:py-20 bg-white border-t border-[#0F1E36]/8">
        <div className="max-w-[960px] mx-auto px-4 sm:px-6">
          <div className="bg-gradient-to-br from-[#0A1D56] via-[#133273] to-[#1E3A8A] text-white rounded-3xl p-7 sm:p-12 text-center shadow-[0_24px_48px_-20px_rgba(10,29,86,0.55)]">
            <div className="flex justify-center mb-4">
              <DiscountBadge
                originalPrice={comboMrp}
                discountedPrice={comboPrice}
                variant="gold"
              />
            </div>

            <p className="text-[13px] font-bold uppercase tracking-wide text-[#FF9B6A] mb-3">
              Start saving time this week
            </p>
            <h2 className="font-display text-[1.85rem] sm:text-[2.5rem] font-medium text-white leading-[1.15] text-balance max-w-[660px] mx-auto mb-4">
              Get all 5 AI &amp; Career PDF books in one complete bundle
            </h2>
            <p className="text-[15.5px] text-[#E2E8F0] max-w-[540px] mx-auto mb-7">
              Excel formulas, executive slides, LinkedIn positioning, interview drills, and faster research—yours permanently for a single payment.
            </p>

            <div className="flex items-baseline justify-center gap-3 mb-6 tabular-nums">
              <span className="text-[38px] font-bold text-[#FBBF24]">₹{comboPrice}</span>
              {comboMrp > comboPrice && (
                <span className="text-[18px] text-[#CBD5E1] line-through">₹{comboMrp}</span>
              )}
            </div>

            <button
              type="button"
              onClick={handlePrimaryComboBuy}
              className="inline-flex items-center justify-center gap-2 px-8 py-4 min-h-[54px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#FF5500] hover:from-[#C2410C] hover:to-[#EA580C] text-white text-[16px] font-semibold shadow-lg transition-all cursor-pointer"
            >
              <span>
                {comboOwned ? 'Download 5-Book Combo PDF' : `Buy 5-Book Combo Now — ₹${comboPrice}`}
              </span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <p className="text-[13px] text-[#CBD5E1] mt-4">
              Instant PDF download &bull; UPI, cards &amp; wallets accepted &bull; 7-day refund guarantee
            </p>
          </div>
        </div>
      </section>

      {/* ====================================================================
          MOBILE STICKY BOTTOM BUY BAR (< 15% viewport height, mobile-only)
         ==================================================================== */}
      <div className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-gradient-to-r from-[#0A1D56] to-[#133273] text-white border-t border-white/15 px-4 py-2.5 shadow-[0_-8px_24px_rgba(10,29,86,0.3)]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 tabular-nums">
            <p className="text-[11.5px] text-[#CBD5E1] truncate">5-Book AI Combo · Instant PDF</p>
            <div className="flex items-baseline gap-2">
              <span className="text-[18px] font-bold text-[#FBBF24]">₹{comboPrice}</span>
              {comboMrp > comboPrice && (
                <span className="text-[12.5px] text-[#CBD5E1] line-through">₹{comboMrp}</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handlePrimaryComboBuy}
            className="shrink-0 inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-[#EA580C] to-[#FF5500] hover:from-[#C2410C] hover:to-[#EA580C] text-white text-[14px] font-semibold transition-all whitespace-nowrap cursor-pointer tabular-nums"
          >
            {comboOwned ? 'Download PDF' : `Buy Now ₹${comboPrice}`}
          </button>
        </div>
      </div>
    </div>
  );
}
