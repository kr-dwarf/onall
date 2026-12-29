import {
  CheckKind,
  CoreFactKey,
  DEFAULT_PROFILES,
  deriveDocumentsForProgram,
  ProfileRecord,
  ProgramItem,
  WORKSPACE_STAGES,
} from '../data/onallCatalog';

// Separate from wp05-demo's "onall.demo." keys: both screens can share one origin,
// and neither may overwrite or erase the other's records.
export const STORAGE_NAMESPACE = 'onall.studio.';
export const WORKSPACE_PREFIX = 'onall.studio.workspace.v1:';
export const PROFILES_STORAGE_KEY = 'onall.studio.profiles.v1';
export const PRIVACY_STORAGE_KEY = 'onall.studio.privacy.v1';

export type DocPrepStatus = 'pending' | 'issued' | 'verified';

export interface WorkspaceChecklistItem {
  id: number;
  text: string;
  kind: CheckKind;
  facts: CoreFactKey[];
  provenance: 'AI_SUGGESTED' | 'USER_ADDED';
}

export interface WorkspaceDocItem {
  id: string;
  title: string;
  issuer: string;
  required: boolean;
  linkedCheckIndex: number;
  note: string;
}

export type WorkspaceEvent =
  | { type: 'created'; at: string; snapshotHash: string }
  | { type: 'checked'; at: string; item: number }
  | { type: 'unchecked'; at: string; item: number }
  | { type: 'stage'; at: string; stage: number }
  | { type: 'checklist_added'; at: string; item: WorkspaceChecklistItem }
  | { type: 'doc_status'; at: string; docId: string; status: DocPrepStatus }
  | { type: 'deadline_set'; at: string; deadline: string }
  | { type: 'note_added'; at: string; text: string };

export interface WorkspaceRecord {
  version: 1;
  id: string;
  programId: string;
  profileId: string;
  createdFromEligibilityContext: {
    status: 'MATCH';
    region: string;
    age: string;
    contextId: string;
    snapshotHash: string;
  };
  checklist: WorkspaceChecklistItem[];
  documents: WorkspaceDocItem[];
  events: WorkspaceEvent[];
}

