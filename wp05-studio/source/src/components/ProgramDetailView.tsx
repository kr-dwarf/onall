import { useMemo } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  GitBranch,
  ShieldCheck,
  ShieldAlert,
  FolderPlus,
  FolderOpen,
  Scale,
  Check,
  AlertTriangle,
  FileCheck2,
  Cpu,
  UserPlus,
} from 'lucide-react';
import { ProfileRecord, ProgramItem } from '../data/onallCatalog';
import {
  buildFactsFromProfile,
  evaluatePublicationGates,
  evaluateRuleTree,
  getIntakeProfileDiffs,
  GuidedIntakeSession,
} from '../engine/eligibility';
import { WorkspaceRecord } from '../engine/workspaceStore';
import {
  getAgeLabel,
  getCategoryMeta,
  getLocalizedProfileLabel,
  getLocalizedProgram,
  getPortalMeta,
  getRegionLabel,
  getRuleLabel,
  Lang,
} from '../i18n/locale';
import { DecisionText, GateStatusText } from './StatusIndicator';

interface ProgramDetailViewProps {
  lang: Lang;
  program: ProgramItem;
  profiles: ProfileRecord[];
  activeProfile: ProfileRecord;
  onSelectProfile: (profileId: string) => void;
  intakeSession: GuidedIntakeSession | null;
  onCreateProfileFromIntake: () => void;
  existingWorkspace: WorkspaceRecord | null;
  onCreateOrOpenWorkspace: (program: ProgramItem, profile: ProfileRecord) => void;
  inCompare: boolean;
  onToggleCompare: (programId: string) => void;
  onBack: () => void;
  onOpenAiHubForProgram: (programId: string) => void;
  withdrawnSensitive: boolean;
  sourceDriftProgramIds: string[];
}

