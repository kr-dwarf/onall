export type CategoryId = 'welfare' | 'jobs' | 'startup' | 'housing';
export type AgeGroupId = 'teen' | 'young' | 'adult' | 'senior';
export type CheckKind = 'rule' | 'mixed' | 'manual';

export type FactKey =
  | 'region'
  | 'age'
  | 'employment'
  | 'business'
  | 'income_asset'
  | 'home_ownership'
  | 'housing';

export type CoreFactKey =
  | 'region'
  | 'age'
  | 'employment'
  | 'business'
  | 'income_asset'
  | 'home_ownership';

export interface OfficialSource {
  name: string;
  agency: string;
  url: string;
}

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  description: string;
}

export interface ProgramCheck {
  text: string;
  kind: CheckKind;
  facts: CoreFactKey[];
}

export interface ProgramRule {
  fact: CoreFactKey;
  values: string[];
}

export interface RuleSourceMeta {
  rule_version: string;
  basis: string;
  source_url: string | null;
  checked_at: string | null;
  valid_until: string | null;
}

export interface ProgramItem {
  id: string;
  category: CategoryId;
  title: string;
  description: string;
  regions: string[];
  ages: AgeGroupId[];
  checks: ProgramCheck[];
  tags: string[];
  rules: ProgramRule[];
  unrestricted?: boolean;
  rule_source: RuleSourceMeta;
}

export interface ProfileRecord {
  id: string;
  label: string;
  kind: 'personal' | 'business' | 'custom';
  description: string;
  region: string;
  age: AgeGroupId | '';
  employment: string;
  business: string;
  income_asset: string;
  home_ownership: string;
  builtIn?: boolean;
}

export interface IntakeQuestionDef {
  key: FactKey;
  label: string;
  title: string;
  options: Record<string, string>;
}

export interface DocumentTemplate {
  id: string;
  title: string;
  issuer: string;
  required: boolean;
  linkedCheckIndex: number;
  note: string;
}

export const SAMPLE_SOURCES: Record<CategoryId, OfficialSource> = {
  welfare: {
    name: '복지로',
    agency: '보건복지부 · 한국사회보장정보원',
    url: 'https://www.bokjiro.go.kr/',
  },
  jobs: {
    name: '고용24',
    agency: '고용노동부 · 한국고용정보원',
    url: 'https://www.work24.go.kr/cm/main.do',
  },
  startup: {
    name: 'K-Startup',
    agency: '중소벤처기업부 · 창업진흥원',
    url: 'https://www.k-startup.go.kr/',
  },
  housing: {
    name: '마이홈포털',
    agency: '국토교통부 · 한국토지주택공사',
    url: 'https://www.myhome.go.kr/hws/portal/sch/selectRsdtRcritNtcView.do',
  },
};

export const SAMPLE_CATEGORIES: Record<CategoryId, CategoryMeta> = {
  welfare: { id: 'welfare', name: '복지', description: '생활비·돌봄 지원' },
  jobs: { id: 'jobs', name: '일자리', description: '취업·직업훈련' },
  startup: { id: 'startup', name: '창업', description: '사업화·멘토링' },
  housing: { id: 'housing', name: '주거', description: '임대주택·주거비' },
};

export const AGE_GROUPS: Record<AgeGroupId, string> = {
  teen: '18세 이하',
  young: '19–34세',
  adult: '35–64세',
  senior: '65세 이상',
};

export const FACT_VALUES: Record<CoreFactKey, readonly string[]> = {
  region: ['서울', '경기', '인천', '부산', '대전', '광주', '기타'],
  age: ['teen', 'young', 'adult', 'senior'],
  employment: ['seeking', 'working'],
  business: ['unregistered', 'registered', 'closed'],
  income_asset: ['within', 'over'],
  home_ownership: ['none', 'own'],
};

export const RULE_LABELS: Record<CoreFactKey, string> = {
  region: '지역',
  age: '연령대',
  employment: '구직 상태',
  business: '사업자등록',
  income_asset: '소득·자산',
  home_ownership: '주택 보유',
};

