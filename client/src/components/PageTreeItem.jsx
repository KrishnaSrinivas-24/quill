import { memo } from 'react';
import { Link } from 'react-router-dom';

function PageTreeItem({ node, depth, activeId, expanded, onToggle, onAddChild, onTrash }) {
  const hasChildren = node.children.length > 0;
  const isOpen = expanded.has(node.id);
  const isActive = node.id === activeId;

  return (
    <li role="treeitem" aria-expanded={hasChildren ? isOpen : undefined} aria-selected={isActive}>
      <div className={`tree-row${isActive ? ' active' : ''}`} style={{ paddingLeft: 6 + depth * 14 }}>
        <button
          className="icon-btn chevron"
          onClick={() => onToggle(node.id)}
          aria-label={isOpen ? `Collapse ${node.title}` : `Expand ${node.title}`}
          disabled={!hasChildren}
        >
          {hasChildren ? (isOpen ? '▾' : '▸') : '·'}
        </button>
        <Link to={`/p/${node.id}`} className="tree-link" aria-current={isActive ? 'page' : undefined}>
          <span className="tree-icon" aria-hidden="true">{node.icon}</span>
          <span className="tree-title">{node.title || 'Untitled'}</span>
        </Link>
        <span className="tree-actions">
          <button className="icon-btn" onClick={() => onAddChild(node.id)} aria-label={`Add a page inside ${node.title}`} title="Add sub-page">+</button>
          <button className="icon-btn" onClick={() => onTrash(node.id)} aria-label={`Move ${node.title} to trash`} title="Move to trash">🗑</button>
        </span>
      </div>
      {hasChildren && isOpen && (
        <ul role="group">
          {node.children.map((child) => (
            <PageTreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              activeId={activeId}
              expanded={expanded}
              onToggle={onToggle}
              onAddChild={onAddChild}
              onTrash={onTrash}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default memo(PageTreeItem);
