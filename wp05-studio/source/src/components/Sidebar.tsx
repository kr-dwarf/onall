import {
  Compass,
  FolderKanban,
  SlidersHorizontal,
  Scale,
  Cpu,
  ShieldCheck,
  X,
  UserCheck,
  Building2,
} from 'lucide-react';
import { ProfileRecord } from '../data/onallCatalog';
import { getAgeLabel, getLocalizedProfileLabel, getRegionLabel, Lang } from '../i18n/locale';

export type NavSection =
  | 'explore'
  | 'detail'
  | 'workspace'
  | 'profiles'
  | 'compare'
  | 'ai-mcp'
  | 'trust';

interface SidebarProps {
  lang: Lang;
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  workspaceCount: number;
  compareCount: number;
  activeProfile: ProfileRecord;
  driftCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  lang,
  activeSection,
  onNavigate,
  workspaceCount,
  compareCount,
  activeProfile,
  driftCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const isEn = lang === 'en';
  const navItems: {
    id: NavSection;
    label: string;
    icon: typeof Compass;
    count?: number;
    accent?: boolean;
  }[] = [
    { id: 'explore', label: isEn ? 'Explore & Intake' : '탐색 · 상황 진단', icon: Compass },
    {
      id: 'workspace',
      label: isEn ? 'Application Spaces' : '내 신청 스페이스',
      icon: FolderKanban,
      count: workspaceCount,
    },
    {
      id: 'profiles',
      label: isEn ? 'Profiles & Simulator' : '프로필 · 시뮬레이터',
      icon: SlidersHorizontal,
    },
    {
      id: 'compare',
      label: isEn ? 'Compare & Overlaps' : '지원 비교 · 중복 점검',
      icon: Scale,
      count: compareCount,
    },
    { id: 'ai-mcp', label: isEn ? 'Personal AI · MCP/API' : '개인 AI · MCP/API', icon: Cpu },
    {
      id: 'trust',
      label: isEn ? 'Provenance & Privacy' : '출처 · 개인정보 관리',
      icon: ShieldCheck,
      count: driftCount || undefined,
      accent: driftCount > 0,
    },
  ];

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    onCloseMobile();
  };

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-[#DCE6E0]">
      {/* Brand Lockup */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#DCE6E0] shrink-0">
        <button
          type="button"
          onClick={() => handleSelect('explore')}
          className="inline-flex items-center gap-2.5 text-left focus-visible:rounded-md"
        >
          <span className="grid grid-cols-2 gap-[3px] shrink-0" aria-hidden="true">
            <span className="w-2 h-2 rounded-[2px] bg-[#146A53]" />
            <span className="w-2 h-2 rounded-[2px] bg-[#79B7A3]" />
            <span className="w-2 h-2 rounded-[2px] bg-[#146A53]" />
            <span className="w-2 h-2 rounded-[2px] bg-[#146A53]" />
          </span>
          <span className="text-[21px] font-extrabold tracking-[-0.045em] text-[#122B25] whitespace-nowrap">
            ON<span className="text-[#146A53]">:</span>ALL
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={isEn ? 'Close sidebar' : '사이드바 닫기'}
          className="lg:hidden p-1.5 text-[#52665E] hover:text-[#122B25] rounded-md"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav
        className="flex-1 px-3 py-4 space-y-1 overflow-y-auto"
        aria-label={isEn ? 'Primary navigation' : '주 메뉴'}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeSection === item.id || (item.id === 'explore' && activeSection === 'detail');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#EBF5F0] text-[#10533F] font-semibold'
                  : 'text-[#52665E] hover:bg-[#F6F8F7] hover:text-[#122B25]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#146A53]' : 'text-[#6A7F76]'}`}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    item.accent
                      ? 'text-[#B45309] font-semibold'
                      : isActive
                      ? 'text-[#10533F] font-semibold'
                      : 'text-[#6A7F76]'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Profile Context Footer */}
      <div className="p-4 border-t border-[#DCE6E0] bg-[#FAFDFB] shrink-0">
        <div className="text-[11px] font-medium text-[#52665E] mb-1.5">
          {isEn ? 'Active evaluation profile' : '현재 평가 기준 프로필'}
        </div>
        <button
          type="button"
          onClick={() => handleSelect('profiles')}
          className="w-full text-left p-2.5 rounded-md border border-[#DCE6E0] bg-white hover:border-[#146A53] transition-colors"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#122B25]">
            {activeProfile.kind === 'business' ? (
              <Building2 className="w-4 h-4 text-[#146A53] shrink-0" aria-hidden="true" />
            ) : (
              <UserCheck className="w-4 h-4 text-[#146A53] shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{getLocalizedProfileLabel(activeProfile, lang)}</span>
          </div>
          <div className="mt-1 text-xs text-[#52665E] truncate tabular-nums">
            {getRegionLabel(activeProfile.region, lang)} · {getAgeLabel(activeProfile.age, lang)}
          </div>
        </button>
        <p className="mt-3 text-[11px] leading-relaxed text-[#6A7F76]">
          {isEn
            ? '12 synthetic samples · evaluated locally in browser. Verify live eligibility on official sites.'
            : '합성 샘플 12건 · 로컬 브라우저 계산. 실제 신청 요건은 공식 포털에서 확인하세요.'}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[256px] shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#122B25]/35"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full">{content}</aside>
        </div>
      )}
    </>
  );
}
