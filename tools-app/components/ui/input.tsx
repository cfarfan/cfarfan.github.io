import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement | HTMLTextAreaElement> {
  multiline?: boolean;
}

export const Input: React.FC<InputProps> = ({ multiline, className = '', ...props }) => {
  const baseStyle =
    'w-full bg-transparent border-2 border-current rounded-xl p-4 font-mono text-sm outline-none transition-all placeholder:opacity-40';

  if (multiline) {
    return (
      <textarea
        className={`${baseStyle} ${className}`}
        {...(props as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
      />
    );
  }
  return (
    <input
      className={`${baseStyle} ${className}`}
      {...(props as React.InputHTMLAttributes<HTMLInputElement>)}
    />
  );
};
