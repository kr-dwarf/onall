import {
  CategoryId,
  ProfileRecord,
  ProgramItem,
  SAMPLE_PROGRAMS,
} from '../data/onallCatalog';
import {
  getAgeLabel,
  getLocalizedProgram,
  getPortalMeta,
  getRegionLabel,
  Lang,
} from '../i18n/locale';
import { buildFactsFromProfile, evaluateRuleTree } from './eligibility';
import { foldWorkspace, PrivacyState, WorkspaceRecord } from './workspaceStore';

export type McpToolName =
  | 'list_programs'
  | 'get_program'
  | 'list_workspaces'
  | 'get_workspace'
  | 'get_eligibility'
  | 'http_get_catalog'
  | 'http_get_live'
  | 'http_get_ready'
  | 'http_post_blocked';

export interface McpExecutionResult {
  id: string;
  at: string;
  tool: McpToolName;
  transport: 'MCP stdio (wp05)' | 'MCP stdio (wp06 connected)' | 'Loopback HTTP (127.0.0.1)';
  method: string;
  httpStatus: number;
  allowed: boolean;
  boundaryNote: string;
  payload: unknown;
}

export interface BrowserSessionState {
  status: 'disconnected' | 'paired' | 'expired';
  accessCode: string | null;
  pairedAt: string | null;
  mcpTokenPrefix: string;
}

function toCatalogWireProgram(program: ProgramItem, lang: Lang) {
  const loc = getLocalizedProgram(program, lang);
  const portal = getPortalMeta(program.category, lang);
  return {
    id: program.id,
    title: loc.title,
    category: program.category,
    summary: loc.description,
    sample_conditions: {
      regions: program.regions.map((r) => getRegionLabel(r, lang)),
      age_groups: program.ages.map((a) => getAgeLabel(a, lang)),
    },
    preparation: loc.checks,
    preparation_details: program.checks.map((c, idx) => ({
      text: loc.checks[idx] ?? c.text,
      kind: c.kind,
      facts: c.facts,
    })),
    official_portal: portal,
  };
}

