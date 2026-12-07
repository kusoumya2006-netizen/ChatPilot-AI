import React from 'react';

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  subtitle,
  actions,
}) => {
  return (
    <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
      <div className="space-y-1.5 min-w-0">
        <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#96939A]">
          {eyebrow}
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl lg:text-[2.15rem] font-semibold tracking-[-0.02em] text-[#F4F0EB] leading-[1.12]">
          {title}
        </h1>
        {subtitle && (
          <p className="font-sans text-sm text-[#96939A] max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {actions}
        </div>
      )}
    </header>
  );
};
