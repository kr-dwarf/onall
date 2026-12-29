import { useMemo, useState } from 'react';
import {
  Search,
  ArrowRight,
  RotateCcw,
  LayoutGrid,
  Table2,
  Scale,
  Check,
  MessageSquareText,
  Edit3,
  ExternalLink,
  Cpu,
  AlertTriangle,
} from 'lucide-react';
import {
  AgeGroupId,
  CategoryId,
  FACT_VALUES,
  FactKey,
  INTAKE_QUESTIONS,
  ProfileRecord,
  ProgramItem,
  SAMPLE_PROGRAMS,
} from '../data/onallCatalog';
import {
  buildFactsFromProfile,
  EligibilityDecision,
  evaluateRuleTree,
  GuidedIntakeSession,
  readStatement,
  RuleTreeEvaluation,
} from '../engine/eligibility';
import {
  getAgeLabel,
  getCategoryMeta,
  getExamplePrompts,
  getFactLabel,
  getFactOptionLabel,
  getFactTitle,
  getLocalizedProfileLabel,
  getLocalizedProgram,
  getPortalMeta,
  getRegionLabel,
  Lang,
} from '../i18n/locale';
import { DecisionText } from './StatusIndicator';

interface ExploreViewProps {
  lang: Lang;
  activeProfile: ProfileRecord;
  intakeSession: GuidedIntakeSession | null;
  onUpdateIntake: (session: GuidedIntakeSession | null) => void;
  compareIds: string[];
  onToggleCompare: (programId: string) => void;
  onOpenDetail: (programId: string) => void;
  onOpenAiHub: () => void;
  workspaceProgramIds: Set<string>;
  withdrawnSensitive: boolean;
  sourceDriftProgramIds: string[];
}