export function executeMcpOrApiCall(params: {
  tool: McpToolName;
  category?: CategoryId | '';
  programId?: string;
  workspaceId?: string;
  activeProfile: ProfileRecord;
  workspaces: WorkspaceRecord[];
  session: BrowserSessionState;
  privacy: PrivacyState;
  lang?: Lang;
}): McpExecutionResult {
  const now = new Date().toISOString();
  const id = `exec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const { tool, category, programId, workspaceId, activeProfile, workspaces, session, privacy } = params;
  const lang: Lang = params.lang ?? 'ko';

  // 1. wp05 Catalog MCP: list_programs
  if (tool === 'list_programs') {
    const filtered = category
      ? SAMPLE_PROGRAMS.filter((p) => p.category === category)
      : SAMPLE_PROGRAMS;
    return {
      id,
      at: now,
      tool,
      transport: 'MCP stdio (wp05)',
      method: `tools/call → list_programs(${category ? `category="${category}"` : ''})`,
      httpStatus: 200,
      allowed: true,
      boundaryNote:
        lang === 'en'
          ? 'Read-only catalog MCP · No public port opened · Cannot access personal profile data'
          : '읽기 전용 카탈로그 MCP · 공개 포트 없음 · 개인 프로필 접근 불가',
      payload: {
        schema_version: 1,
        mode: 'sample',
        count: filtered.length,
        programs: filtered.map((p) => toCatalogWireProgram(p, lang)),
      },
    };
  }

  // 2. wp05 Catalog MCP: get_program
  if (tool === 'get_program') {
    const target = SAMPLE_PROGRAMS.find((p) => p.id === programId);
    if (!target) {
      return {
        id,
        at: now,
        tool,
        transport: 'MCP stdio (wp05)',
        method: `tools/call → get_program(program_id="${programId ?? ''}")`,
        httpStatus: 404,
        allowed: false,
        boundaryNote:
          lang === 'en'
            ? 'Blocked unknown catalog ID request.'
            : '존재하지 않는 카탈로그 ID 요청 차단',
        payload: { error: 'Sample program not found', program_id: programId ?? null },
      };
    }
    return {
      id,
      at: now,
      tool,
      transport: 'MCP stdio (wp05)',
      method: `tools/call → get_program(program_id="${target.id}")`,
      httpStatus: 200,
      allowed: true,
      boundaryNote:
        lang === 'en'
          ? 'Single synthetic catalog lookup · Returns official portal & preparation items only'
          : '합성 카탈로그 단건 조회 · 공식 포털 및 준비 항목만 반환',
      payload: {
        schema_version: 1,
        mode: 'sample',
        programs: [toCatalogWireProgram(target, lang)],
      },
    };
  }

  // Connected MCP tools require read-only consent
  if (tool === 'list_workspaces' || tool === 'get_workspace' || tool === 'get_eligibility') {
    if (!privacy.consents.mcpReadOnlyExposure) {
      return {
        id,
        at: now,
        tool,
        transport: 'MCP stdio (wp06 connected)',
        method: `tools/call → ${tool}()`,
        httpStatus: 403,
        allowed: false,
        boundaryNote:
          lang === 'en'
            ? 'Blocked immediately (HTTP 403): "Personal AI read-only MCP exposure" consent is turned off in Privacy Controls.'
            : '개인정보 동의 센터에서 "읽기 전용 MCP 판정 노출"이 꺼져 있어 요청이 즉시 차단되었습니다.',
        payload: {
          error: 'consent_required',
          message: 'Read-only MCP exposure is disabled in Privacy Controls.',
        },
      };
    }

    if (tool === 'list_workspaces') {
      const summaries = workspaces.map((ws) => {
        const prog = SAMPLE_PROGRAMS.find((p) => p.id === ws.programId);
        const folded = foldWorkspace(ws);
        return {
          id: ws.id,
          title: prog ? getLocalizedProgram(prog, lang).title : ws.programId,
          stage: folded.stageMeta.id,
        };
      });
      return {
        id,
        at: now,
        tool,
        transport: 'MCP stdio (wp06 connected)',
        method: 'tools/call → list_workspaces()',
        httpStatus: 200,
        allowed: true,
        boundaryNote:
          lang === 'en'
            ? 'Least-privilege scope: returns only owned workspace titles & stages (no checklist details, notes, or DB DSN exposed).'
            : '최소 권한 원칙: 소유 계정의 스페이스 제목·단계만 반환 (체크리스트 상세·메모·DB 경로 미노출)',
        payload: {
          workspaces: summaries,
        },
      };
    }

    if (tool === 'get_workspace') {
      const targetWs = workspaces.find((w) => w.id === workspaceId) ?? workspaces[0];
      if (!targetWs) {
        return {
          id,
          at: now,
          tool,
          transport: 'MCP stdio (wp06 connected)',
          method: `tools/call → get_workspace(workspace_id="${workspaceId ?? ''}")`,
          httpStatus: 404,
          allowed: false,
          boundaryNote:
            lang === 'en'
              ? 'No saved application workspace found (404). Create a workspace first and retry.'
              : '저장된 신청 스페이스가 없어 404 반환 (신청 스페이스 생성 후 재시도)',
          payload: { error: 'Requested resource not found' },
        };
      }
      const prog = SAMPLE_PROGRAMS.find((p) => p.id === targetWs.programId);
      const folded = foldWorkspace(targetWs);
      return {
        id,
        at: now,
        tool,
        transport: 'MCP stdio (wp06 connected)',
        method: `tools/call → get_workspace(workspace_id="${targetWs.id}")`,
        httpStatus: 200,
        allowed: true,
        boundaryNote:
          lang === 'en'
            ? 'Single workspace summary · Read-only · 64KB response payload ceiling enforced'
            : '단일 스페이스 요약 반환 · 쓰기 권한 없음 · 응답 최대 크기 64KB 제한',
        payload: {
          id: targetWs.id,
          title: prog ? getLocalizedProgram(prog, lang).title : targetWs.programId,
          stage: folded.stageMeta.id,
        },
      };
    }

    // get_eligibility
    const targetProg = SAMPLE_PROGRAMS.find((p) => p.id === programId) ?? SAMPLE_PROGRAMS[3];
    const resolved = buildFactsFromProfile(
      activeProfile,
      undefined,
      undefined,
      privacy.withdrawnSensitive,
      lang
    );
    const evaluated = evaluateRuleTree(targetProg, resolved, activeProfile.id, lang);
    return {
      id,
      at: now,
      tool,
      transport: 'MCP stdio (wp06 connected)',
      method: `tools/call → get_eligibility(program_id="${targetProg.id}")`,
      httpStatus: 200,
      allowed: true,
      boundaryNote:
        lang === 'en'
          ? 'Privacy-preserving boundary: raw income, asset, and housing values stay local; AI receives only the decision enum (MATCH / NO_MATCH / UNKNOWN).'
          : '개인정보 보호 설계: 원시 소득·자산·주택 값은 AI에 넘기지 않고 판정 열거값(MATCH/NO_MATCH/UNKNOWN)만 반환합니다.',
      payload: {
        mode: 'isolated-fixtures',
        program_id: targetProg.id,
        profile_context: activeProfile.id,
        decision: evaluated.decision,
      },
    };
  }

  // Loopback HTTP API
  if (tool === 'http_get_catalog') {
    const filtered = category
      ? SAMPLE_PROGRAMS.filter((p) => p.category === category)
      : SAMPLE_PROGRAMS;
    return {
      id,
      at: now,
      tool,
      transport: 'Loopback HTTP (127.0.0.1)',
      method: `GET http://127.0.0.1:8765/v1/catalog${category ? `?category=${category}` : ''}`,
      httpStatus: 200,
      allowed: true,
      boundaryNote:
        lang === 'en'
          ? 'Whitelisted GET/HEAD only · Bound strictly to loopback (127.0.0.1) · External access blocked'
          : '화이트리스트 GET/HEAD 전용 · 루프백(127.0.0.1) 바인딩 · 외부 네트워크 차단',
      payload: {
        schema_version: 1,
        mode: 'sample',
        programs: filtered.map((p) => ({
          id: p.id,
          title: getLocalizedProgram(p, lang).title,
          category: p.category,
          official_portal: getPortalMeta(p.category, lang).name,
        })),
      },
    };
  }

  if (tool === 'http_get_live') {
    return {
      id,
      at: now,
      tool,
      transport: 'Loopback HTTP (127.0.0.1)',
      method: 'GET http://127.0.0.1:8789/live',
      httpStatus: 200,
      allowed: true,
      boundaryNote:
        lang === 'en'
          ? 'Liveness check: confirms API process is up (no DB dependency).'
          : 'API 프로세스 생존 확인 (DB 접속 불필요)',
      payload: { status: 'ok' },
    };
  }

  if (tool === 'http_get_ready') {
    const ready = session.status !== 'expired';
    return {
      id,
      at: now,
      tool,
      transport: 'Loopback HTTP (127.0.0.1)',
      method: 'GET http://127.0.0.1:8789/ready',
      httpStatus: ready ? 200 : 503,
      allowed: ready,
      boundaryNote: ready
        ? lang === 'en'
          ? 'Isolated internal storage & session adapter ready (PostgreSQL port never exposed to host).'
          : '내부 네트워크 저장소 및 세션 어댑터 준비 완료 (PostgreSQL 포트 외부 미노출)'
        : lang === 'en'
        ? 'Simulated session/storage disconnect: /ready returns 503 and prompts browser reconnection.'
        : '세션/스토리지 연결 만료 시뮬레이션: /ready가 503을 반환하며 재접속 안내를 표시합니다.',
      payload: ready
        ? { status: 'ok' }
        : { status: 'not_ready', reason: 'session_reconnect_required' },
    };
  }

  // Simulated write rejection test
  return {
    id,
    at: now,
    tool: 'http_post_blocked',
    transport: 'MCP stdio (wp06 connected)',
    method: 'POST http://127.0.0.1:8000/v1/connected/mcp/workspaces',
    httpStatus: 403,
    allowed: false,
    boundaryNote:
      lang === 'en'
        ? 'Security boundary verified: MCP credentials hold zero POST/write rights. Workspace mutations require direct user confirmation in the browser.'
        : '보안 경계 검증 성공: MCP 자격증명에는 POST/쓰기 권한이 없으며, 신청 스페이스 생성·수정은 오직 사용자가 브라우저에서 직접 실행해야 합니다.',
    payload: {
      error: 'mcp_write_forbidden',
      status: 403,
      policy: 'Personal AI MCP clients are strictly read-only. Workspace mutations require user confirmation in the browser.',
    },
  };
}

