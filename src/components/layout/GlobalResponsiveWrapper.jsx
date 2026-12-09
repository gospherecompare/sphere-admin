/**
 * Global Responsive Component Wrapper
 * Use this to wrap existing component pages with responsive styles
 *
 * Example:
 * <ResponsivePageWrapper title="Users" sidebar={<Sidebar />}>
 *   <YourExistingComponent />
 * </ResponsivePageWrapper>
 */

import React, { useState } from 'react';
import { useResponsive } from '@/hooks/useResponsive';
import { Menu, X } from 'react-icons/fa';

export const ResponsivePageWrapper = ({
  title,
  subtitle,
  description,
  actions,
  children,
  sidebar,
  layout = 'default', // 'default' | 'sidebar' | 'full'
  headerVariant = 'default', // 'default' | 'gradient' | 'subtle'
  maxWidth = 'max-w-7xl',
}) => {
  const { isMobile } = useResponsive();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const headerClasses = {
    default: 'bg-white border-b border-gray-200',
    gradient: 'bg-gradient-to-r from-purple-600 to-blue-600 text-white',
    subtle: 'bg-gray-50',
  }[headerVariant];

  const headerTextColor = headerVariant === 'gradient' ? 'text-white' : 'text-gray-900';

  return (
    <div >
      {/* Header */}
      {title && (
        <div >
          <div >
            <div >
              <div >
                <h1 >
                  {title}
                </h1>
                {subtitle && (
                  <p >
                    {subtitle}
                  </p>
                )}
                {description && (
                  <p >
                    {description}
                  </p>
                )}
              </div>
              {actions && (
                <div >
                  {actions}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div >
        {layout === 'sidebar' && sidebar ? (
          // Sidebar Layout
          <div >
            {/* Mobile sidebar toggle */}
            {isMobile && (
              <div >
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}

                >
                  <Menu size={18} />
                  {sidebarOpen ? 'Hide' : 'Show'} Sidebar
                </button>
              </div>
            )}

            {/* Sidebar */}
            {(sidebarOpen || !isMobile) && (
              <div >
                <div >
                  {sidebar}
                </div>
              </div>
            )}

            {/* Main Content */}
            <div >
              {children}
            </div>
          </div>
        ) : (
          // Full Width Layout
          children
        )}
      </div>
    </div>
  );
};

/**
 * Responsive Page Section
 * Use for major sections within a page
 */
export const ResponsivePageSection = ({
  title,
  subtitle,
  icon,
  actions,
  children,
  variant = 'card', // 'card' | 'section' | 'bare'
  spacing = true,
}) => {
  const variants = {
    card: 'bg-white rounded-lg border border-gray-200 shadow-sm',
    section: 'border-t border-gray-200 pt-6',
    bare: '',
  };

  return (
    <div >
      {(title || actions) && (
        <div >
          <div >
            <div >
              {icon && <span >{icon}</span>}
              <div >
                {title && (
                  <h2 >{title}</h2>
                )}
                {subtitle && (
                  <p >{subtitle}</p>
                )}
              </div>
            </div>
            {actions && (
              <div >
                {actions}
              </div>
            )}
          </div>
        </div>
      )}
      {children && (
        <div >
          {children}
        </div>
      )}
    </div>
  );
};

/**
 * Responsive Two-Column Layout
 */
export const ResponsiveTwoColumn = ({
  left,
  right,
  ratio = '1:1', // '1:1' | '2:1' | '1:2'
}) => {
  const ratios = {
    '1:1': 'lg:grid-cols-2',
    '2:1': 'lg:grid-cols-3',
    '1:2': 'lg:grid-cols-3',
  };

  const leftColClass = ratio === '2:1' ? 'lg:col-span-2' : ratio === '1:2' ? 'lg:col-span-1' : '';
  const rightColClass = ratio === '2:1' ? 'lg:col-span-1' : ratio === '1:2' ? 'lg:col-span-2' : '';

  return (
    <div >
      <div >{left}</div>
      <div >{right}</div>
    </div>
  );
};

/**
 * Responsive Three-Column Layout
 */
export const ResponsiveThreeColumn = ({
  left,
  center,
  right,
}) => {
  return (
    <div >
      <div>{left}</div>
      <div>{center}</div>
      <div>{right}</div>
    </div>
  );
};

/**
 * Responsive Card Grid
 */
export const ResponsiveCardGrid = ({
  children,
  cols = { mobile: 1, sm: 2, md: 2, lg: 3 },
  gap = 'gap-6',
}) => {
  return (
    <div >
      {children}
    </div>
  );
};

/**
 * Responsive Item Card
 */
export const ResponsiveItemCard = ({
  title,
  subtitle,
  icon,
  image,
  badge,
  actions,
  onClick,
  children,
}) => {
  return (
    <div
      onClick={onClick}

    >
      {/* Image/Icon */}
      {(image || icon) && (
        <div >
          {image && <img src={image} alt={title}  />}
          {icon && <span >{icon}</span>}
          {badge && (
            <span >
              {badge}
            </span>
          )}
        </div>
      )}

      {/* Content */}
      <div >
        {title && (
          <h3 >{title}</h3>
        )}
        {subtitle && (
          <p >{subtitle}</p>
        )}
        {children && <div >{children}</div>}
      </div>

      {/* Actions */}
      {actions && (
        <div >
          {actions}
        </div>
      )}
    </div>
  );
};

export default {
  ResponsivePageWrapper,
  ResponsivePageSection,
  ResponsiveTwoColumn,
  ResponsiveThreeColumn,
  ResponsiveCardGrid,
  ResponsiveItemCard,
};
