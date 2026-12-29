import { useCallback, useEffect, useMemo, useState } from 'react';
import { Menu, Cpu, Info, X, ChevronRight, UserCheck, Building2 } from 'lucide-react';
import {
  DEFAULT_PROFILES,
  ProfileRecord,
  ProgramItem,
  SAMPLE_PROGRAMS,
} from './data/onallCatalog';
import {
  buildFactsFromProfile,
  createProfileFromIntake,
  deterministicFingerprint,
  evaluatePublicationGates,
  evaluateRuleTree,
  getIntakeProfileDiffs,
  GuidedIntakeSession,
} from './engine/eligibility';
import {
  buildErasedPrivacyState,
  createWorkspaceRecord,
  deleteWorkspaceRecord,
  loadAllWorkspaces,
  loadPrivacyState,
  loadProfiles,
  PrivacyConsents,
  PrivacyState,
  PROFILES_STORAGE_KEY,
  savePrivacyState,
  saveProfiles,
  saveWorkspaceRecord,
  WORKSPACE_PREFIX,
  WorkspaceEvent,
  WorkspaceRecord,
} from './engine/workspaceStore';
import { BrowserSessionState } from './engine/mcpRuntime';
import {
  getAgeLabel,
  getLocalizedProfileLabel,
  getLocalizedProgram,
  getRegionLabel,
  Lang,
  loadSavedLang,
  saveLang,
} from './i18n/locale';
import { NavSection, Sidebar } from './components/Sidebar';
import { ExploreView } from './components/ExploreView';
import { ProgramDetailView } from './components/ProgramDetailView';
import { WorkspaceView } from './components/WorkspaceView';
import { ProfileSimulatorView } from './components/ProfileSimulatorView';
import { CompareView } from './components/CompareView';
import { AiMcpHubView } from './components/AiMcpHubView';
import { TrustPrivacyView } from './components/TrustPrivacyView';

const SECTION_LABELS: Record<Lang, Record<NavSection, string>> = {
  ko: {
    explore: '탐색 · 상황 진단',
    detail: '자격 룰트리 상세',
    workspace: '내 신청 스페이스',
    profiles: '프로필 · 시뮬레이터',
    compare: '지원 비교 · 중복 점검',
    'ai-mcp': '개인 AI · MCP/API 연결',
    trust: '출처 · 개인정보 관리',
  },
  en: {
    explore: 'Explore & Intake',
    detail: 'Rule Tree Detail',
    workspace: 'Application Workspaces',
    profiles: 'Profiles & Simulator',
    compare: 'Compare & Overlaps',
    'ai-mcp': 'Personal AI · MCP/API',
    trust: 'Provenance & Privacy',
  },
};

