import { useMemo, useState } from 'react';
import {
  CheckSquare,
  Square,
  FileText,
  Calendar,
  History,
  Plus,
  Trash2,
  ArrowRight,
  ExternalLink,
  AlertTriangle,
  FolderKanban,
  Send,
} from 'lucide-react';
import { ProfileRecord, ProgramItem, SAMPLE_PROGRAMS } from '../data/onallCatalog';
import { buildFactsFromProfile, evaluateRuleTree } from '../engine/eligibility';
import {
  DocPrepStatus,
  foldWorkspace,
  formatKoreanDateTime,
  WorkspaceEvent,
  WorkspaceRecord,
} from '../engine/workspaceStore';
import {
  getAgeLabel,
  getAllStages,
  getCategoryMeta,
  getLocalizedDocDisplay,
  getLocalizedProfileLabel,
  getLocalizedProgram,
  getPortalMeta,
  getRegionLabel,
  getStageMeta,
  Lang,
} from '../i18n/locale';
import { DecisionText } from './StatusIndicator';

interface WorkspaceViewProps {
  lang: Lang;
  workspaces: WorkspaceRecord[];
  selectedWorkspaceKey: string | null;
  onSelectWorkspaceKey: (key: string | null) => void;
  profiles: ProfileRecord[];
  onAppendEvent: (programId: string, profileId: string, event: WorkspaceEvent) => void;
  onDeleteWorkspace: (programId: string, profileId: string) => void;
  onOpenProgramDetail: (programId: string) => void;
  onQuickCreateSample: () => void;
  withdrawnSensitive: boolean;
  sourceDriftProgramIds: string[];
}

type InnerTab = 'checklist' | 'documents' | 'schedule' | 'history';