export interface FoldedWorkspaceState {
  stage: number;
  stageMeta: (typeof WORKSPACE_STAGES)[number];
  checkedIds: Set<number>;
  checklist: WorkspaceChecklistItem[];
  allChecked: boolean;
  completionPercent: number;
  docStatuses: Record<string, DocPrepStatus>;
  docsReadyCount: number;
  deadline: string | null;
  notes: { at: string; text: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface PrivacyConsents {
  ephemeralIntake: boolean;
  localWorkspaceStorage: boolean;
  mcpReadOnlyExposure: boolean;
}

export interface ErasureReceipt {
  id: string;
  at: string;
  scope: string;
  deletedKeys: number;
  verificationHash: string;
}

export interface PrivacyState {
  consents: PrivacyConsents;
  withdrawnSensitive: boolean;
  erasureReceipts: ErasureReceipt[];
}

export const DEFAULT_PRIVACY_STATE: PrivacyState = {
  consents: {
    ephemeralIntake: true,
    localWorkspaceStorage: true,
    mcpReadOnlyExposure: true,
  },
  withdrawnSensitive: false,
  erasureReceipts: [],
};

export function workspaceStorageKey(programId: string, profileId: string): string {
  return `${WORKSPACE_PREFIX}${programId}:${profileId}`;
}

export function foldWorkspace(record: WorkspaceRecord): FoldedWorkspaceState {
  const checkedIds = new Set<number>();
  let stage = 0;
  const checklist: WorkspaceChecklistItem[] = [...record.checklist];
  const docStatuses: Record<string, DocPrepStatus> = {};
  for (const doc of record.documents) {
    docStatuses[doc.id] = 'pending';
  }
  let deadline: string | null = null;
  const notes: { at: string; text: string }[] = [];

  for (const event of record.events) {
    switch (event.type) {
      case 'stage':
        stage = Math.max(0, Math.min(3, event.stage));
        break;
      case 'checked':
        checkedIds.add(event.item);
        break;
      case 'unchecked':
        checkedIds.delete(event.item);
        break;
      case 'checklist_added':
        if (!checklist.some((c) => c.id === event.item.id)) {
          checklist.push(event.item);
        }
        break;
      case 'doc_status':
        docStatuses[event.docId] = event.status;
        break;
      case 'deadline_set':
        deadline = event.deadline || null;
        break;
      case 'note_added':
        notes.push({ at: event.at, text: event.text });
        break;
    }
  }

  const allChecked = checklist.length > 0 && checklist.every((c) => checkedIds.has(c.id));
  const completionPercent =
    checklist.length === 0 ? 0 : Math.round((checkedIds.size / checklist.length) * 100);
  const docsReadyCount = Object.values(docStatuses).filter(
    (s) => s === 'issued' || s === 'verified'
  ).length;

  return {
    stage,
    stageMeta: WORKSPACE_STAGES[stage] ?? WORKSPACE_STAGES[0],
    checkedIds,
    checklist,
    allChecked,
    completionPercent,
    docStatuses,
    docsReadyCount,
    deadline,
    notes,
    createdAt: record.events[0]?.at ?? new Date().toISOString(),
    updatedAt: record.events[record.events.length - 1]?.at ?? new Date().toISOString(),
  };
}

export function createWorkspaceRecord(
  program: ProgramItem,
  profile: ProfileRecord,
  contextId: string,
  snapshotHash: string,
  evaluatedContext?: { region?: string; age?: string }
): WorkspaceRecord {
  const now = new Date().toISOString();
  const docs = deriveDocumentsForProgram(program);
  const uuidLike = `${snapshotHash.slice(0, 8)}-${contextId.slice(0, 4)}-4${snapshotHash.slice(12, 15)}-8${contextId.slice(4, 7)}-${snapshotHash.slice(16, 28)}`;

  return {
    version: 1,
    id: uuidLike,
    programId: program.id,
    profileId: profile.id,
    createdFromEligibilityContext: {
      status: 'MATCH',
      region: evaluatedContext?.region ?? profile.region,
      age: evaluatedContext?.age ?? profile.age,
      contextId,
      snapshotHash,
    },
    checklist: program.checks.map((item, idx) => ({
      ...item,
      id: idx,
      provenance: 'AI_SUGGESTED',
    })),
    documents: docs,
    events: [{ type: 'created', at: now, snapshotHash }],
  };
}

export function buildErasedPrivacyState(
  prev: PrivacyState,
  deletedKeys: number,
  verificationHash: string,
  at: string = new Date().toISOString()
): PrivacyState {
  const receipt: ErasureReceipt = {
    id: `erasure-${Date.now()}`,
    at,
    scope: '신청 스페이스 · 커스텀 프로필 일괄 삭제',
    deletedKeys,
    verificationHash,
  };
  return {
    ...DEFAULT_PRIVACY_STATE,
    consents: prev.consents,
    withdrawnSensitive: prev.withdrawnSensitive,
    erasureReceipts: [receipt, ...prev.erasureReceipts].slice(0, 10),
  };
}

export function loadAllWorkspaces(): WorkspaceRecord[] {
  const list: WorkspaceRecord[] = [];
  let len = 0;
  try {
    len = localStorage.length;
  } catch {
    return [];
  }
  for (let i = 0; i < len; i++) {
    try {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(WORKSPACE_PREFIX)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as WorkspaceRecord;
      if (
        parsed &&
        parsed.version === 1 &&
        typeof parsed.programId === 'string' &&
        parsed.programId.length > 0 &&
        typeof parsed.profileId === 'string' &&
        parsed.profileId.length > 0 &&
        Array.isArray(parsed.events) &&
        Array.isArray(parsed.checklist) &&
        Array.isArray(parsed.documents)
      ) {
        list.push(parsed);
      }
    } catch {
      // Skip malformed workspace JSON entry and continue reading remaining records
      continue;
    }
  }
  return list.sort((a, b) => {
    const aTime = a.events[a.events.length - 1]?.at ?? '';
    const bTime = b.events[b.events.length - 1]?.at ?? '';
    return bTime.localeCompare(aTime);
  });
}

export function saveWorkspaceRecord(record: WorkspaceRecord): void {
  try {
    localStorage.setItem(workspaceStorageKey(record.programId, record.profileId), JSON.stringify(record));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function deleteWorkspaceRecord(programId: string, profileId: string): void {
  try {
    localStorage.removeItem(workspaceStorageKey(programId, profileId));
  } catch {
    // Ignore
  }
}

export function loadProfiles(): ProfileRecord[] {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILES;
    const parsed = JSON.parse(raw) as ProfileRecord[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PROFILES;
    return parsed;
  } catch {
    return DEFAULT_PROFILES;
  }
}

export function saveProfiles(profiles: ProfileRecord[]): void {
  try {
    localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore
  }
}

export function loadPrivacyState(): PrivacyState {
  try {
    const raw = localStorage.getItem(PRIVACY_STORAGE_KEY);
    if (!raw) return DEFAULT_PRIVACY_STATE;
    const parsed = JSON.parse(raw) as PrivacyState;
    if (!parsed?.consents) return DEFAULT_PRIVACY_STATE;
    return parsed;
  } catch {
    return DEFAULT_PRIVACY_STATE;
  }
}

export function savePrivacyState(state: PrivacyState): void {
  try {
    localStorage.setItem(PRIVACY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export function inspectStorageFootprint(lang: 'ko' | 'en' = 'ko'): { key: string; bytes: number; category: string }[] {
  const rows: { key: string; bytes: number; category: string }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(STORAGE_NAMESPACE)) continue;
      const val = localStorage.getItem(key) ?? '';
      const bytes = new Blob([val]).size;
      const category = key.startsWith(WORKSPACE_PREFIX)
        ? lang === 'en'
          ? 'Application workspace'
          : '신청 스페이스'
        : key === PROFILES_STORAGE_KEY
        ? lang === 'en'
          ? 'Virtual profiles'
          : '가상 프로필'
        : key === 'onall.studio.lang.v1'
        ? lang === 'en'
          ? 'Language preference'
          : '언어 설정'
        : lang === 'en'
        ? 'Privacy & consents'
        : '개인정보·동의';
      rows.push({ key, bytes, category });
    }
  } catch {
    return [];
  }
  return rows.sort((a, b) => b.bytes - a.bytes);
}

export function formatKoreanDateTime(iso: string, lang: 'ko' | 'en' = 'ko'): string {
  try {
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ko-KR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
