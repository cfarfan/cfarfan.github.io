import React from 'react';

interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
}

export const Label: React.FC<LabelProps> = ({ className = '', children, ...props }) => {
    return (
        <label className={`font-mono text-[9px] font-black opacity-30 uppercase mb-2 block tracking-widest ${className}`} {...props}>
            {children}
        </label>
    );
};
