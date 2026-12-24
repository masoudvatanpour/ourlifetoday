const variants = {
  primary: 'primary',
  quiet: 'olt-quiet',
  danger: 'ui-btn ui-btn-danger',
};

export default function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  return (
    <button type={type} className={`${variants[variant] || variants.primary} ${className}`.trim()} {...props}>
      {children}
    </button>
  );
}
