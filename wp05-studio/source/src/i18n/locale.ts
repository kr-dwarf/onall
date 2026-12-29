import {
  AGE_GROUPS,
  AgeGroupId,
  CategoryId,
  CoreFactKey,
  DEFAULT_PROFILES,
  EXAMPLE_PROMPTS,
  FactKey,
  INTAKE_QUESTIONS,
  ProfileRecord,
  ProgramItem,
  RULE_LABELS,
  SAMPLE_CATEGORIES,
  SAMPLE_SOURCES,
  WORKSPACE_STAGES,
} from '../data/onallCatalog';

export type Lang = 'ko' | 'en';

export const LANG_STORAGE_KEY = 'onall.studio.lang.v1';

export function loadSavedLang(): Lang {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === 'en' || raw === 'ko') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'ko';
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore
  }
}

const EN_CATEGORIES: Record<CategoryId, { name: string; description: string }> = {
  welfare: { name: 'Welfare', description: 'Living costs & care support' },
  jobs: { name: 'Jobs', description: 'Employment & vocational training' },
  startup: { name: 'Startup', description: 'Commercialization & mentoring' },
  housing: { name: 'Housing', description: 'Public rental & rent relief' },
};

const EN_SOURCES: Record<CategoryId, { name: string; agency: string }> = {
  welfare: { name: 'Bokjiro', agency: 'Ministry of Health & Welfare · SSIS' },
  jobs: { name: 'Work24', agency: 'Ministry of Employment & Labor · KEIS' },
  startup: { name: 'K-Startup', agency: 'Ministry of SMEs & Startups · KISED' },
  housing: { name: 'MyHome', agency: 'Ministry of Land, Infrastructure & Transport · LH' },
};

const EN_AGE_GROUPS: Record<AgeGroupId, string> = {
  teen: '18 & under',
  young: '19–34',
  adult: '35–64',
  senior: '65 & older',
};

const EN_REGIONS: Record<string, string> = {
  서울: 'Seoul',
  경기: 'Gyeonggi',
  인천: 'Incheon',
  부산: 'Busan',
  대전: 'Daejeon',
  광주: 'Gwangju',
  기타: 'Other regions',
};

const EN_FACT_LABELS: Record<FactKey, string> = {
  region: 'Region',
  age: 'Age group',
  employment: 'Job status',
  business: 'Business registration',
  income_asset: 'Income & assets',
  home_ownership: 'Home ownership',
  housing: 'Housing preference',
};

const EN_FACT_TITLES: Record<FactKey, string> = {
  region: 'Which region are you looking for support in?',
  age: 'Which age group applies to you?',
  employment: 'What is your current employment situation?',
  business: 'Do you currently have a registered business?',
  income_asset: 'Does your household meet the sample income & asset criteria?',
  home_ownership: 'Does your household currently own a home?',
  housing: 'Which type of housing support would you like to prioritize?',
};

const EN_FACT_OPTIONS: Record<FactKey, Record<string, string>> = {
  region: EN_REGIONS,
  age: EN_AGE_GROUPS,
  employment: {
    seeking: 'Left job / job seeking',
    working: 'Currently employed',
  },
  business: {
    unregistered: 'Not registered yet',
    registered: 'Registered',
    closed: 'Closed, preparing again',
  },
  income_asset: {
    within: 'Within sample threshold',
    over: 'Above sample threshold',
  },
  home_ownership: {
    none: 'No home owned',
    own: 'Owns a home',
  },
  housing: {
    rental: 'Public rental housing',
    costs: 'Monthly rent relief',
  },
};

const EN_EXAMPLE_PROMPTS: { label: string; prompt: string }[] = [
  {
    label: 'Left job · Café startup',
    prompt: "I quit my job and I'm thinking about opening a café",
  },
  {
    label: 'Youth · Career & rental',
    prompt: "I'm a young adult looking into a job change and public rental housing",
  },
  {
    label: 'Childcare · Moving support',
    prompt: "I'm raising a child and moving — what support can I check?",
  },
];

const EN_PROGRAMS: Record<
  string,
  {
    title: string;
    description: string;
    checks: string[];
    tags: string[];
    basis: string;
  }