export const INTAKE_QUESTIONS: Record<FactKey, IntakeQuestionDef> = {
  region: {
    key: 'region',
    label: '지역',
    title: '어느 지역의 지원을 알아볼까요?',
    options: {
      서울: '서울',
      경기: '경기',
      인천: '인천',
      부산: '부산',
      대전: '대전',
      광주: '광주',
      기타: '기타 지역',
    },
  },
  age: {
    key: 'age',
    label: '연령대',
    title: '어느 연령대에 해당하나요?',
    options: AGE_GROUPS,
  },
  employment: {
    key: 'employment',
    label: '일자리 상황',
    title: '현재 일자리 상황은 어떤가요?',
    options: {
      seeking: '퇴사했거나 구직 중',
      working: '일하고 있어요',
    },
  },
  business: {
    key: 'business',
    label: '사업자등록',
    title: '현재 사업자등록이 되어 있나요?',
    options: {
      unregistered: '아직 등록 전이에요',
      registered: '등록했어요',
      closed: '폐업 후 다시 준비 중이에요',
    },
  },
  income_asset: {
    key: 'income_asset',
    label: '소득·자산',
    title: '가구 소득·자산이 예시 기준에 해당하나요?',
    options: {
      within: '예시 기준 이내',
      over: '예시 기준 초과',
    },
  },
  home_ownership: {
    key: 'home_ownership',
    label: '주택 보유',
    title: '가구에 보유한 주택이 있나요?',
    options: {
      none: '무주택',
      own: '주택 있음',
    },
  },
  housing: {
    key: 'housing',
    label: '주거 지원',
    title: '어떤 주거 지원을 우선 볼까요?',
    options: {
      rental: '임대주택',
      costs: '월세·주거비',
    },
  },
};

export const EXAMPLE_PROMPTS: { label: string; prompt: string }[] = [
  {
    label: '퇴사 · 카페 창업',
    prompt: '퇴사했고 카페 창업을 고민 중이에요',
  },
  {
    label: '청년 · 이직 · 임대주택',
    prompt: '청년인데 이직과 임대주택이 궁금해요',
  },
  {
    label: '육아 · 이사 지원',
    prompt: '아이를 키우고 있는데 이사할 때 받을 수 있는 지원이 있나요',
  },
];

export const DEFAULT_PROFILES: ProfileRecord[] = [
  {
    id: 'personal-seoul',
    label: '가상 개인 프로필',
    kind: 'personal',
    description: '서울 거주 · 19–34세 · 구직 중 · 무주택 · 소득·자산 기준 이내',
    region: '서울',
    age: 'young',
    employment: 'seeking',
    business: 'unregistered',
    income_asset: 'within',
    home_ownership: 'none',
    builtIn: true,
  },
  {
    id: 'business-busan',
    label: '가상 사업 프로필',
    kind: 'business',
    description: '부산 거주 · 35–64세 · 재직/운영 중 · 사업자등록 완료 · 유주택',
    region: '부산',
    age: 'adult',
    employment: 'working',
    business: 'registered',
    income_asset: 'over',
    home_ownership: 'own',
    builtIn: true,
  },
];

export const WORKSPACE_STAGES = [
  { id: 'preparing', index: 0, label: '준비 중', nextAction: '신청 가능으로 표시' },
  { id: 'ready_to_apply', index: 1, label: '신청 가능', nextAction: '신청함으로 표시' },
  { id: 'applied', index: 2, label: '신청함', nextAction: '추적 완료로 표시' },
  { id: 'completed', index: 3, label: '추적 완료', nextAction: null },
] as const;

