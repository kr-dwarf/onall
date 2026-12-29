import { useMemo } from 'react';
import {
  Scale,
  X,
  Plus,
  ExternalLink,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { CoreFactKey, ProfileRecord, SAMPLE_PROGRAMS } from '../data/onallCatalog';
import {
  analyzeProgramOverlaps,
  buildFactsFromProfile,
  evaluateRuleTree,
  extractProgramRules,
} from '../engine/eligibility';
import {
  getCategoryMeta,
  getFactOptionLabel,
  getLocalizedProfileLabel,
  getLocalizedProgram,
  getPortalMeta,
  getRegionLabel,
  getRuleLabel,
  Lang,
} from '../i18n/locale';
import { DecisionText } from './StatusIndicator';

interface CompareViewProps {
  lang: Lang;
  compareIds: string[];
  onToggleCompare: (programId: string) => void;
  onClearCompare: () => void;
  onSelectPresetCompare: (ids: string[]) => void;
  activeProfile: ProfileRecord;
  profiles: ProfileRecord[];
  onSelectProfile: (profileId: string) => void;
  onOpenDetail: (programId: string) => void;
  withdrawnSensitive: boolean;
}

const COMPARE_FACTS: CoreFactKey[] = [
  'region',
  'age',
  'employment',
  'business',
  'income_asset',
  'home_ownership',
];

export function CompareView({
  lang,
  compareIds,
  onToggleCompare,
  onClearCompare,
  onSelectPresetCompare,
  activeProfile,
  profiles,
  onSelectProfile,
  onOpenDetail,
  withdrawnSensitive,
}: CompareViewProps) {
  const isEn = lang === 'en';
  const selectedPrograms = useMemo(
    () =>
      compareIds
        .map((id) => SAMPLE_PROGRAMS.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [compareIds]
  );

  const resolvedFacts = useMemo(
    () => buildFactsFromProfile(activeProfile, undefined, undefined, withdrawnSensitive, lang),
    [activeProfile, withdrawnSensitive, lang]
  );

  const evaluations = useMemo(() => {
    return Object.fromEntries(
      selectedPrograms.map((p) => [p.id, evaluateRuleTree(p, resolvedFacts, activeProfile.id, lang)])
    );
  }, [selectedPrograms, resolvedFacts, activeProfile.id, lang]);

  const advisories = useMemo(
    () => analyzeProgramOverlaps(selectedPrograms, lang),
    [selectedPrograms, lang]
  );

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#DCE6E0] rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#146A53]">
              {isEn
                ? 'Side-by-Side Comparison · Overlap & Conflict Check'
                : '다건 조건 대조 · 중복 수혜 및 배타 요건 점검'}
            </div>
            <h1 className="mt-1 text-xl font-bold text-[#122B25]">
              {isEn ? 'Support Comparison Matrix ' : '지원금 비교 매트릭스 '}
              <span className="font-mono text-[#146A53] tabular-nums">
                {selectedPrograms.length}/4
              </span>
            </h1>
            <p className="mt-1 text-xs text-[#52665E]">
              {isEn
                ? 'Compare up to 4 programs side by side and automatically detect duplicate housing limits or conflicting registration rules.'
                : '최대 4건의 지원을 나란히 비교하고, 주거 중복 수혜 제한이나 사업자등록 요건 충돌 여부를 자동 진단합니다.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={activeProfile.id}
              onChange={(e) => onSelectProfile(e.target.value)}
              aria-label={isEn ? 'Select comparison profile' : '비교 기준 프로필 선택'}
              className="px-3 py-2 text-xs font-semibold bg-[#FAFDFB] border border-[#C3D5CB] rounded-md text-[#122B25]"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {isEn ? 'Profile: ' : '기준: '}
                  {getLocalizedProfileLabel(p, lang)} ({getRegionLabel(p.region, lang)})
                </option>
              ))}
            </select>
            {selectedPrograms.length > 0 && (
              <button
                type="button"
                onClick={onClearCompare}
                className="px-3 py-2 rounded-md border border-[#DCE6E0] text-xs font-semibold text-[#52665E] hover:text-[#122B25] whitespace-nowrap"
              >
                {isEn ? 'Clear selection' : '비교함 비우기'}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-[#EFF4F1] flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#6A7F76] font-medium">
            {isEn ? 'Preset bundles:' : '추천 비교 조합:'}
          </span>
          <button
            type="button"
            onClick={() => onSelectPresetCompare(['youth-rental', 'rent-cost', 'housing-guide'])}
            className="px-2.5 py-1 rounded-md border border-[#DCE6E0] bg-white hover:border-[#146A53] text-[#122B25] font-medium"
          >
            {isEn ? 'Housing (3) · Overlap check' : '주거 3종 (중복 수혜 점검)'}
          </button>
          <button
            type="button"
            onClick={() =>
              onSelectPresetCompare(['idea-mentoring', 'business-coaching', 'startup-space'])
            }
            className="px-2.5 py-1 rounded-md border border-[#DCE6E0] bg-white hover:border-[#146A53] text-[#122B25] font-medium"
          >
            {isEn ? 'Startup (3) · Registration conflict' : '창업 3종 (사업자등록 충돌 점검)'}
          </button>
          <button
            type="button"
            onClick={() => onSelectPresetCompare(['youth-training', 'career-return', 'job-coaching'])}
            className="px-2.5 py-1 rounded-md border border-[#DCE6E0] bg-white hover:border-[#146A53] text-[#122B25] font-medium"
          >
            {isEn ? 'Jobs (3) · Age & pairing check' : '일자리 3종 (연령·연계 점검)'}
          </button>
        </div>
      </section>

      {selectedPrograms.length >= 2 && (
        <section className="bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE6E0] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#122B25]">
              {isEn ? 'Automated Overlap & Conflict Advisory' : '중복 수혜 · 조건 상충 자동 진단'}
            </h2>
            <span className="text-xs font-mono text-[#52665E] tabular-nums">
              {isEn ? `${advisories.length} advisories` : `진단 항목 ${advisories.length}건`}
            </span>
          </div>

          {advisories.length === 0 ? (
            <div className="p-6 text-xs text-[#52665E] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? 'No direct rule conflicts or known duplicate-benefit cautions were detected for this set. Always confirm final overlap rules on each official notice.'
                  : '현재 선택된 조합 간에 규칙상 직접 충돌이나 알려진 중복 제한 경고는 감지되지 않았습니다. 최종 중복 기준은 각 공식 포털 공고에서 확인하세요.'}
              </span>
            </div>
          ) : (
            <div className="divide-y divide-[#EFF4F1]">
              {advisories.map((adv) => (
                <div key={adv.id} className="p-5 flex items-start gap-3.5">
                  {adv.severity === 'conflict' ? (
                    <XCircle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                  ) : adv.severity === 'caution' ? (
                    <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs font-bold ${
                          adv.severity === 'conflict'
                            ? 'text-[#B91C1C]'
                            : adv.severity === 'caution'
                            ? 'text-[#B45309]'
                            : 'text-[#15803D]'
                        }`}
                      >
                        [
                        {adv.severity === 'conflict'
                          ? isEn
                            ? 'Rule conflict'
                            : '요건 충돌'
                          : adv.severity === 'caution'
                          ? isEn
                            ? 'Overlap caution'
                            : '중복 주의'
                          : isEn
                          ? 'Synergy'
                          : '병행 연계'}
                        ]
                      </span>
                      <h3 className="text-sm font-bold text-[#122B25]">{adv.title}</h3>
                    </div>
                    <p className="text-xs text-[#52665E] leading-relaxed">{adv.summary}</p>
                    <p className="text-xs font-medium text-[#122B25]">
                      {isEn ? 'Recommendation: ' : '권장 행동: '}
                      {adv.recommendation}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {selectedPrograms.length === 0 ? (
        <section className="bg-white border border-[#DCE6E0] rounded-lg p-12 text-center">
          <Scale className="w-10 h-10 text-[#146A53] mx-auto mb-3" aria-hidden="true" />
          <h2 className="text-base font-bold text-[#122B25]">
            {isEn ? 'No programs selected for comparison.' : '비교함에 담긴 지원이 없습니다.'}
          </h2>
          <p className="mt-1.5 text-xs text-[#52665E]">
            {isEn
              ? 'Select up to 4 programs from the 12-item catalog below or click one of the preset bundles above.'
              : '아래 12건 목록에서 비교할 지원을 최대 4개까지 선택하거나, 상단 추천 비교 조합을 눌러 보세요.'}
          </p>
        </section>
      ) : (
        <section className="bg-white border border-[#DCE6E0] rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-[#DCE6E0] bg-[#FAFDFB]">
                <th className="py-4 px-5 w-44 text-xs font-bold text-[#52665E]">
                  {isEn ? 'Dimension' : '비교 항목'}
                </th>
                {selectedPrograms.map((p) => {
                  const loc = getLocalizedProgram(p, lang);
                  return (
                    <th key={p.id} className="py-4 px-5 align-top border-l border-[#EFF4F1] min-w-[200px]">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-[#146A53]">
                            {getCategoryMeta(p.category, lang).name}
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenDetail(p.id)}
                            className="mt-0.5 text-sm font-bold text-[#122B25] hover:text-[#146A53] text-left"
                          >
                            {loc.title}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleCompare(p.id)}
                          aria-label={isEn ? `Remove ${loc.title}` : `${loc.title} 비교에서 제거`}
                          className="p-1 text-[#7D9188] hover:text-[#122B25]"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF4F1] text-xs">
              <tr>
                <td className="py-3.5 px-5 font-semibold text-[#52665E]">
                  {isEn ? 'Active profile decision' : '현재 프로필 판정'}
                </td>
                {selectedPrograms.map((p) => (
                  <td key={p.id} className="py-3.5 px-5 border-l border-[#EFF4F1]">
                    <DecisionText decision={evaluations[p.id].decision} lang={lang} showCode />
                  </td>
                ))}
              </tr>

              {COMPARE_FACTS.map((factKey) => (
                <tr key={factKey}>
                  <td className="py-3 px-5 font-semibold text-[#52665E]">
                    {isEn ? `${getRuleLabel(factKey, lang)} rule` : `${getRuleLabel(factKey, lang)} 요건`}
                  </td>
                  {selectedPrograms.map((p) => {
                    const rules = extractProgramRules(p);
                    const matchedRule = rules.find((r) => r.fact === factKey);
                    const leaf = evaluations[p.id].leaves.find((l) => l.fact === factKey);
                    return (
                      <td key={p.id} className="py-3 px-5 border-l border-[#EFF4F1]">
                        {matchedRule ? (
                          <div>
                            <div className="font-medium text-[#122B25]">
                              {matchedRule.values
                                .map((v) => getFactOptionLabel(factKey, v, lang))
                                .join(', ')}
                            </div>
                            {leaf && (
                              <div className="mt-1">
                                <DecisionText decision={leaf.decision} lang={lang} />
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[#7D9188]">
                            {isEn ? 'Unrestricted' : '제한 없음'}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}

              <tr>
                <td className="py-3.5 px-5 font-semibold text-[#52665E]">
                  {isEn ? 'Pre-application checks' : '사전 확인 항목'}
                </td>
                {selectedPrograms.map((p) => {
                  const loc = getLocalizedProgram(p, lang);
                  return (
                    <td key={p.id} className="py-3.5 px-5 border-l border-[#EFF4F1] space-y-1">
                      {p.checks.map((c, idx) => (
                        <div key={idx} className="text-[#354B43]">
                          • {loc.checks[idx] ?? c.text}{' '}
                          <span className="font-mono text-[10px] text-[#6A7F76]">({c.kind})</span>
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>

              <tr>
                <td className="py-3.5 px-5 font-semibold text-[#52665E]">
                  {isEn ? 'Official portal' : '공식 포털 · 기관'}
                </td>
                {selectedPrograms.map((p) => {
                  const portal = getPortalMeta(p.category, lang);
                  return (
                    <td key={p.id} className="py-3.5 px-5 border-l border-[#EFF4F1]">
                      <a
                        href={portal.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#146A53] hover:underline"
                      >
                        <span>{portal.name}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                      <div className="mt-0.5 text-[11px] text-[#6A7F76]">{portal.agency}</div>
                    </td>
                  );
                })}
              </tr>

              <tr>
                <td className="py-3.5 px-5 font-semibold text-[#52665E]">
                  {isEn ? 'Rule Tree Detail' : '룰트리 상세'}
                </td>
                {selectedPrograms.map((p) => (
                  <td key={p.id} className="py-3.5 px-5 border-l border-[#EFF4F1]">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(p.id)}
                      className="inline-flex items-center gap-1 font-semibold text-[#122B25] hover:text-[#146A53]"
                    >
                      <span>{isEn ? 'Inspect reasons & gates' : '근거 · 게이트 열기'}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>
      )}

      <section className="bg-white border border-[#DCE6E0] rounded-lg p-6">
        <h2 className="text-sm font-bold text-[#122B25] mb-3">
          {isEn
            ? 'Add or remove programs from the 12-item catalog'
            : '12건 카탈로그에서 비교 항목 추가 · 해제'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SAMPLE_PROGRAMS.map((p) => {
            const active = compareIds.includes(p.id);
            const disabled = !active && compareIds.length >= 4;
            const loc = getLocalizedProgram(p, lang);
            return (
              <button
                key={p.id}
                type="button"
                disabled={disabled}
                onClick={() => onToggleCompare(p.id)}
                className={`p-3 rounded-md border text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                  active
                    ? 'border-[#146A53] bg-[#EBF5F0]/70 text-[#10533F] font-semibold'
                    : disabled
                    ? 'border-[#EFF4F1] bg-[#FAFDFB] text-[#A0B1A9] cursor-not-allowed'
                    : 'border-[#DCE6E0] bg-white hover:border-[#146A53] text-[#122B25]'
                }`}
              >
                <span className="truncate">
                  {getCategoryMeta(p.category, lang).name} · {loc.title}
                </span>
                {active ? (
                  <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Plus className="w-3.5 h-3.5 shrink-0 text-[#6A7F76]" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
