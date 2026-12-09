/**
 * Responsive Layout Components
 * Professional page layouts with mobile-first design
 */

/**
 * Page Container - Main wrapper for page content
 */
export const PageContainer = ({
  children,
  title,
  description,
  actions,
  className = "",
}) => (
  <div >
    {/* Page Header */}
    {(title || description || actions) && (
      <div >
        <div >
          <div >
            {title && (
              <h1 >{title}</h1>
            )}
            {description && (
              <p >
                {description}
              </p>
            )}
          </div>
          {actions && <div >{actions}</div>}
        </div>
      </div>
    )}

    {/* Page Content */}
    <main >{children}</main>
  </div>
);

/**
 * Content Section - For organizing page content
 */
export const ContentSection = ({
  title,
  subtitle,
  children,
  className = "",
}) => (
  <div >
    {title && (
      <div >
        <p >Section</p>
        <h2 >{title}</h2>
        {subtitle && <p >{subtitle}</p>}
      </div>
    )}
    {children}
  </div>
);

/**
 * Two Column Layout
 */
export const TwoColumnLayout = ({
  left,
  right,
  leftClassName = "md:w-1/3",
  rightClassName = "md:w-2/3",
  gap = 6,
  className = "",
}) => (
  <div


  >
    <div >{left}</div>
    <div >{right}</div>
  </div>
);

/**
 * Three Column Layout
 */
export const ThreeColumnLayout = ({ columns, gap = 6, className = "" }) => (
  <div


  >
    {columns.map((col, idx) => (
      <div key={idx}>{col}</div>
    ))}
  </div>
);

/**
 * Stats Card Layout
 */
export const StatsGrid = ({ stats }) => (
  <div >
    {stats.map((stat, idx) => (
      <div key={idx} >
        <div >
          <div>
            <p >{stat.label}</p>
            <p >
              {stat.value}
            </p>
            {stat.change && (
              <p

              >
                {stat.change > 0 ? "+" : "-"} {Math.abs(stat.change)}%
              </p>
            )}
          </div>
          {stat.icon && (
            <div >{stat.icon}</div>
          )}
        </div>
      </div>
    ))}
  </div>
);

/**
 * Empty State
 */
export const EmptyState = ({
  icon,
  title,
  description,
  action,
  className = "",
}) => (
  <div >
    {icon && <div >{icon}</div>}
    <h3 >
      {title}
    </h3>
    {description && (
      <p >{description}</p>
    )}
    {action && <div>{action}</div>}
  </div>
);

/**
 * Loading Skeleton
 */
export const SkeletonBox = ({ count = 3, height = "h-12" }) => (
  <div >
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}

      />
    ))}
  </div>
);

/**
 * Tab Navigation
 */
export const TabNavigation = ({ tabs, activeTab, onTabChange }) => (
  <div >
    <div >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}

        >
          {tab.label}
        </button>
      ))}
    </div>
  </div>
);

export default {
  PageContainer,
  ContentSection,
  TwoColumnLayout,
  ThreeColumnLayout,
  StatsGrid,
  EmptyState,
  SkeletonBox,
  TabNavigation,
};


