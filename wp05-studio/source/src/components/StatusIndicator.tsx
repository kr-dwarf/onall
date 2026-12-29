import { CheckCircle2, HelpCircle, XCircle, ShieldCheck, ShieldAlert, ShieldQuestion } from 'lucide-react';
import { EligibilityDecision, GateStatus } from '../engine/eligibility';
import { Lang } from '../i18n/locale';

interface DecisionTextProps {
  decision: EligibilityDecision;
  lang?: Lang;
  showCode?: boolean;
  size?: 'sm' | 'md';
}

export function DecisionText({
  decision,
  lang = 'ko',
  showCode = false,
  size = 'sm',
}: DecisionTextProps) {
  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const textClass = size === 'sm' ? 'text-xs' : 'text-sm';

  if (decision === 'MATCH') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-semibold text-[#15803D] whitespace-nowrap shrink-0 ${textClass}`}
      >
        <CheckCircle2 className={iconSize} aria-hidden="true" />
        <span>{lang === 'en' ? 'Match' : '조건 일치'}</span>
        {showCode && <span className="font-mono text-[11px] font-medium opacity-75">MATCH</span>}
      </span>
    );
  }
  if (decision === 'UNKNOWN') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-semibold text-[#B45309] whitespace-nowrap shrink-0 ${textClass}`}
      >
        <HelpCircle className={iconSize} aria-hidden="true" />
        <span>{lang === 'en' ? 'Needs more info' : '추가 확인'}</span>
        {showCode && <span className="font-mono text-[11px] font-medium opacity-75">UNKNOWN</span>}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold text-[#B91C1C] whitespace-nowrap shrink-0 ${textClass}`}
    >
      <XCircle className={iconSize} aria-hidden="true" />
      <span>{lang === 'en' ? 'Does not match' : '조건 미충족'}</span>
      {showCode && <span className="font-mono text-[11px] font-medium opacity-75">NO_MATCH</span>}
    </span>
  );
}

export function GateStatusText({ status }: { status: GateStatus }) {
  if (status === 'PASS') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold font-mono text-[#15803D] whitespace-nowrap shrink-0">
        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
        <span>PASS</span>
      </span>
    );
  }
  if (status === 'UNKNOWN') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold font-mono text-[#B45309] whitespace-nowrap shrink-0">
        <ShieldQuestion className="w-3.5 h-3.5" aria-hidden="true" />
        <span>UNKNOWN</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold font-mono text-[#B91C1C] whitespace-nowrap shrink-0">
      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
      <span>FAIL</span>
    </span>
  );
}
