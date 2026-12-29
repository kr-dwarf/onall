import { useMemo, useState } from 'react';
import {
  UserCheck,
  Building2,
  Plus,
  RotateCcw,
  ArrowRight,
  Save,
  Trash2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AgeGroupId,
  CoreFactKey,
  FACT_VALUES,
  ProfileRecord,
  SAMPLE_PROGRAMS,
} from '../data/onallCatalog';
import { buildFactsFromProfile, evaluateRuleTree } from '../engine/eligibility';
import {
  getAgeLabel,
  getCategoryMeta,
  getFactOptionLabel,
  getLocalizedProfileLabel,
  getLocalizedProgram,
  getRegionLabel,
  getRuleLabel,
  Lang,
} from '../i18n/locale';
import { DecisionText } from './StatusIndicator';

interface ProfileSimulatorViewProps {
  lang: Lang;
  profiles: ProfileRecord[];
  activeProfile: ProfileRecord;
  onSelectProfile: (profileId: string) => void;
  onSaveProfile: (profile: ProfileRecord) => void;
  onDeleteProfile: (profileId: string) => void;
  onOpenDetail: (programId: string) => void;
  withdrawnSensitive: boolean;
}

const CORE_KEYS: CoreFactKey[] = [
  'region',
  'age',
  'employment',
  'business',
  'income_asset',
  'home_ownership',
];