export function ExploreView({
  lang,
  activeProfile,
  intakeSession,
  onUpdateIntake,
  compareIds,
  onToggleCompare,
  onOpenDetail,
  onOpenAiHub,
  workspaceProgramIds,
  withdrawnSensitive,
  sourceDriftProgramIds,
}: ExploreViewProps) {
  const isEn = lang === 'en';
  const [statementInput, setStatementInput] = useState(intakeSession?.statement ?? '');
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [editingAnswers, setEditingAnswers] = useState(false);

  // Filter controls
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [regionFilter, setRegionFilter] = useState<string>('');
  const [ageFilter, setAgeFilter] = useState<AgeGroupId | ''>('');
  const [queryFilter, setQueryFilter] = useState<string>('');
  const [decisionFilter, setDecisionFilter] = useState<'all' | EligibilityDecision>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const examplePrompts = getExamplePrompts(lang);

  const startIntake = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 180) {
      setIntakeError(
        isEn
          ? 'Please describe your situation within 180 characters.'
          : '알아보고 싶은 상황을 180자 이내로 적어 주세요.'
      );
      return;
    }
    setIntakeError(null);
    setStatementInput(trimmed);
    const parsed = readStatement(trimmed);
    setEditingAnswers(false);
    onUpdateIntake(parsed);
  };

  // Next unanswered & unskipped question in Guided Intake
  const nextQuestionKey: FactKey | null = useMemo(() => {
    if (!intakeSession || intakeSession.completed) return null;
    for (const key of intakeSession.required) {
      if (!intakeSession.facts[key] && !intakeSession.skipped?.[key]) return key;
    }
    return null;
  }, [intakeSession]);

  const handleAnswerFact = (key: FactKey, value: string) => {
    if (!intakeSession) return;
    const updatedFacts = { ...intakeSession.facts };
    const updatedSkipped = { ...(intakeSession.skipped ?? {}) };

    if (value === '__unsure__') {
      delete updatedFacts[key];
      updatedSkipped[key] = true;
    } else if (value === '') {
      delete updatedFacts[key];
      delete updatedSkipped[key];
    } else {
      updatedFacts[key] = value;
      delete updatedSkipped[key];
    }

    const stillMissing = intakeSession.required.some(
      (k) => !updatedFacts[k] && !updatedSkipped[k]
    );
    onUpdateIntake({
      ...intakeSession,
      facts: updatedFacts,
      skipped: updatedSkipped,
      completed: !stillMissing,
    });
  };

  const handleConfirmIntake = () => {
    if (!intakeSession) return;
    onUpdateIntake({ ...intakeSession, completed: true });
    setEditingAnswers(false);
  };

  // Resolve facts: Guided intake overrides profile facts if active; unanswered required facts stay UNSET
  const resolvedFacts = useMemo(() => {
    return buildFactsFromProfile(
      activeProfile,
      undefined,
      intakeSession ? intakeSession.facts : undefined,
      withdrawnSensitive,
      lang,
      intakeSession ? intakeSession.skipped : undefined,
      intakeSession ? intakeSession.required : undefined
    );
  }, [activeProfile, intakeSession, withdrawnSensitive, lang]);

  // Evaluate all 12 programs with RuleTree
  const evaluatedPrograms = useMemo(() => {
    return SAMPLE_PROGRAMS.map((program) => {
      const evaluation = evaluateRuleTree(program, resolvedFacts, activeProfile.id, lang);
      return { program, evaluation };
    });
  }, [resolvedFacts, activeProfile.id, lang]);

  // Decision counts across all 12 programs
  const summaryCounts = useMemo(() => {
    let match = 0;
    let unknown = 0;
    let noMatch = 0;
    for (const item of evaluatedPrograms) {
      if (item.evaluation.decision === 'MATCH') match++;
      else if (item.evaluation.decision === 'UNKNOWN') unknown++;
      else noMatch++;
    }
    return { match, unknown, noMatch };
  }, [evaluatedPrograms]);

  // Filtered & sorted programs
  const visiblePrograms = useMemo(() => {
    const q = queryFilter.trim().toLowerCase();
    return evaluatedPrograms
      .filter(({ program, evaluation }) => {
        if (categoryFilter !== 'all' && program.category !== categoryFilter) return false;
        if (regionFilter && program.regions.length > 0 && !program.regions.includes(regionFilter)) {
          return false;
        }
        if (ageFilter && program.ages.length > 0 && !program.ages.includes(ageFilter)) {
          return false;
        }
        if (decisionFilter !== 'all' && evaluation.decision !== decisionFilter) {
          return false;
        }
        if (q) {
          const koLoc = getLocalizedProgram(program, 'ko');
          const enLoc = getLocalizedProgram(program, 'en');
          const hay = [
            koLoc.title,
            koLoc.description,
            koLoc.tags.join(' '),
            enLoc.title,
            enLoc.description,
            enLoc.tags.join(' '),
            getCategoryMeta(program.category, 'ko').name,
            getCategoryMeta(program.category, 'en').name,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (intakeSession && intakeSession.domains.length > 0) {
          const aIn = intakeSession.domains.includes(a.program.category) ? 0 : 1;
          const bIn = intakeSession.domains.includes(b.program.category) ? 0 : 1;
          if (aIn !== bIn) return aIn - bIn;
        }
        return a.evaluation.rank - b.evaluation.rank;
      });
  }, [evaluatedPrograms, categoryFilter, regionFilter, ageFilter, queryFilter, decisionFilter, intakeSession]);

  const hasActiveFilters =
    categoryFilter !== 'all' ||
    regionFilter !== '' ||
    ageFilter !== '' ||
    queryFilter.trim() !== '' ||
    decisionFilter !== 'all';

  const resetFilters = () => {
    setCategoryFilter('all');
    setRegionFilter('');
    setAgeFilter('');
    setQueryFilter('');
    setDecisionFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Situation Intake & Personal AI Architecture Banner */}
      <section className="bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
        <div className="p-6 lg:p-7">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold text-[#146A53] mb-1.5">
                {isEn
                  ? 'Deterministic situation intake · local rule engine'
                  : '결정론적 상황 진단 · 로컬 규칙 엔진'}
              </div>
              <h1 className="text-2xl lg:text-[26px] font-bold tracking-[-0.025em] text-[#122B25] headline-balance">
                {isEn
                  ? "Skip the program names. Say what's going on, and inspect every eligibility reason."
                  : '지금 상황을 한 문장으로 적으면, 조건 일치 여부와 룰트리 근거를 바로 정리합니다.'}
              </h1>
              <p className="mt-2 text-sm text-[#52665E] leading-relaxed">
                {isEn
                  ? 'Parses Korean or English expressions for region, age, jobs, business, and housing locally in your browser. Intake answers reset on reload and never leave your device.'
                  : '지역·연령·일자리·사업·주거 표현을 브라우저 내에서 즉시 분석합니다. 상황 답변은 새로고침 시 초기화되며 외부 서버로 전송되지 않습니다.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAiHub}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#DCE6E0] bg-[#FAFDFB] hover:border-[#146A53] text-xs font-semibold text-[#122B25] transition-colors whitespace-nowrap shrink-0 self-start"
            >
              <Cpu className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
              <span>{isEn ? 'Personal AI (MCP & API) Hub' : '개인 AI (MCP·API) 연결 보기'}</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#52665E]" aria-hidden="true" />
            </button>
          </div>

          {/* Statement Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startIntake(statementInput);
            }}
            className="mt-5 flex flex-col sm:flex-row gap-2.5"
            noValidate
          >
            <div className="relative flex-1">
              <MessageSquareText
                className="w-4 h-4 text-[#6A7F76] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={statementInput}
                onChange={(e) => setStatementInput(e.target.value)}
                maxLength={180}
                placeholder={
                  isEn
                    ? "e.g., I'm 28 in Seoul, quit my job and thinking about opening a café"
                    : '예: 서울 사는 28세 청년이고 퇴사 후 카페 창업을 고민 중이에요'
                }
                aria-label={isEn ? 'Describe your situation' : '현재 상황 입력'}
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-[#FAFDFB] border border-[#C3D5CB] rounded-md text-[#122B25] placeholder:text-[#7D9188] focus:bg-white focus:border-[#146A53]"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>{isEn ? 'Analyze situation' : '상황 분석하기'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          {intakeError && (
            <p className="mt-2 text-xs font-medium text-[#B91C1C]" role="alert">
              {intakeError}
            </p>
          )}

          {/* Official 3 Example Prompts */}
          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#6A7F76] font-medium">{isEn ? 'Try an example:' : '예시 상황:'}</span>
            {examplePrompts.map((ex) => (
              <button
                key={ex.label}
                type="button"
                onClick={() => startIntake(ex.prompt)}
                className="px-2.5 py-1 rounded-md border border-[#DCE6E0] bg-white hover:border-[#146A53] hover:text-[#10533F] text-[#354B43] font-medium transition-colors"
              >
                {ex.prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Active Guided Intake Panel */}
        {intakeSession && (
          <div className="border-t border-[#DCE6E0] bg-[#FAFDFB] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#52665E]">
                <span className="font-semibold text-[#122B25]">
                  {isEn ? 'Guided intake session active' : '상황 진단 세션 활성'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isEn ? 'Detected domains: ' : '감지 분야: '}
                  <strong className="text-[#10533F]">
                    {intakeSession.domains.length > 0
                      ? intakeSession.domains.map((d) => getCategoryMeta(d, lang).name).join(', ')
                      : isEn
                      ? 'All 4 domains'
                      : '전체 4개 분야'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {isEn ? 'Answered' : '확정 조건'}{' '}
                  {Object.keys(intakeSession.facts).length +
                    Object.keys(intakeSession.skipped ?? {}).length}
                  /{intakeSession.required.length}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditingAnswers((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#146A53] hover:text-[#10533F] whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {editingAnswers
                      ? isEn
                        ? 'Close editor'
                        : '수정 닫기'
                      : isEn
                      ? 'Review & edit answers'
                      : '답변 확인 · 수정'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateIntake(null);
                    setStatementInput('');
                    setEditingAnswers(false);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#52665E] hover:text-[#122B25] whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Reset session' : '세션 초기화'}</span>
                </button>
              </div>
            </div>

            {/* Extracted & Answered Facts Strip */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs pb-4 border-b border-[#DCE6E0]">
              {intakeSession.required.map((factKey) => {
                const val = intakeSession.facts[factKey];
                const isSkipped = Boolean(intakeSession.skipped?.[factKey]);
                const hintVal = intakeSession.hints[factKey];
                return (
                  <div key={factKey} className="inline-flex items-center gap-1.5">
                    <span className="text-[#6A7F76]">{getFactLabel(factKey, lang)}:</span>
                    <span
                      className={`font-semibold ${
                        val ? 'text-[#122B25]' : 'text-[#B45309]'
                      }`}
                    >
                      {val
                        ? getFactOptionLabel(factKey, val, lang)
                        : isSkipped
                        ? isEn
                          ? "I'm not sure"
                          : '잘 모르겠어요'
                        : hintVal
                        ? `${getFactOptionLabel(factKey, hintVal, lang)} (${
                            isEn ? 'hint' : '힌트 · 미확인'
                          })`
                        : isEn
                        ? 'Unconfirmed'
                        : '미확인'}
                    </span>
                    {!val && !isSkipped && hintVal && (
                      <button
                        type="button"
                        onClick={() => handleAnswerFact(factKey, hintVal)}
                        className="px-2 py-0.5 rounded bg-[#146A53] hover:bg-[#10533F] text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                      >
                        {isEn ? "Yes, that's right" : '맞아요'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Active Follow-Up Question */}
            {nextQuestionKey && !editingAnswers && (
              <div className="mt-4">
                <p className="text-sm font-semibold text-[#122B25] mb-3">
                  {getFactTitle(nextQuestionKey, lang)}
                </p>
                {intakeSession.hints[nextQuestionKey] && (
                  <div className="mb-3 p-3 rounded-md border border-[#C3D5CB] bg-[#EBF5F0]/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[#122B25]">
                      {isEn ? 'Detected hint from your statement: ' : '문장에서 읽은 힌트: '}
                      <strong className="text-[#10533F]">
                        {getFactOptionLabel(
                          nextQuestionKey,
                          intakeSession.hints[nextQuestionKey]!,
                          lang
                        )}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleAnswerFact(nextQuestionKey, intakeSession.hints[nextQuestionKey]!)
                      }
                      className="px-3 py-1.5 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      {isEn ? "Yes, that's right" : '맞아요'}
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {Object.keys(INTAKE_QUESTIONS[nextQuestionKey].options).map((optKey) => (
                    <button
                      key={optKey}
                      type="button"
                      onClick={() => handleAnswerFact(nextQuestionKey, optKey)}
                      className="px-3.5 py-2 rounded-md border border-[#C3D5CB] bg-white hover:border-[#146A53] hover:bg-[#EBF5F0] text-sm font-medium text-[#122B25] transition-colors whitespace-nowrap"
                    >
                      {getFactOptionLabel(nextQuestionKey, optKey, lang)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleAnswerFact(nextQuestionKey, '__unsure__')}
                    className="px-3.5 py-2 rounded-md border border-[#DCE6E0] bg-[#FAFDFB] hover:border-[#B45309] text-sm font-medium text-[#52665E] hover:text-[#B45309] transition-colors whitespace-nowrap"
                  >
                    {isEn ? "I'm not sure" : '잘 모르겠어요'}
                  </button>
                </div>
              </div>
            )}

            {/* Answer Editor Drawer */}
            {(editingAnswers || (!nextQuestionKey && !intakeSession.completed)) && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {intakeSession.required.map((factKey) => {
                    const currentVal = intakeSession.skipped?.[factKey]
                      ? '__unsure__'
                      : intakeSession.facts[factKey] ?? '';
                    return (
                      <div key={factKey}>
                        <label className="block text-xs font-semibold text-[#52665E] mb-1.5">
                          {getFactLabel(factKey, lang)}
                        </label>
                        <select
                          value={currentVal}
                          onChange={(e) => handleAnswerFact(factKey, e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-[#C3D5CB] rounded-md text-[#122B25]"
                        >
                          <option value="">
                            {isEn ? 'Unconfirmed (not answered yet)' : '미확인 (아직 답하지 않음)'}
                          </option>
                          {Object.keys(INTAKE_QUESTIONS[factKey].options).map((optKey) => (
                            <option key={optKey} value={optKey}>
                              {getFactOptionLabel(factKey, optKey, lang)}
                            </option>
                          ))}
                          <option value="__unsure__">
                            {isEn ? "I'm not sure (UNKNOWN)" : '잘 모르겠어요 (추가 확인)'}
                          </option>
                        </select>
                      </div>
                    );
                  })}
                </div>
                {!intakeSession.completed && (
                  <button
                    type="button"
                    onClick={handleConfirmIntake}
                    className="px-4 py-2 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    {isEn ? 'Apply answers to results' : '이 조건으로 결과 반영하기'}
                  </button>
                )}
              </div>
            )}

            {intakeSession.completed && !editingAnswers && (
              <p className="mt-3 text-xs text-[#15803D] font-medium">
                {isEn
                  ? 'Your intake answers are now reflected across all 12 rule-tree evaluations below. Select any program to inspect its detailed rule tree and 6 publication gates.'
                  : '상황 진단 답변이 아래 12건 전체의 룰트리 판정에 즉시 반영되었습니다. 각 카드를 눌러 상세 판단 근거와 6종 공개 게이트를 확인하세요.'}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Real-Time Evaluation Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-[#DCE6E0] bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#DCE6E0]">
        <button
          type="button"
          onClick={() => setDecisionFilter('all')}
          className={`p-4 text-left transition-colors ${
            decisionFilter === 'all' ? 'bg-[#FAFDFB]' : 'hover:bg-[#FAFDFB]'
          }`}
        >
          <div className="text-xs font-medium text-[#52665E]">
            {isEn ? 'Full Catalog' : '전체 카탈로그'}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#122B25] tabular-nums">
              {SAMPLE_PROGRAMS.length}
            </span>
            <span className="text-xs text-[#6A7F76]">
              {isEn ? '4 support domains' : '4개 분야 샘플'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setDecisionFilter(decisionFilter === 'MATCH' ? 'all' : 'MATCH')}
          className={`p-4 text-left transition-colors ${
            decisionFilter === 'MATCH' ? 'bg-[#EBF5F0]/70' : 'hover:bg-[#FAFDFB]'
          }`}
        >
          <div className="text-xs font-medium text-[#15803D]">
            {isEn ? 'Match (MATCH)' : '조건 일치 (MATCH)'}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#15803D] tabular-nums">
              {summaryCounts.match}
            </span>
            <span className="text-xs text-[#52665E]">
              {isEn ? 'Eligible for workspace' : '신청 스페이스 생성 가능'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setDecisionFilter(decisionFilter === 'UNKNOWN' ? 'all' : 'UNKNOWN')}
          className={`p-4 text-left transition-colors ${
            decisionFilter === 'UNKNOWN' ? 'bg-[#FEF3C7]/45' : 'hover:bg-[#FAFDFB]'
          }`}
        >
          <div className="text-xs font-medium text-[#B45309]">
            {isEn ? 'Needs more info (UNKNOWN)' : '추가 확인 (UNKNOWN)'}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#B45309] tabular-nums">
              {summaryCounts.unknown}
            </span>
            <span className="text-xs text-[#52665E]">
              {isEn ? 'Missing facts or manual check' : '사실 확정 또는 수동 확인'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setDecisionFilter(decisionFilter === 'NO_MATCH' ? 'all' : 'NO_MATCH')}
          className={`p-4 text-left transition-colors ${
            decisionFilter === 'NO_MATCH' ? 'bg-[#FEE2E2]/45' : 'hover:bg-[#FAFDFB]'
          }`}
        >
          <div className="text-xs font-medium text-[#B91C1C]">
            {isEn ? 'Does not match (NO_MATCH)' : '조건 미충족 (NO_MATCH)'}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#B91C1C] tabular-nums">
              {summaryCounts.noMatch}
            </span>
            <span className="text-xs text-[#52665E]">
              {isEn ? 'Inspect failing rules' : '미충족 규칙 사유 확인'}
            </span>
          </div>
        </button>
      </section>

      {/* Section 3: Precision Filter Toolbar */}
      <section className="bg-white border border-[#DCE6E0] rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Category Segmented Filter */}
          <div
            className="inline-flex items-center p-1 bg-[#EFF4F1] rounded-md overflow-x-auto max-w-full"
            role="group"
            aria-label={isEn ? 'Support domain filter' : '지원 분야 필터'}
          >
            {(['all', 'welfare', 'jobs', 'startup', 'housing'] as const).map((cat) => {
              const active = categoryFilter === cat;
              const label = cat === 'all' ? (isEn ? 'All' : '전체') : getCategoryMeta(cat, lang).name;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#122B25] shadow-xs'
                      : 'text-[#52665E] hover:text-[#122B25]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Right Controls: View Density + Reset */}
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-1.5 text-xs font-medium text-[#52665E] hover:text-[#122B25] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEn ? 'Reset filters' : '필터 초기화'}</span>
              </button>
            )}
            <div className="inline-flex items-center p-0.5 bg-[#EFF4F1] rounded-md">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label={isEn ? 'Card grid view' : '카드 보기'}
                aria-pressed={viewMode === 'grid'}
                className={`p-1.5 rounded transition-colors ${
                  viewMode === 'grid' ? 'bg-white text-[#122B25] shadow-xs' : 'text-[#52665E]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label={isEn ? 'High-density table view' : '고밀도 표 보기'}
                aria-pressed={viewMode === 'table'}
                className={`p-1.5 rounded transition-colors ${
                  viewMode === 'table' ? 'bg-white text-[#122B25] shadow-xs' : 'text-[#52665E]'
                }`}
              >
                <Table2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Select & Search Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#EFF4F1]">
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label={isEn ? 'Region filter' : '지역 필터'}
            className="px-3 py-2 text-xs font-medium bg-[#FAFDFB] border border-[#DCE6E0] rounded-md text-[#122B25]"
          >
            <option value="">{isEn ? 'All regions' : '전체 지역'}</option>
            {FACT_VALUES.region.map((r) => (
              <option key={r} value={r}>
                {getRegionLabel(r, lang)}
              </option>
            ))}
          </select>

          <select
            value={ageFilter}
            onChange={(e) => setAgeFilter(e.target.value as AgeGroupId | '')}
            aria-label={isEn ? 'Age group filter' : '연령대 필터'}
            className="px-3 py-2 text-xs font-medium bg-[#FAFDFB] border border-[#DCE6E0] rounded-md text-[#122B25]"
          >
            <option value="">{isEn ? 'All age groups' : '전체 연령대'}</option>
            {(['teen', 'young', 'adult', 'senior'] as AgeGroupId[]).map((k) => (
              <option key={k} value={k}>
                {getAgeLabel(k, lang)}
              </option>
            ))}
          </select>

          <div className="relative sm:col-span-2">
            <Search
              className="w-4 h-4 text-[#6A7F76] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryFilter}
              onChange={(e) => setQueryFilter(e.target.value)}
              maxLength={60}
              placeholder={
                isEn
                  ? 'Search programs or keywords (e.g., training, rental, startup)'
                  : '지원명, 키워드 검색 (예: 직업훈련, 임대주택, 소상공인)'
              }
              aria-label={isEn ? 'Search programs' : '검색어 입력'}
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAFDFB] border border-[#DCE6E0] rounded-md text-[#122B25] placeholder:text-[#7D9188] focus:bg-white focus:border-[#146A53]"
            />
          </div>
        </div>
      </section>

      {/* Section 4: Catalog Results */}
      <section aria-labelledby="catalog-results-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="catalog-results-heading" className="text-sm font-semibold text-[#122B25]">
            {isEn ? 'Support Results ' : '지원 탐색 결과 '}
            <span className="font-mono tabular-nums text-[#146A53]">
              {isEn ? `${visiblePrograms.length} programs` : `${visiblePrograms.length}건`}
            </span>
          </h2>
          <p className="text-xs text-[#6A7F76]">
            {isEn ? 'Evaluated against: ' : '기준: '}
            <strong className="text-[#122B25]">
              {intakeSession
                ? isEn
                  ? 'Guided intake + active profile'
                  : '상황 진단 + 프로필 결합'
                : getLocalizedProfileLabel(activeProfile, lang)}
            </strong>
          </p>
        </div>

        {visiblePrograms.length === 0 ? (
          <div className="bg-white border border-[#DCE6E0] rounded-lg p-10 text-center">
            <p className="text-sm font-semibold text-[#122B25]">
              {isEn
                ? 'No sample programs match the current filters.'
                : '선택한 조건에 해당하는 지원 예시가 없습니다.'}
            </p>
            <p className="mt-1 text-xs text-[#52665E]">
              {isEn
                ? 'Reset filters or adjust conditions in the Profile Simulator.'
                : '필터를 초기화하거나 프로필 시뮬레이터에서 조건을 조정해 보세요.'}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 px-4 py-2 rounded-md bg-[#146A53] text-white text-xs font-semibold hover:bg-[#10533F] transition-colors"
            >
              {isEn ? 'Show all 12 programs' : '전체 12건 보기'}
            </button>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visiblePrograms.map(({ program, evaluation }) => (
              <ProgramCard
                key={program.id}
                lang={lang}
                program={program}
                evaluation={evaluation}
                inCompare={compareIds.includes(program.id)}
                hasWorkspace={workspaceProgramIds.has(program.id)}
                hasDrift={sourceDriftProgramIds.includes(program.id)}
                onToggleCompare={() => onToggleCompare(program.id)}
                onOpenDetail={() => onOpenDetail(program.id)}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-[#DCE6E0] rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-[#DCE6E0] bg-[#FAFDFB] text-[11px] font-semibold text-[#52665E]">
                  <th className="py-3 px-4">{isEn ? 'Program · Domain' : '지원명 · 분야'}</th>
                  <th className="py-3 px-4">{isEn ? 'Decision' : '판정 결과'}</th>
                  <th className="py-3 px-4">{isEn ? 'Rule Tree Summary' : '룰트리 근거 요약'}</th>
                  <th className="py-3 px-4">{isEn ? 'Official Portal' : '공식 포털'}</th>
                  <th className="py-3 px-4 text-right">{isEn ? 'Actions' : '작업'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF4F1] text-xs">
                {visiblePrograms.map(({ program, evaluation }) => {
                  const inCompare = compareIds.includes(program.id);
                  const portal = getPortalMeta(program.category, lang);
                  const loc = getLocalizedProgram(program, lang);
                  return (
                    <tr key={program.id} className="hover:bg-[#FAFDFB] transition-colors">
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(program.id)}
                          className="font-semibold text-[#122B25] hover:text-[#146A53] text-left block"
                        >
                          {loc.title}
                        </button>
                        <div className="mt-0.5 text-[11px] text-[#6A7F76]">
                          {getCategoryMeta(program.category, lang).name} ·{' '}
                          {program.regions.length > 0
                            ? program.regions.map((r) => getRegionLabel(r, lang)).join(', ')
                            : isEn
                            ? 'Nationwide'
                            : '전국'}{' '}
                          ·{' '}
                          {program.ages.length > 0
                            ? program.ages.map((a) => getAgeLabel(a, lang)).join(', ')
                            : isEn
                            ? 'All ages'
                            : '전 연령'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <DecisionText decision={evaluation.decision} lang={lang} />
                      </td>
                      <td className="py-3.5 px-4 text-[#52665E]">
                        {evaluation.leaves
                          .map((l) => {
                            const statusWord =
                              l.decision === 'MATCH'
                                ? isEn
                                  ? 'Match'
                                  : '일치'
                                : l.decision === 'UNKNOWN'
                                ? isEn
                                  ? 'Review'
                                  : '확인'
                                : isEn
                                ? 'No match'
                                : '미충족';
                            return `${l.label}(${statusWord})`;
                          })
                          .join(' · ')}
                      </td>
                      <td className="py-3.5 px-4">
                        <a
                          href={portal.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#146A53] hover:underline font-medium"
                        >
                          <span>{portal.name}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleCompare(program.id)}
                            className={`px-2.5 py-1 rounded border text-[11px] font-semibold transition-colors ${
                              inCompare
                                ? 'border-[#146A53] bg-[#EBF5F0] text-[#10533F]'
                                : 'border-[#DCE6E0] bg-white text-[#52665E] hover:border-[#146A53]'
                            }`}
                          >
                            {inCompare
                              ? isEn
                                ? 'Comparing'
                                : '비교 중'
                              : isEn
                              ? 'Compare'
                              : '비교 담기'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDetail(program.id)}
                            className="px-2.5 py-1 rounded bg-[#146A53] text-white text-[11px] font-semibold hover:bg-[#10533F]"
                          >
                            {isEn ? 'Rule Tree' : '룰트리 상세'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

interface ProgramCardProps {
  lang: Lang;
  program: ProgramItem;
  evaluation: RuleTreeEvaluation;
  inCompare: boolean;
  hasWorkspace: boolean;
  hasDrift: boolean;
  onToggleCompare: () => void;
  onOpenDetail: () => void;
}

function ProgramCard({
  lang,
  program,
  evaluation,
  inCompare,
  hasWorkspace,
  hasDrift,
  onToggleCompare,
  onOpenDetail,
}: ProgramCardProps) {
  const isEn = lang === 'en';
  const portal = getPortalMeta(program.category, lang);
  const loc = getLocalizedProgram(program, lang);
  const regionText =
    program.regions.length > 0
      ? program.regions.map((r) => getRegionLabel(r, lang)).join(', ')
      : isEn
      ? 'Nationwide'
      : '전국';
  const ageText =
    program.ages.length > 0
      ? program.ages.map((a) => getAgeLabel(a, lang)).join(', ')
      : isEn
      ? 'All ages'
      : '전 연령';

  return (
    <article className="bg-white border border-[#DCE6E0] rounded-lg flex flex-col justify-between hover:border-[#9EB9AC] transition-colors">
      <div className="p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#6A7F76]">
          <span className="truncate">
            {getCategoryMeta(program.category, lang).name} · {portal.name}
          </span>
          <DecisionText decision={evaluation.decision} lang={lang} />
        </div>

        <h3 className="mt-2.5 text-base font-bold text-[#122B25] tracking-[-0.015em]">
          <button
            type="button"
            onClick={onOpenDetail}
            className="text-left hover:text-[#146A53] transition-colors"
          >
            {loc.title}
          </button>
        </h3>

        <p className="mt-1.5 text-xs text-[#52665E] leading-relaxed line-clamp-2">
          {loc.description}
        </p>

        <div className="mt-3.5 pt-3 border-t border-[#EFF4F1] text-xs text-[#52665E] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#6A7F76] shrink-0">{isEn ? 'Scope' : '대상 범위'}</span>
            <span className="font-medium text-[#122B25] truncate">
              {regionText} · {ageText}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#6A7F76] shrink-0">{isEn ? 'Rule leaves' : '룰트리 노드'}</span>
            <span className="font-mono text-[11px] text-[#354B43] tabular-nums truncate">
              {evaluation.leaves
                .map((l) => {
                  const statusWord =
                    l.decision === 'MATCH'
                      ? isEn
                        ? 'OK'
                        : '일치'
                      : l.decision === 'UNKNOWN'
                      ? isEn
                        ? '?'
                        : '확인'
                      : isEn
                      ? 'NO'
                      : '미충족';
                  return `${l.label}:${statusWord}`;
                })
                .join(' / ')}
            </span>
          </div>
        </div>

        {hasDrift && (
          <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-medium text-[#B45309]">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isEn
                ? 'Source snapshot drift detected · re-evaluation required'
                : '공고 스냅샷 변경 감지 · 재평가 필요'}
            </span>
          </div>
        )}
      </div>

      <div className="px-5 py-3 border-t border-[#EFF4F1] bg-[#FAFDFB] rounded-b-lg flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleCompare}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
            inCompare ? 'text-[#146A53]' : 'text-[#52665E] hover:text-[#122B25]'
          }`}
        >
          {inCompare ? (
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Scale className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>
            {inCompare
              ? isEn
                ? 'In compare'
                : '비교함에 담김'
              : isEn
              ? 'Compare'
              : '비교 담기'}
          </span>
        </button>

        <div className="flex items-center gap-3">
          {hasWorkspace && (
            <span className="text-[11px] font-semibold text-[#146A53] whitespace-nowrap">
              {isEn ? 'Saved space' : '스페이스 저장됨'}
            </span>
          )}
          <button
            type="button"
            onClick={onOpenDetail}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#122B25] hover:text-[#146A53] whitespace-nowrap"
          >
            <span>{isEn ? 'Reasons & Detail' : '근거 · 상세 보기'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