export default function App() {
  const [lang, setLang] = useState<Lang>(() => loadSavedLang());
  const isEn = lang === 'en';

  const [section, setSection] = useState<NavSection>('explore');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  // Sync <html lang>, <title>, and localStorage when language changes
  useEffect(() => {
    saveLang(lang);
    document.documentElement.lang = lang;
    document.title =
      lang === 'en'
        ? 'ON:ALL — Precision Support Explorer & Personal AI Workspace'
        : 'ON:ALL — 생활 지원 탐색 및 개인 AI 연동 워크스페이스';
  }, [lang]);

  // Profiles
  const [profiles, setProfiles] = useState<ProfileRecord[]>(() => loadProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>(
    () => loadProfiles()[0]?.id ?? 'personal-seoul'
  );

  // Guided intake (ephemeral in-memory session, matching ON:ALL spec)
  const [intakeSession, setIntakeSession] = useState<GuidedIntakeSession | null>(null);

  // Detail & Compare
  const [selectedProgramId, setSelectedProgramId] = useState<string>('youth-rental');
  const [aiHubInitialProgramId, setAiHubInitialProgramId] = useState<string>('youth-rental');
  const [compareIds, setCompareIds] = useState<string[]>([
    'youth-rental',
    'rent-cost',
    'housing-guide',
  ]);

  // Event-sourced workspaces in localStorage
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>(() => loadAllWorkspaces());
  const [selectedWorkspaceKey, setSelectedWorkspaceKey] = useState<string | null>(null);

  // Browser isolated session (wp06-connected)
  const [browserSession, setBrowserSession] = useState<BrowserSessionState>({
    status: 'paired',
    accessCode: 'ONALL-LOCAL-8000',
    pairedAt: new Date().toISOString(),
    mcpTokenPrefix: 'mcp_ro_a9f2',
  });

  // Privacy & Source Change Governance
  const [privacy, setPrivacy] = useState<PrivacyState>(() => loadPrivacyState());
  const [sourceDriftProgramIds, setSourceDriftProgramIds] = useState<string[]>([]);

  // Transient feedback toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3200);
  }, []);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) ?? profiles[0] ?? DEFAULT_PROFILES[0],
    [profiles, activeProfileId]
  );

  const selectedProgram = useMemo(
    () => SAMPLE_PROGRAMS.find((p) => p.id === selectedProgramId) ?? SAMPLE_PROGRAMS[0],
    [selectedProgramId]
  );

  const workspaceProgramIds = useMemo(
    () => new Set(workspaces.map((w) => w.programId)),
    [workspaces]
  );

  const handleOpenDetail = (programId: string) => {
    setSelectedProgramId(programId);
    setSection('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleCompare = (programId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(programId)) {
        return prev.filter((id) => id !== programId);
      }
      if (prev.length >= 4) {
        showToast(
          isEn
            ? 'You can compare up to 4 programs at once.'
            : '비교함에는 최대 4개까지 담을 수 있습니다.'
        );
        return prev;
      }
      return [...prev, programId];
    });
  };

  const handleCreateProfileFromIntake = () => {
    if (!intakeSession) return;
    const newProfile = createProfileFromIntake(activeProfile, intakeSession, profiles.length, lang);
    setProfiles((prev) => {
      const next = [...prev, newProfile];
      saveProfiles(next);
      return next;
    });
    setActiveProfileId(newProfile.id);
    showToast(
      isEn
        ? `Created "${newProfile.label}" from your intake answers and re-evaluated eligibility.`
        : `"${newProfile.label}" 프로필을 생성해 해당 기준으로 재판정했습니다.`
    );
  };

  const handleCreateOrOpenWorkspace = (program: ProgramItem, profile: ProfileRecord) => {
    const diffs = getIntakeProfileDiffs(profile, intakeSession);
    if (diffs.length > 0) {
      showToast(
        isEn
          ? 'Intake answers differ from this profile. Click "Create new profile from these answers" first.'
          : '상황 답변이 현재 프로필과 다릅니다. 먼저 "이 답변으로 새 프로필 만들기"를 실행하세요.'
      );
      return;
    }

    const key = `${program.id}:${profile.id}`;
    const existing = workspaces.find((w) => `${w.programId}:${w.profileId}` === key);
    if (existing) {
      setSelectedWorkspaceKey(key);
      setSection('workspace');
      return;
    }

    if (!privacy.consents.localWorkspaceStorage) {
      showToast(
        isEn
          ? 'Enable "Local application workspace persistence" in Privacy Controls first.'
          : '개인정보 관리에서 "신청 스페이스 로컬 저장" 동의를 켜야 생성할 수 있습니다.'
      );
      return;
    }

    const resolved = buildFactsFromProfile(
      profile,
      undefined,
      intakeSession ? intakeSession.facts : undefined,
      privacy.withdrawnSensitive,
      lang,
      intakeSession ? intakeSession.skipped : undefined,
      intakeSession ? intakeSession.required : undefined
    );
    const evaluation = evaluateRuleTree(program, resolved, profile.id, lang);
    const gate = evaluatePublicationGates(program, profile, evaluation, resolved, {
      sourceDriftProgramIds,
      withdrawnSensitive: privacy.withdrawnSensitive,
      lang,
    });

    if (!gate.allowed) {
      showToast(
        isEn
          ? `HTTP 409 publication_blocked — passed only ${gate.passedCount}/6 publication gates.`
          : `HTTP 409 publication_blocked — 6종 공개 게이트(${gate.passedCount}/6)를 통과하지 못했습니다.`
      );
      return;
    }

    const created = createWorkspaceRecord(
      program,
      profile,
      evaluation.basis.contextId,
      evaluation.basis.snapshotHash,
      {
        region: resolved.region.value ?? '',
        age: resolved.age.value ?? '',
      }
    );
    saveWorkspaceRecord(created);
    setWorkspaces((prev) => [created, ...prev]);
    setSelectedWorkspaceKey(key);
    setSection('workspace');
    const progTitle = getLocalizedProgram(program, lang).title;
    showToast(
      isEn
        ? `Created application workspace for "${progTitle}".`
        : `"${progTitle}" 신청 스페이스가 생성되었습니다.`
    );
  };

  const handleQuickCreateSampleWorkspace = () => {
    const rental = SAMPLE_PROGRAMS.find((p) => p.id === 'youth-rental')!;
    const personal = profiles.find((p) => p.id === 'personal-seoul') ?? DEFAULT_PROFILES[0];
    setActiveProfileId(personal.id);
    handleCreateOrOpenWorkspace(rental, personal);
  };

  const handleAppendWorkspaceEvent = (
    programId: string,
    profileId: string,
    event: WorkspaceEvent
  ) => {
    setWorkspaces((prev) =>
      prev.map((ws) => {
        if (ws.programId !== programId || ws.profileId !== profileId) return ws;
        const updated: WorkspaceRecord = {
          ...ws,
          events: [...ws.events, event],
        };
        saveWorkspaceRecord(updated);
        return updated;
      })
    );
  };

  const handleDeleteWorkspace = (programId: string, profileId: string) => {
    deleteWorkspaceRecord(programId, profileId);
    setWorkspaces((prev) =>
      prev.filter((w) => !(w.programId === programId && w.profileId === profileId))
    );
    setSelectedWorkspaceKey(null);
    showToast(
      isEn
        ? 'Deleted application workspace from local browser storage.'
        : '신청 스페이스를 로컬 저장소에서 삭제했습니다.'
    );
  };

  const handleSaveProfile = (profile: ProfileRecord) => {
    setProfiles((prev) => {
      const exists = prev.some((p) => p.id === profile.id);
      const next = exists ? prev.map((p) => (p.id === profile.id ? profile : p)) : [...prev, profile];
      saveProfiles(next);
      return next;
    });
  };

  const handleDeleteProfile = (profileId: string) => {
    setProfiles((prev) => {
      const next = prev.filter((p) => p.id !== profileId);
      saveProfiles(next);
      return next;
    });
    if (activeProfileId === profileId) {
      setActiveProfileId(DEFAULT_PROFILES[0].id);
    }
    showToast(isEn ? 'Deleted custom profile.' : '커스텀 프로필을 삭제했습니다.');
  };

  const handleToggleConsent = (key: keyof PrivacyConsents) => {
    setPrivacy((prev) => {
      const next: PrivacyState = {
        ...prev,
        consents: {
          ...prev.consents,
          [key]: !prev.consents[key],
        },
      };
      savePrivacyState(next);
      return next;
    });
  };

  const handleToggleSensitiveWithdrawal = () => {
    setPrivacy((prev) => {
      const next: PrivacyState = {
        ...prev,
        withdrawnSensitive: !prev.withdrawnSensitive,
      };
      savePrivacyState(next);
      showToast(
        next.withdrawnSensitive
          ? isEn
            ? 'Blocked processing of sensitive facts (income/assets & home ownership).'
            : '민감정보(소득·자산, 주택 보유) 처리가 차단되었습니다.'
          : isEn
          ? 'Restored sensitive fact processing.'
          : '민감정보 처리가 복원되었습니다.'
      );
      return next;
    });
  };

  const handleEraseAllLocalData = () => {
    let deletedKeys = 0;
    try {
      const keysToDelete: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith(WORKSPACE_PREFIX) || k === PROFILES_STORAGE_KEY)) {
          keysToDelete.push(k);
        }
      }
      for (const k of keysToDelete) {
        localStorage.removeItem(k);
        deletedKeys++;
      }
    } catch {
      // Ignore
    }

    const verificationHash = deterministicFingerprint([Date.now(), deletedKeys, 'erased']);

    setWorkspaces([]);
    setSelectedWorkspaceKey(null);
    setProfiles(DEFAULT_PROFILES);
    setActiveProfileId(DEFAULT_PROFILES[0].id);
    setIntakeSession(null);

    setPrivacy((prev) => {
      const next = buildErasedPrivacyState(prev, deletedKeys, verificationHash);
      savePrivacyState(next);
      return next;
    });
    showToast(
      isEn
        ? `Erased ${deletedKeys} local record(s) and saved a deletion log.`
        : `로컬 데이터 ${deletedKeys}건을 완전 삭제하고 삭제 기록을 남겼습니다.`
    );
  };

  const handleToggleSourceDrift = (programId: string) => {
    setSourceDriftProgramIds((prev) =>
      prev.includes(programId) ? prev.filter((id) => id !== programId) : [...prev, programId]
    );
  };

  const existingDetailWorkspace = useMemo(() => {
    return (
      workspaces.find(
        (w) => w.programId === selectedProgram.id && w.profileId === activeProfile.id
      ) ?? null
    );
  }, [workspaces, selectedProgram.id, activeProfile.id]);

  return (
    <div className="min-h-screen flex bg-[#F6F8F7] text-[#122B25]">
      <Sidebar
        lang={lang}
        activeSection={section}
        onNavigate={(next) => {
          setSection(next);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        workspaceCount={workspaces.length}
        compareCount={compareIds.length}
        activeProfile={activeProfile}
        driftCount={sourceDriftProgramIds.length}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="h-16 bg-white border-b border-[#DCE6E0] px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label={isEn ? 'Open navigation menu' : '메뉴 열기'}
              className="lg:hidden p-2 -ml-2 text-[#52665E] hover:text-[#122B25] rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0">
              <span className="text-[#6A7F76] hidden sm:inline whitespace-nowrap">ON:ALL</span>
              <ChevronRight
                className="w-3.5 h-3.5 text-[#9EB9AC] hidden sm:inline shrink-0"
                aria-hidden="true"
              />
              <span className="font-bold text-[#122B25] truncate">
                {section === 'detail'
                  ? `${SECTION_LABELS[lang].detail} · ${getLocalizedProgram(selectedProgram, lang).title}`
                  : SECTION_LABELS[lang][section]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Compact Profile Switcher */}
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#DCE6E0] bg-[#FAFDFB]">
              {activeProfile.kind === 'business' ? (
                <Building2 className="w-3.5 h-3.5 text-[#146A53] shrink-0" aria-hidden="true" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 text-[#146A53] shrink-0" aria-hidden="true" />
              )}
              <select
                value={activeProfile.id}
                onChange={(e) => setActiveProfileId(e.target.value)}
                aria-label={isEn ? 'Switch evaluation profile' : '평가 기준 프로필 전환'}
                className="text-xs font-semibold text-[#122B25] bg-transparent border-0 focus:outline-none pr-1 max-w-[195px] truncate"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {getLocalizedProfileLabel(p, lang)} · {getRegionLabel(p.region, lang)} ·{' '}
                    {getAgeLabel(p.age, lang)}
                  </option>
                ))}
              </select>
            </div>

            {/* KO | EN Language Toggle (Persisted in localStorage) */}
            <div
              className="inline-flex items-center p-0.5 bg-[#EFF4F1] border border-[#DCE6E0] rounded-md shrink-0"
              role="group"
              aria-label={isEn ? 'Language switcher' : '언어 전환'}
            >
              <button
                type="button"
                onClick={() => setLang('ko')}
                aria-pressed={lang === 'ko'}
                className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'ko'
                    ? 'bg-white text-[#10533F] shadow-xs'
                    : 'text-[#52665E] hover:text-[#122B25]'
                }`}
              >
                KO
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  lang === 'en'
                    ? 'bg-white text-[#10533F] shadow-xs'
                    : 'text-[#52665E] hover:text-[#122B25]'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="p-2 rounded-md text-[#52665E] hover:text-[#122B25] hover:bg-[#EFF4F1] transition-colors shrink-0"
              aria-label={isEn ? 'Sample usage guide' : '샘플 이용 안내'}
              title={isEn ? 'Sample usage guide' : '샘플 이용 안내'}
            >
              <Info className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSection('ai-mcp')}
              className="px-3.5 py-2 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? 'MCP · API Hub' : 'MCP · API 연결'}</span>
              <span className="sm:hidden">MCP</span>
            </button>
          </div>
        </header>

        {/* Main Viewport Canvas */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {section === 'explore' && (
            <ExploreView
              lang={lang}
              activeProfile={activeProfile}
              intakeSession={intakeSession}
              onUpdateIntake={setIntakeSession}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onOpenDetail={handleOpenDetail}
              onOpenAiHub={() => setSection('ai-mcp')}
              workspaceProgramIds={workspaceProgramIds}
              withdrawnSensitive={privacy.withdrawnSensitive}
              sourceDriftProgramIds={sourceDriftProgramIds}
            />
          )}

          {section === 'detail' && (
            <ProgramDetailView
              lang={lang}
              program={selectedProgram}
              profiles={profiles}
              activeProfile={activeProfile}
              onSelectProfile={setActiveProfileId}
              intakeSession={intakeSession}
              onCreateProfileFromIntake={handleCreateProfileFromIntake}
              existingWorkspace={existingDetailWorkspace}
              onCreateOrOpenWorkspace={handleCreateOrOpenWorkspace}
              inCompare={compareIds.includes(selectedProgram.id)}
              onToggleCompare={handleToggleCompare}
              onBack={() => setSection('explore')}
              onOpenAiHubForProgram={(id) => {
                setAiHubInitialProgramId(id);
                setSection('ai-mcp');
              }}
              withdrawnSensitive={privacy.withdrawnSensitive}
              sourceDriftProgramIds={sourceDriftProgramIds}
            />
          )}

          {section === 'workspace' && (
            <WorkspaceView
              lang={lang}
              workspaces={workspaces}
              selectedWorkspaceKey={selectedWorkspaceKey}
              onSelectWorkspaceKey={setSelectedWorkspaceKey}
              profiles={profiles}
              onAppendEvent={handleAppendWorkspaceEvent}
              onDeleteWorkspace={handleDeleteWorkspace}
              onOpenProgramDetail={handleOpenDetail}
              onQuickCreateSample={handleQuickCreateSampleWorkspace}
              withdrawnSensitive={privacy.withdrawnSensitive}
              sourceDriftProgramIds={sourceDriftProgramIds}
            />
          )}

          {section === 'profiles' && (
            <ProfileSimulatorView
              lang={lang}
              profiles={profiles}
              activeProfile={activeProfile}
              onSelectProfile={setActiveProfileId}
              onSaveProfile={handleSaveProfile}
              onDeleteProfile={handleDeleteProfile}
              onOpenDetail={handleOpenDetail}
              withdrawnSensitive={privacy.withdrawnSensitive}
            />
          )}

          {section === 'compare' && (
            <CompareView
              lang={lang}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onClearCompare={() => setCompareIds([])}
              onSelectPresetCompare={(ids) => setCompareIds(ids)}
              activeProfile={activeProfile}
              profiles={profiles}
              onSelectProfile={setActiveProfileId}
              onOpenDetail={handleOpenDetail}
              withdrawnSensitive={privacy.withdrawnSensitive}
            />
          )}

          {section === 'ai-mcp' && (
            <AiMcpHubView
              lang={lang}
              activeProfile={activeProfile}
              workspaces={workspaces}
              session={browserSession}
              onUpdateSession={setBrowserSession}
              privacy={privacy}
              initialProgramId={aiHubInitialProgramId}
            />
          )}

          {section === 'trust' && (
            <TrustPrivacyView
              lang={lang}
              privacy={privacy}
              onToggleConsent={handleToggleConsent}
              onToggleSensitiveWithdrawal={handleToggleSensitiveWithdrawal}
              onEraseAllLocalData={handleEraseAllLocalData}
              sourceDriftProgramIds={sourceDriftProgramIds}
              onToggleSourceDrift={handleToggleSourceDrift}
              onClearAllDrift={() => setSourceDriftProgramIds([])}
              workspaces={workspaces}
              onOpenDetail={handleOpenDetail}
            />
          )}
        </main>

        {/* Quiet Minimal Footer */}
        <footer className="border-t border-[#DCE6E0] bg-white px-4 lg:px-8 py-4">
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-[#6A7F76]">
            <span>
              {isEn
                ? 'ON:ALL · Synthetic sample results do not guarantee live eligibility; submit applications directly on official agency portals.'
                : 'ON:ALL · 샘플 결과는 실제 신청 자격을 확정하지 않으며, 기관 접수는 공식 포털에서 진행합니다.'}
            </span>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="font-semibold text-[#146A53] hover:text-[#10533F]"
            >
              {isEn ? 'Sample usage guide' : '샘플 이용 안내'}
            </button>
          </div>
        </footer>
      </div>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-md bg-[#122B25] text-white text-xs font-medium shadow-lg flex items-center gap-3"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label={isEn ? 'Close notification' : '알림 닫기'}
            className="text-[#9EB9AC] hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sample Guide Modal */}
      {guideOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#122B25]/40">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="guide-modal-title"
            className="bg-white border border-[#DCE6E0] rounded-lg max-w-lg w-full p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EFF4F1]">
              <h2 id="guide-modal-title" className="text-base font-bold text-[#122B25]">
                {isEn ? 'ON:ALL Sample Workspace Guide' : 'ON:ALL 샘플 워크스페이스 이용 안내'}
              </h2>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label={isEn ? 'Close guide' : '안내 닫기'}
                className="p-1 text-[#6A7F76] hover:text-[#122B25]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-xs text-[#52665E] leading-relaxed">
              {isEn ? (
                <>
                  <p>
                    • Preserves all 12 synthetic ON:ALL programs across Welfare, Jobs, Startup, and
                    Housing while adding visual 3-valued Rule Trees, 6-Point Publication Gates,
                    Application Workspaces, Profile What-If Simulator, Comparison/Overlap checks,
                    Provenance/Privacy controls, and the Personal AI (MCP & Loopback API) Hub.
                  </p>
                  <p>
                    • Guided intake answers live only in browser tab memory and reset on reload.
                    Application workspaces, custom profiles, and language preference persist locally
                    in your browser.
                  </p>
                  <p>
                    • Always check live eligibility criteria and application deadlines on each
                    official portal (Bokjiro, Work24, K-Startup, MyHome).
                  </p>
                </>
              ) : (
                <>
                  <p>
                    • 복지·일자리·창업·주거 4개 분야의 원본 ON:ALL 가상 지원 12건을 그대로 유지하면서,
                    룰트리 판정 근거·6종 공개 게이트·신청 스페이스·프로필 시뮬레이터·중복 비교·개인
                    AI(MCP/API) 연동 구조를 통합해 확인할 수 있습니다.
                  </p>
                  <p>
                    • 상황 입력 답변은 현재 탭 메모리에서만 계산되며 새로고침 시 초기화됩니다. 신청
                    스페이스와 커스텀 프로필, 언어 설정은 현재 브라우저 로컬 저장소에 기록됩니다.
                  </p>
                  <p>
                    • 실제 신청 요건과 공고 일정은 각 지원 상세에 연결된 공식
                    포털(복지로·고용24·K-Startup·마이홈포털)에서 확인하세요.
                  </p>
                </>
              )}
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="px-4 py-2 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold"
              >
                {isEn ? 'Got it' : '확인'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
