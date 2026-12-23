import React from 'react';
import { Input } from '@grafana/ui';

interface Props {
  id: string;
  value: string;
  placeholder?: string;
  onCommit: (value: string) => void;
}

/** Applies its text on Enter or when it is left, because every change to an option draws the panel again. */
export const TextInput = ({ id, value, placeholder, onCommit }: Props) => (
  <Input
    // The value can also change from outside, as when an edit is undone.
    key={value}
    id={id}
    defaultValue={value}
    placeholder={placeholder}
    onBlur={({ currentTarget }) => currentTarget.value !== value && onCommit(currentTarget.value)}
    onKeyDown={({ key, currentTarget }) => key === 'Enter' && currentTarget.blur()}
  />
);
