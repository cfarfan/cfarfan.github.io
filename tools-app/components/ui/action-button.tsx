import React from 'react';

interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'small';
}

export const ActionButton: React.FC<ActionButtonProps> = ({
  className = '',
  variant = 'default',
  children,
  ...props
}) => {
  const baseStyle = 'luke-button';
  const variantStyle = variant === 'small' ? '!py-1 !px-2.5 !text-[10px]' : '';

  return (
    <button className={`${baseStyle} ${variantStyle} ${className}`} {...props}>
      {children}
    </button>
  );
};