/** Exact 12 programs preserved faithfully from kr-dwarf/onall wp05-demo/samples.js */
export const SAMPLE_PROGRAMS: ProgramItem[] = [
  {
    id: 'living-cost',
    category: 'welfare',
    title: '생활비·공과금 지원',
    description: '갑작스러운 지출로 생활이 어려울 때 확인할 수 있는 생계 지원 예시예요.',
    regions: [],
    ages: [],
    checks: [
      { text: '가구 소득과 재산', kind: 'rule', facts: ['income_asset'] },
      { text: '위기 사유와 증빙 서류', kind: 'manual', facts: [] },
    ],
    tags: ['생활비', '공과금', '긴급'],
    rules: [{ fact: 'income_asset', values: ['within'] }],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'youth-training',
    category: 'jobs',
    title: '청년 직업훈련 지원',
    description: '취업을 준비하면서 직무 교육을 받고 싶은 청년을 위한 훈련 지원 예시예요.',
    regions: [],
    ages: ['young'],
    checks: [
      { text: '구직 등록 또는 재직 상태', kind: 'manual', facts: [] },
      { text: '훈련 과정별 신청 기간과 참여 요건', kind: 'manual', facts: [] },
    ],
    tags: ['직업훈련', '청년', '취업'],
    rules: [],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'idea-mentoring',
    category: 'startup',
    title: '예비창업 사업화·멘토링',
    description: '아이디어를 사업계획으로 구체화하는 데 필요한 멘토링과 사업화 지원 예시예요.',
    regions: ['서울', '경기', '인천'],
    ages: [],
    checks: [
      { text: '사업자등록 여부와 창업 단계', kind: 'mixed', facts: ['business'] },
      { text: '사업계획서 및 공고별 지원 조건', kind: 'manual', facts: [] },
    ],
    tags: ['멘토링', '사업화', '예비창업'],
    rules: [{ fact: 'business', values: ['unregistered', 'closed'] }],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'youth-rental',
    category: 'housing',
    title: '청년 공공임대주택',
    description: '통학이나 출퇴근을 위한 장기 거주지를 찾을 때 살펴볼 수 있는 공공임대 예시예요.',
    regions: ['서울', '경기', '인천', '부산', '대전', '광주'],
    ages: ['young'],
    checks: [
      { text: '무주택 여부 및 가구 소득·자산', kind: 'rule', facts: ['home_ownership', 'income_asset'] },
      { text: '모집공고의 지역 요건과 접수 일정', kind: 'mixed', facts: ['region'] },
    ],
    tags: ['임대주택', '청년', '공공임대'],
    rules: [
      { fact: 'home_ownership', values: ['none'] },
      { fact: 'income_asset', values: ['within'] },
    ],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'family-care',
    category: 'welfare',
    title: '가족 돌봄 서비스',
    description: '돌봄이 필요한 가족을 위해 지역에서 이용 가능한 서비스를 살펴보는 예시예요.',
    regions: ['경기', '부산', '광주'],
    ages: [],
    checks: [
      { text: '돌봄이 필요한 가족의 상황', kind: 'manual', facts: [] },
      { text: '거주지별 제공 기관과 본인 부담', kind: 'mixed', facts: ['region'] },
    ],
    tags: ['가족', '돌봄'],
    rules: [],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'career-return',
    category: 'jobs',
    title: '중장년 재취업 상담',
    description: '경력을 정리하고 다음 일자리를 찾을 때 받을 수 있는 상담 지원 예시예요.',
    regions: ['서울', '부산', '대전'],
    ages: ['adult'],
    checks: [
      { text: '상담 기관 이용 요건', kind: 'manual', facts: [] },
      { text: '구직 희망 분야와 상담 가능 일정', kind: 'manual', facts: [] },
    ],
    tags: ['재취업', '중장년', '경력'],
    rules: [{ fact: 'employment', values: ['seeking'] }],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'business-coaching',
    category: 'startup',
    title: '소상공인 경영 상담',
    description: '사업을 운영하며 홍보, 매출 관리, 경영 개선을 고민할 때의 상담 지원 예시예요.',
    regions: [],
    ages: [],
    checks: [
      { text: '사업장 소재지와 영업 현황', kind: 'mixed', facts: ['business'] },
      { text: '공고별 제외 업종과 중복 지원 조건', kind: 'manual', facts: [] },
    ],
    tags: ['소상공인', '경영', '상담'],
    rules: [{ fact: 'business', values: ['registered'] }],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'rent-cost',
    category: 'housing',
    title: '월세 부담 완화',
    description: '매달 내는 임차료 부담을 줄이는 지원을 살펴볼 때 참고할 수 있는 예시예요.',
    regions: [],
    ages: [],
    checks: [
      { text: '임대차계약과 월세 납부 증빙', kind: 'manual', facts: [] },
      { text: '소득·자산 및 다른 주거 지원 이용 여부', kind: 'mixed', facts: ['income_asset'] },
    ],
    tags: ['월세', '주거비', '임대료'],
    rules: [{ fact: 'income_asset', values: ['within'] }],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'senior-support',
    category: 'welfare',
    title: '어르신 생활 지원',
    description: '일상생활이나 사회활동에 도움이 필요한 어르신을 위한 지역 지원 예시예요.',
    regions: [],
    ages: ['senior'],
    checks: [
      { text: '서비스별 이용 대상', kind: 'mixed', facts: ['age'] },
      { text: '지역 제공 기관과 기존 이용 서비스', kind: 'manual', facts: [] },
    ],
    tags: ['어르신', '일상', '생활지원'],
    rules: [],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'job-coaching',
    category: 'jobs',
    title: '구직 상담과 일자리 연계',
    description: '취업 준비 단계에서 상담과 공고 안내를 함께 확인할 수 있는 예시예요.',
    regions: [],
    ages: ['young', 'adult', 'senior'],
    checks: [
      { text: '지역 상담 창구와 예약 일정', kind: 'manual', facts: [] },
      { text: '공고별 지원 조건과 채용 상황', kind: 'manual', facts: [] },
    ],
    tags: ['일자리', '구직', '상담'],
    rules: [{ fact: 'employment', values: ['seeking'] }],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'startup-space',
    category: 'startup',
    title: '창업 공간과 입주 지원',
    description: '업무 공간이 필요한 초기 팀이 입주 프로그램을 탐색할 때 볼 수 있는 예시예요.',
    regions: ['부산', '대전', '광주'],
    ages: [],
    checks: [
      { text: '창업 연차와 입주 가능 지역', kind: 'mixed', facts: ['region'] },
      { text: '입주 기간, 비용 및 공고별 제출 자료', kind: 'manual', facts: [] },
    ],
    tags: ['창업공간', '입주', '초기창업'],
    rules: [{ fact: 'business', values: ['registered'] }],
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
  {
    id: 'housing-guide',
    category: 'housing',
    title: '지역 주거 상담',
    description: '임대주택이나 주거비 제도 중 무엇을 확인해야 할지 정리하는 상담 예시예요.',
    regions: [],
    ages: [],
    checks: [
      { text: '상담 가능 기관과 운영 시간', kind: 'manual', facts: [] },
      { text: '임차·이사 등 상담 목적에 필요한 자료', kind: 'manual', facts: [] },
    ],
    tags: ['주거상담', '이사', '임대주택'],
    rules: [],
    unrestricted: true,
    rule_source: {
      rule_version: 'synthetic-v1',
      basis: '시연용으로 만든 조건입니다.',
      source_url: null,
      checked_at: null,
      valid_until: null,
    },
  },
];

/** Derived document preparation checklist items aligned to each program's checks */
export function deriveDocumentsForProgram(program: ProgramItem): DocumentTemplate[] {
  const baseDocs: DocumentTemplate[] = program.checks.map((check, idx) => {
    let issuer = SAMPLE_SOURCES[program.category].name;
    let docTitle = `${check.text} 확인 자료`;

    if (check.facts.includes('income_asset')) {
      docTitle = '건강보험료 납부확인서 · 소득금액증명원';
      issuer = '국민건강보험공단 · 국세청 홈택스';
    } else if (check.facts.includes('home_ownership')) {
      docTitle = '주민등록등본 · 지방세 세목별 과세증명서(무주택 확인)';
      issuer = '정부24';
    } else if (check.facts.includes('business')) {
      docTitle =
        program.id === 'idea-mentoring'
          ? '사실증명원(사업자등록사실여부) · 폐업사실증명'
          : '사업자등록증명원 · 부가가치세 과세표준증명';
      issuer = '국세청 홈택스';
    } else if (check.facts.includes('region')) {
      docTitle = '주민등록초본 (거주지 이력 포함)';
      issuer = '정부24';
    } else if (program.id === 'rent-cost' && idx === 0) {
      docTitle = '임대차계약서 사본 · 월세 계좌이체 확인증';
      issuer = '임대인·거래은행';
    } else if (program.id === 'idea-mentoring' && idx === 1) {
      docTitle = '예비창업 사업계획서 초안';
      issuer = '본인 작성 (K-Startup 양식)';
    } else if (program.id === 'youth-training' && idx === 0) {
      docTitle = '고용24 구직등록확인증 또는 재직증명서';
      issuer = '고용24';
    }

    return {
      id: `doc-${program.id}-${idx}`,
      title: docTitle,
      issuer,
      required: check.kind !== 'manual' || idx === 0,
      linkedCheckIndex: idx,
      note: check.text,
    };
  });

  return baseDocs;
}
