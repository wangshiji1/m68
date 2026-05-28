import type { RiskLevel } from '../../shared/types';
import { RiskLevelLabels } from '../../shared/types';
import { cn } from '../lib/utils';

interface RiskBadgeProps {
  level: RiskLevel;
  showLabel?: boolean;
}

export default function RiskBadge({ level, showLabel = true }: RiskBadgeProps) {
  const badgeClasses = {
    high: 'risk-badge-high',
    medium: 'risk-badge-medium',
    low: 'risk-badge-low',
    none: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600',
  };

  const dotColors = {
    high: 'bg-risk-high',
    medium: 'bg-risk-medium',
    low: 'bg-risk-low',
    none: 'bg-slate-400',
  };

  return (
    <span className={cn(badgeClasses[level])}>
      <span className={cn('w-1.5 h-1.5 rounded-full mr-1.5', dotColors[level])} />
      {showLabel && RiskLevelLabels[level]}
    </span>
  );
}
