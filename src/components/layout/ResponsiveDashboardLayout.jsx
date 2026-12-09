/**
 * Responsive Dashboard Layout & Components
 * Provides responsive containers and utilities for dashboard pages
 */

import React from "react";
import { ResponsiveContainer } from "./ResponsiveComponents";

const gridCols = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
};

const smGridCols = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
};

const mdGridCols = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
};

const lgGridCols = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
};

const shellClass =
  "rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur-sm";

/**
 * Responsive Dashboard Header
 */
export const ResponsiveDashboardHeader = ({
  title,
  subtitle,
  actions,
  backButton,
}) => {
  return (
    <div >
      <ResponsiveContainer>
        <div >
          <div >
            {backButton && (
              <button >
                {backButton}
              </button>
            )}
            <h1 >
              {title}
            </h1>
            {subtitle && (
              <p >
                {subtitle}
              </p>
            )}
          </div>
          {actions && (
            <div >
              {actions}
            </div>
          )}
        </div>
      </ResponsiveContainer>
    </div>
  );
};

/**
 * Responsive Page Content Wrapper
 */
export const ResponsiveDashboardContent = ({ children, className = "" }) => {
  return (
    <div >
      <ResponsiveContainer>{children}</ResponsiveContainer>
    </div>
  );
};

/**
 * Responsive Stat Grid
 * Shows stats in a responsive grid
 */
export const ResponsiveStatGrid = ({
  stats = [],
  cols = { mobile: 1, sm: 2, md: 3, lg: 4 },
}) => {
  const colClasses = [
    gridCols[cols.mobile] || "grid-cols-1",
    smGridCols[cols.sm] || "sm:grid-cols-2",
    mdGridCols[cols.md] || "md:grid-cols-3",
    lgGridCols[cols.lg] || "lg:grid-cols-4",
  ].join(" ");

  return (
    <div >
      {stats.map((stat, idx) => (
        <div key={idx} >
          <div >
            <div >
              <p >{stat.label}</p>
              <p >
                {stat.value}
              </p>
              {stat.change && (
                <p

                >
                  {stat.change.positive ? "+ " : "- "}
                  {stat.change.value}
                </p>
              )}
            </div>
            {stat.icon && (
              <div >
                {stat.icon}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

/**
 * Responsive Content Card
 * Wrapper for major content sections
 */
export const ResponsiveContentCard = ({
  title,
  subtitle,
  actions,
  children,
  loading,
}) => {
  return (
    <div >
      {(title || actions) && (
        <div >
          <div >
            {title && (
              <h2 >
                {title}
              </h2>
            )}
            {subtitle && (
              <p >{subtitle}</p>
            )}
          </div>
          {actions && <div >{actions}</div>}
        </div>
      )}

      <div >
        {loading ? (
          <div >
            <div >
              <span  />
              <p >Loading...</p>
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
};

/**
 * Responsive Form Section
 */
export const ResponsiveFormSection = ({
  title,
  children,
  cols = { mobile: 1, sm: 2, md: 2 },
}) => {
  const colClasses = [
    gridCols[cols.mobile] || "grid-cols-1",
    smGridCols[cols.sm] || "sm:grid-cols-2",
    mdGridCols[cols.md] || "md:grid-cols-2",
  ].join(" ");

  return (
    <div >
      {title && (
        <h3 >
          {title}
        </h3>
      )}
      <div >{children}</div>
    </div>
  );
};

/**
 * Responsive Table Section
 */
export const ResponsiveTableSection = ({
  title,
  subtitle,
  actions,
  children,
}) => {
  return (
    <div >
      {(title || actions) && (
        <div >
          <div >
            {title && (
              <h2 >
                {title}
              </h2>
            )}
            {subtitle && (
              <p >{subtitle}</p>
            )}
          </div>
          {actions && <div >{actions}</div>}
        </div>
      )}

      <div >{children}</div>
    </div>
  );
};

/**
 * Responsive Sidebar (for dashboard layouts)
 */
export const ResponsiveDashboardSidebar = ({ children }) => {
  return (
    <aside

    >
      {children}
    </aside>
  );
};

/**
 * Responsive Main Content Area
 */
export const ResponsiveDashboardMain = ({
  children,
  sidebar,
  spacing = true,
}) => {
  const layout = sidebar ? (
    <div >
      <div >{children}</div>
      <div>{sidebar}</div>
    </div>
  ) : (
    <div >{children}</div>
  );

  return spacing ? (
    <ResponsiveDashboardContent>{layout}</ResponsiveDashboardContent>
  ) : (
    layout
  );
};

/**
 * Responsive Action Bar
 */
export const ResponsiveActionBar = ({ children }) => {
  return (
    <div >
      {children}
    </div>
  );
};

export default {
  ResponsiveDashboardHeader,
  ResponsiveDashboardContent,
  ResponsiveStatGrid,
  ResponsiveContentCard,
  ResponsiveFormSection,
  ResponsiveTableSection,
  ResponsiveDashboardSidebar,
  ResponsiveDashboardMain,
  ResponsiveActionBar,
};