export function ProfileSimulatorView({
  lang,
  profiles,
  activeProfile,
  onSelectProfile,
  onSaveProfile,
  onDeleteProfile,
  onOpenDetail,
  withdrawnSensitive,
}: ProfileSimulatorViewProps) {
  const isEn = lang === 'en';
  const [simOverrides, setSimOverrides] = useState<Partial<Record<CoreFactKey, string>>>({});
  const [newProfileName, setNewProfileName] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const hasOverrides = Object.keys(simOverrides).length > 0;

  const baselineResults = useMemo(() => {
    const facts = buildFactsFromProfile(activeProfile, undefined, undefined, withdrawnSensitive, lang);
    return SAMPLE_PROGRAMS.map((program) => ({
      program,
      eval: evaluateRuleTree(program, facts, activeProfile.id, lang),
    }));
  }, [activeProfile, withdrawnSensitive, lang]);

  const simulatedFacts = useMemo(
    () => buildFactsFromProfile(activeProfile, simOverrides, undefined, withdrawnSensitive, lang),
    [activeProfile, simOverrides, withdrawnSensitive, lang]
  );

  const simulatedResults = useMemo(() => {
    return SAMPLE_PROGRAMS.map((program) => ({
      program,
      eval: evaluateRuleTree(program, simulatedFacts, activeProfile.id, lang),
    }));
  }, [simulatedFacts, activeProfile.id, lang]);

  const counts = useMemo(() => {
    const countOf = (list: typeof baselineResults) => ({
      match: list.filter((x) => x.eval.decision === 'MATCH').length,
      unknown: list.filter((x) => x.eval.decision === 'UNKNOWN').length,
      noMatch: list.filter((x) => x.eval.decision === 'NO_MATCH').length,
    });
    const base = countOf(baselineResults);
    const sim = countOf(simulatedResults);
    return {
      base,
      sim,
      deltaMatch: sim.match - base.match,
      deltaUnknown: sim.unknown - base.unknown,
      deltaNoMatch: sim.noMatch - base.noMatch,
    };
  }, [baselineResults, simulatedResults]);

  const handleToggleFact = (key: CoreFactKey, val: string) => {
    setSimOverrides((prev) => {
      if (activeProfile[key] === val) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: val };
    });
    setSaveFeedback(null);
  };

  const handleApplyToCurrent = () => {
    if (!hasOverrides) return;
    const updated: ProfileRecord = {
      ...activeProfile,
      region: simOverrides.region ?? activeProfile.region,
      age: (simOverrides.age as AgeGroupId) ?? activeProfile.age,
      employment: simOverrides.employment ?? activeProfile.employment,
      business: simOverrides.business ?? activeProfile.business,
      income_asset: simOverrides.income_asset ?? activeProfile.income_asset,
      home_ownership: simOverrides.home_ownership ?? activeProfile.home_ownership,
    };
    onSaveProfile(updated);
    setSimOverrides({});
    const displayLabel = getLocalizedProfileLabel(updated, lang);
    setSaveFeedback(
      isEn
        ? `Saved simulated conditions to "${displayLabel}".`
        : `"${displayLabel}" 프로필에 시뮬레이션 조건이 저장되었습니다.`
    );
  };

  const handleCloneAsNew = (e: React.FormEvent) => {
    e.preventDefault();
    const label =
      newProfileName.trim() ||
      (isEn ? `Scenario Profile ${profiles.length + 1}` : `시나리오 프로필 ${profiles.length + 1}`);
    const region = simOverrides.region ?? activeProfile.region;
    const age = (simOverrides.age as AgeGroupId) ?? activeProfile.age;
    const newProfile: ProfileRecord = {
      id: `custom-${Date.now().toString(36)}`,
      label,
      kind: 'custom',
      description: `${region} · ${age}`,
      region,
      age,
      employment: simOverrides.employment ?? activeProfile.employment,
      business: simOverrides.business ?? activeProfile.business,
      income_asset: simOverrides.income_asset ?? activeProfile.income_asset,
      home_ownership: simOverrides.home_ownership ?? activeProfile.home_ownership,
      builtIn: false,
    };
    onSaveProfile(newProfile);
    onSelectProfile(newProfile.id);
    setSimOverrides({});
    setNewProfileName('');
    setSaveFeedback(
      isEn
        ? `Created and activated new profile "${label}".`
        : `새 프로필 "${label}"을 생성하고 활성화했습니다.`
    );
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#DCE6E0] rounded-lg p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#146A53]">
              {isEn
                ? 'Unified Personal & Business Profiles · Fact Resolution'
                : '개인 · 사업자 통합 프로필 & 사실 출처 해결 (Fact Resolution)'}
            </div>
            <h1 className="mt-1 text-xl font-bold text-[#122B25]">
              {isEn
                ? 'Profile Manager & Real-Time What-If Simulator'
                : '프로필 관리 및 실시간 What-If 조건 시뮬레이터'}
            </h1>
            <p className="mt-1 text-xs text-[#52665E]">
              {isEn
                ? 'Toggle any of the 6 core facts to immediately watch eligibility changes across all 12 programs.'
                : '6개 핵심 사실(지역·연령·구직·사업자·소득자산·주택보유)을 바꾸며 12건 전체의 룰트리 판정 변화를 즉시 시뮬레이션합니다.'}
            </p>
          </div>
          {hasOverrides && (
            <button
              type="button"
              onClick={() => setSimOverrides({})}
              className="px-3.5 py-2 rounded-md border border-[#DCE6E0] bg-white hover:border-[#146A53] text-xs font-semibold text-[#122B25] inline-flex items-center gap-1.5 self-start whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Revert overrides' : '시뮬레이션 변경 되돌리기'}</span>
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {profiles.map((p) => {
            const isSelected = p.id === activeProfile.id;
            return (
              <div
                key={p.id}
                className={`p-4 rounded-md border transition-colors flex flex-col justify-between ${
                  isSelected
                    ? 'border-[#146A53] bg-[#EBF5F0]/55'
                    : 'border-[#DCE6E0] bg-[#FAFDFB] hover:border-[#9EB9AC]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectProfile(p.id);
                    setSimOverrides({});
                    setSaveFeedback(null);
                  }}
                  className="text-left w-full"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-bold text-[#122B25]">
                      {p.kind === 'business' ? (
                        <Building2 className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
                      ) : (
                        <UserCheck className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
                      )}
                      <span>{getLocalizedProfileLabel(p, lang)}</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#146A53]">
                      {isSelected
                        ? isEn
                          ? 'Active'
                          : '활성 중'
                        : p.builtIn
                        ? isEn
                          ? 'Built-in'
                          : '기본 제공'
                        : isEn
                        ? 'Custom'
                        : '커스텀'}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-[#52665E]">
                    {getRegionLabel(p.region, lang)} · {getAgeLabel(p.age, lang)} ·{' '}
                    {getFactOptionLabel('employment', p.employment, lang)} ·{' '}
                    {getFactOptionLabel('business', p.business, lang)}
                  </div>
                </button>

                {!p.builtIn && (
                  <div className="mt-3 pt-2 border-t border-[#DCE6E0] flex justify-end">
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(p.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6A7F76] hover:text-[#B91C1C]"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>{isEn ? 'Delete' : '삭제'}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE6E0] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#122B25]">
                {isEn ? '6-Fact Condition Simulator' : '6개 사실 조건 시뮬레이터'}
              </h2>
            </div>
            <span className="text-[11px] font-mono text-[#52665E]">
              {hasOverrides
                ? isEn
                  ? `Modified (${Object.keys(simOverrides).length})`
                  : `조정됨 (${Object.keys(simOverrides).length})`
                : isEn
                ? 'Baseline profile'
                : '기준 프로필 값'}
            </span>
          </div>

          <div className="p-6 divide-y divide-[#EFF4F1]">
            {CORE_KEYS.map((key) => {
              const resolved = simulatedFacts[key];
              const isOverridden = Boolean(simOverrides[key]);
              const isWithdrawn =
                withdrawnSensitive && (key === 'income_asset' || key === 'home_ownership');

              return (
                <div key={key} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-[#122B25]">
                      {getRuleLabel(key, lang)}{' '}
                      <span className="font-mono font-normal text-[11px] text-[#7D9188]">({key})</span>
                    </span>
                    <span
                      className={`text-[11px] font-mono ${
                        isWithdrawn
                          ? 'text-[#B91C1C]'
                          : isOverridden
                          ? 'text-[#146A53] font-semibold'
                          : 'text-[#6A7F76]'
                      }`}
                    >
                      {resolved.sourceLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {FACT_VALUES[key].map((optVal) => {
                      const selected = resolved.value === optVal;
                      return (
                        <button
                          key={optVal}
                          type="button"
                          disabled={isWithdrawn}
                          onClick={() => handleToggleFact(key, optVal)}
                          className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors whitespace-nowrap ${
                            isWithdrawn
                              ? 'border-[#EFF4F1] bg-[#FAFDFB] text-[#A0B1A9] cursor-not-allowed'
                              : selected
                              ? 'border-[#146A53] bg-[#146A53] text-white font-semibold'
                              : 'border-[#DCE6E0] bg-white text-[#354B43] hover:border-[#146A53]'
                          }`}
                        >
                          {getFactOptionLabel(key, optVal, lang)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-6 border-t border-[#DCE6E0] bg-[#FAFDFB] space-y-3">
            {hasOverrides && (
              <button
                type="button"
                onClick={handleApplyToCurrent}
                className="w-full py-2 px-4 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isEn
                    ? `Overwrite "${getLocalizedProfileLabel(activeProfile, lang)}"`
                    : `"${getLocalizedProfileLabel(activeProfile, lang)}"에 변경 조건 덮어쓰기`}
                </span>
              </button>
            )}

            <form onSubmit={handleCloneAsNew} className="flex gap-2">
              <input
                type="text"
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder={
                  isEn
                    ? 'New scenario name (e.g., Seoul Pre-Founder)'
                    : '새 시나리오 프로필 이름 (예: 서울 예비창업자)'
                }
                className="flex-1 px-3 py-2 text-xs bg-white border border-[#C3D5CB] rounded-md text-[#122B25]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-md border border-[#146A53] text-[#146A53] hover:bg-[#EBF5F0] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isEn ? 'Save clone' : '복제 저장'}</span>
              </button>
            </form>

            {saveFeedback && <p className="text-xs font-medium text-[#15803D]">{saveFeedback}</p>}
          </div>
        </section>

        <section className="xl:col-span-7 bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE6E0]">
            <h2 className="text-sm font-bold text-[#122B25]">
              {isEn ? 'Live 12-Program Decision Impact (What-If Diff)' : '실시간 12건 판정 변화 (What-If Diff)'}
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="p-3 rounded-md bg-[#FAFDFB] border border-[#EFF4F1]">
                <div className="text-[11px] text-[#15803D] font-semibold">
                  {isEn ? 'Match (MATCH)' : '조건 일치 (MATCH)'}
                </div>
                <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                  <span className="text-xl font-bold text-[#122B25]">{counts.sim.match}</span>
                  {counts.deltaMatch !== 0 && (
                    <span
                      className={`text-xs font-bold ${
                        counts.deltaMatch > 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {counts.deltaMatch > 0 ? `+${counts.deltaMatch}` : counts.deltaMatch}
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3 rounded-md bg-[#FAFDFB] border border-[#EFF4F1]">
                <div className="text-[11px] text-[#B45309] font-semibold">
                  {isEn ? 'Needs Info (UNKNOWN)' : '추가 확인 (UNKNOWN)'}
                </div>
                <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                  <span className="text-xl font-bold text-[#122B25]">{counts.sim.unknown}</span>
                  {counts.deltaUnknown !== 0 && (
                    <span className="text-xs font-bold text-[#B45309]">
                      {counts.deltaUnknown > 0 ? `+${counts.deltaUnknown}` : counts.deltaUnknown}
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3 rounded-md bg-[#FAFDFB] border border-[#EFF4F1]">
                <div className="text-[11px] text-[#B91C1C] font-semibold">
                  {isEn ? 'No Match (NO_MATCH)' : '미충족 (NO_MATCH)'}
                </div>
                <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                  <span className="text-xl font-bold text-[#122B25]">{counts.sim.noMatch}</span>
                  {counts.deltaNoMatch !== 0 && (
                    <span className="text-xs font-bold text-[#52665E]">
                      {counts.deltaNoMatch > 0 ? `+${counts.deltaNoMatch}` : counts.deltaNoMatch}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-[#DCE6E0] bg-[#FAFDFB] text-[11px] font-semibold text-[#52665E]">
                  <th className="py-2.5 px-5">{isEn ? 'Program' : '지원 항목'}</th>
                  <th className="py-2.5 px-4">{isEn ? 'Baseline' : '기존 판정'}</th>
                  <th className="py-2.5 px-4">{isEn ? 'Simulated' : '시뮬레이션 판정'}</th>
                  <th className="py-2.5 px-4 text-right">{isEn ? 'Detail' : '상세'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFF4F1] text-xs">
                {simulatedResults.map((simItem, idx) => {
                  const baseItem = baselineResults[idx];
                  const changed = baseItem.eval.decision !== simItem.eval.decision;
                  const loc = getLocalizedProgram(simItem.program, lang);
                  return (
                    <tr
                      key={simItem.program.id}
                      className={changed ? 'bg-[#EBF5F0]/45' : 'hover:bg-[#FAFDFB]'}
                    >
                      <td className="py-3 px-5">
                        <div className="font-semibold text-[#122B25]">{loc.title}</div>
                        <div className="text-[11px] text-[#6A7F76]">
                          {getCategoryMeta(simItem.program.category, lang).name}
                          {changed && (isEn ? ' · Decision changed' : ' · 판정 변경됨')}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <DecisionText decision={baseItem.eval.decision} lang={lang} />
                      </td>
                      <td className="py-3 px-4">
                        <DecisionText decision={simItem.eval.decision} lang={lang} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(simItem.program.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#146A53] hover:text-[#10533F]"
                        >
                          <span>{isEn ? 'Rule Tree' : '룰트리'}</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
