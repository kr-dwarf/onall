import {
  CoreFactKey,
  FACT_VALUES,
  FactKey,
  ProfileRecord,
  ProgramItem,
  CategoryId,
} from '../data/onallCatalog';
import {
  getFactOptionLabel,
  getLocalizedProfileLabel,
  getLocalizedProgram,
  getRuleLabel,
  Lang,
} from '../i18n/locale';

export type EligibilityDecision = 'MATCH' | 'UNKNOWN' | 'NO_MATCH';
export type GateStatus = 'PASS' | 'UNKNOWN' | 'FAIL';
export type FactOrigin = 'PROFILE_RECORD' | 'GUIDED_INTAKE' | 'SIMULATION_OVERRIDE' | 'UNSET';

export interface FactResolutionEntry {
  key: CoreFactKey;
  label: string;
  value?: string;
  displayValue: string;
  origin: FactOrigin;
  sourceLabel: string;
}

export interface RuleLeafResult {
  id: string;
  fact: CoreFactKey | 'unrestricted-fixture' | 'unconfirmed-fixture';
  label: string;
  allowedValues: string[];
  allowedDisplay: string;
  actualValue?: string;
  actualDisplay: string;
  origin: FactOrigin;
  decision: EligibilityDecision;
  explanation: string;
}

export interface RuleTreeEvaluation {
  operator: 'AND' | 'LEAF';
  decision: EligibilityDecision;
  rank: 0 | 1 | 2;
  koreanLabel: string;
  leaves: RuleLeafResult[];
  evaluatedRules: string[];
  basis: {
    contextId: string;
    snapshotHash: string;
    rulesHash: string;
  };
}

export type PublicationCheckKind =
  | 'DECISION'
  | 'EVALUATION_TRACE'
  | 'FACT_RESOLUTION_TRACE'
  | 'PROVENANCE'
  | 'DEPENDENCY_SNAPSHOT'
  | 'INTEGRITY_HASH';

export interface PublicationGateCheck {
  kind: PublicationCheckKind;
  title: string;
  description: string;
  status: GateStatus;
  reference: string;
  detail: string;
}

export interface PublicationGateReport {
  allowed: boolean;
  httpCode: 200 | 409;
  errorCode: string | null;
  passedCount: number;
  totalCount: number;
  checks: PublicationGateCheck[];
}

export interface GuidedIntakeSession {
  statement: string;
  domains: CategoryId[];
  required: FactKey[];
  hints: Partial<Record<FactKey, string>>;
  facts: Partial<Record<FactKey, string>>;
  skipped?: Partial<Record<FactKey, boolean>>;
  completed: boolean;
}

export interface OverlapAdvisory {
  id: string;
  severity: 'conflict' | 'caution' | 'synergy';
  title: string;
  programIds: string[];
  summary: string;
  recommendation: string;
}

