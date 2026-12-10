import Icon from './Icon';

interface EmptyStateProps {
  icon: 'spark' | 'people' | 'memory';
  title: string;
  description: string;
  action: string;
  onAction: () => void;
}

export default function EmptyState({ icon, title, description, action, onAction }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon name={icon} size={23} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      <button className="button button-outline" onClick={onAction}>
        <Icon name="plus" size={16} />
        {action}
      </button>
    </div>
  );
}