export function ProgramDetailView({
  lang,
  program,
  profiles,
  activeProfile,
  onSelectProfile,
  intakeSession,
  onCreateProfileFromIntake,
  existingWorkspace,
  onCreateOrOpenWorkspace,
  inCompare,
  onToggleCompare,
  onBack,
  onOpenAiHubForProgram,
  withdrawnSensitive,
  sourceDriftProgramIds,
}: ProgramDetailViewProps) {
  const isEn = lang === 'en';
  const portal = getPortalMeta(program.category, lang);
  const loc = getLocalizedProgram(program, lang);

  const resolvedFacts = useMemo(
    () =>
      buildFactsFromProfile(
        activeProfile,
        undefined,
        intakeSession ? intakeSession.facts : undefined,
        withdrawnSensitive,
        lang,
        intakeSession ? intakeSession.skipped : undefined,
        intakeSession ? intakeSession.required : undefined
      ),
    [activeProfile, intakeSession, withdrawnSensitive, lang]
  );

  const intakeProfileDiffs = useMemo(
    () => getIntakeProfileDiffs(activeProfile, intakeSession),
    [activeProfile, intakeSession]
  );

  const evaluation = useMemo(
    () => evaluateRuleTree(program, resolvedFacts, activeProfile.id, lang),
    [program, resolvedFacts, activeProfile.id, lang]
  );

  const gateReport = useMemo(
    () =>
      evaluatePublicationGates(program, activeProfile, evaluation, resolvedFacts, {
        sourceDriftProgramIds,
        withdrawnSensitive,
        lang,
      }),
    [program, activeProfile, evaluation, resolvedFacts, sourceDriftProgramIds, withdrawnSensitive, lang]
  );

  const hasDrift = sourceDriftProgramIds.includes(program.id);

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52665E] hover:text-[#122B25] whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>{isEn ? 'Back to support results' : '지원 탐색 목록으로 돌아가기'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleCompare(program.id)}
            className={`px-3 py-1.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              inCompare
                ? 'border-[#146A53] bg-[#EBF5F0] text-[#10533F]'
                : 'border-[#DCE6E0] bg-white text-[#52665E] hover:border-[#146A53]'
            }`}
          >
            {inCompare ? <Check className="w-3.5 h-3.5" /> : <Scale className="w-3.5 h-3.5" />}
            <span>
              {inCompare
                ? isEn
                  ? 'In compare'
                  : '비교함에 담김'
                : isEn
                ? 'Add to compare'
                : '비교 담기'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAiHubForProgram(program.id)}
            className="px-3 py-1.5 rounded-md border border-[#DCE6E0] bg-white hover:border-[#146A53] text-xs font-semibold text-[#122B25] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Cpu className="w-3.5 h-3.5 text-[#146A53]" aria-hidden="true" />
            <span>{isEn ? 'Inspect via MCP' : 'MCP로 판정 조회'}</span>
          </button>
        </div>
      </div>

      {/* Main Header Card */}
      <section className="bg-white border border-[#DCE6E0] rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52665E]">
              <span className="font-semibold text-[#146A53]">
                {getCategoryMeta(program.category, lang).name}
              </span>
              <span aria-hidden="true">·</span>
              <span>{portal.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px]">{program.id}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px]">{program.rule_source.rule_version}</span>
            </div>

            <h1 className="text-2xl font-bold text-[#122B25] tracking-[-0.025em] headline-balance">
              {loc.title}
            </h1>
            <p className="text-sm text-[#52665E] leading-relaxed">{loc.description}</p>

            <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#52665E]">
              <span>
                {isEn ? 'Regions: ' : '지역 범위: '}
                <strong className="text-[#122B25]">
                  {program.regions.length > 0
                    ? program.regions.map((r) => getRegionLabel(r, lang)).join(', ')
                    : isEn
                    ? 'Nationwide'
                    : '전국'}
                </strong>
              </span>
              <span>
                {isEn ? 'Age groups: ' : '연령 범위: '}
                <strong className="text-[#122B25]">
                  {program.ages.length > 0
                    ? program.ages.map((a) => getAgeLabel(a, lang)).join(', ')
                    : isEn
                    ? 'All ages'
                    : '전 연령'}
                </strong>
              </span>
              <span>
                {isEn ? 'Keywords: ' : '키워드: '}
                <strong className="text-[#122B25]">{loc.tags.join(', ')}</strong>
              </span>
            </div>
          </div>

          {/* Right Action Box */}
          <div className="w-full lg:w-[320px] shrink-0 pt-4 lg:pt-0 lg:pl-6 lg:border-l border-t lg:border-t-0 border-[#EFF4F1] space-y-3">
            <div>
              <label
                htmlFor="detail-profile-select"
                className="block text-[11px] font-semibold text-[#52665E] mb-1.5"
              >
                {isEn ? 'Switch evaluation profile' : '자격 판별 기준 프로필 전환'}
              </label>
              <select
                id="detail-profile-select"
                value={activeProfile.id}
                onChange={(e) => onSelectProfile(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold bg-[#FAFDFB] border border-[#C3D5CB] rounded-md text-[#122B25]"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getLocalizedProfileLabel(p, lang)} · {getRegionLabel(p.region, lang)} ·{' '}
                    {getAgeLabel(p.age, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between py-2 border-y border-[#EFF4F1]">
              <span className="text-xs text-[#52665E]">
                {isEn ? 'Rule Tree Decision' : '현재 룰트리 판정'}
              </span>
              <DecisionText decision={evaluation.decision} lang={lang} showCode size="md" />
            </div>

            {intakeProfileDiffs.length > 0 ? (
              <div className="space-y-2.5">
                <div className="p-2.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E] leading-relaxed">
                  {isEn
                    ? `Intake answers differ from "${getLocalizedProfileLabel(activeProfile, lang)}" (${intakeProfileDiffs
                        .map((k) => getRuleLabel(k, lang))
                        .join(', ')}). Create a new profile from these answers first before saving a workspace.`
                    : `상황 답변(${intakeProfileDiffs
                        .map((k) => getRuleLabel(k, lang))
                        .join(', ')})이 현재 프로필과 다릅니다. 먼저 새 프로필을 만든 뒤 그 프로필로 판정·저장하세요.`}
                </div>
                <button
                  type="button"
                  onClick={onCreateProfileFromIntake}
                  className="w-full py-2.5 px-4 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isEn ? 'Create new profile from these answers' : '이 답변으로 새 프로필 만들기'}
                  </span>
                </button>
              </div>
            ) : existingWorkspace ? (
              <button
                type="button"
                onClick={() => onCreateOrOpenWorkspace(program, activeProfile)}
                className="w-full py-2.5 px-4 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <FolderOpen className="w-4 h-4" aria-hidden="true" />
                <span>{isEn ? 'Open saved application workspace' : '저장된 신청 스페이스 열기'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!gateReport.allowed}
                onClick={() => onCreateOrOpenWorkspace(program, activeProfile)}
                className={`w-full py-2.5 px-4 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                  gateReport.allowed
                    ? 'bg-[#146A53] hover:bg-[#10533F] text-white'
                    : 'bg-[#EFF4F1] text-[#6A7F76] cursor-not-allowed'
                }`}
              >
                <FolderPlus className="w-4 h-4" aria-hidden="true" />
                <span>
                  {gateReport.allowed
                    ? isEn
                      ? 'Start preparing (Create workspace)'
                      : '지원 준비하기 (신청 스페이스 생성)'
                    : isEn
                    ? `Blocked (HTTP 409 · ${gateReport.passedCount}/6 PASS)`
                    : `생성 차단됨 (HTTP 409 · ${gateReport.passedCount}/6 PASS)`}
                </span>
              </button>
            )}

            <p className="text-[11px] leading-relaxed text-[#6A7F76]">
              {isEn
                ? 'One idempotent workspace is kept per program + profile pair. Creation requires all 6 publication gates to PASS.'
                : '동일 공고·프로필 조합에는 멱등 스페이스 1개가 유지됩니다. 6종 공개 게이트가 모두 PASS일 때만 새로 생성됩니다.'}
            </p>
          </div>
        </div>
      </section>

      {/* Two-Column Deep Inspection */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Visual Rule Tree */}
        <section className="xl:col-span-7 bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE6E0] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#122B25]">
                {isEn
                  ? 'Eligibility Rule Tree (3-Valued Logic)'
                  : '자격 판별 룰트리 (RuleTree 3치 논리)'}
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#52665E]">
              {isEn
                ? `Operator: ${evaluation.operator} · ${evaluation.leaves.length} leaves`
                : `연산자: ${evaluation.operator} · 리프 ${evaluation.leaves.length}개`}
            </span>
          </div>

          <div className="p-6">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EFF4F1]">
              <div>
                <div className="text-xs font-mono font-semibold text-[#146A53]">
                  ROOT :: {evaluation.operator === 'AND' ? 'RuleNode(AND)' : 'RuleLeaf'}
                </div>
                <p className="text-xs text-[#52665E] mt-0.5">
                  {isEn
                    ? 'Returns MATCH only if all child leaves MATCH, immediately NO_MATCH if any leaf fails, and UNKNOWN otherwise.'
                    : '모든 하위 리프가 MATCH일 때만 최종 MATCH, 하나라도 NO_MATCH이면 즉시 NO_MATCH, 나머지는 UNKNOWN으로 결합합니다.'}
                </p>
              </div>
              <DecisionText decision={evaluation.decision} lang={lang} showCode />
            </div>

            <div className="mt-4 divide-y divide-[#EFF4F1]">
              {evaluation.leaves.map((leaf, index) => (
                <div key={leaf.id} className="py-4 first:pt-2 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-[11px] text-[#6A7F76] tabular-nums">
                          0{index + 1}.
                        </span>
                        <span className="font-bold text-[#122B25]">{leaf.label}</span>
                        <span className="font-mono text-[11px] text-[#6A7F76]">({leaf.fact})</span>
                      </div>
                      <p className="text-xs text-[#52665E]">{leaf.explanation}</p>
                    </div>
                    <DecisionText decision={leaf.decision} lang={lang} showCode />
                  </div>

                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[#FAFDFB] border border-[#EFF4F1] rounded-md p-3">
                    <div>
                      <div className="text-[11px] text-[#6A7F76]">
                        {isEn ? 'Allowed rule range' : '규칙 허용 범위'}
                      </div>
                      <div className="mt-0.5 font-semibold text-[#122B25]">{leaf.allowedDisplay}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#6A7F76]">
                        {isEn ? 'Resolved fact value' : '해결된 현재 값'}
                      </div>
                      <div className="mt-0.5 font-semibold text-[#122B25]">{leaf.actualDisplay}</div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#6A7F76]">
                        {isEn ? 'Fact origin' : '사실 출처 (Resolution)'}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-[#354B43]">
                        {leaf.origin}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-4 border-t border-[#DCE6E0] grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
              <div>
                <div className="text-[#6A7F76]">
                  {isEn ? 'Context Comparison Fingerprint' : '컨텍스트 비교용 지문'}
                </div>
                <div className="mt-0.5 font-mono text-[#122B25] truncate" title={evaluation.basis.contextId}>
                  {evaluation.basis.contextId.slice(0, 20)}…
                </div>
              </div>
              <div>
                <div className="text-[#6A7F76]">
                  {isEn ? 'Catalog Snapshot Fingerprint' : '스냅샷 비교용 지문'}
                </div>
                <div className="mt-0.5 font-mono text-[#122B25] truncate" title={evaluation.basis.snapshotHash}>
                  {evaluation.basis.snapshotHash.slice(0, 20)}…
                </div>
              </div>
              <div>
                <div className="text-[#6A7F76]">
                  {isEn ? 'Rules Spec Fingerprint' : '규칙 스펙 비교용 지문'}
                </div>
                <div className="mt-0.5 font-mono text-[#122B25] truncate" title={evaluation.basis.rulesHash}>
                  {evaluation.basis.rulesHash.slice(0, 20)}…
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6-Point Publication Gate Inspector */}
        <section className="xl:col-span-5 bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE6E0] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {gateReport.allowed ? (
                <ShieldCheck className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              )}
              <h2 className="text-sm font-bold text-[#122B25]">
                {isEn ? '6-Point Publication Gate' : '6종 공개 게이트 (Publication Gate)'}
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-[#122B25]">
              {gateReport.passedCount}/{gateReport.totalCount} PASS
            </span>
          </div>

          <div className="p-6">
            {!gateReport.allowed && (
              <div className="mb-4 p-3.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] space-y-1">
                <div className="font-bold font-mono">HTTP 409 · {gateReport.errorCode}</div>
                <p>
                  {isEn
                    ? 'Application workspace creation is permitted only when all 6 evidence gates PASS. Resolve missing facts or switch to a matching profile.'
                    : '필수 근거 6종이 모두 PASS일 때만 신청 스페이스 생성을 허용합니다. 미충족 항목을 해결하거나 일치하는 프로필로 전환하세요.'}
                </p>
              </div>
            )}

            {hasDrift && (
              <div className="mb-4 p-3.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {isEn
                    ? 'Source drift simulation is active in Provenance Controls, causing Gate 5 (Snapshot) to FAIL.'
                    : '출처 검증 센터에서 원본 공고 변경 시뮬레이션이 활성화되어 5번 스냅샷 게이트가 FAIL 상태입니다.'}
                </span>
              </div>
            )}

            <div className="divide-y divide-[#EFF4F1]">
              {gateReport.checks.map((gate) => (
                <div key={gate.kind} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#122B25]">{gate.title}</span>
                    <GateStatusText status={gate.status} />
                  </div>
                  <p className="mt-1 text-[11px] text-[#52665E] leading-relaxed">{gate.detail}</p>
                  <div className="mt-1 font-mono text-[10px] text-[#7D9188]">
                    ref: {gate.reference}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: Pre-Application Checks & Official Portal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#DCE6E0] rounded-lg p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileCheck2 className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
            <h2 className="text-sm font-bold text-[#122B25]">
              {isEn ? 'Pre-Application Checks & Fact Mapping' : '신청 전 확인 항목 및 서류 매핑'}
            </h2>
          </div>
          <div className="divide-y divide-[#EFF4F1]">
            {program.checks.map((check, i) => (
              <div key={i} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#122B25]">
                    {loc.checks[i] ?? check.text}
                  </div>
                  <div className="mt-1 text-xs text-[#6A7F76]">
                    {isEn ? 'Type: ' : '구분: '}
                    {check.kind === 'rule'
                      ? isEn
                        ? 'Compared against sample rules'
                        : '예시 기준 자동 비교'
                      : check.kind === 'mixed'
                      ? isEn
                        ? 'Rule check + manual verification'
                        : '일부 규칙 비교 + 직접 확인'
                      : isEn
                      ? 'Manual notice verification'
                      : '공고 직접 확인'}
                    {check.facts.length > 0 &&
                      ` · ${isEn ? 'Linked facts: ' : '연결 사실: '}${check.facts.join(', ')}`}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#52665E] shrink-0">{check.kind}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white border border-[#DCE6E0] rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#122B25]">
              {isEn ? 'Official Portal & Rule Provenance' : '공식 안내 포털 및 출처 근거'}
            </h2>
            <p className="mt-1.5 text-xs text-[#52665E] leading-relaxed">
              {isEn
                ? 'ON:ALL does not submit applications on your behalf. Always confirm live eligibility rules, income caps, and deadlines directly on the official agency portal.'
                : 'ON:ALL 데모는 실제 신청 접수를 대행하지 않습니다. 최종 모집 공고, 세부 소득 기준, 접수 일정은 반드시 아래 관할 기관 공식 포털에서 확인하세요.'}
            </p>
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between gap-4 py-1.5 border-b border-[#EFF4F1]">
                <dt className="text-[#6A7F76]">{isEn ? 'Official portal' : '공식 포털'}</dt>
                <dd className="font-semibold text-[#122B25]">{portal.name}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-[#EFF4F1]">
                <dt className="text-[#6A7F76]">{isEn ? 'Operating agency' : '운영 기관'}</dt>
                <dd className="font-medium text-[#122B25] text-right">{portal.agency}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-[#6A7F76]">{isEn ? 'Rule basis' : '규칙 출처 표기'}</dt>
                <dd className="font-medium text-[#122B25] text-right">{loc.basis}</dd>
              </div>
            </dl>
          </div>

          <a
            href={portal.url}
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-[#146A53] text-[#146A53] hover:bg-[#EBF5F0] text-xs font-semibold transition-colors"
          >
            <span>
              {isEn ? `Open ${portal.name} official portal` : `${portal.name} 공식 포털 바로가기`}
            </span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </section>
      </div>
    </div>
  );
}
