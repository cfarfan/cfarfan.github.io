import React, { useState, useRef, useEffect } from 'react';
import { ActionButton } from './action-button';

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  variant?: 'default' | 'small';
  className?: string;
  disabled?: boolean;
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  text,
  label = 'COPY',
  copiedLabel = 'COPIED ✓',
  variant = 'small',
  className = '',
  disabled = false,
}) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (!text || disabled) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback for restricted clipboard contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <ActionButton
      type="button"
      variant={variant}
      disabled={disabled || !text}
      onClick={() => void handleCopy()}
      className={`${copied ? '!bg-[var(--hero)] !text-[var(--hero-ink)]' : ''} ${className}`}
    >
      {copied ? copiedLabel : label}
    </ActionButton>
  );
};
