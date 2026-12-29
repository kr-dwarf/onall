import { useEffect, useState } from 'react';
import {
  Cpu,
  Terminal,
  ShieldCheck,
  ShieldAlert,
  Play,
  Copy,
  Check,
  KeyRound,
  RefreshCw,
  Lock,
  ArrowRight,
  Database,
  GlobeLock,
  Bot,
} from 'lucide-react';
import { CategoryId, ProfileRecord, SAMPLE_PROGRAMS } from '../data/onallCatalog';
import {
  BrowserSessionState,
  executeMcpOrApiCall,
  getAiConfigSnippets,
  McpExecutionResult,
  McpToolName,
} from '../engine/mcpRuntime';
import { PrivacyState, WorkspaceRecord } from '../engine/workspaceStore';
import { getCategoryMeta, getLocalizedProgram, Lang } from '../i18n/locale';

interface AiMcpHubViewProps {
  lang: Lang;
  activeProfile: ProfileRecord;
  workspaces: WorkspaceRecord[];
  session: BrowserSessionState;
  onUpdateSession: (next: BrowserSessionState) => void;
  privacy: PrivacyState;
  initialProgramId?: string;
}

export function AiMcpHubView({
  lang,
  activeProfile,
  workspaces,
  session,
  onUpdateSession,
  privacy,
  initialProgramId,
}: AiMcpHubViewProps) {
  const isEn = lang === 'en';
  const [selectedLayerId, setSelectedLayerId] = useState<string>('personal-ai');
  const [selectedTool, setSelectedTool] = useState<McpToolName>('get_eligibility');
  const [paramCategory, setParamCategory] = useState<CategoryId | ''>('');
  const [paramProgramId, setParamProgramId] = useState<string>(initialProgramId || 'youth-rental');
  const [paramWorkspaceId, setParamWorkspaceId] = useState<string>(workspaces[0]?.id ?? '');
  const [history, setHistory] = useState<McpExecutionResult[]>(() => [
    executeMcpOrApiCall({
      tool: 'get_eligibility',
      programId: initialProgramId || 'youth-rental',
      activeProfile,
      workspaces,
      session,
      privacy,
      lang,
    }),
  ]);

  const [snippetTab, setSnippetTab] = useState<'claudeDesktop' | 'connectedMcp' | 'cliQuickstart'>(
    'claudeDesktop'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [pairFeedback, setPairFeedback] = useState<string | null>(null);

  useEffect(() => {
    setPairFeedback(null);
  }, [lang]);

  const toolCatalog: {
    id: McpToolName;
    group: string;
    name: string;
    desc: string;
    needsCategory?: boolean;
    needsProgram?: boolean;
    needsWorkspace?: boolean;
  }[] = [
    {
      id: 'list_programs',
      group: isEn ? 'wp05 Catalog MCP' : 'wp05 카탈로그 MCP',
      name: 'list_programs',
      desc: isEn
        ? 'List synthetic programs and official portals (read-only)'
        : '합성 지원 목록과 공식 포털 조회 (읽기 전용)',
      needsCategory: true,
    },
    {
      id: 'get_program',
      group: isEn ? 'wp05 Catalog MCP' : 'wp05 카탈로그 MCP',
      name: 'get_program',
      desc: isEn
        ? 'Read one program’s rules and preparation items by ID'
        : '특정 공고 ID의 상세 조건·준비 항목 조회',
      needsProgram: true,
    },
    {
      id: 'list_workspaces',
      group: isEn ? 'wp06 Connected MCP' : 'wp06 연결형 MCP',
      name: 'list_workspaces',
      desc: isEn
        ? 'List owned workspace titles and stages only'
        : '연결 계정의 신청 스페이스 제목·단계만 요약 조회',
    },
    {
      id: 'get_workspace',
      group: isEn ? 'wp06 Connected MCP' : 'wp06 연결형 MCP',
      name: 'get_workspace',
      desc: isEn
        ? 'Read title and stage of a single workspace ID'
        : '단일 신청 스페이스 ID의 현재 진행 단계 조회',
      needsWorkspace: true,
    },
    {
      id: 'get_eligibility',
      group: isEn ? 'wp06 Connected MCP' : 'wp06 연결형 MCP',
      name: 'get_eligibility',
      desc: isEn
        ? 'Zero raw PII exposed · returns decision enum only (MATCH/NO_MATCH/UNKNOWN)'
        : '원시 개인정보 미노출 · 판정 결과(MATCH/NO_MATCH/UNKNOWN)만 반환',
      needsProgram: true,
    },
    {
      id: 'http_get_catalog',
      group: isEn ? 'Loopback HTTP API' : '루프백 HTTP API',
      name: 'GET /v1/catalog',
      desc: isEn
        ? '127.0.0.1 whitelisted catalog JSON endpoint'
        : '127.0.0.1 화이트리스트 카탈로그 JSON API',
      needsCategory: true,
    },
    {
      id: 'http_get_live',
      group: isEn ? 'Loopback HTTP API' : '루프백 HTTP API',
      name: 'GET /live',
      desc: isEn ? 'API liveness probe (no DB check)' : 'API 프로세스 생존 확인 (DB 무관)',
    },
    {
      id: 'http_get_ready',
      group: isEn ? 'Loopback HTTP API' : '루프백 HTTP API',
      name: 'GET /ready',
      desc: isEn
        ? 'Internal DB & session readiness probe (returns 503 if disconnected)'
        : '내부 DB·세션 연결 준비 상태 확인 (끊김 시 503)',
    },
    {
      id: 'http_post_blocked',
      group: isEn ? 'Security Boundary Test' : '보안 경계 검증',
      name: isEn ? 'POST Write-Block Test' : 'POST 쓰기 차단 테스트',
      desc: isEn
        ? 'Verify MCP token receives HTTP 403 when attempting workspace writes'
        : 'MCP 자격증명으로 스페이스 생성 시도 시 403 거부 확인',
    },
  ];

  const archLayers = [
    {
      id: 'personal-ai',
      title: isEn ? '1. Your Personal AI Client' : '1. 내 개인 AI 클라이언트',
      subtitle: isEn
        ? 'Claude Desktop · Cursor · Codex · Local LLM'
        : 'Claude Desktop · Cursor · Codex · 로컬 LLM',
      icon: Bot,
      summary: isEn
        ? 'ON:ALL does not run a central AI server. Your own personal AI connects over local stdio MCP to explore programs, check eligibility decisions, and help you prepare.'
        : 'ON:ALL 자체에 중앙 AI 서버를 두지 않습니다. 사용자가 이미 쓰는 개인 AI가 로컬 stdio MCP로 ON:ALL에 붙어 지원 탐색·판정 조회·준비 요약을 대신 수행합니다.',
      allowed: isEn
        ? [
            'Invoke read-only MCP tools over stdio',
            'Summarize programs & guide preparation questions',
            'Interpret MATCH / NO_MATCH / UNKNOWN decisions',
          ]
        : [
            'stdio 기반 MCP 도구 호출',
            '공고 요약·질문 생성',
            '판정 결과(MATCH/NO_MATCH/UNKNOWN) 해석',
          ],
      blocked: isEn
        ? [
            'Direct database access (DSN never passed)',
            'Reading browser pairing access codes',
            'Auto-submitting applications to agencies',
          ]
        : ['DB 직접 접속(DSN 미전달)', '브라우저 접속 코드 열람', '기관 자동 신청서 제출'],
    },
    {
      id: 'mcp-bridge',
      title: isEn ? '2. Local Read-Only MCP Process' : '2. 로컬 읽기 전용 MCP 프로세스',
      subtitle: 'wp05 mcp_catalog.py · wp06 mcp_connected.py',
      icon: Terminal,
      summary: isEn
        ? 'Runs strictly as a local child process over stdio with no public listening port. Receives one read-only Bearer token and enforces a 64KB response ceiling.'
        : '내 컴퓨터의 하위 프로세스(stdio)로만 동작하며 공개 포트를 열지 않습니다. 읽기 전용 Bearer 토큰 1개와 64KB 응답 상한만 부여받습니다.',
      allowed: isEn
        ? [
            'list_programs / get_program',
            'list_workspaces / get_workspace',
            'get_eligibility (decision enum only)',
          ]
        : [
            'list_programs / get_program',
            'list_workspaces / get_workspace',
            'get_eligibility (판정 열거값만)',
          ],
      blocked: isEn
        ? [
            'POST / PUT / DELETE write mutations',
            'Returning raw income, asset, or housing facts',
            'HTTP redirects & outbound proxies',
          ]
        : [
            'POST / PUT / DELETE 쓰기 요청',
            '원시 소득·자산·주택 값 반환',
            'HTTP 리다이렉트·외부 프록시',
          ],
    },
    {
      id: 'loopback-api',
      title: isEn ? '3. Loopback API & Isolation Boundary' : '3. 루프백 API · 격리 경계',
      subtitle: '127.0.0.1:8765 / 127.0.0.1:8789',
      icon: GlobeLock,
      summary: isEn
        ? 'The UI and API bind exclusively to 127.0.0.1. Browsers pair via an in-memory access code, and writes require passing all 6 publication gates.'
        : '화면과 API는 루프백(127.0.0.1)으로만 열리고, 브라우저는 별도 메모리 접속 코드로 페어링합니다. 6종 공개 게이트 검증을 통과해야만 쓰기가 허용됩니다.',
      allowed: isEn
        ? [
            'GET /v1/catalog, /live, /ready',
            'Browser-paired workspace writes',
            '6-Point Publication Gate verification',
          ]
        : [
            'GET /v1/catalog, /live, /ready',
            '브라우저 접속 코드 기반 Workspace 쓰기',
            '6종 Publication Gate 검증',
          ],
      blocked: isEn
        ? [
            'Public host port exposure or remote MCP',
            'Workspace mutations using MCP credentials',
            'Creating workspaces when gates fail (HTTP 409)',
          ]
        : [
            '외부 IP 바인딩 및 공개 원격 MCP',
            'MCP 토큰으로 Workspace 변조',
            '게이트 미충족 스페이스 생성 (409)',
          ],
    },
    {
      id: 'local-storage',
      title: isEn ? '4. Isolated Storage & Rule Engine' : '4. 격리 저장소 · 규칙 엔진',
      subtitle: isEn
        ? 'Internal-network PostgreSQL / Browser local storage'
        : '내부 네트워크 PostgreSQL / 브라우저 로컬 저장소',
      icon: Database,
      summary: isEn
        ? 'Profiles, application workspaces, and rule-tree evaluation remain inside the isolated network (or local browser). PostgreSQL ports are never published outside.'
        : '프로필·신청 스페이스·규칙 트리는 내부 격리 네트워크(또는 브라우저 로컬)에 머무르며 PostgreSQL 포트는 호스트 밖으로 노출하지 않습니다.',
      allowed: isEn
        ? [
            'Personal & business fact resolution',
            'Deterministic 3-valued RuleTree evaluation',
            'Event-folded workspace history',
          ]
        : [
            '개인·사업 프로필 사실 해결',
            'RuleTree 3치 논리 평가',
            '이벤트 폴딩 기반 Workspace 이력',
          ],
      blocked: isEn
        ? [
            'Publishing DB ports on host network',
            'Storing credentials inside source directory',
            'Processing withdrawn sensitive facts',
          ]
        : [
            '호스트 DB 포트 외부 게시',
            '소스 폴더 내 자격증명 하드코딩',
            '미동의 민감정보 처리',
          ],
    },
  ];

  const activeLayer = archLayers.find((l) => l.id === selectedLayerId) ?? archLayers[0];
  const activeToolDef = toolCatalog.find((t) => t.id === selectedTool) ?? toolCatalog[0];
  const latestResult = history[0] ?? null;
  const snippets = getAiConfigSnippets(lang);

  const handleRunTool = (overrideTool?: McpToolName) => {
    const targetTool = overrideTool ?? selectedTool;
    const res = executeMcpOrApiCall({
      tool: targetTool,
      category: paramCategory,
      programId: paramProgramId,
      workspaceId: paramWorkspaceId || workspaces[0]?.id,
      activeProfile,
      workspaces,
      session,
      privacy,
      lang,
    });
    setHistory((prev) => [res, ...prev].slice(0, 12));
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleIssueAccessCode = () => {
    const code = `ONALL-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(
      1000 + Math.random() * 9000
    )}`;
    setCodeInput(code);
    onUpdateSession({
      ...session,
      status: 'paired',
      accessCode: code,
      pairedAt: new Date().toISOString(),
    });
    setPairFeedback(
      isEn
        ? `Paired isolated browser session with local access code (${code}).`
        : `로컬 접속 코드(${code})로 브라우저 격리 세션이 연결되었습니다.`
    );
  };

  const handleExpireSession = () => {
    onUpdateSession({
      ...session,
      status: 'expired',
    });
    setPairFeedback(
      isEn
        ? 'Simulated API restart: in-memory browser session expired. Saved workspaces remain intact; reconnect required.'
        : 'API 재시작 시뮬레이션: 메모리 세션이 만료되어 재접속 안내가 표시됩니다. 저장한 신청 스페이스는 유지됩니다.'
    );
  };

  const handleReconnect = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim() || session.accessCode || 'ONALL-LOCAL-8000';
    onUpdateSession({
      ...session,
      status: 'paired',
      accessCode: cleaned,
      pairedAt: new Date().toISOString(),
    });
    setPairFeedback(
      isEn
        ? `Reconnected browser session using code (${cleaned}).`
        : `접속 코드(${cleaned})로 브라우저 세션이 재연결되었습니다.`
    );
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
        <div className="p-6 border-b border-[#DCE6E0]">
          <div className="text-xs font-semibold text-[#146A53]">
            {isEn
              ? 'ON:ALL Core Architecture · Personal AI + Local MCP & Loopback API'
              : 'ON:ALL 핵심 설계 · 개인 AI 중심 로컬 연동 아키텍처'}
          </div>
          <h1 className="mt-1 text-xl font-bold text-[#122B25] headline-balance">
            {isEn
              ? 'How Your Personal AI Connects Safely via Read-Only MCP & Loopback API'
              : '내 개인 AI를 읽기 전용 MCP와 루프백 API로 연결하는 보안 경계 구조'}
          </h1>
          <p className="mt-1.5 text-xs text-[#52665E] leading-relaxed max-w-3xl">
            {isEn
              ? 'ON:ALL never uploads sensitive personal data to a hosted AI backend. Instead, your own personal AI (Claude, Cursor, Codex, etc.) connects locally via read-only stdio MCP and 127.0.0.1 API to inspect programs and decisions while you retain full write control in the browser.'
              : 'ON:ALL은 민감한 개인정보를 외부 AI 서버로 보내지 않습니다. 사용자가 쓰는 개인 AI(Claude·Cursor·Codex 등)가 내 컴퓨터의 읽기 전용 MCP 프로세스와 127.0.0.1 API에 연결해 공고와 판정 결과만 안전하게 조회하고, 실제 신청 스페이스 기록과 제출은 사용자가 브라우저에서 직접 통제합니다.'}
          </p>
        </div>

        <div className="p-6 bg-[#FAFDFB] border-b border-[#DCE6E0]">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {archLayers.map((layer, idx) => {
              const Icon = layer.icon;
              const isSelected = layer.id === selectedLayerId;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setSelectedLayerId(layer.id)}
                  className={`p-4 rounded-md border text-left transition-colors relative ${
                    isSelected
                      ? 'border-[#146A53] bg-white shadow-xs'
                      : 'border-[#DCE6E0] bg-white/70 hover:border-[#9EB9AC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon
                      className={`w-4 h-4 ${isSelected ? 'text-[#146A53]' : 'text-[#6A7F76]'}`}
                      aria-hidden="true"
                    />
                    {idx < archLayers.length - 1 && (
                      <ArrowRight
                        className="w-3.5 h-3.5 text-[#9EB9AC] hidden xl:block"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <div className="mt-2.5 text-sm font-bold text-[#122B25]">{layer.title}</div>
                  <div className="mt-0.5 text-[11px] font-mono text-[#52665E] truncate">
                    {layer.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 bg-white border border-[#DCE6E0] rounded-md p-5">
            <div className="text-sm font-bold text-[#122B25]">{activeLayer.title}</div>
            <p className="mt-1 text-xs text-[#52665E] leading-relaxed">{activeLayer.summary}</p>
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#EFF4F1] text-xs">
              <div>
                <div className="font-semibold text-[#15803D] mb-1.5 inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Allowed data & permissions' : '허용되는 데이터 · 권한'}</span>
                </div>
                <ul className="space-y-1 text-[#354B43]">
                  {activeLayer.allowed.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-[#B91C1C] mb-1.5 inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Structurally blocked' : '구조적으로 차단되는 항목'}</span>
                </div>
                <ul className="space-y-1 text-[#52665E]">
                  {activeLayer.blocked.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Browser Session Pairing Bar */}
        <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <KeyRound className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
              <span className="font-bold text-[#122B25]">
                {isEn
                  ? 'Isolated Browser Session Pairing (wp06-connected)'
                  : '브라우저 격리 세션 페어링 (wp06-connected)'}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  session.status === 'paired'
                    ? 'text-[#15803D]'
                    : session.status === 'expired'
                    ? 'text-[#B45309]'
                    : 'text-[#52665E]'
                }`}
              >
                {session.status === 'paired'
                  ? isEn
                    ? `Paired (${session.accessCode})`
                    : `연결됨 (${session.accessCode})`
                  : session.status === 'expired'
                  ? isEn
                    ? 'Expired · Reconnect required'
                    : '세션 만료 · 재접속 필요'
                  : isEn
                  ? 'Disconnected'
                  : '미연결'}
              </span>
            </div>
            <p className="text-xs text-[#52665E]">
              {isEn
                ? 'Browser access codes stay in API memory and are never passed to the MCP container. Read-only MCP token: '
                : '브라우저 접속 코드는 API 메모리에만 유지되며 MCP 컨테이너에는 전달되지 않습니다. MCP 읽기 토큰: '}
              <code className="font-mono text-[#10533F]">{session.mcpTokenPrefix}••••</code>
            </p>
            <p className="text-[11px] font-semibold text-[#B45309]">
              {isEn
                ? 'Access code notice: Example response generated in browser — not a live server connection.'
                : '접속 코드 안내: 브라우저 안에서 만든 예시 응답, 실제 서버 연결 아님'}
            </p>
            {pairFeedback && <p className="text-xs font-medium text-[#146A53]">{pairFeedback}</p>}
          </div>

          <form onSubmit={handleReconnect} className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder={isEn ? 'Access code' : '접속 코드 입력'}
              aria-label={isEn ? 'Local browser access code' : '로컬 브라우저 접속 코드'}
              className="px-3 py-1.5 text-xs font-mono bg-[#FAFDFB] border border-[#C3D5CB] rounded-md text-[#122B25] w-40"
            />
            <button
              type="button"
              onClick={handleIssueAccessCode}
              className="px-3 py-1.5 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold whitespace-nowrap"
            >
              {isEn ? 'Issue & pair code' : '코드 발급 · 연결'}
            </button>
            <button
              type="button"
              onClick={handleExpireSession}
              className="px-3 py-1.5 rounded-md border border-[#DCE6E0] hover:border-[#B45309] text-xs font-semibold text-[#52665E] hover:text-[#B45309] inline-flex items-center gap-1 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isEn ? 'Simulate API restart' : 'API 재시작(만료) 시뮬레이션'}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Live Playground */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE6E0] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#146A53]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#122B25]">
                {isEn ? 'MCP Tool & Loopback API Playground' : 'MCP 도구 · 루프백 API 실행기'}
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#52665E]">schema v1</span>
          </div>

          <div className="p-4 space-y-1.5 max-h-[380px] overflow-y-auto border-b border-[#DCE6E0]">
            {toolCatalog.map((tool) => {
              const active = selectedTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setSelectedTool(tool.id)}
                  className={`w-full text-left p-3 rounded-md border transition-colors ${
                    active
                      ? 'border-[#146A53] bg-[#EBF5F0]/70'
                      : 'border-transparent hover:bg-[#FAFDFB]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#122B25]">{tool.name}</span>
                    <span className="text-[10px] font-medium text-[#6A7F76]">{tool.group}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#52665E]">{tool.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="p-5 bg-[#FAFDFB] space-y-3">
            {activeToolDef.needsCategory && (
              <div>
                <label className="block text-[11px] font-semibold text-[#52665E] mb-1">
                  category ({isEn ? 'optional' : '선택'})
                </label>
                <select
                  value={paramCategory}
                  onChange={(e) => setParamCategory(e.target.value as CategoryId | '')}
                  className="w-full px-3 py-2 text-xs bg-white border border-[#C3D5CB] rounded-md text-[#122B25]"
                >
                  <option value="">{isEn ? 'All (None)' : '전체 (None)'}</option>
                  {(['welfare', 'jobs', 'startup', 'housing'] as CategoryId[]).map((cid) => (
                    <option key={cid} value={cid}>
                      {cid} ({getCategoryMeta(cid, lang).name})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeToolDef.needsProgram && (
              <div>
                <label className="block text-[11px] font-semibold text-[#52665E] mb-1">
                  program_id
                </label>
                <select
                  value={paramProgramId}
                  onChange={(e) => setParamProgramId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#C3D5CB] rounded-md text-[#122B25]"
                >
                  {SAMPLE_PROGRAMS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} — {getLocalizedProgram(p, lang).title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeToolDef.needsWorkspace && (
              <div>
                <label className="block text-[11px] font-semibold text-[#52665E] mb-1">
                  workspace_id
                </label>
                <select
                  value={paramWorkspaceId || workspaces[0]?.id || ''}
                  onChange={(e) => setParamWorkspaceId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#C3D5CB] rounded-md text-[#122B25]"
                >
                  {workspaces.length === 0 ? (
                    <option value="">
                      {isEn
                        ? '(No saved workspace — tests 404)'
                        : '(저장된 스페이스 없음 — 404 테스트)'}
                    </option>
                  ) : (
                    workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.id.slice(0, 14)}… ({ws.programId})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleRunTool()}
              className="w-full py-2.5 px-4 rounded-md bg-[#146A53] hover:bg-[#10533F] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isEn
                  ? 'Generate in-browser example response'
                  : '현재 앱 상태로 예시 응답 생성하기'}
              </span>
            </button>
          </div>
        </section>

        <section className="xl:col-span-7 bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE6E0] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#122B25]">
                {isEn
                  ? 'Tool Execution Result (Example Response)'
                  : '도구 실행 결과 페이로드 (예시 응답)'}
              </h2>
              <div className="mt-0.5 text-[11px] font-semibold text-[#B45309]">
                {isEn
                  ? 'Example response generated in browser — not a live server connection'
                  : '브라우저 안에서 만든 예시 응답, 실제 서버 연결 아님'}
              </div>
              {latestResult && (
                <div className="mt-0.5 text-[11px] font-mono text-[#52665E]">
                  {latestResult.transport} · {latestResult.method}
                </div>
              )}
            </div>
            {latestResult && (
              <div className="text-right">
                <span
                  className={`font-mono text-xs font-bold tabular-nums block ${
                    latestResult.allowed ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  HTTP {latestResult.httpStatus}
                </span>
                <span className="text-[10px] font-medium text-[#B45309]">
                  {isEn
                    ? 'Example response generated in browser — not a live server connection'
                    : '브라우저 안에서 만든 예시 응답, 실제 서버 연결 아님'}
                </span>
              </div>
            )}
          </div>

          {latestResult && (
            <div className="p-6 space-y-4">
              <div
                className={`p-3.5 rounded-md border text-xs flex items-start gap-2.5 ${
                  latestResult.allowed
                    ? 'bg-[#FAFDFB] border-[#DCE6E0] text-[#122B25]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {latestResult.allowed ? (
                  <ShieldCheck className="w-4 h-4 text-[#146A53] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{latestResult.boundaryNote}</span>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    handleCopy('payload', JSON.stringify(latestResult.payload, null, 2))
                  }
                  className="absolute top-3 right-3 px-2.5 py-1 rounded bg-[#1E2E28] hover:bg-[#2A3F37] text-[#DCE6E0] text-[11px] font-mono inline-flex items-center gap-1"
                >
                  {copiedKey === 'payload' ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>{isEn ? 'Copied' : '복사됨'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>{isEn ? 'Copy JSON' : 'JSON 복사'}</span>
                    </>
                  )}
                </button>
                <pre className="p-4 rounded-md bg-[#12231D] text-[#E3EFE9] text-xs font-mono leading-relaxed overflow-x-auto max-h-[340px]">
                  {JSON.stringify(latestResult.payload, null, 2)}
                </pre>
              </div>

              <div className="pt-3 border-t border-[#EFF4F1]">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="text-[11px] font-semibold text-[#52665E]">
                    {isEn ? `Recent calls (${history.length})` : `최근 호출 이력 (${history.length})`}
                  </div>
                  <div className="text-[10px] font-medium text-[#B45309]">
                    {isEn
                      ? 'Example response generated in browser — not a live server connection'
                      : '브라우저 안에서 만든 예시 응답, 실제 서버 연결 아님'}
                  </div>
                </div>
                <div className="space-y-1.5">
                  {history.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#52665E]"
                    >
                      <span className="truncate">{item.method}</span>
                      <span
                        className={`shrink-0 font-semibold tabular-nums ${
                          item.allowed ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        HTTP {item.httpStatus}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Personal AI Config Snippets */}
      <section className="bg-white border border-[#DCE6E0] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DCE6E0] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#122B25]">
              {isEn ? 'Ready-to-Paste Personal AI Config & CLI' : '내 개인 AI에 바로 연결하는 설정 파일 · CLI'}
            </h2>
            <p className="text-xs text-[#52665E]">
              {isEn
                ? 'Paste into Claude Desktop, Cursor, or any MCP-compatible client after running ON:ALL locally.'
                : '로컬 저장소를 실행한 뒤 Claude Desktop, Cursor 등 MCP 지원 클라이언트에 아래 설정을 그대로 붙여넣어 사용합니다.'}
            </p>
          </div>
          <div className="inline-flex items-center p-1 bg-[#EFF4F1] rounded-md">
            {(
              [
                { id: 'claudeDesktop', label: isEn ? 'Catalog MCP (wp05)' : '카탈로그 MCP (wp05)' },
                { id: 'connectedMcp', label: isEn ? 'Connected MCP (wp06)' : '연결형 MCP (wp06)' },
                { id: 'cliQuickstart', label: isEn ? 'CLI · Loopback API' : 'CLI · 루프백 API' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSnippetTab(tab.id)}
                className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
                  snippetTab === tab.id
                    ? 'bg-white text-[#122B25] shadow-xs'
                    : 'text-[#52665E] hover:text-[#122B25]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 relative">
          <button
            type="button"
            onClick={() => handleCopy(snippetTab, snippets[snippetTab])}
            className="absolute top-9 right-9 px-3 py-1.5 rounded bg-[#1E2E28] hover:bg-[#2A3F37] text-[#DCE6E0] text-xs font-mono inline-flex items-center gap-1.5"
          >
            {copiedKey === snippetTab ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>{isEn ? 'Copied' : '복사 완료'}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>{isEn ? 'Copy config' : '설정 복사'}</span>
              </>
            )}
          </button>
          <pre className="p-5 rounded-md bg-[#12231D] text-[#E3EFE9] text-xs font-mono leading-relaxed overflow-x-auto">
            {snippets[snippetTab]}
          </pre>
        </div>
      </section>
    </div>
  );
}
