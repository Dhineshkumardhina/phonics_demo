import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'primary', size = 'md', fullWidth = false, children, ...props }, ref) => {
    const baseStyle = 'inline-flex items-center justify-center rounded-md font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-brand-yellow disabled:opacity-50 disabled:pointer-events-none cursor-pointer active:scale-[0.98] shadow-sm';
    
    const variants = {
      primary: 'bg-brand-yellow text-brand-navy hover:bg-yellow-400 font-bold',
      secondary: 'bg-brand-navy text-white hover:bg-brand-blue font-bold',
      outline: 'border-2 border-brand-navy text-brand-navy hover:bg-brand-navy hover:text-white font-bold',
      danger: 'bg-red-600 text-white hover:bg-red-700 font-bold',
    };
    
    const sizes = {
      sm: 'h-9 px-4 text-sm',
      md: 'h-11 px-6 text-base',
      lg: 'h-14 px-8 text-lg',
    };
    
    const classes = `${baseStyle} ${variants[variant]} ${sizes[size]} ${fullWidth ? 'w-full' : ''} ${className}`;
    
    return (
      <button ref={ref} className={classes} {...props}>
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