export function getAiConfigSnippets(lang: Lang) {
  return {
    claudeDesktop: `{
  "mcpServers": {
    "onall-catalog": {
      "command": "/path/to/onall/.venv/bin/python",
      "args": ["/path/to/onall/onall.py", "mcp"]
    }
  }
}`,
    connectedMcp: `{
  "mcpServers": {
    "onall-isolated-workspace": {
      "command": "python3",
      "args": ["/path/to/onall/onall.py", "connected", "mcp", "--state", "/path/to/onall-local-state"]
    }
  }
}`,
    cliQuickstart:
      lang === 'en'
        ? `# 1. Check local runtime (JSON automation output supported)
python3 onall.py doctor --json

# 2. Launch demo with loopback HTTP catalog API
python3 onall.py demo --catalog-api
curl 'http://127.0.0.1:8765/v1/catalog?category=jobs'

# 3. Run isolated connected verification (Browser + API + MCP)
bash wp06-connected/verify.sh`
        : `# 1. 환경 점검 (JSON 자동화 출력 지원)
python3 onall.py doctor --json

# 2. 루프백 HTTP 카탈로그 API와 함께 데모 실행
python3 onall.py demo --catalog-api
curl 'http://127.0.0.1:8765/v1/catalog?category=jobs'

# 3. 격리 연결형(브라우저·API·MCP) 검증 실행
bash wp06-connected/verify.sh`,
  };
}
