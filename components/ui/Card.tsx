import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export const Card: React.FC<CardProps> = ({ children, className = '', ...props }) => {
  return (
    <div
      className={`bg-white dark:bg-[#152139] border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-[0_2px_4px_#11264b04] transition-colors duration-200 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
