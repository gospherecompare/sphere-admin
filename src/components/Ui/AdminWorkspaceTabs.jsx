import React from "react";
import { NavLink, useLocation } from "react-router-dom";

const TAB_GROUPS = {
  specifications: [
    { label: "Specification Manager", to: "/specifications-manager" },
    {
      label: "Categories",
      to: "/specifications/categories",
      matchPrefix: true,
    },
    {
      label: "Memory & Storage",
      to: "/specifications/memory-storage/configurations",
    },
    { label: "Brands", to: "/specifications/brands" },
    { label: "Stores", to: "/specifications/store" },
  ],
  compare: [
    { label: "Compare Pages", to: "/settings/compare-pages" },
    { label: "Scoring Rules", to: "/settings/compare-scoring" },
    { label: "Spec Score", to: "/settings/spec-score-algorithms" },
  ],
  gemini: [
    { label: "Compare Settings", to: "/settings/compare-pages" },
    { label: "Gemini AI", to: "/settings/gemini", matchPrefix: true },
    {
      label: "Account",
      to: "/account-management",
      activePaths: ["/change-password"],
    },
    { label: "Utilities", to: "/api-tester" },
  ],
  reports: [
    { label: "Product Categories", to: "/reports/productcategories" },
    { label: "Publish Status", to: "/reports/productpublishstatus" },
    { label: "Launch Timing", to: "/reports/launch-timing" },
    { label: "User Activity", to: "/reports/useractivity" },
    { label: "Recent Activity", to: "/reports/recentactivity" },
    { label: "Trending", to: "/reports/trending" },
    { label: "Analytics", to: "/reports/compare-analytics" },
    { label: "Feature Clicks", to: "/reports/feature-clicks" },
    {
      label: "Submissions",
      to: "/reports/career-submissions",
      matchPrefix: true,
      activePaths: ["/reports/contact-submissions"],
    },
  ],
  submissions: [
    { label: "Career applications", to: "/reports/career-submissions" },
    { label: "Contact messages", to: "/reports/contact-submissions" },
  ],
};

const AdminWorkspaceTabs = ({ group }) => {
  const tabs = TAB_GROUPS[group] || [];
  const location = useLocation();

  return (
    <nav className="admin-workspace-tabs" aria-label={`${group} workspace`}>
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={!tab.matchPrefix}
          className={({ isActive }) => {
            const isAlternateActive = tab.activePaths?.some(
              (path) =>
                location.pathname === path ||
                location.pathname.startsWith(`${path}/`),
            );
            return `admin-workspace-tab${isActive || isAlternateActive ? " is-active" : ""}`;
          }}
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
};

export default AdminWorkspaceTabs;
