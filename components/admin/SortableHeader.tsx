'use client';

import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export type SortDirection = 'asc' | 'desc';

export interface SortConfig<K extends string> {
  key: K;
  direction: SortDirection;
}

export function toggleSort<K extends string>(
  current: SortConfig<K> | null,
  key: K
): SortConfig<K> {
  if (current && current.key === key) {
    return { key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
  }
  return { key, direction: 'asc' };
}

interface SortableHeaderProps<K extends string> {
  label: string;
  sortKey: K;
  sortConfig: SortConfig<K> | null;
  onSort: (key: K) => void;
  className?: string;
}

export default function SortableHeader<K extends string>({
  label,
  sortKey,
  sortConfig,
  onSort,
  className = '',
}: SortableHeaderProps<K>) {
  const isActive = sortConfig?.key === sortKey;
  const direction = isActive ? sortConfig.direction : null;

  return (
    <th className={`py-3 px-4 font-bold whitespace-nowrap ${className}`}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider cursor-pointer select-none transition-colors ${
          isActive ? 'text-[#003853]' : 'hover:text-[#003853]'
        }`}
      >
        <span>{label}</span>
        {direction === 'asc' ? (
          <ArrowUp className="w-3.5 h-3.5 text-[#db5576]" />
        ) : direction === 'desc' ? (
          <ArrowDown className="w-3.5 h-3.5 text-[#db5576]" />
        ) : (
          <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />
        )}
      </button>
    </th>
  );
}
