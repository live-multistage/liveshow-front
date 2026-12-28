'use client';

import { Search, X } from 'lucide-react';
import styles from './PosterControls.module.scss';

export function PosterBar({ children }: { children: React.ReactNode }) {
  return <div className={styles.bar}>{children}</div>;
}

interface SearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  clearLabel: string;
  maxLength?: number;
  /** Sits beside the field, such as the sort select. */
  children?: React.ReactNode;
}

export function PosterSearch({ value, onChange, placeholder, clearLabel, maxLength, children }: SearchProps) {
  return (
    <div className={styles.tools}>
      <div className={styles.search}>
        <Search size={18} aria-hidden="true" />
        <input
          type="search"
          value={value}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
        />
        {value && (
          <button type="button" className={styles.clear} onClick={() => onChange('')} aria-label={clearLabel}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

export interface PosterFilter<T extends string> {
  id: T;
  label: string;
  /** Undefined while it loads. */
  count?: number;
  /** Formatted count, when it is not the plain number. */
  countLabel?: string;
}

interface FiltersProps<T extends string> {
  label: string;
  filters: PosterFilter<T>[];
  /** Always listed, even at zero. */
  allId: T;
  value: T;
  onChange: (id: T) => void;
}

/** A filter that would find nothing is not offered; with nothing left to choose, the row goes too. */
export function PosterFilters<T extends string>({ label, filters, allId, value, onChange }: FiltersProps<T>) {
  const offered = filters.filter((f) => f.count !== 0 || f.id === allId || f.id === value);
  if (offered.length < 2) return null;

  return (
    <div className={styles.filters} role="group" aria-label={label}>
      {offered.map((f) => (
        <button key={f.id} type="button" aria-pressed={f.id === value} onClick={() => onChange(f.id)}>
          {f.label}
          {f.count !== undefined && <span>{f.countLabel ?? f.count}</span>}
        </button>
      ))}
    </div>
  );
}
