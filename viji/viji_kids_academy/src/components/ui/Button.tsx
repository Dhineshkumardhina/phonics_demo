import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant, size = 'md', fullWidth = false, children, ...props }, ref) => {
    const baseStyle = 'inline-flex items-center justify-center rounded-md font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-brand-yellow disabled:opacity-50 disabled:pointer-events-none cursor-pointer active:scale-[0.98] shadow-sm';
    
    // Automatically infer variant if explicit background/border is passed in className
    let resolvedVariant = variant;
    if (!resolvedVariant) {
      if (className.includes('bg-brand-navy') || className.includes('bg-slate-800') || className.includes('bg-slate-900') || className.includes('bg-emerald')) {
        resolvedVariant = 'secondary';
      } else if (className.includes('border-') || className.includes('border ')) {
        resolvedVariant = 'outline';
      } else {
        resolvedVariant = 'primary';
      }
    }

    const variants = {
      primary: 'bg-brand-yellow text-brand-navy hover:bg-yellow-400 font-bold',
      secondary: 'bg-brand-navy text-white hover:bg-slate-800 font-bold',
      outline: 'border-2 border-brand-navy text-brand-navy hover:bg-brand-navy hover:text-white font-bold',
      danger: 'bg-red-600 text-white hover:bg-red-700 font-bold',
    };
    
    const sizes = {
      sm: 'h-9 px-4 text-sm',
      md: 'h-11 px-6 text-base',
      lg: 'h-14 px-8 text-lg',
    };

    let variantClasses = variants[resolvedVariant];
    // Strip default background if className defines its own background
    if (className.includes('bg-')) {
      variantClasses = variantClasses.replace(/bg-[^\s]+|hover:bg-[^\s]+/g, '').trim();
    }
    // Strip default text color if className defines its own text color
    if (className.includes('text-')) {
      variantClasses = variantClasses.replace(/text-[^\s]+|hover:text-[^\s]+/g, '').trim();
    }
    
    const classes = `${baseStyle} ${variantClasses} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`.replace(/\s+/g, ' ').trim();
    
    return (
      <button ref={ref} className={classes} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
