'use client';

import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { motion } from 'framer-motion';

export const cn = (...inputs: Parameters<typeof clsx>) => twMerge(clsx(inputs));

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', children, disabled, ...props }, ref) => {
    const base = 'inline-flex items-center justify-center font-bold rounded-full transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]';
    
    const variants: Record<ButtonVariant, string> = {
      primary: 'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-dark)] shadow-sm',
      secondary: 'bg-[var(--color-primary-light)] text-[var(--color-primary)] hover:brightness-95 shadow-sm',
      outline: 'bg-transparent border-2 border-[var(--color-primary)] text-[var(--color-primary)] hover:bg-[var(--color-primary-light)]',
      ghost: 'bg-transparent text-[var(--color-text)] hover:bg-[var(--color-border-light)]',
      danger: 'bg-[var(--color-accent)] text-white hover:bg-[#A0340A]',
    };
    
    const sizes: Record<ButtonSize, string> = {
      sm: 'px-3.5 py-2 text-xs gap-1.5 min-h-[40px]',
      md: 'px-5 py-2.5 text-[15px] gap-2 min-h-[48px]',
      lg: 'px-6 py-3 text-[15px] gap-2.5 min-h-[52px]',
      icon: 'p-2.5 min-w-[48px] min-h-[48px]',
    };
    
    return (
      <button
        ref={ref}
        className={cn(base, variants[variant], sizes[size], className)}
        disabled={disabled}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'bg-[var(--color-bg-elevated)] rounded-[20px] border border-[#A9BFB5]/40 shadow-[var(--shadow-sm)]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
);
Card.displayName = 'Card';

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('px-5 py-4 border-b border-[var(--color-border-light)]', className)}
      {...props}
    >
      {children}
    </div>
  )
);
CardHeader.displayName = 'CardHeader';

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn('p-5', className)} {...props}>
      {children}
    </div>
  )
);
CardContent.displayName = 'CardContent';

export const Badge = React.forwardRef<HTMLSpanElement, React.HTMLAttributes<HTMLSpanElement> & { variant?: 'default' | 'nonveg' | 'success' | 'warning' }>(
  ({ className, variant = 'default', children, ...props }, ref) => {
    const variants = {
      default: 'bg-[var(--color-border-light)] text-[var(--color-text)]',
      nonveg: 'bg-[var(--color-accent-light)] text-[var(--color-accent)] border border-[var(--color-accent)]/30',
      success: 'bg-[var(--color-primary-light)] text-[var(--color-primary)]',
      warning: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300',
    };
    
    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0',
          variants[variant],
          className
        )}
        {...props}
      >
        {children}
      </span>
    );
  }
);
Badge.displayName = 'Badge';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, ...props }, ref) => (
    <div className="w-full space-y-1.5">
      {label && (
        <label className="block text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
          {label}
        </label>
      )}
      <input
        ref={ref}
        className={cn(
          'w-full px-4 py-3 rounded-xl bg-[var(--color-bg)] border-2 text-[var(--color-text)] placeholder-[var(--color-text-muted)]',
          'transition-all duration-150',
          'focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)]',
          'disabled:bg-[var(--color-border-light)] disabled:cursor-not-allowed',
          error && 'border-[var(--color-accent)] focus:border-[var(--color-accent)] focus:ring-[var(--color-accent)]',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-[var(--color-accent)]">{error}</p>}
    </div>
  )
);
Input.displayName = 'Input';

export const Sheet = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { open: boolean; onClose: () => void; title?: string }>(
  ({ open, onClose, title = 'Details', children, className, ...props }, ref) => {
    if (!open) return null;
    
    return (
      <>
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 animate-fade-in"
          onClick={onClose}
          aria-hidden="true"
        />
        <div
          ref={ref}
          role="dialog"
          aria-modal="true"
          className={cn(
            'fixed bottom-0 left-0 right-0 z-50 bg-[var(--color-bg-elevated)] rounded-t-3xl shadow-[var(--shadow-lg)] border-t border-[var(--color-border-light)] animate-slide-up max-h-[85vh] flex flex-col',
            className
          )}
          {...props}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border-light)] sticky top-0 bg-[var(--color-bg-elevated)] z-10">
            <h2 className="text-lg font-bold text-[var(--color-text)]">{title}</h2>
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-5">{children}</div>
        </div>
      </>
    );
  }
);
Sheet.displayName = 'Sheet';

type TabsVariant = 'default' | 'segmented' | 'pills';

