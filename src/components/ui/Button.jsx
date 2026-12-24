import { forwardRef } from 'react';

const variants = {
  primary: 'primary',
  quiet: 'olt-quiet',
  danger: 'ui-btn ui-btn-danger',
};

const Button = forwardRef(function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  children,
  ...props
}, ref) {
  return (
    <button ref={ref} type={type} className={`${variants[variant] || variants.primary} ${className}`.trim()} {...props}>
      {children}
    </button>
  );
});

export default Button;
