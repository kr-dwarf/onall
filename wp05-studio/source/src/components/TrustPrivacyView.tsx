import { useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Trash2,
  RefreshCw,
  HardDrive,
  Lock,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { SAMPLE_PROGRAMS } from '../data/onallCatalog';
import { deterministicFingerprint, extractProgramRules } from '../engine/eligibility';
import {
  formatKoreanDateTime,
  inspectStorageFootprint,
  PrivacyConsents,
  PrivacyState,
  WorkspaceRecord,
} from '../engine/workspaceStore';
import { getCategoryMeta, getLocalizedProgram, getPortalMeta, Lang } from '../i18n/locale';

interface TrustPrivacyViewProps {
  lang: Lang;
  privacy: PrivacyState;
  onToggleConsent: (key: keyof PrivacyConsents) => void;
  onToggleSensitiveWithdrawal: () => void;
  onEraseAllLocalData: () => void;
  sourceDriftProgramIds: string[];
  onToggleSourceDrift: (programId: string) => void;
  onClearAllDrift: () => void;
  workspaces: WorkspaceRecord[];
  onOpenDetail: (programId: string) => void;
}

export function TrustPrivacyView({
  lang,
  privacy,
  onToggleConsent,
  onToggleSensitiveWithdrawal,
  onEraseAllLocalData,
  sourceDriftProgramIds,
  onToggleSourceDrift,
  onClearAllDrift,
  workspaces,
  onOpenDetail,
}: TrustPrivacyViewProps) {
  const isEn = lang === 'en';
  const [confirmErase, setConfirmErase] = useState(false);

  const storageRows = useMemo(() => inspectStorageFootprint(lang), [workspaces, privacy, lang]);
  const totalBytes = useMemo(() => storageRows.reduce((acc, r) => acc + r.bytes, 0), [storageRows]);
  const affectedWorkspaces = useMemo(
    () => workspaces.filter((ws) => sourceDriftProgramIds.includes(ws.programId)),
    [workspaces, sourceDriftProgramIds]
  );

  const handleConfirmErase = () => {
    onEraseAllLocalData();
    setConfirmErase(false);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#DCE6E0] rounded-lg p-6">
        <div className="text-xs font-semibold text-[#146A53]">
          {isEn
            ? 'wp09 Governance · Source Change Tracking & Privacy / Erasure Lifecycle'
            : 'wp09 거버넌스 · 출처 변경 추적 & 개인정보·삭제 수명주기'}
        </div>
        <h1 className="mt-1 text-xl font-bold text-[#122B25]">
          {isEn
            ? 'Provenance Verification, Source Drift & Privacy Control Center'
            : '출처 검증, 공고 변경 영향 추적 및 개인정보 통제 센터'}
        </h1>
        <p className="mt-1 text-xs text-[#52665E] leading-relaxed max-w-3xl">
          {isEn ? (
            <>
              Test and enforce ON:ALL’s{' '}
              <code className="font-mono text-[#10533F]">source_change</code>,{' '}
              <code className="font-mono text-[#10533F]">privacy_registry</code>,{' '}
              <code className="font-mono text-[#10533F]">privacy_hard_gates</code>, and{' '}
              <code className="font-mono text-[#10533F]">erasure</code> contracts directly in the interface.
            </>
          ) : (
            <>
              ON:ALL의 <code className="font-mono text-[#10533F]">source_change</code>,{' '}
              <code className="font-mono text-[#10533F]">privacy_registry</code>,{' '}
              <code className="font-mono text-[#10533F]">privacy_hard_gates</code>,{' '}
              <code className="font-mono text-[#10533F]">erasure</code> 계약을 화면에서 직접 검증하고 제어합니다.
            </>
          )}
        </p>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE6E0] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#122B25]">
                {isEn
                  ? 'Purpose-Based Consents & Privacy Hard Gates'
                  : '목적별 동의 및 민감정보 처리 차단 (Privacy Hard Gates)'}
              </h2>
            </div>
          </div>

          <div className="p-6 divide-y divide-[#EFF4F1]">
            <ConsentRow
              title={
                isEn
                  ? '1. Ephemeral situation intake (tab memory only)'
                  : '1. 상황 입력 임시 분석 (세션 메모리 전용)'
              }
              description={
                isEn
                  ? 'Evaluates your free-text statement and follow-up answers solely in browser memory. Cleared immediately on page reload.'
                  : '자유 입력 문장과 되묻기 답변을 현재 브라우저 탭 메모리에서만 계산합니다. 새로고침 시 즉시 소멸됩니다.'
              }
              checked={privacy.consents.ephemeralIntake}
              onToggle={() => onToggleConsent('ephemeralIntake')}
            />
            <ConsentRow
              title={
                isEn
                  ? '2. Local application workspace persistence'
                  : '2. 내 신청 스페이스 브라우저 로컬 저장'
              }
              description={
                isEn
                  ? 'Stores checklists, document prep statuses, and stage transition events in this browser’s site data (localStorage).'
                  : '체크리스트, 서류 준비 상태, 진행 단계 이벤트 이력을 현재 브라우저의 사이트 데이터(localStorage)에 보관합니다.'
              }
              checked={privacy.consents.localWorkspaceStorage}
              onToggle={() => onToggleConsent('localWorkspaceStorage')}
            />
            <ConsentRow
              title={
                isEn
                  ? '3. Personal AI read-only MCP exposure'
                  : '3. 개인 AI 읽기 전용 MCP 판정 노출'
              }
              description={
                isEn
                  ? 'Allows local MCP tools (get_eligibility, list_workspaces) to read decision enums and workspace summaries. Disabling returns HTTP 403 immediately.'
                  : '로컬 MCP 클라이언트(get_eligibility, list_workspaces)가 판정 열거값과 스페이스 요약만 읽을 수 있도록 허용합니다. 끄면 MCP 요청이 즉시 HTTP 403으로 차단됩니다.'
              }
              checked={privacy.consents.mcpReadOnlyExposure}
              onToggle={() => onToggleConsent('mcpReadOnlyExposure')}
            />

            <div className="pt-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#122B25]">
                    <Lock className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                    <span>
                      {isEn
                        ? 'Sensitive Fact Withdrawal Gate (Income/Assets & Home Ownership)'
                        : '민감 사실(소득·자산 · 주택 보유) 처리 철회 게이트'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#52665E] leading-relaxed">
                    {isEn
                      ? 'When enabled, income/asset and home-ownership facts are blocked across all profiles and Gate 6 (Integrity) fails immediately.'
                      : '철회를 활성화하면 모든 프로필에서 소득·자산 및 주택 보유 사실이 즉시 미해결 상태로 차단되고, 6종 공개 게이트의 저장 무결성 검사가 FAIL 처리됩니다.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleSensitiveWithdrawal}
                  aria-pressed={privacy.withdrawnSensitive}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                    privacy.withdrawnSensitive
                      ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                      : 'border-[#DCE6E0] bg-white text-[#122B25] hover:border-[#B45309]'
                  }`}
                >
                  {privacy.withdrawnSensitive
                    ? isEn
                      ? 'Withdrawn (Restore processing)'
                      : '민감정보 철회 중 (복원하기)'
                    : isEn
                    ? 'Withdraw sensitive facts'
                    : '민감정보 처리 철회'}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE6E0] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#122B25]">
                {isEn ? 'Local Storage Audit & Erasure' : '로컬 저장소 감사 · 완전 삭제'}
              </h2>
            </div>
            <span className="font-mono text-xs text-[#52665E] tabular-nums">
              {storageRows.length} keys · {totalBytes.toLocaleString()} B
            </span>
          </div>

          <div className="p-6 space-y-4">
            {storageRows.length === 0 ? (
              <p className="text-xs text-[#6A7F76]">
                {isEn
                  ? 'No ON:ALL data is currently stored in this browser.'
                  : '현재 브라우저에 저장된 ON:ALL 데이터가 없습니다.'}
              </p>
            ) : (
              <div className="divide-y divide-[#EFF4F1] max-h-48 overflow-y-auto border border-[#EFF4F1] rounded-md px-3">
                {storageRows.map((row) => (
                  <div key={row.key} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] text-[#122B25] truncate">{row.key}</div>
                      <div className="text-[10px] text-[#6A7F76]">{row.category}</div>
                    </div>
                    <span className="font-mono text-[11px] text-[#52665E] tabular-nums shrink-0">
                      {row.bytes.toLocaleString()} B
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 border-t border-[#EFF4F1]">
              {!confirmErase ? (
                <button
                  type="button"
                  onClick={() => setConfirmErase(true)}
                  className="w-full py-2.5 px-4 rounded-md border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isEn
                      ? 'Erase all local workspaces & custom profiles'
                      : '모든 로컬 스페이스 · 커스텀 프로필 완전 삭제'}
                  </span>
                </button>
              ) : (
                <div className="p-3.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] space-y-2.5">
                  <p className="text-xs font-semibold text-[#991B1B]">
                    {isEn
                      ? 'Permanently delete saved workspaces and custom profiles and save a deletion log?'
                      : '저장된 신청 스페이스와 사용자 생성 프로필을 즉시 삭제하고 삭제 기록을 남길까요?'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleConfirmErase}
                      className="px-3 py-1.5 rounded bg-[#B91C1C] text-white text-xs font-semibold"
                    >
                      {isEn ? 'Confirm full erasure' : '완전 삭제 실행'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmErase(false)}
                      className="px-3 py-1.5 rounded border border-[#DCE6E0] bg-white text-[#122B25] text-xs font-semibold"
                    >
                      {isEn ? 'Cancel' : '취소'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {privacy.erasureReceipts.length > 0 && (
              <div className="pt-3 border-t border-[#EFF4F1]">
                <div className="text-[11px] font-bold text-[#122B25] mb-2">
                  {isEn ? 'Deletion Log' : '삭제 기록'}
                </div>
                <div className="space-y-2">
                  {privacy.erasureReceipts.slice(0, 4).map((rcpt) => (
                    <div
                      key={rcpt.id}
                      className="p-2.5 rounded bg-[#FAFDFB] border border-[#EFF4F1] text-[11px]"
                    >
                      <div className="flex items-center justify-between text-[#15803D] font-semibold">
                        <span className="inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {isEn
                              ? `Local records erased (${rcpt.deletedKeys} keys)`
                              : `${rcpt.scope} (${rcpt.deletedKeys}건 삭제)`}
                          </span>
                        </span>
                        <span className="font-mono text-[#6A7F76] tabular-nums">
                          {formatKoreanDateTime(rcpt.at, lang)}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-[#6A7F76]">
                        {isEn ? 'comparison fingerprint' : '비교용 지문'}:{' '}
                        {rcpt.verificationHash.slice(0, 24)}…
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Provenance & Source Change Impact Table */}
      <section className="bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCE6E0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#122B25]">
              {isEn
                ? '12-Program Provenance & Source Drift Simulator (Source Change)'
                : '12건 공고 출처 검증 · 원본 변경 영향 시뮬레이터 (Source Change)'}
            </h2>
            <p className="mt-0.5 text-xs text-[#52665E]">
              {isEn
                ? 'Simulating a source change fails Gate 5 (Catalog Snapshot) for that program and flags affected workspaces for re-evaluation.'
                : '특정 공고에 "원본 변경 감지"를 토글하면 해당 공고의 5번 스냅샷 게이트가 즉시 FAIL 처리되고, 영향받는 신청 스페이스에 재평가 경고가 표시됩니다.'}
            </p>
          </div>
          {sourceDriftProgramIds.length > 0 && (
            <button
              type="button"
              onClick={onClearAllDrift}
              className="px-3 py-1.5 rounded-md border border-[#DCE6E0] hover:border-[#146A53] text-xs font-semibold text-[#122B25] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isEn
                  ? `Restore all drift (${sourceDriftProgramIds.length})`
                  : `변경 시뮬레이션 전체 복구 (${sourceDriftProgramIds.length})`}
              </span>
            </button>
          )}
        </div>

        {affectedWorkspaces.length > 0 && (
          <div className="px-6 py-3 bg-[#FFFBEB] border-b border-[#FDE68A] text-xs text-[#92400E] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isEn
                ? `${affectedWorkspaces.length} saved application workspace(s) are flagged for re-evaluation due to source drift.`
                : `원본 변경으로 인해 ${affectedWorkspaces.length}개의 저장된 신청 스페이스가 재평가 대기 상태로 표시되었습니다.`}
            </span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-[#DCE6E0] bg-[#FAFDFB] text-[11px] font-semibold text-[#52665E]">
                <th className="py-3 px-5">{isEn ? 'Program · Domain' : '지원 항목 · 분야'}</th>
                <th className="py-3 px-4">{isEn ? 'Rule Version · Count' : '규칙 버전 · 규칙 수'}</th>
                <th className="py-3 px-4">{isEn ? 'Comparison Fingerprint' : '비교용 지문'}</th>
                <th className="py-3 px-4">{isEn ? 'Official Portal' : '공식 포털'}</th>
                <th className="py-3 px-4 text-right">
                  {isEn ? 'Source Drift Simulation' : '원본 변경 시뮬레이션'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF4F1] text-xs">
              {SAMPLE_PROGRAMS.map((program) => {
                const portal = getPortalMeta(program.category, lang);
                const loc = getLocalizedProgram(program, lang);
                const drifted = sourceDriftProgramIds.includes(program.id);
                const snapshot = deterministicFingerprint(program);
                const rulesCount = extractProgramRules(program).length;

                return (
                  <tr key={program.id} className={drifted ? 'bg-[#FFFBEB]/60' : 'hover:bg-[#FAFDFB]'}>
                    <td className="py-3 px-5">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(program.id)}
                        className="font-semibold text-[#122B25] hover:text-[#146A53] inline-flex items-center gap-1"
                      >
                        <span>{loc.title}</span>
                        <ArrowRight className="w-3 h-3 opacity-60" aria-hidden="true" />
                      </button>
                      <div className="text-[11px] text-[#6A7F76]">
                        {getCategoryMeta(program.category, lang).name} · {program.id}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#354B43] tabular-nums">
                      {program.rule_source.rule_version} · {rulesCount} rules
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#52665E]">
                      {drifted ? (
                        <span className="text-[#B45309] font-semibold">DRIFT_DETECTED</span>
                      ) : (
                        <span>{snapshot.slice(0, 18)}…</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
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
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleSourceDrift(program.id)}
                        className={`px-3 py-1 rounded border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          drifted
                            ? 'border-[#B45309] bg-[#FFFBEB] text-[#B45309]'
                            : 'border-[#DCE6E0] bg-white text-[#52665E] hover:border-[#146A53]'
                        }`}
                      >
                        {drifted
                          ? isEn
                            ? 'Restore snapshot'
                            : '원본 복구'
                          : isEn
                          ? 'Simulate drift'
                          : '변경 감지 시뮬레이션'}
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
  );
}

function ConsentRow({
  title,
  description,
  checked,
  onToggle,
}: {
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="py-4 first:pt-0 flex items-start justify-between gap-4">
      <div className="space-y-1">
        <div className="text-xs font-bold text-[#122B25]">{title}</div>
        <p className="text-xs text-[#52665E] leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`w-10 h-6 rounded-full transition-colors relative shrink-0 ${
          checked ? 'bg-[#146A53]' : 'bg-[#C3D5CB]'
        }`}
      >
        <span
          className={`block w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}
