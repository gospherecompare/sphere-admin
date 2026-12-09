import CommonTable from "../Ui/CommonTable";
import React, { useState } from "react";
import { FaBars, FaTimes } from "react-icons/fa";

const gridCols = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
  5: "grid-cols-5",
  6: "grid-cols-6",
};

const smGridCols = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
  5: "sm:grid-cols-5",
  6: "sm:grid-cols-6",
};

const mdGridCols = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
  5: "md:grid-cols-5",
  6: "md:grid-cols-6",
};

const lgGridCols = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
  5: "lg:grid-cols-5",
  6: "lg:grid-cols-6",
};

const xlGridCols = {
  1: "xl:grid-cols-1",
  2: "xl:grid-cols-2",
  3: "xl:grid-cols-3",
  4: "xl:grid-cols-4",
  5: "xl:grid-cols-5",
  6: "xl:grid-cols-6",
};

const flexDirections = {
  row: "flex-row",
  col: "flex-col",
  "row-reverse": "flex-row-reverse",
  "col-reverse": "flex-col-reverse",
};

const mdFlexDirections = {
  row: "md:flex-row",
  col: "md:flex-col",
  "row-reverse": "md:flex-row-reverse",
  "col-reverse": "md:flex-col-reverse",
};

const maxWidthMap = {
  "max-w-sm": "max-w-sm",
  "max-w-md": "max-w-md",
  "max-w-lg": "max-w-lg",
  "max-w-xl": "max-w-xl",
  "max-w-2xl": "max-w-2xl",
  "max-w-3xl": "max-w-3xl",
  "max-w-4xl": "max-w-4xl",
  "max-w-5xl": "max-w-5xl",
  "max-w-6xl": "max-w-6xl",
  "max-w-7xl": "max-w-7xl",
};

const cardShell =
  "rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur-sm";

/**
 * ResponsiveLayout Component
 * Provides a mobile-first responsive layout wrapper for the entire app
 */
export const ResponsiveLayout = ({
  children,
  sidebar,
  navbar,
  showSidebar = true,
  sidebarPosition = "left",
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);
  const sidebarDock =
    sidebarPosition === "right" ? "right-0 lg:order-2" : "left-0 lg:order-1";

  return (
    <div >
      {navbar && (
        <div >
          <div >
            {showSidebar && (
              <button

                onClick={() => setSidebarOpen((open) => !open)}
                aria-label="Toggle sidebar"
              >
                {sidebarOpen ? <FaTimes size={18} /> : <FaBars size={18} />}
              </button>
            )}
            <div >{navbar}</div>
          </div>
        </div>
      )}

      <div >
        {showSidebar && sidebar && (
          <>
            {sidebarOpen && (
              <div

                onClick={closeSidebar}
                aria-hidden="true"
              />
            )}
            <div

            >
              <div >
                {sidebar}
              </div>
            </div>
          </>
        )}

        <div >{children}</div>
      </div>
    </div>
  );
};

/**
 * ResponsiveContainer Component
 * Wrapper for content with responsive padding and max-width
 */
export const ResponsiveContainer = ({
  children,
  maxWidth = "max-w-6xl",
  className = "",
  as: Component = "div",
}) => {
  const maxWidthClass = maxWidthMap[maxWidth] || "max-w-6xl";

  return (
    <Component

    >
      {children}
    </Component>
  );
};

/**
 * ResponsiveGrid Component
 * Mobile-first responsive grid system
 */
export const ResponsiveGrid = ({
  children,
  cols = {
    mobile: 1,
    sm: 2,
    md: 3,
    lg: 4,
    xl: 5,
  },
  gap = "gap-4",
  className = "",
}) => {
  const colsClass = [
    gridCols[cols.mobile] || "grid-cols-1",
    smGridCols[cols.sm] || "sm:grid-cols-2",
    mdGridCols[cols.md] || "md:grid-cols-3",
    lgGridCols[cols.lg] || "lg:grid-cols-4",
    xlGridCols[cols.xl] || "xl:grid-cols-5",
  ].join(" ");

  return <div >{children}</div>;
};

/**
 * ResponsiveFlex Component
 * Flex layout that stacks on mobile
 */
export const ResponsiveFlex = ({
  children,
  direction = "col",
  directionDesktop = "row",
  gap = "gap-4",
  items = "items-center",
  justify = "justify-between",
  className = "",
}) => {
  const mobileDirection = flexDirections[direction] || "flex-col";
  const desktopDirection =
    mdFlexDirections[directionDesktop] || "md:flex-row";

  return (
    <div

    >
      {children}
    </div>
  );
};

/**
 * ResponsiveCard Component
 * Card that's responsive with adaptive padding
 */
export const ResponsiveCard = ({
  children,
  className = "",
  hover = true,
  clickable = false,
  onClick = null,
}) => {
  const hoverClass = hover
    ? "transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-[0_24px_70px_rgba(15,23,42,0.12)]"
    : "";
  const clickableClass = clickable ? "cursor-pointer" : "";

  return (
    <div

      onClick={onClick}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
    >
      {children}
    </div>
  );
};

/**
 * ResponsiveSection Component
 * Section with responsive padding
 */
export const ResponsiveSection = ({
  children,
  title = null,
  subtitle = null,
  className = "",
  backgroundVariant = "white",
}) => {
  const bgClass =
    {
      white: "bg-white/80",
      gray: "bg-slate-50/90",
      light: "bg-slate-100/90",
    }[backgroundVariant] || "bg-white/80";

  return (
    <section >
      <ResponsiveContainer>
        <div >
          {(title || subtitle) && (
            <div >
              {title && (
                <h2 >
                  {title}
                </h2>
              )}
              {subtitle && (
                <p >
                  {subtitle}
                </p>
              )}
            </div>
          )}
          {children}
        </div>
      </ResponsiveContainer>
    </section>
  );
};

/** Responsive table that keeps one table layout at every screen size. */
export const ResponsiveTable = ({ headers, rows }) => {
  return (
    <div >
      <CommonTable >
        <thead>
          <tr>
            {headers.map((header, idx) => (
              <th key={idx}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIdx) => (
            <tr key={rowIdx}>
              {row.map((cell, cellIdx) => (
                <td key={cellIdx}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </CommonTable>
    </div>
  );
};

/**
 * ResponsiveModal Component
 * Mobile-responsive modal
 */
export const ResponsiveModal = ({
  isOpen,
  onClose,
  title,
  children,
  actions = null,
  size = "md",
}) => {
  if (!isOpen) return null;

  const sizeClass =
    {
      sm: "max-w-sm",
      md: "max-w-md",
      lg: "max-w-lg",
      xl: "max-w-xl",
    }[size] || "max-w-md";

  return (
    <div

      onClick={onClose}
      aria-hidden="true"
    >
      <div

        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div >
            <h2 >
              {title}
            </h2>
            <button
              onClick={onClose}

              aria-label="Close modal"
            >
              <FaTimes size={16} />
            </button>
          </div>
        )}

        <div >{children}</div>

        {actions && (
          <div >
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};

export default {
  ResponsiveLayout,
  ResponsiveContainer,
  ResponsiveGrid,
  ResponsiveFlex,
  ResponsiveCard,
  ResponsiveSection,
  ResponsiveTable,
  ResponsiveModal,
};
