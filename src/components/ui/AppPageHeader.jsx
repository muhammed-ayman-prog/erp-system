export default function AppPageHeader({
  title,
  subtitle,
  icon,
  actions,
  children,
  style = {},
}) {
  return (
    <header className="aps-page-header" style={style}>
      <div className="aps-page-header-copy">
        {(icon || title) && (
          <div className="aps-page-header-title-row">
            {icon && <span className="aps-page-header-icon">{icon}</span>}
            {title && <h1 className="aps-page-title">{title}</h1>}
          </div>
        )}
        {subtitle && <p className="aps-page-subtitle">{subtitle}</p>}
        {children}
      </div>

      {actions && <div className="aps-page-header-actions">{actions}</div>}
    </header>
  );
}
