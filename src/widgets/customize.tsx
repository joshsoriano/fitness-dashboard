import { Arrow, type WidgetProps } from './shared';

export function Customize({ moduleCount, onCustomize }: WidgetProps) {
  return (
    <button className="customize" onClick={onCustomize}>
      <span className="round"><Arrow /></span>
      <strong>Custom<br />dashboard</strong>
      <span>{moduleCount} modules</span>
    </button>
  );
}