> = {
  'living-cost': {
    title: 'Living Costs & Utility Support',
    description:
      'Sample livelihood support to check when sudden expenses make day-to-day living difficult.',
    checks: ['Household income and assets', 'Crisis reason and supporting documents'],
    tags: ['Living costs', 'Utilities', 'Emergency'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'youth-training': {
    title: 'Youth Vocational Training Support',
    description:
      'Sample job-training support for young adults preparing for employment who want practical skill courses.',
    checks: [
      'Job-seeker registration or current employment status',
      'Application window and eligibility per training course',
    ],
    tags: ['Vocational training', 'Youth', 'Employment'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'idea-mentoring': {
    title: 'Pre-Startup Commercialization & Mentoring',
    description:
      'Sample mentoring and commercialization support for turning an early idea into a structured business plan.',
    checks: [
      'Business registration status and startup stage',
      'Business plan and notice-specific eligibility rules',
    ],
    tags: ['Mentoring', 'Commercialization', 'Pre-startup'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'youth-rental': {
    title: 'Youth Public Rental Housing',
    description:
      'Sample public rental housing option for young adults seeking stable housing for commuting or school.',
    checks: [
      'Non-homeowner status and household income/assets',
      'Regional residency requirement and application schedule',
    ],
    tags: ['Rental housing', 'Youth', 'Public rental'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'family-care': {
    title: 'Family Care Services',
    description:
      'Sample local care service option to review when a family member needs daily care assistance.',
    checks: [
      'Care needs of the family member',
      'Local service provider and co-payment criteria',
    ],
    tags: ['Family', 'Care'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'career-return': {
    title: 'Mid-Career Re-employment Counseling',
    description:
      'Sample career transition counseling to organize prior experience and plan your next role.',
    checks: [
      'Eligibility for the local counseling center',
      'Target job field and available consultation slots',
    ],
    tags: ['Re-employment', 'Mid-career', 'Experience'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'business-coaching': {
    title: 'Small Business Management Coaching',
    description:
      'Sample advisory support for business owners working on marketing, sales tracking, and operations.',
    checks: [
      'Business location and active operating status',
      'Excluded industries and duplicate-benefit rules per notice',
    ],
    tags: ['Small business', 'Management', 'Coaching'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'rent-cost': {
    title: 'Monthly Rent Relief Support',
    description:
      'Sample housing cost support to check when looking to ease recurring monthly rent burdens.',
    checks: [
      'Lease contract and proof of monthly rent payments',
      'Income/assets and whether other housing subsidies are active',
    ],
    tags: ['Monthly rent', 'Housing cost', 'Lease'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'senior-support': {
    title: 'Senior Daily Living Support',
    description:
      'Sample community support for older adults needing assistance with daily living or social participation.',
    checks: [
      'Service-specific eligibility criteria',
      'Local provider agency and overlapping services in use',
    ],
    tags: ['Seniors', 'Daily life', 'Local support'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'job-coaching': {
    title: 'Job Counseling & Placement Support',
    description:
      'Sample employment counseling combining career advice with curated job-opening referrals.',
    checks: [
      'Local employment center and booking schedule',
      'Opening-specific qualifications and hiring status',
    ],
    tags: ['Jobs', 'Job seeking', 'Counseling'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'startup-space': {
    title: 'Startup Workspace & Incubation Support',
    description:
      'Sample incubation residency support for early teams seeking affordable office space.',
    checks: [
      'Business age and eligible residency region',
      'Residency duration, fees, and required application documents',
    ],
    tags: ['Workspace', 'Incubation', 'Early startup'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
  'housing-guide': {
    title: 'Local Housing Advisory',
    description:
      'Sample consultation service to sort out whether public rental housing or rent relief fits best.',
    checks: [
      'Available advisory center and operating hours',
      'Documents helpful for lease or relocation counseling',
    ],
    tags: ['Housing advice', 'Relocation', 'Rental'],
    basis: 'Synthetic rule conditions built for demonstration.',
  },
};

const EN_STAGES = [
  { id: 'preparing', index: 0, label: 'Preparing', nextAction: 'Mark as ready to apply' },
  { id: 'ready_to_apply', index: 1, label: 'Ready to apply', nextAction: 'Mark as applied' },
  { id: 'applied', index: 2, label: 'Applied', nextAction: 'Mark as tracking complete' },
  { id: 'completed', index: 3, label: 'Tracking complete', nextAction: null },
] as const;

export function getCategoryMeta(id: CategoryId, lang: Lang) {
  return lang === 'en' ? EN_CATEGORIES[id] : SAMPLE_CATEGORIES[id];
}

export function getPortalMeta(id: CategoryId, lang: Lang) {
  const base = SAMPLE_SOURCES[id];
  if (lang === 'en') {
    return { ...base, ...EN_SOURCES[id] };
  }
  return base;
}

export function getAgeLabel(age: AgeGroupId | '', lang: Lang): string {
  if (!age) return lang === 'en' ? 'Unconfirmed' : '미확인';
  return lang === 'en' ? EN_AGE_GROUPS[age] : AGE_GROUPS[age];
}

export function getRegionLabel(region: string, lang: Lang): string {
  if (!region) return lang === 'en' ? 'Unconfirmed' : '미확인';
  return lang === 'en' ? EN_REGIONS[region] ?? region : region;
}

export function getFactLabel(key: FactKey, lang: Lang): string {
  return lang === 'en' ? EN_FACT_LABELS[key] : INTAKE_QUESTIONS[key].label;
}

export function getRuleLabel(key: CoreFactKey, lang: Lang): string {
  return lang === 'en' ? EN_FACT_LABELS[key] : RULE_LABELS[key];
}

export function getFactTitle(key: FactKey, lang: Lang): string {
  return lang === 'en' ? EN_FACT_TITLES[key] : INTAKE_QUESTIONS[key].title;
}

export function getFactOptionLabel(key: FactKey, value: string, lang: Lang): string {
  if (lang === 'en') {
    return EN_FACT_OPTIONS[key]?.[value] ?? value;
  }
  return INTAKE_QUESTIONS[key].options[value] ?? value;
}

export function getExamplePrompts(lang: Lang) {
  return lang === 'en' ? EN_EXAMPLE_PROMPTS : EXAMPLE_PROMPTS;
}

export function getLocalizedProgram(program: ProgramItem, lang: Lang) {
  if (lang === 'ko') {
    return {
      title: program.title,
      description: program.description,
      checks: program.checks.map((c) => c.text),
      tags: program.tags,
      basis: program.rule_source.basis,
    };
  }
  const en = EN_PROGRAMS[program.id];
  if (!en) {
    return {
      title: program.title,
      description: program.description,
      checks: program.checks.map((c) => c.text),
      tags: program.tags,
      basis: program.rule_source.basis,
    };
  }
  return en;
}

export function getLocalizedProfileLabel(profile: ProfileRecord, lang: Lang): string {
  if (lang === 'ko') return profile.label;
  if (profile.id === DEFAULT_PROFILES[0].id) return 'Virtual Personal Profile';
  if (profile.id === DEFAULT_PROFILES[1].id) return 'Virtual Business Profile';
  return profile.label;
}

export function getStageMeta(stageIndex: number, lang: Lang) {
  const list = lang === 'en' ? EN_STAGES : WORKSPACE_STAGES;
  return list[stageIndex] ?? list[0];
}

export function getAllStages(lang: Lang) {
  return lang === 'en' ? EN_STAGES : WORKSPACE_STAGES;
}

export function getLocalizedDocDisplay(
  program: ProgramItem,
  docIndex: number,
  fallbackTitle: string,
  fallbackIssuer: string,
  fallbackNote: string,
  lang: Lang
): { title: string; issuer: string; note: string } {
  if (lang === 'ko') {
    return { title: fallbackTitle, issuer: fallbackIssuer, note: fallbackNote };
  }
  const check = program.checks[docIndex];
  const enProg = getLocalizedProgram(program, 'en');
  const note = enProg.checks[docIndex] ?? fallbackNote;
  if (!check) {
    return { title: fallbackTitle, issuer: fallbackIssuer, note };
  }

  if (check.facts.includes('income_asset')) {
    return {
      title: 'Health Insurance Payment & Income Proof Certificate',
      issuer: 'NHIS · National Tax Service (Hometax)',
      note,
    };
  }
  if (check.facts.includes('home_ownership')) {
    return {
      title: 'Resident Registration Copy · Local Tax Non-Homeowner Proof',
      issuer: 'Gov24',
      note,
    };
  }
  if (check.facts.includes('business')) {
    return {
      title:
        program.id === 'idea-mentoring'
          ? 'Certificate of Non-Registration / Business Closure Fact'
          : 'Business Registration Certificate · VAT Tax Base Proof',
      issuer: 'National Tax Service (Hometax)',
      note,
    };
  }
  if (check.facts.includes('region')) {
    return {
      title: 'Resident Registration Abstract (Address History)',
      issuer: 'Gov24',
      note,
    };
  }
  if (program.id === 'rent-cost' && docIndex === 0) {
    return {
      title: 'Signed Lease Agreement · Monthly Rent Transfer Receipts',
      issuer: 'Landlord · Bank statement',
      note,
    };
  }
  if (program.id === 'idea-mentoring' && docIndex === 1) {
    return {
      title: 'Pre-Startup Business Plan Draft',
      issuer: 'Self-prepared (K-Startup template)',
      note,
    };
  }
  if (program.id === 'youth-training' && docIndex === 0) {
    return {
      title: 'Work24 Job-Seeker Registration or Employment Proof',
      issuer: 'Work24',
      note,
    };
  }
  return {
    title: `Supporting proof for: ${note}`,
    issuer: getPortalMeta(program.category, 'en').name,
    note,
  };
}
