import { ChevronDown } from 'lucide-react';

export default function ConnectionSection({title, subtitle, onToggle, children}) {
  return <details className="panel connection-section" onToggle={onToggle}>
    <summary>
      <span><strong>{title}</strong> <span className="connection-subtitle">· {subtitle}</span></span>
      <ChevronDown size={20} aria-hidden="true"/>
    </summary>
    <div className="connection-body">{children}</div>
  </details>;
}