export function WorkspaceView({
  lang,
  workspaces,
  selectedWorkspaceKey,
  onSelectWorkspaceKey,
  profiles,
  onAppendEvent,
  onDeleteWorkspace,
  onOpenProgramDetail,
  onQuickCreateSample,
  withdrawnSensitive,
  sourceDriftProgramIds,
}: WorkspaceViewProps) {
  const isEn = lang === 'en';
  const [innerTab, setInnerTab] = useState<InnerTab>('checklist');
  const [newCheckText, setNewCheckText] = useState('');
  const [newNoteText, setNewNoteText] = useState('');

  const activeWorkspace = useMemo(() => {
    if (workspaces.length === 0) return null;
    if (selectedWorkspaceKey) {
      const found = workspaces.find((w) => `${w.programId}:${w.profileId}` === selectedWorkspaceKey);
      if (found) return found;
    }
    return workspaces[0];
  }, [workspaces, selectedWorkspaceKey]);

  const activeProgram: ProgramItem | null = useMemo(() => {
    if (!activeWorkspace) return null;
    return SAMPLE_PROGRAMS.find((p) => p.id === activeWorkspace.programId) ?? null;
  }, [activeWorkspace]);

  const activeProfile: ProfileRecord | null = useMemo(() => {
    if (!activeWorkspace) return null;
    return profiles.find((p) => p.id === activeWorkspace.profileId) ?? profiles[0] ?? null;
  }, [activeWorkspace, profiles]);

  const folded = useMemo(
    () => (activeWorkspace ? foldWorkspace(activeWorkspace) : null),
    [activeWorkspace]
  );

  const liveEval = useMemo(() => {
    if (!activeProgram || !activeProfile) return null;
    const resolved = buildFactsFromProfile(
      activeProfile,
      undefined,
      undefined,
      withdrawnSensitive,
      lang
    );
    return evaluateRuleTree(activeProgram, resolved, activeProfile.id, lang);
  }, [activeProgram, activeProfile, withdrawnSensitive, lang]);

  const canAdvanceStage = useMemo(() => {
    if (!folded || !liveEval) return false;
    if (folded.stage >= 3) return false;
    if (folded.stage === 2) return true;
    return folded.allChecked && liveEval.decision === 'MATCH';
  }, [folded, liveEval]);

  const dDayText = useMemo(() => {
    if (!folded?.deadline) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(`${folded.deadline}T00:00:00`);
    const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff === 0) return 'D-Day';
    return diff > 0
      ? `D-${diff}`
      : isEn
      ? `D+${Math.abs(diff)} (Past due)`
      : `D+${Math.abs(diff)} (마감 경과)`;
  }, [folded?.deadline, isEn]);

  if (workspaces.length === 0 || !activeWorkspace || !activeProgram || !folded) {
    return (
      <section className="bg-white border border-[#DCE6E0] rounded-lg p-12 text-center max-w-2xl mx-auto">
        <div className="w-12 h-12 rounded-lg bg-[#EBF5F0] text-[#146A53] flex items-center justify-center mx-auto mb-4">
          <FolderKanban className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-bold text-[#122B25]">
          {isEn ? 'No saved application workspaces yet.' : '저장된 신청 스페이스가 아직 없습니다.'}
        </h1>
        <p className="mt-2 text-sm text-[#52665E] leading-relaxed">
          {isEn ? (
            <>
              Open any program where the rule tree evaluates to{' '}
              <strong className="text-[#15803D]">MATCH</strong> and all 6 publication gates PASS,
              then press <strong>Start preparing</strong> to create a local workspace.
            </>
          ) : (
            <>
              지원 상세 화면에서 룰트리 판정이 <strong className="text-[#15803D]">MATCH</strong>이고
              6종 공개 게이트가 모두 PASS인 공고의 <strong>지원 준비하기</strong>를 누르면 신청
              스페이스가 생성됩니다.
            </>
          )}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onQuickCreateSample}
            className="px-4 py-2.5 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold transition-colors"
          >
            {isEn
              ? 'Create sample: Youth Public Rental · Virtual Personal Profile'
              : '예시 생성: 청년 공공임대주택 · 가상 개인 프로필'}
          </button>
          <button
            type="button"
            onClick={() => onOpenProgramDetail('youth-rental')}
            className="px-4 py-2.5 rounded-md border border-[#DCE6E0] bg-white hover:border-[#146A53] text-xs font-semibold text-[#122B25] transition-colors"
          >
            {isEn
              ? 'Inspect Youth Public Rental rule tree first'
              : '청년 공공임대주택 룰트리 먼저 보기'}
          </button>
        </div>
      </section>
    );
  }

  const portal = getPortalMeta(activeProgram.category, lang);
  const locProgram = getLocalizedProgram(activeProgram, lang);
  const stages = getAllStages(lang);
  const currentStageMeta = getStageMeta(folded.stage, lang);
  const hasDrift = sourceDriftProgramIds.includes(activeProgram.id);

  const handleToggleCheck = (itemId: number) => {
    const isChecked = folded.checkedIds.has(itemId);
    onAppendEvent(activeWorkspace.programId, activeWorkspace.profileId, {
      type: isChecked ? 'unchecked' : 'checked',
      at: new Date().toISOString(),
      item: itemId,
    });
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCheckText.trim();
    if (!trimmed) return;
    const nextId = folded.checklist.reduce((m, c) => Math.max(m, c.id), -1) + 1;
    onAppendEvent(activeWorkspace.programId, activeWorkspace.profileId, {
      type: 'checklist_added',
      at: new Date().toISOString(),
      item: {
        id: nextId,
        text: trimmed,
        kind: 'manual',
        facts: [],
        provenance: 'USER_ADDED',
      },
    });
    setNewCheckText('');
  };

  const handleAdvanceStage = () => {
    if (!canAdvanceStage) return;
    onAppendEvent(activeWorkspace.programId, activeWorkspace.profileId, {
      type: 'stage',
      at: new Date().toISOString(),
      stage: folded.stage + 1,
    });
  };

  const handleDocStatus = (docId: string, status: DocPrepStatus) => {
    onAppendEvent(activeWorkspace.programId, activeWorkspace.profileId, {
      type: 'doc_status',
      at: new Date().toISOString(),
      docId,
      status,
    });
  };

  const handleDeadlineChange = (deadline: string) => {
    onAppendEvent(activeWorkspace.programId, activeWorkspace.profileId, {
      type: 'deadline_set',
      at: new Date().toISOString(),
      deadline,
    });
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newNoteText.trim();
    if (!trimmed) return;
    onAppendEvent(activeWorkspace.programId, activeWorkspace.profileId, {
      type: 'note_added',
      at: new Date().toISOString(),
      text: trimmed,
    });
    setNewNoteText('');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left List */}
      <aside className="xl:col-span-4 bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DCE6E0] flex items-center justify-between">
          <h1 className="text-sm font-bold text-[#122B25]">
            {isEn ? 'Application Workspaces ' : '내 신청 스페이스 '}
            <span className="font-mono text-[#146A53] tabular-nums">{workspaces.length}</span>
          </h1>
          <span className="text-[11px] text-[#6A7F76]">
            {isEn ? 'Local event log' : '로컬 이벤트 저장'}
          </span>
        </div>

        <div className="divide-y divide-[#EFF4F1]">
          {workspaces.map((ws) => {
            const key = `${ws.programId}:${ws.profileId}`;
            const prog = SAMPLE_PROGRAMS.find((p) => p.id === ws.programId);
            const prof = profiles.find((p) => p.id === ws.profileId);
            const state = foldWorkspace(ws);
            const stageLabel = getStageMeta(state.stage, lang).label;
            const isSelected = key === `${activeWorkspace.programId}:${activeWorkspace.profileId}`;
            const drift = sourceDriftProgramIds.includes(ws.programId);

            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectWorkspaceKey(key)}
                className={`w-full text-left p-4 transition-colors ${
                  isSelected ? 'bg-[#EBF5F0]/70' : 'hover:bg-[#FAFDFB]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#6A7F76]">
                  <span>{prog ? getCategoryMeta(prog.category, lang).name : ws.programId}</span>
                  <span className="font-semibold text-[#10533F]">{stageLabel}</span>
                </div>
                <div className="mt-1 text-sm font-bold text-[#122B25] truncate">
                  {prog ? getLocalizedProgram(prog, lang).title : ws.programId}
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-[#52665E]">
                  <span className="truncate">
                    {prof ? getLocalizedProfileLabel(prof, lang) : ws.profileId}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] shrink-0">
                    {isEn ? `Checklist ${state.completionPercent}%` : `체크 ${state.completionPercent}%`}
                  </span>
                </div>
                {drift && (
                  <div className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-[#B45309]">
                    <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{isEn ? 'Source drift detected' : '공고 변경 감지됨'}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Main Workspace Canvas */}
      <div className="xl:col-span-8 space-y-5">
        <section className="bg-white border border-[#DCE6E0] rounded-lg p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#52665E]">
                <span className="font-semibold text-[#146A53]">
                  {getCategoryMeta(activeProgram.category, lang).name}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {activeProfile ? getLocalizedProfileLabel(activeProfile, lang) : ''} (
                  {activeProfile ? getRegionLabel(activeProfile.region, lang) : ''} ·{' '}
                  {activeProfile ? getAgeLabel(activeProfile.age, lang) : ''})
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px]">{activeWorkspace.id.slice(0, 13)}</span>
              </div>
              <h2 className="mt-1.5 text-xl font-bold text-[#122B25]">{locProgram.title}</h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenProgramDetail(activeProgram.id)}
                className="px-3 py-1.5 rounded-md border border-[#DCE6E0] text-xs font-semibold text-[#122B25] hover:border-[#146A53] whitespace-nowrap"
              >
                {isEn ? 'Rule Tree' : '룰트리 보기'}
              </button>
              <a
                href={portal.url}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-md border border-[#DCE6E0] text-xs font-semibold text-[#146A53] hover:bg-[#EBF5F0] inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{portal.name}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => onDeleteWorkspace(activeWorkspace.programId, activeWorkspace.profileId)}
                aria-label={isEn ? 'Delete this application workspace' : '이 신청 스페이스 삭제'}
                className="p-1.5 rounded-md border border-[#DCE6E0] text-[#6A7F76] hover:text-[#B91C1C] hover:border-[#FECACA]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {(hasDrift || (liveEval && liveEval.decision !== 'MATCH')) && (
            <div className="mt-4 p-3.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                {hasDrift && (
                  <p className="font-semibold">
                    {isEn
                      ? 'Catalog source snapshot drift detected. Verify updated requirements before advancing.'
                      : '공고 스냅샷 변경이 감지되었습니다. 변경된 조건을 확인한 뒤 다음 단계로 진행하세요.'}
                  </p>
                )}
                {liveEval && liveEval.decision !== 'MATCH' && (
                  <p>
                    {isEn
                      ? `Live re-evaluation against the active profile changed to ${liveEval.koreanLabel} (${liveEval.decision}); stage advancement is paused.`
                      : `현재 프로필 기준 실시간 재평가 결과가 ${liveEval.koreanLabel}(${liveEval.decision})으로 바뀌어 단계 승격이 제한됩니다.`}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 4-Stage Stepper */}
          <div className="mt-5 pt-5 border-t border-[#EFF4F1]">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {stages.map((st) => {
                const isDone = st.index < folded.stage;
                const isCurrent = st.index === folded.stage;
                return (
                  <div
                    key={st.id}
                    className={`p-3 rounded-md border text-xs ${
                      isCurrent
                        ? 'border-[#146A53] bg-[#EBF5F0]/70 text-[#10533F]'
                        : isDone
                        ? 'border-[#DCE6E0] bg-[#FAFDFB] text-[#122B25]'
                        : 'border-[#EFF4F1] bg-white text-[#7D9188]'
                    }`}
                  >
                    <div className="font-mono text-[10px] tabular-nums">STEP 0{st.index + 1}</div>
                    <div className="mt-0.5 font-bold">{st.label}</div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#52665E]">
                {liveEval && (
                  <span className="inline-flex items-center gap-1.5">
                    <span>{isEn ? 'Live decision:' : '실시간 판정:'}</span>
                    <DecisionText decision={liveEval.decision} lang={lang} />
                  </span>
                )}
                <span className="tabular-nums">
                  {isEn ? 'Checklist:' : '체크리스트:'}{' '}
                  <strong className="text-[#122B25]">
                    {folded.checkedIds.size}/{folded.checklist.length}
                  </strong>
                </span>
                <span className="tabular-nums">
                  {isEn ? 'Documents:' : '서류 준비:'}{' '}
                  <strong className="text-[#122B25]">
                    {folded.docsReadyCount}/{activeWorkspace.documents.length}
                  </strong>
                </span>
                {dDayText && (
                  <span className="font-mono font-semibold text-[#146A53] tabular-nums">
                    {isEn ? 'Target:' : '목표일:'} {folded.deadline} ({dDayText})
                  </span>
                )}
              </div>

              {currentStageMeta.nextAction && (
                <button
                  type="button"
                  disabled={!canAdvanceStage}
                  onClick={handleAdvanceStage}
                  className={`px-4 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    canAdvanceStage
                      ? 'bg-[#146A53] hover:bg-[#10533F] text-white'
                      : 'bg-[#EFF4F1] text-[#6A7F76] cursor-not-allowed'
                  }`}
                >
                  <span>{currentStageMeta.nextAction}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            {folded.stage < 2 && !folded.allChecked && (
              <p className="mt-2 text-[11px] text-[#6A7F76]">
                {isEn
                  ? 'Complete all checklist items while MATCH holds to unlock the next stage. Official submission takes place on the agency portal.'
                  : '모든 체크리스트 항목을 완료하고 MATCH 상태가 유지되면 다음 단계로 이동할 수 있습니다. 실제 접수는 공식 포털에서 진행한 뒤 직접 표시합니다.'}
              </p>
            )}
          </div>
        </section>

        {/* Inner Tabs */}
        <section className="bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div
            className="px-4 pt-3 border-b border-[#DCE6E0] flex items-center gap-6 overflow-x-auto"
            role="tablist"
          >
            {(
              [
                {
                  id: 'checklist',
                  label: isEn
                    ? `Checklist (${folded.checkedIds.size}/${folded.checklist.length})`
                    : `체크리스트 (${folded.checkedIds.size}/${folded.checklist.length})`,
                  icon: CheckSquare,
                },
                {
                  id: 'documents',
                  label: isEn
                    ? `Document Vault (${folded.docsReadyCount}/${activeWorkspace.documents.length})`
                    : `제출 서류함 (${folded.docsReadyCount}/${activeWorkspace.documents.length})`,
                  icon: FileText,
                },
                {
                  id: 'schedule',
                  label: isEn ? 'Schedule & Notes' : '마감 · 준비 일정',
                  icon: Calendar,
                },
                {
                  id: 'history',
                  label: isEn
                    ? `Event Log (${activeWorkspace.events.length})`
                    : `이벤트 이력 (${activeWorkspace.events.length})`,
                  icon: History,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = innerTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setInnerTab(tab.id)}
                  className={`pb-3 inline-flex items-center gap-1.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#146A53] text-[#10533F]'
                      : 'border-transparent text-[#52665E] hover:text-[#122B25]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-6">
            {innerTab === 'checklist' && (
              <div className="space-y-4">
                <div className="divide-y divide-[#EFF4F1]">
                  {folded.checklist.map((item) => {
                    const checked = folded.checkedIds.has(item.id);
                    const displayText =
                      item.provenance === 'AI_SUGGESTED'
                        ? locProgram.checks[item.id] ?? item.text
                        : item.text;
                    return (
                      <div key={item.id} className="py-3 first:pt-0 flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleCheck(item.id)}
                          aria-pressed={checked}
                          className="mt-0.5 text-[#146A53] shrink-0"
                        >
                          {checked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-[#8DA299]" />
                          )}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div
                            className={`text-sm font-medium ${
                              checked ? 'line-through text-[#7D9188]' : 'text-[#122B25]'
                            }`}
                          >
                            {displayText}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#6A7F76]">
                            <span>
                              {item.kind === 'rule'
                                ? isEn
                                  ? 'Compared via sample rule'
                                  : '예시 기준 비교'
                                : item.kind === 'mixed'
                                ? isEn
                                  ? 'Rule + manual check'
                                  : '규칙+직접 확인'
                                : isEn
                                ? 'Manual verification'
                                : '직접 확인'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{item.provenance}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleAddChecklist} className="pt-4 border-t border-[#EFF4F1] flex gap-2">
                  <input
                    type="text"
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    placeholder={
                      isEn
                        ? 'Add a custom preparation item (e.g., Book district office visit)'
                        : '직접 확인할 준비 항목 추가 (예: 주민센터 방문 예약)'
                    }
                    className="flex-1 px-3 py-2 text-xs bg-[#FAFDFB] border border-[#DCE6E0] rounded-md text-[#122B25]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-md border border-[#146A53] text-[#146A53] hover:bg-[#EBF5F0] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isEn ? 'Add item' : '항목 추가'}</span>
                  </button>
                </form>
              </div>
            )}

            {innerTab === 'documents' && (
              <div className="space-y-4">
                <p className="text-xs text-[#52665E]">
                  {isEn
                    ? 'Expected supporting documents mapped to this program’s checks. Preparation states stay in local browser storage.'
                    : '공고의 확인 항목과 연결된 예상 제출 서류 목록입니다. 발급 상태는 로컬 브라우저에만 기록됩니다.'}
                </p>
                <div className="divide-y divide-[#EFF4F1] border-t border-[#EFF4F1]">
                  {activeWorkspace.documents.map((doc) => {
                    const status = folded.docStatuses[doc.id] ?? 'pending';
                    const localizedDoc = getLocalizedDocDisplay(
                      activeProgram,
                      doc.linkedCheckIndex,
                      doc.title,
                      doc.issuer,
                      doc.note,
                      lang
                    );
                    return (
                      <div
                        key={doc.id}
                        className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#122B25]">
                            {localizedDoc.title}{' '}
                            <span className="text-xs font-normal text-[#6A7F76]">
                              (
                              {doc.required
                                ? isEn
                                  ? 'Recommended'
                                  : '필수 권장'
                                : isEn
                                ? 'If applicable'
                                : '해당 시'}
                              )
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-[#52665E]">
                            {isEn ? 'Issuer' : '발급처'}: {localizedDoc.issuer} ·{' '}
                            {isEn ? 'Linked check' : '근거 항목'}: {localizedDoc.note}
                          </div>
                        </div>
                        <div className="inline-flex items-center p-0.5 bg-[#EFF4F1] rounded-md shrink-0 self-start sm:self-center">
                          {(
                            [
                              { id: 'pending', label: isEn ? 'Pending' : '미준비' },
                              { id: 'issued', label: isEn ? 'Issued' : '발급 완료' },
                              { id: 'verified', label: isEn ? 'Verified' : '검토 완료' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => handleDocStatus(doc.id, opt.id)}
                              className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                status === opt.id
                                  ? 'bg-white text-[#10533F] shadow-xs'
                                  : 'text-[#52665E] hover:text-[#122B25]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {innerTab === 'schedule' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label
                      htmlFor="ws-deadline"
                      className="block text-xs font-semibold text-[#122B25] mb-1.5"
                    >
                      {isEn ? 'Target application deadline' : '목표 접수 마감일 설정'}
                    </label>
                    <input
                      id="ws-deadline"
                      type="date"
                      value={folded.deadline ?? ''}
                      onChange={(e) => handleDeadlineChange(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FAFDFB] border border-[#C3D5CB] rounded-md text-[#122B25] font-mono"
                    />
                    <p className="mt-1.5 text-[11px] text-[#6A7F76]">
                      {isEn
                        ? `Record the official deadline from ${portal.name} to track your D-Day countdown.`
                        : `공식 포털(${portal.name}) 공고의 접수 마감일을 기록해 두면 남은 기간을 추적할 수 있습니다.`}
                    </p>
                  </div>

                  <div className="bg-[#FAFDFB] border border-[#EFF4F1] rounded-md p-4">
                    <div className="text-xs font-semibold text-[#122B25]">
                      {isEn ? 'Timeline summary' : '진행 현황 요약'}
                    </div>
                    <dl className="mt-2.5 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-[#6A7F76]">{isEn ? 'Created' : '생성 시각'}</dt>
                        <dd className="font-mono tabular-nums text-[#122B25]">
                          {formatKoreanDateTime(folded.createdAt, lang)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#6A7F76]">{isEn ? 'Last updated' : '최근 변경'}</dt>
                        <dd className="font-mono tabular-nums text-[#122B25]">
                          {formatKoreanDateTime(folded.updatedAt, lang)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-[#6A7F76]">{isEn ? 'Countdown' : '남은 기간'}</dt>
                        <dd className="font-mono font-semibold text-[#146A53] tabular-nums">
                          {dDayText ?? (isEn ? 'Not set' : '미설정')}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#EFF4F1]">
                  <h3 className="text-xs font-bold text-[#122B25] mb-3">
                    {isEn ? 'Preparation notes' : '신청 준비 메모'}
                  </h3>
                  <form onSubmit={handleAddNote} className="flex gap-2 mb-4">
                    <input
                      type="text"
                      value={newNoteText}
                      onChange={(e) => setNewNoteText(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Log agency call notes, document caveats, or submission details'
                          : '기관 통화 내용, 제출 서류 특이사항 등을 기록하세요'
                      }
                      className="flex-1 px-3 py-2 text-xs bg-[#FAFDFB] border border-[#DCE6E0] rounded-md text-[#122B25]"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isEn ? 'Save note' : '메모 기록'}</span>
                    </button>
                  </form>

                  {folded.notes.length === 0 ? (
                    <p className="text-xs text-[#6A7F76]">
                      {isEn ? 'No notes recorded yet.' : '아직 기록된 메모가 없습니다.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EFF4F1]">
                      {[...folded.notes].reverse().map((note, idx) => (
                        <div key={idx} className="py-2.5 flex items-baseline justify-between gap-4 text-xs">
                          <span className="text-[#122B25]">{note.text}</span>
                          <span className="font-mono text-[11px] text-[#7D9188] shrink-0 tabular-nums">
                            {formatKoreanDateTime(note.at, lang)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {innerTab === 'history' && (
              <div className="space-y-3">
                <p className="text-xs text-[#52665E]">
                  {isEn ? (
                    <>
                      Following ON:ALL’s{' '}
                      <code className="font-mono text-[#10533F]">workspace_lifecycle</code>{' '}
                      contract, every mutation is appended as an immutable event and folded into current state.
                    </>
                  ) : (
                    <>
                      ON:ALL <code className="font-mono text-[#10533F]">workspace_lifecycle</code>{' '}
                      규격에 따라 모든 상태 변경은 불변 이벤트로 누적(fold)됩니다.
                    </>
                  )}
                </p>
                <div className="divide-y divide-[#EFF4F1] border-t border-[#EFF4F1]">
                  {[...activeWorkspace.events].reverse().map((ev, idx) => (
                    <div key={idx} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono font-semibold text-[#146A53]">{ev.type}</span>
                        <span className="text-[#52665E]">
                          {describeEvent(ev, folded.checklist, locProgram.checks, lang)}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#7D9188] tabular-nums">
                        {formatKoreanDateTime(ev.at, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function describeEvent(
  ev: WorkspaceEvent,
  checklist: { id: number; text: string; provenance: 'AI_SUGGESTED' | 'USER_ADDED' }[],
  localizedChecks: string[],
  lang: Lang
): string {
  const isEn = lang === 'en';
  switch (ev.type) {
    case 'created':
      return isEn
        ? `Created after passing 6 publication gates (snapshot ${ev.snapshotHash.slice(0, 10)})`
        : `6종 공개 게이트 통과 후 생성 (snapshot ${ev.snapshotHash.slice(0, 10)})`;
    case 'checked': {
      const target = checklist.find((c) => c.id === ev.item);
      const text =
        target?.provenance === 'AI_SUGGESTED'
          ? localizedChecks[target.id] ?? target.text
          : target?.text ?? `#${ev.item}`;
      return isEn ? `Checked: ${text}` : `체크 완료: ${text}`;
    }
    case 'unchecked': {
      const target = checklist.find((c) => c.id === ev.item);
      const text =
        target?.provenance === 'AI_SUGGESTED'
          ? localizedChecks[target.id] ?? target.text
          : target?.text ?? `#${ev.item}`;
      return isEn ? `Unchecked: ${text}` : `체크 해제: ${text}`;
    }
    case 'stage':
      return isEn
        ? `Stage transitioned → ${getStageMeta(ev.stage, lang).label}`
        : `진행 단계 전환 → ${getStageMeta(ev.stage, lang).label}`;
    case 'checklist_added':
      return isEn ? `Custom item added: ${ev.item.text}` : `사용자 항목 추가: ${ev.item.text}`;
    case 'doc_status':
      return isEn
        ? `Document status updated (${ev.docId} → ${ev.status})`
        : `서류 상태 변경 (${ev.docId} → ${ev.status})`;
    case 'deadline_set':
      return isEn
        ? `Target deadline set: ${ev.deadline || 'cleared'}`
        : `목표 마감일 설정: ${ev.deadline || '해제'}`;
    case 'note_added':
      return isEn ? `Note recorded: ${ev.text}` : `메모 기록: ${ev.text}`;
  }
}