interface TabsProps {
  tabs: { id: string; label: string; icon?: React.ReactNode }[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
  variant?: TabsVariant;
}

export const Tabs = ({ 
  tabs, 
  activeTab, 
  onChange, 
  className,
  variant = 'default'
}: TabsProps) => {
  const variants = {
    default: 'bg-[var(--color-bg)] p-1 rounded-2xl border border-[var(--color-border-light)]',
    segmented: 'bg-[var(--color-border-light)] p-1 rounded-xl',
    pills: 'bg-transparent',
  };
  
  return (
    <div className={cn('flex items-center gap-1', variants[variant], className)} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            'flex-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1.5 py-2 min-h-[48px] rounded-xl text-[12px] font-semibold leading-tight transition-all duration-150 whitespace-nowrap min-w-0 cursor-pointer',
            activeTab === tab.id
              ? 'bg-[var(--color-primary)] text-white shadow-sm'
              : 'text-[#4A6358] hover:text-[var(--color-text)] hover:bg-[var(--color-border-light)]',
            variant === 'pills' && 'px-3.5 py-2 rounded-full text-[13px] flex-row flex-initial'
          )}
        >
          {tab.icon && <span className="w-4 h-4 shrink-0 flex items-center justify-center">{tab.icon}</span>}
          <span>{tab.label}</span>
        </button>
      ))}
    </div>
  );
};

export const Avatar = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { src?: string; alt?: string; size?: 'sm' | 'md' | 'lg' | 'xl' }>(
  ({ className, src, alt, size = 'md', children, ...props }, ref) => {
    const sizes = {
      sm: 'w-8 h-8 text-xs',
      md: 'w-10 h-10 text-sm',
      lg: 'w-12 h-12 text-base',
      xl: 'w-16 h-16 text-lg',
    };
    
    return (
      <div
        ref={ref}
        className={cn(
          'rounded-full bg-[var(--color-primary-light)] flex items-center justify-center overflow-hidden font-bold text-[var(--color-primary)]',
          sizes[size],
          className
        )}
        {...props}
      >
        {src ? <img src={src} alt={alt} className="w-full h-full object-cover" /> : children}
      </div>
    );
  }
);
Avatar.displayName = 'Avatar';

export const Separator = ({ className, orientation = 'horizontal' }: { className?: string; orientation?: 'horizontal' | 'vertical' }) => (
  <hr
    className={cn(
      'bg-[var(--color-border-light)] border-0',
      orientation === 'horizontal' ? 'w-full h-px' : 'h-full w-px',
      className
    )}
  />
);

export const Tooltip = ({ children, content, position = 'top' }: { 
  children: React.ReactElement; 
  content: string; 
  position?: 'top' | 'bottom' | 'left' | 'right';
}) => {
  const [visible, setVisible] = React.useState(false);
  
  const positions = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };
  
  const arrows = {
    top: 'border-t-[var(--color-text)]',
    bottom: 'border-b-[var(--color-text)]',
    left: 'border-l-[var(--color-text)]',
    right: 'border-r-[var(--color-text)]',
  };
  
  return (
    <div className="relative inline-block" onMouseEnter={() => setVisible(true)} onMouseLeave={() => setVisible(false)}>
      {React.cloneElement(children, { 'aria-describedby': visible ? 'tooltip' : undefined })}
      {visible && (
        <div
          id="tooltip"
          role="tooltip"
          className={cn(
            'absolute z-50 px-2.5 py-1.5 rounded-lg bg-[var(--color-text)] text-[var(--color-bg)] text-xs font-medium whitespace-nowrap shadow-[var(--shadow-md)] animate-fade-in pointer-events-none',
            positions[position]
          )}
          style={{ transformOrigin: position === 'top' ? 'bottom' : position === 'bottom' ? 'top' : 'center' }}
        >
          {content}
          <div className={cn('absolute w-0 h-0 border-4 border-transparent', arrows[position], {
            top: 'top-full left-1/2 -translate-x-1/2',
            bottom: 'bottom-full left-1/2 -translate-x-1/2',
            left: 'left-full top-1/2 -translate-y-1/2',
            right: 'right-full top-1/2 -translate-y-1/2',
          }[position])} />
        </div>
      )}
    </div>
  );
};

export const Skeleton = ({ className, variant = 'text', lines = 1 }: { 
  className?: string; 
  variant?: 'text' | 'circular' | 'rectangular';
  lines?: number;
}) => {
  const base = 'animate-pulse bg-[var(--color-border-light)] rounded';
  
  if (variant === 'circular') {
    return <div className={cn(base, 'rounded-full', className)} />;
  }
  
  if (variant === 'rectangular') {
    return <div className={cn(base, 'rounded-xl', className)} />;
  }
  
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className={cn(base, 'h-4 rounded', i === lines - 1 ? 'w-3/4' : 'w-full')} />
      ))}
    </div>
  );
};

export const EmptyState = ({ 
  icon, 
  title, 
  description, 
  action 
}: { 
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) => (
  <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
    <div className="w-16 h-16 rounded-2xl bg-[var(--color-primary-light)] flex items-center justify-center text-2xl mb-4">
      {icon}
    </div>
    <h3 className="text-lg font-bold text-[var(--color-text)]">{title}</h3>
    {description && <p className="text-sm text-[var(--color-text-muted)] mt-1 max-w-xs">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const PageTransition = ({ children }: { children: React.ReactNode }) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -8 }}
    transition={{ duration: 0.2, ease: 'easeOut' }}
  >
    {children}
  </motion.div>
);