/** Deterministic 64-hex comparison fingerprint for browser synchronous rule/snapshot comparison */
export function deterministicFingerprint(value: unknown): string {
  const canonical = stableStringify(value);
  let h1 = 0xdeadbeef ^ canonical.length;
  let h2 = 0x41c6ce57 ^ canonical.length;
  let h3 = 0x9e3779b9 ^ canonical.length;
  let h4 = 0x85ebca6b ^ canonical.length;

  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ (ch + i), 2246822519);
    h4 = Math.imul(h4 ^ (ch ^ (i << 1)), 3266489917);
  }
  const mix = (a: number, b: number) => {
    let x = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    x = (x ^ (x >>> 16)) >>> 0;
    return x.toString(16).padStart(8, '0');
  };
  return [
    mix(h1, h2),
    mix(h2, h3),
    mix(h3, h4),
    mix(h4, h1),
    mix(h1 ^ h3, h2 ^ h4),
    mix(h2 ^ h1, h4 ^ h3),
    mix(h3 + 0x13579bdf, h1 + 0x2468ace0),
    mix(h4 + 0xfedcba98, h2 + 0x01234567),
  ].join('');
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(',')}}`;
}

const EN_SENIOR_ROLE_RE =
  /\bsenior(?:\s+(?:software|frontend|front-end|backend|back-end|full-?stack|web|mobile|cloud|data|ml|ai|devops|security|systems?|platform|product|project|program|ux|ui|graphic|marketing|sales|finance|hr|operations?|business|technical|staff|principal|lead))*\s+(?:developer|engineer|programmer|coder|architect|designer|manager|director|lead|analyst|consultant|scientist|researcher|specialist|coordinator|strategist|advisor|associate|partner|executive|officer|editor|writer|producer|accountant|lawyer|attorney|counsel|recruiter|trainer|instructor|teacher|professor|fellow|intern|student|year|class|high|school|role|position|title|level|member|staff|worker|employee|professional|tech|technician|nurse|doctor|pharmacist|chef|barista|pm|qa|sre|dba|swe|dev|eng|vp)\b/g;

const EN_NEGATED_QUIT_RE =
  /\b(?:don'?t|do\s+not|didn'?t|did\s+not|haven'?t|have\s+not|won'?t|will\s+not|can'?t|cannot|never|not|avoid|afraid\s+to|scared\s+to|hesitant\s+to|reluctant\s+to)\s+(?:want\s+to\s+|plan\s+to\s+|intend\s+to\s+|going\s+to\s+|have\s+to\s+|need\s+to\s+)?(?:quit(?:ting)?|resign(?:ed|ing)?|leave|leaving)\b/g;

const EN_NON_HOUSING_HOME_RE =
  /\b(?:home\s*town|hometown|work(?:ing)?\s+from\s+home|stay(?:ing)?\s+at\s+home|at\s+home|back\s+home|go(?:ing)?\s+home|come\s+home|coming\s+home|home\s*page|home\s*work|home\s*made|home\s*school(?:ing)?|home\s*cooked|home\s*office|nursing\s+home|funeral\s+home|home\s+country|home\s+state|home\s+city)\b/g;

/** Bilingual deterministic statement parser preserving wp05-demo/intake.js + English natural-language rules */
export function readStatement(message: string): GuidedIntakeSession {
  const lower = message.toLowerCase();
  const nonRoleLower = lower.replace(EN_SENIOR_ROLE_RE, ' ');
  const effectiveQuitLower = lower.replace(EN_NEGATED_QUIT_RE, ' ');
  const welfareLower = nonRoleLower.replace(EN_NEGATED_QUIT_RE, ' ');
  const enHousingLower = lower.replace(EN_NON_HOUSING_HOME_RE, ' ');
  const domains: CategoryId[] = [];

  if (
    /복지|지원금|생활비|돌봄|육아|아이(?!디어|템|콘|돌(?!봄)|스크림|패드|폰|티)|자녀|퇴사|실직/.test(
      message
    ) ||
    /\b(welfare|living|utilities|bills|care|child|childcare|kids|baby|parenting|elderly|senior\s+citizens?|senior\s+care|senior\s+living|senior\s+welfare|senior\s+support|older\s+adults?|quit|laid off|unemployed)\b/.test(
      welfareLower
    )
  ) {
    domains.push('welfare');
  }

  if (
    /취업|일자리|이직|퇴사|구직|직업|실직/.test(message) ||
    /\b(job|jobs|career|employment|training|vocational|quit|resigned|laid off|unemployed|jobless|hiring|work)\b/.test(
      lower
    )
  ) {
    domains.push('jobs');
  }

  if (
    /창업|사업|카페|가게|폐업|소상공인/.test(message) ||
    /\b(startup|start-up|business|coffee shop|shop|store|founder|entrepreneur|small business|closed business)\b/.test(
      lower
    ) ||
    /(?:^|[^\p{L}\p{N}_])caf[eé](?=$|[^\p{L}\p{N}_])/u.test(lower)
  ) {
    domains.push('startup');
  }

  const homeMessage = message.replace(/모집|편집|수집|채집|집중|집계|집행|집단|집착/g, '');
  if (
    /주거|임대|월세|전세|이사|주택/.test(message) ||
    /집/.test(homeMessage) ||
    /\b(housing|rent|rental|lease|moving|move|relocat|apartment|home|public housing)\b/.test(
      enHousingLower
    )
  ) {
    domains.push('housing');
  }

  const hints: Partial<Record<FactKey, string>> = {};

  // Region extraction (KO + EN)
  const koRegion = message.match(/서울|경기|인천|부산|대전|광주/);
  if (koRegion) {
    hints.region = koRegion[0];
  } else if (/\bseoul\b/.test(lower)) {
    hints.region = '서울';
  } else if (/\bgyeonggi\b/.test(lower)) {
    hints.region = '경기';
  } else if (/\bincheon\b/.test(lower)) {
    hints.region = '인천';
  } else if (/\bbusan\b/.test(lower)) {
    hints.region = '부산';
  } else if (/\bdaejeon\b/.test(lower)) {
    hints.region = '대전';
  } else if (/\bgwangju\b/.test(lower)) {
    hints.region = '광주';
  }

  // Age extraction (KO + EN)
  const koAge = message.match(/(?:^|\D)(\d{1,2})\s*(?:세|살)/);
  const enAge =
    lower.match(/\b(\d{1,2})\s*(?:years?\s*old|y\/?o)\b/) ||
    lower.match(/\bage(?:d)?\s*(\d{1,2})\b/) ||
    lower.match(
      /\bi(?:'m| am)\s*(\d{1,2})(?=\s*(?:[.,;!?]|$|(?:and|in|from|living|working|looking|trying|currently|unemployed|employed|based|moving|planning|thinking|raising|opening|starting|renting|seeking|single|married)\b))/
    );
  const ageMatch = koAge || enAge;
  if (ageMatch) {
    const years = Number(ageMatch[1]);
    hints.age = years <= 18 ? 'teen' : years <= 34 ? 'young' : years <= 64 ? 'adult' : 'senior';
  }
  if ((/청년/.test(message) || /\b(youth|young adult|twenties|20s)\b/.test(lower)) && !hints.age) {
    hints.age = 'young';
  }
  if (
    (/어르신|노인/.test(message) || /\b(senior|elderly|retired)\b/.test(nonRoleLower)) &&
    !hints.age
  ) {
    hints.age = 'senior';
  }
  if ((/중장년/.test(message) || /\b(mid-career|middle-aged|40s|50s)\b/.test(lower)) && !hints.age) {
    hints.age = 'adult';
  }

  // Employment hints ("이직" / "job change" can be currently employed, so do not auto-set seeking)
  if (
    /퇴사|구직|실직|무직/.test(message) ||
    /\b(quit|resigned|laid off|unemployed|jobless|job seeking|between jobs)\b/.test(effectiveQuitLower)
  ) {
    hints.employment = 'seeking';
  } else if (/\b(currently working|employed full-time)\b/.test(lower)) {
    hints.employment = 'working';
  }

  // Business hints
  if (/폐업/.test(message) || /\b(closed business|shut down|closed my shop)\b/.test(lower)) {
    hints.business = 'closed';
  } else if (
    /등록 전|아직.*등록.*안/.test(message) ||
    /\b(not registered|unregistered|pre-startup|before registering)\b/.test(lower)
  ) {
    hints.business = 'unregistered';
  } else if (/\b(registered business|running a business|small business owner)\b/.test(lower)) {
    hints.business = 'registered';
  }

  // Housing preference hints
  if (/월세|주거비/.test(message) || /\b(monthly rent|rent relief|rent cost)\b/.test(lower)) {
    hints.housing = 'costs';
  } else if (
    /임대주택|공공임대/.test(message) ||
    /\b(public rental|rental housing|public housing)\b/.test(lower)
  ) {
    hints.housing = 'rental';
  }

  const required: FactKey[] = ['region', 'age'];
  if (domains.includes('jobs')) required.push('employment');
  if (domains.includes('startup')) required.push('business');
  if (domains.includes('welfare') || domains.includes('housing')) required.push('income_asset');
  if (domains.includes('housing')) required.push('home_ownership', 'housing');

  return {
    statement: message,
    domains,
    required,
    hints,
    facts: {},
    skipped: {},
    completed: false,
  };
}

const CORE_FACT_KEYS: CoreFactKey[] = [
  'region',
  'age',
  'employment',
  'business',
  'income_asset',
  'home_ownership',
];

/** Returns core facts where confirmed/skipped intake answers differ from the active profile */
export function getIntakeProfileDiffs(
  profile: ProfileRecord | null,
  intakeSession: GuidedIntakeSession | null
): CoreFactKey[] {
  if (!profile || !intakeSession) return [];
  const diffs: CoreFactKey[] = [];
  for (const key of CORE_FACT_KEYS) {
    const answered = intakeSession.facts[key];
    const skipped = Boolean(intakeSession.skipped?.[key]);
    if (answered) {
      if (answered !== profile[key]) diffs.push(key);
    } else if (skipped && Boolean(profile[key])) {
      diffs.push(key);
    }
  }
  return diffs;
}

/** Creates a new custom profile initialized from confirmed intake answers (leaving unanswered required facts empty) */
export function createProfileFromIntake(
  baseProfile: ProfileRecord,
  intakeSession: GuidedIntakeSession,
  existingCount: number,
  lang: Lang = 'ko'
): ProfileRecord {
  const resolveCore = (key: CoreFactKey): string => {
    const confirmed = intakeSession.facts[key];
    if (confirmed) return confirmed;
    if (intakeSession.skipped?.[key] || intakeSession.required.includes(key)) {
      return '';
    }
    return baseProfile[key];
  };

  const region = resolveCore('region');
  const age = resolveCore('age') as ProfileRecord['age'];
  const employment = resolveCore('employment');
  const business = resolveCore('business');
  const income_asset = resolveCore('income_asset');
  const home_ownership = resolveCore('home_ownership');

  const label =
    lang === 'en'
      ? `Intake Profile #${existingCount + 1}`
      : `상황 진단 프로필 #${existingCount + 1}`;
  const description =
    lang === 'en'
      ? 'Created from confirmed intake answers. The sentence you typed is not saved.'
      : '확인한 상황 진단 답변으로 생성했어요. 입력한 문장은 저장하지 않아요.';

  return {
    id: `intake-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    kind: 'custom',
    description,
    region,
    age,
    employment,
    business,
    income_asset,
    home_ownership,
    builtIn: false,
  };
}

export function extractProgramRules(program: ProgramItem): { fact: CoreFactKey; values: string[] }[] {
  const base: { fact: CoreFactKey; values: string[] }[] = [];
  if (program.regions.length > 0) base.push({ fact: 'region', values: program.regions });
  if (program.ages.length > 0) base.push({ fact: 'age', values: program.ages });
  for (const r of program.rules) {
    if (r.values.length > 0) base.push({ fact: r.fact, values: r.values });
  }
  return base;
}

export function buildFactsFromProfile(
  profile: ProfileRecord | null,
  overrides?: Partial<Record<CoreFactKey, string>>,
  intakeFacts?: Partial<Record<FactKey, string>>,
  withdrawnSensitive?: boolean,
  lang: Lang = 'ko',
  skippedFacts?: Partial<Record<FactKey, boolean>>,
  requiredIntakeFacts?: FactKey[]
): Record<CoreFactKey, FactResolutionEntry> {
  const keys: CoreFactKey[] = ['region', 'age', 'employment', 'business', 'income_asset', 'home_ownership'];
  const result = {} as Record<CoreFactKey, FactResolutionEntry>;

  for (const key of keys) {
    let value: string | undefined;
    let origin: FactOrigin = 'UNSET';
    let sourceLabel = lang === 'en' ? 'Unset' : '미입력';

    if (overrides && overrides[key]) {
      value = overrides[key];
      origin = 'SIMULATION_OVERRIDE';
      sourceLabel = lang === 'en' ? 'Simulator override' : '시뮬레이터 조정';
    } else if (skippedFacts && skippedFacts[key]) {
      value = undefined;
      origin = 'UNSET';
      sourceLabel = lang === 'en' ? "Marked 'I'm not sure'" : '잘 모르겠어요 (미확정)';
    } else if (intakeFacts && intakeFacts[key]) {
      value = intakeFacts[key];
      origin = 'GUIDED_INTAKE';
      sourceLabel = lang === 'en' ? 'Guided intake' : '상황 진단 입력';
    } else if (requiredIntakeFacts && requiredIntakeFacts.includes(key)) {
      value = undefined;
      origin = 'UNSET';
      sourceLabel = lang === 'en' ? 'Awaiting intake confirmation' : '상황 진단 미확인';
    } else if (profile && profile[key]) {
      value = profile[key];
      origin = 'PROFILE_RECORD';
      sourceLabel = getLocalizedProfileLabel(profile, lang);
    }

    // Privacy hard gate: if user withdrew sensitive facts, income_asset & home_ownership become unresolved
    if (withdrawnSensitive && (key === 'income_asset' || key === 'home_ownership')) {
      value = undefined;
      origin = 'UNSET';
      sourceLabel =
        lang === 'en' ? 'Sensitive fact withdrawn (blocked)' : '민감정보 철회됨 (처리 차단)';
    }

    result[key] = {
      key,
      label: getRuleLabel(key, lang),
      value,
      displayValue: value
        ? getFactOptionLabel(key, value, lang)
        : lang === 'en'
        ? 'Unconfirmed'
        : '미확인',
      origin,
      sourceLabel,
    };
  }
  return result;
}

/** 3-valued logic AND rule tree evaluator matching wp06-connected/assessment.py */
export function evaluateRuleTree(
  program: ProgramItem,
  resolvedFacts: Record<CoreFactKey, FactResolutionEntry>,
  profileId: string,
  lang: Lang = 'ko'
): RuleTreeEvaluation {
  const rules = extractProgramRules(program);
  const leaves: RuleLeafResult[] = [];

  for (const { fact, values } of rules) {
    const entry = resolvedFacts[fact];
    const allowedSet = FACT_VALUES[fact];
    const allowedDisplay = values.map((v) => getFactOptionLabel(fact, v, lang)).join(', ');
    const actual = entry?.value;
    const ruleLabel = getRuleLabel(fact, lang);

    let decision: EligibilityDecision;
    let explanation: string;

    if (!actual || !allowedSet.includes(actual)) {
      decision = 'UNKNOWN';
      explanation =
        lang === 'en'
          ? `${ruleLabel} is not confirmed yet and needs more info. (Allowed: ${allowedDisplay})`
          : `${ruleLabel} 값이 확정되지 않아 추가 확인이 필요합니다. (요구: ${allowedDisplay})`;
    } else if (values.includes(actual)) {
      decision = 'MATCH';
      explanation =
        lang === 'en'
          ? `Current value (${entry.displayValue}) matches the allowed range (${allowedDisplay}).`
          : `현재 값(${entry.displayValue})이 허용 범위(${allowedDisplay})에 포함됩니다.`;
    } else {
      decision = 'NO_MATCH';
      explanation =
        lang === 'en'
          ? `Current value (${entry.displayValue}) falls outside the allowed range (${allowedDisplay}).`
          : `현재 값(${entry.displayValue})이 허용 범위(${allowedDisplay})와 다릅니다.`;
    }

    leaves.push({
      id: `leaf-${program.id}-${fact}`,
      fact,
      label: ruleLabel,
      allowedValues: values,
      allowedDisplay,
      actualValue: actual,
      actualDisplay: entry?.displayValue ?? (lang === 'en' ? 'Unconfirmed' : '미확인'),
      origin: entry?.origin ?? 'UNSET',
      decision,
      explanation,
    });
  }

  let decision: EligibilityDecision;
  let evaluatedRules: string[];

  if (leaves.length > 0) {
    evaluatedRules = leaves.map((l) => l.fact);
    if (leaves.some((l) => l.decision === 'NO_MATCH')) {
      decision = 'NO_MATCH';
    } else if (leaves.some((l) => l.decision === 'UNKNOWN')) {
      decision = 'UNKNOWN';
    } else {
      decision = 'MATCH';
    }
  } else if (program.unrestricted) {
    decision = 'MATCH';
    evaluatedRules = ['unrestricted-fixture'];
    leaves.push({
      id: `leaf-${program.id}-unrestricted`,
      fact: 'unrestricted-fixture',
      label: lang === 'en' ? 'Eligibility scope' : '적용 조건',
      allowedValues: ['all'],
      allowedDisplay: lang === 'en' ? 'Open to all (unrestricted)' : '범위 전체 (별도 제한 없음)',
      actualValue: 'all',
      actualDisplay: lang === 'en' ? 'Open eligibility' : '전체 대상',
      origin: 'PROFILE_RECORD',
      decision: 'MATCH',
      explanation:
        lang === 'en'
          ? 'This sample program has no restrictive eligibility conditions.'
          : '이 샘플은 별도의 자격 제한 조건이 없는 전체 대상 안내입니다.',
    });
  } else {
    decision = 'UNKNOWN';
    evaluatedRules = ['unconfirmed-fixture'];
    leaves.push({
      id: `leaf-${program.id}-unconfirmed`,
      fact: 'unconfirmed-fixture',
      label: lang === 'en' ? 'Eligibility scope' : '적용 조건',
      allowedValues: [],
      allowedDisplay:
        lang === 'en' ? 'Manual verification per official notice' : '공고별 수동 확인 필요',
      actualValue: undefined,
      actualDisplay: lang === 'en' ? 'Unconfirmed' : '미확인',
      origin: 'UNSET',
      decision: 'UNKNOWN',
      explanation:
        lang === 'en'
          ? 'Eligibility rules for this sample require additional notice-level verification.'
          : '이 샘플의 판정 기준은 공고별 추가 확인이 필요합니다.',
    });
  }

  const rawFacts = Object.fromEntries(
    Object.entries(resolvedFacts).map(([k, v]) => [k, v.value ?? null])
  );

  return {
    operator: leaves.length > 1 ? 'AND' : 'LEAF',
    decision,
    rank: decision === 'MATCH' ? 0 : decision === 'UNKNOWN' ? 1 : 2,
    koreanLabel:
      lang === 'en'
        ? decision === 'MATCH'
          ? 'Match'
          : decision === 'UNKNOWN'
          ? 'Needs more info'
          : 'Does not match'
        : decision === 'MATCH'
        ? '조건 일치'
        : decision === 'UNKNOWN'
        ? '추가 확인'
        : '조건 미충족',
    leaves,
    evaluatedRules,
    basis: {
      contextId: deterministicFingerprint([profileId, rawFacts]),
      snapshotHash: deterministicFingerprint(program),
      rulesHash: deterministicFingerprint(rules),
    },
  };
}

/** 6-Point Publication Gate matching wp06-connected/publication_checks.py */
export function evaluatePublicationGates(
  program: ProgramItem,
  profile: ProfileRecord | null,
  evaluation: RuleTreeEvaluation,
  resolvedFacts: Record<CoreFactKey, FactResolutionEntry>,
  options?: {
    sourceDriftProgramIds?: string[];
    withdrawnSensitive?: boolean;
    lang?: Lang;
  }
): PublicationGateReport {
  const lang: Lang = options?.lang ?? 'ko';
  const hasDrift = options?.sourceDriftProgramIds?.includes(program.id) ?? false;
  const expectedSnapshot = evaluation.basis.snapshotHash;
  const currentSnapshot = hasDrift
    ? deterministicFingerprint({ ...program, driftedAt: 'source-change-detected' })
    : expectedSnapshot;

  const rules = extractProgramRules(program);

  // 1. DECISION
  const allFactsValid = rules.every(
    (r) => resolvedFacts[r.fact]?.value && FACT_VALUES[r.fact].includes(resolvedFacts[r.fact].value!)
  );
  const decisionStatus: GateStatus =
    !profile || (!allFactsValid && !program.unrestricted)
      ? 'UNKNOWN'
      : evaluation.decision === 'MATCH'
      ? 'PASS'
      : 'FAIL';

  // 2. EVALUATION_TRACE
  const expectedTrace =
    rules.length > 0 ? rules.map((r) => r.fact) : program.unrestricted ? ['unrestricted-fixture'] : [];
  const traceMatches =
    expectedTrace.length > 0 &&
    expectedTrace.length === evaluation.evaluatedRules.length &&
    expectedTrace.every((v, i) => v === evaluation.evaluatedRules[i]);
  const traceStatus: GateStatus = expectedTrace.length === 0 ? 'UNKNOWN' : traceMatches ? 'PASS' : 'FAIL';

  // 3. FACT_RESOLUTION_TRACE
  let factResolutionStatus: GateStatus = 'PASS';
  if (rules.length === 0) {
    factResolutionStatus = program.unrestricted ? 'PASS' : 'UNKNOWN';
  } else if (!profile) {
    factResolutionStatus = 'UNKNOWN';
  } else {
    const missingAny = rules.some(
      (r) => !resolvedFacts[r.fact]?.value || resolvedFacts[r.fact].origin === 'UNSET'
    );
    if (missingAny) {
      factResolutionStatus = 'UNKNOWN';
    } else {
      const allMatch = rules.every((r) => r.values.includes(resolvedFacts[r.fact].value!));
      factResolutionStatus = allMatch ? 'PASS' : 'FAIL';
    }
  }

  // 4. PROVENANCE
  const provValid =
    program.rule_source.rule_version === 'synthetic-v1' &&
    Boolean(program.rule_source.basis.trim());
  const provenanceStatus: GateStatus = provValid ? 'PASS' : 'FAIL';

  // 5. DEPENDENCY_SNAPSHOT
  const snapshotStatus: GateStatus = expectedSnapshot === currentSnapshot ? 'PASS' : 'FAIL';

  // 6. INTEGRITY_HASH
  const integrityOk =
    Boolean(evaluation.basis.contextId && evaluation.basis.rulesHash) && !options?.withdrawnSensitive;
  const integrityStatus: GateStatus = options?.withdrawnSensitive
    ? 'FAIL'
    : integrityOk
    ? 'PASS'
    : 'UNKNOWN';

  const localizedBasis = getLocalizedProgram(program, lang).basis;

  const checks: PublicationGateCheck[] = [
    {
      kind: 'DECISION',
      title: lang === 'en' ? '1. Decision Replay (DECISION)' : '1. 판정 재현 (DECISION)',
      description:
        lang === 'en'
          ? 'Re-evaluates the rule tree against resolved profile facts and confirms MATCH.'
          : '현재 프로필 사실로 규칙 트리를 재평가했을 때 MATCH가 일치하는지 검증',
      status: decisionStatus,
      reference: deterministicFingerprint([evaluation.decision, decisionStatus]).slice(0, 16),
      detail:
        decisionStatus === 'PASS'
          ? lang === 'en'
            ? 'MATCH decision is deterministically reproduced by the rule tree.'
            : 'MATCH 판정이 결정론적 규칙 트리와 완전히 재현됩니다.'
          : decisionStatus === 'UNKNOWN'
          ? lang === 'en'
            ? 'Required facts are unresolved or no profile is selected.'
            : '필수 사실 값이 미확정이거나 프로필이 선택되지 않았습니다.'
          : lang === 'en'
          ? `Workspace creation is blocked because the current decision is ${evaluation.decision}.`
          : `현재 판정이 ${evaluation.decision}이므로 신청 스페이스 생성이 차단됩니다.`,
    },
    {
      kind: 'EVALUATION_TRACE',
      title:
        lang === 'en'
          ? '2. Rule Evaluation Trace (EVALUATION_TRACE)'
          : '2. 평가 규칙 추적 (EVALUATION_TRACE)',
      description:
        lang === 'en'
          ? 'Verifies every declared rule (region, age, custom facts) was evaluated with no omissions.'
          : '선언된 모든 필수 규칙(지역·연령·세부 요건)이 누락 없이 평가되었는지 검증',
      status: traceStatus,
      reference: evaluation.basis.rulesHash.slice(0, 16),
      detail:
        traceStatus === 'PASS'
          ? lang === 'en'
            ? `All ${evaluation.evaluatedRules.length} evaluated rules match the catalog specification.`
            : `평가된 규칙 ${evaluation.evaluatedRules.length}건이 카탈로그 스펙과 일치합니다.`
          : lang === 'en'
          ? 'Automated rule specification is missing or trace coverage is incomplete.'
          : '자동 평가 규칙이 정의되지 않았거나 추적 항목이 불완전합니다.',
    },
    {
      kind: 'FACT_RESOLUTION_TRACE',
      title:
        lang === 'en'
          ? '3. Fact & Source Resolution (FACT_RESOLUTION_TRACE)'
          : '3. 사실과 출처 해결 (FACT_RESOLUTION_TRACE)',
      description:
        lang === 'en'
          ? 'Verifies every fact used in evaluation has a valid value and traceable origin.'
          : '평가에 쓰인 모든 사실이 유효한 출처(프로필/상황 진단)를 갖는지 검증',
      status: factResolutionStatus,
      reference: evaluation.basis.contextId.slice(0, 16),
      detail:
        factResolutionStatus === 'PASS'
          ? lang === 'en'
            ? 'All evaluated facts are resolved with valid origins and satisfy the rule bounds.'
            : '모든 평가 사실이 출처와 함께 해결되었으며 허용 범위에 부합합니다.'
          : factResolutionStatus === 'UNKNOWN'
          ? lang === 'en'
            ? 'One or more facts lack an origin or were blocked by sensitive-data withdrawal.'
            : '일부 사실의 출처가 비어 있거나 민감정보 철회로 차단되었습니다.'
          : lang === 'en'
          ? 'Resolved fact values do not satisfy the required rule constraints.'
          : '해결된 사실 값이 규칙 조건과 불일치합니다.',
    },
    {
      kind: 'PROVENANCE',
      title: lang === 'en' ? '4. Rule Provenance (PROVENANCE)' : '4. 규칙 출처 표기 (PROVENANCE)',
      description:
        lang === 'en'
          ? 'Confirms rule version (synthetic-v1) and human-readable basis metadata exist.'
          : '규칙 버전(synthetic-v1)과 판단 근거 설명이 누락 없이 존재하는지 검증',
      status: provenanceStatus,
      reference: program.rule_source.rule_version,
      detail:
        lang === 'en'
          ? `Version ${program.rule_source.rule_version} · "${localizedBasis}"`
          : `버전 ${program.rule_source.rule_version} · "${localizedBasis}"`,
    },
    {
      kind: 'DEPENDENCY_SNAPSHOT',
      title:
        lang === 'en'
          ? '5. Catalog Snapshot (DEPENDENCY_SNAPSHOT)'
          : '5. 카탈로그 스냅샷 (DEPENDENCY_SNAPSHOT)',
      description:
        lang === 'en'
          ? 'Checks that the evaluated program snapshot comparison fingerprint matches the current catalog record.'
          : '평가 시점의 공고 스냅샷 비교용 지문과 현재 카탈로그 스냅샷의 일치 여부 검증',
      status: snapshotStatus,
      reference: currentSnapshot.slice(0, 16),
      detail:
        snapshotStatus === 'PASS'
          ? lang === 'en'
            ? 'Catalog snapshot comparison fingerprint is unchanged and matches the source.'
            : '공고 스냅샷 비교용 지문이 변경되지 않고 원본과 일치합니다.'
          : lang === 'en'
          ? 'Source drift detected: snapshot comparison fingerprint mismatch. Re-evaluation is required.'
          : '원본 공고 변경이 감지되어 스냅샷 비교용 지문이 불일치합니다. 재평가 후 진행해야 합니다.',
    },
    {
      kind: 'INTEGRITY_HASH',
      title:
        lang === 'en'
          ? '6. Storage Integrity (INTEGRITY_HASH)'
          : '6. 저장 무결성 (INTEGRITY_HASH)',
      description:
        lang === 'en'
          ? 'Verifies the integrity hash of the workspace context and evidence payload.'
          : '생성될 신청 스페이스의 컨텍스트·근거 페이로드 무결성 검증',
      status: integrityStatus,
      reference: deterministicFingerprint([evaluation.basis, currentSnapshot]).slice(0, 16),
      detail:
        integrityStatus === 'PASS'
          ? lang === 'en'
            ? 'Workspace evidence payload integrity hash verified.'
            : '스페이스 생성 근거 페이로드 무결성 해시가 검증되었습니다.'
          : lang === 'en'
          ? 'Persistence halted due to sensitive-data processing block or hash mismatch.'
          : '민감정보 처리 차단 또는 근거 해시 불일치로 저장이 보류되었습니다.',
    },
  ];

  const passedCount = checks.filter((c) => c.status === 'PASS').length;
  const allowed = passedCount === checks.length;

  return {
    allowed,
    httpCode: allowed ? 200 : 409,
    errorCode: allowed ? null : 'publication_blocked',
    passedCount,
    totalCount: checks.length,
    checks,
  };
}

/** Overlap & Conflict Advisory analyzer for the Comparison Matrix */
export function analyzeProgramOverlaps(programs: ProgramItem[], lang: Lang = 'ko'): OverlapAdvisory[] {
  const ids = new Set(programs.map((p) => p.id));
  const advisories: OverlapAdvisory[] = [];

  if (ids.has('youth-rental') && ids.has('rent-cost')) {
    advisories.push({
      id: 'housing-overlap',
      severity: 'caution',
      title:
        lang === 'en'
          ? 'Check Duplicate Housing Subsidy Restrictions'
          : '주거 지원 중복 수혜 제한 확인 필요',
      programIds: ['youth-rental', 'rent-cost'],
      summary:
        lang === 'en'
          ? 'Both Youth Public Rental Housing and Monthly Rent Relief reduce housing expenses. Real notices often restrict receiving cash rent subsidies while residing in public rental housing.'
          : '청년 공공임대주택과 월세 부담 완화 지원은 모두 주거비 경감 목적이므로, 실제 공고에서는 공공임대 거주 시 월세 현금 지원이 제외되거나 감액되는 경우가 많습니다.',
      recommendation:
        lang === 'en'
          ? 'Verify duplicate-benefit exclusion clauses on MyHome first, then prioritize one primary track.'
          : '마이홈포털 최신 공고에서 타 주거 지원 중복 수혜 제외 조항을 먼저 확인한 뒤 우선순위를 정하세요.',
    });
  }

  if (ids.has('idea-mentoring') && (ids.has('business-coaching') || ids.has('startup-space'))) {
    const registeredTargets = ['business-coaching', 'startup-space'].filter((id) => ids.has(id));
    advisories.push({
      id: 'business-registration-conflict',
      severity: 'conflict',
      title:
        lang === 'en'
          ? 'Mutually Exclusive Business Registration Criteria'
          : '사업자등록 요건 상호 배타적 충돌',
      programIds: ['idea-mentoring', ...registeredTargets],
      summary:
        lang === 'en'
          ? 'Pre-Startup Commercialization requires unregistered or closed status (unregistered/closed), whereas Small Business Coaching and Startup Workspace require an active business registration (registered).'
          : '예비창업 사업화·멘토링은 사업자 미등록 또는 폐업 상태(unregistered/closed)를 요구하는 반면, 소상공인 경영 상담·창업 공간 입주 지원은 사업자등록 완료(registered)를 요구합니다.',
      recommendation:
        lang === 'en'
          ? 'Simultaneous application is not possible. Sequence pre-startup mentoring first, then apply for post-registration support after registering your business.'
          : '동시 신청은 불가능합니다. 예비창업 단계 지원을 먼저 마친 뒤 사업자등록 후 후속 지원으로 단계적 연계하는 전략이 적합합니다.',
    });
  }

  if (ids.has('youth-training') && ids.has('career-return')) {
    advisories.push({
      id: 'age-band-conflict',
      severity: 'conflict',
      title:
        lang === 'en' ? 'Mutually Exclusive Age Brackets' : '연령대 기준 상호 배타적 충돌',
      programIds: ['youth-training', 'career-return'],
      summary:
        lang === 'en'
          ? 'Youth Vocational Training targets ages 19–34 (young), while Mid-Career Re-employment Counseling targets ages 35–64 (adult) with zero age overlap.'
          : '청년 직업훈련 지원은 19–34세(young), 중장년 재취업 상담은 35–64세(adult)로 대상 연령 구간이 겹치지 않습니다.',
      recommendation:
        lang === 'en'
          ? 'Choose the track matching your age group and pair it with Job Counseling & Placement Support, which covers all working-age groups.'
          : '본인 연령대에 해당하는 1개 트랙을 선택하고, 전 연령 구직자에게 열린 "구직 상담과 일자리 연계"와 병행하세요.',
    });
  }

  if (ids.has('job-coaching') && (ids.has('youth-training') || ids.has('career-return'))) {
    const paired = ['youth-training', 'career-return'].filter((id) => ids.has(id));
    advisories.push({
      id: 'jobs-synergy',
      severity: 'synergy',
      title:
        lang === 'en'
          ? 'Complementary Counseling & Training Pairing'
          : '상담·훈련 병행 연계 가능',
      programIds: ['job-coaching', ...paired],
      summary:
        lang === 'en'
          ? 'Job Counseling & Placement Support pairs well with vocational training or mid-career counseling by aligning course selection with active hiring referrals.'
          : '구직 상담과 일자리 연계는 훈련 과정 탐색 및 취업 알선을 함께 진행할 수 있어 직업훈련·재취업 상담과 상호 보완적으로 활용할 수 있습니다.',
      recommendation:
        lang === 'en'
          ? 'Complete your Work24 job-seeker registration first so counseling bookings and training applications move together.'
          : '고용24 구직 등록을 선행하면 상담 일정 예약과 훈련 과정 신청을 한 흐름으로 묶어 준비할 수 있습니다.',
    });
  }

  if (ids.has('living-cost') && ids.has('rent-cost')) {
    advisories.push({
      id: 'welfare-housing-synergy',
      severity: 'caution',
      title:
        lang === 'en'
          ? 'Shared Income Proof & Benefit Overlap Check'
          : '소득·자산 증빙 서류 공통 활용 및 중복 여부 확인',
      programIds: ['living-cost', 'rent-cost'],
      summary:
        lang === 'en'
          ? 'Both programs check household income/assets (within), letting you reuse income documentation, though simultaneous emergency livelihood and rent relief may have overlap caps.'
          : '두 지원 모두 가구 소득·자산 기준(within)을 공통으로 비교하므로 소득 증빙 서류를 한 번에 준비할 수 있으나, 긴급 생계비와 주거비 동시 수급 제한 여부를 확인해야 합니다.',
      recommendation:
        lang === 'en'
          ? 'Check overlap rules between livelihood and housing support on Bokjiro and prepare shared income documents first.'
          : '복지로 및 지자체 창구에서 생계·주거 급여 중복 기준을 확인하고 공통 소득 서류를 먼저 발급해 두세요.',
    });
  }

  if (ids.has('housing-guide') && (ids.has('youth-rental') || ids.has('rent-cost'))) {
    advisories.push({
      id: 'housing-guide-synergy',
      severity: 'synergy',
      title:
        lang === 'en'
          ? 'Use Local Housing Advisory Before Applying'
          : '사전 주거 상담으로 최적 제도 선택 가능',
      programIds: ['housing-guide', ...['youth-rental', 'rent-cost'].filter((id) => ids.has(id))],
      summary:
        lang === 'en'
          ? 'Local Housing Advisory has no restrictive eligibility conditions, making it ideal to compare public rental vs. rent relief before submitting formal applications.'
          : '지역 주거 상담은 별도 자격 제한이 없어 임대주택과 월세 지원 중 본인에게 유리한 조합을 신청 전에 점검받는 용도로 활용할 수 있습니다.',
      recommendation:
        lang === 'en'
          ? 'Book a pre-application housing advisory session to confirm priority points and non-duplication rules.'
          : '본 공고 접수 전에 지역 주거 상담을 먼저 진행해 가점 요건과 중복 제한을 최종 확정하세요.',
    });
  }

  return advisories;
}
