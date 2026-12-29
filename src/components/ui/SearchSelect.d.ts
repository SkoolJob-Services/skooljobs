import type { ReactElement } from "react";

export interface SearchSelectProps {
  value?: string | null;
  onChange?: (value: string) => void;
  options: { label: string; value: string; disabled?: boolean }[];
  placeholder?: string;
  noResultsText?: string;
  className?: string;
  disabled?: boolean;
  [prop: string]: unknown;
}

export default function SearchSelect(props: SearchSelectProps): ReactElement;
