import React, { useEffect, useMemo, useState } from "react";
import Drawer from "@mui/material/Drawer";
import { Link, useLocation } from "react-router-dom";
import {
  FaChartBar,
  FaClipboardList,
  FaCog,
  FaExchangeAlt,
  FaHome,
  FaMobileAlt,
  FaNewspaper,
  FaTimes,
  FaUserShield,
  FaUsers,
} from "react-icons/fa";
import {
  canAccessRoute,
  getCurrentPermissions,
  getCurrentRole,
} from "../utils/access";
import { getRouteAccessConfig } from "../utils/routePermissions";

const SidebarLogo = () => (
  <span className="hooks-sidebar-logo-mark" aria-hidden="true">
    <img src="/mobilex-admin-logo.svg" alt="" />
  </span>
);

const MENU_ITEMS = [
  {
    label: "Dashboard",
    section: "MAIN",
    icon: FaHome,
    path: "/dashboard",
    prefixes: ["/dashboard"],
    accessPaths: ["/dashboard"],
  },
  {
    label: "Products",
    section: "CATALOG",
    icon: FaMobileAlt,
    path: "/products/smartphones/inventory",
    prefixes: ["/products", "/merchant-product-sync", "/create-home-appliance", "/smartphonesrating", "/edit-mobile"],
    accessPaths: [
      "/products/smartphones/inventory",
      "/products/laptops/inventory",
      "/products/tvs/inventory",
      "/products/homeappliances/inventory",
      "/products/smartphones/upcoming",
      "/products/smartphones/create",
      "/products/laptops/create",
      "/products/tvs/create",
      "/products/tvs/import",
      "/products/appliances/create",
      "/create-home-appliance",
      "/merchant-product-sync",
      "/smartphonesrating",
    ],
  },
  {
    label: "Specifications",
    section: "MASTER DATA",
    icon: FaClipboardList,
    path: "/specifications-manager",
    prefixes: ["/specifications", "/specifications-manager"],
    accessPaths: [
      "/specifications-manager",
      "/specifications/brands",
      "/specifications/categories",
      "/specifications/store",
      "/specifications/memory-storage/configurations",
    ],
  },
  {
    label: "Compare",
    section: "INTELLIGENCE",
    icon: FaExchangeAlt,
    path: "/settings/compare-pages",
    prefixes: [
      "/settings/compare-pages",
      "/settings/compare-scoring",
      "/settings/spec-score-algorithms",
    ],
    accessPaths: [
      "/settings/compare-pages",
      "/settings/compare-scoring",
      "/settings/spec-score-algorithms",
    ],
  },
  {
    label: "Content",
    section: "WORKSPACES",
    icon: FaNewspaper,
    path: "/content/news-articles",
    prefixes: ["/content", "/admin/email-updates"],
    accessPaths: ["/content/news-articles", "/admin/email-updates"],
  },
  {
    label: "Reports",
    section: "WORKSPACES",
    icon: FaChartBar,
    path: "/reports/useractivity",
    prefixes: [
      "/reports/productcategories",
      "/reports/productpublishstatus",
      "/reports/launch-timing",
      "/reports/useractivity",
      "/reports/recentactivity",
      "/reports/trending",
      "/reports/hook-score",
      "/reports/feature-clicks",
      "/reports/search-popularity",
      "/reports/career-submissions",
      "/reports/contact-submissions",
      "/reports/compare-analytics",
      "/analytics",
    ],
    accessPaths: [
      "/reports/useractivity",
      "/reports/productpublishstatus",
      "/reports/launch-timing",
      "/reports/recentactivity",
      "/reports/trending",
      "/reports/hook-score",
      "/reports/feature-clicks",
      "/reports/search-popularity",
      "/reports/career-submissions",
      "/reports/contact-submissions",
      "/reports/productcategories",
      "/reports/compare-analytics",
    ],
  },
  {
    label: "Users",
    section: "ADMINISTRATION",
    icon: FaUsers,
    path: "/user-management",
    prefixes: ["/user-management", "/users", "/roles", "/permission-management"],
    accessPaths: ["/user-management", "/permission-management"],
  },
  {
    label: "Settings",
    section: "ADMINISTRATION",
    icon: FaCog,
    path: "/settings/gemini",
    prefixes: [
      "/settings/gemini",
      "/settings/cloudinary",
      "/account-management",
      "/change-password",
      "/api-tester",
    ],
    accessPaths: [
      "/settings/gemini",
      "/settings/cloudinary",
      "/account-management",
      "/change-password",
      "/api-tester",
    ],
  },
];
const NAV_SECTION_ORDER = [
  "MAIN",
  "CATALOG",
  "MASTER DATA",
  "INTELLIGENCE",
  "WORKSPACES",
  "ADMINISTRATION",
];
const matchesPath = (pathname, item) =>
  (item.prefixes || []).some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

const buildTo = (item) => {
  if (item?.searchParam?.key && item?.searchParam?.value) {
    return `${item.path}?${item.searchParam.key}=${item.searchParam.value}`;
  }
  return item.path;
};

const getItemAccessConfig = (item, path = item?.path) => {
  const routeConfig = getRouteAccessConfig(path || "");
  return {
    ...(routeConfig || {}),
    requiredPermissions:
      item?.requiredPermissions || routeConfig?.requiredPermissions || [],
    requiredAnyPermissions:
      item?.requiredAnyPermissions || routeConfig?.requiredAnyPermissions || [],
    allowedRoles: item?.allowedRoles || routeConfig?.allowedRoles || [],
    moduleKey: item?.moduleKey || routeConfig?.moduleKey || "",
    action: item?.action || routeConfig?.action || "view",
  };
};

const canSeeNavItem = (item, role, permissions, path = item?.path) => {
  const config = getItemAccessConfig(item, path);
  const hasRule =
    config.moduleKey ||
    config.allowedRoles.length ||
    config.requiredPermissions.length ||
    config.requiredAnyPermissions.length;

  if (!hasRule) return true;
  return canAccessRoute({
    ...config,
    role,
    permissions,
  });
};

const filterNavItems = (items, role, permissions) =>
  items.flatMap((item) => {
    const accessPaths = item.accessPaths || [item.path];
    const accessiblePath = accessPaths.find((path) =>
      canSeeNavItem(item, role, permissions, path),
    );

    return accessiblePath ? [{ ...item, path: accessiblePath }] : [];
  });

const groupNavItems = (items) => {
  const groupedItems = new Map();
  items.forEach((item) => {
    const section = item.section || "MAIN";
    groupedItems.set(section, [...(groupedItems.get(section) || []), item]);
  });

  return NAV_SECTION_ORDER.flatMap((section) => {
    const sectionItems = groupedItems.get(section);
    return sectionItems?.length ? [{ section, items: sectionItems }] : [];
  });
};

const matchesItem = (location, item) => {
  const pathname = location.pathname || "/dashboard";
  const pathMatch = matchesPath(pathname, item);
  if (!pathMatch) return false;

  if (!item.searchParam) return true;

  const params = new URLSearchParams(location.search || "");
  const currentValue = params.get(item.searchParam.key);
  if (item.searchParam.allowEmpty) {
    return !currentValue || currentValue === item.searchParam.value;
  }

  return currentValue === item.searchParam.value;
};

const DesktopNavItem = ({ item, location, collapsed }) => {
  const Icon = item.icon;
  const active = matchesItem(location, item);

  return (
    <Link
      to={buildTo(item)}
      title={collapsed ? item.label : undefined}
      className={`hooks-sidebar-nav-link ${collapsed ? "is-collapsed" : ""} ${active ? "is-active" : ""}`}
      aria-current={active ? "page" : undefined}
    >
      <Icon className="hooks-sidebar-nav-icon" />
      {!collapsed ? (
        <span className="hooks-sidebar-nav-label">{item.label}</span>
      ) : null}
    </Link>
  );
};

const DesktopSidebar = ({ collapsed, location, items }) => (
  <aside
    className={`hooks-admin-sidebar hooks-admin-sidebar-desktop ${collapsed ? "hooks-admin-sidebar-collapsed" : ""}`}
  >
    <div className={`hooks-sidebar-brand ${collapsed ? "is-collapsed" : ""}`}>
      {collapsed ? (
        <Link to="/dashboard" className="hooks-sidebar-brand-link is-collapsed" aria-label="MobilesX home">
          <SidebarLogo />
        </Link>
      ) : (
        <Link to="/dashboard" className="hooks-sidebar-brand-link">
          <SidebarLogo />
        </Link>
      )}
    </div>

    <nav className="hooks-sidebar-navigation" aria-label="Main navigation">
      <div className="hooks-sidebar-section-list">
        {groupNavItems(items).map(({ section, items: sectionItems }) => (
          <section className="hooks-sidebar-section" key={section}>
            {!collapsed ? (
              <span className="hooks-sidebar-section-label">{section}</span>
            ) : null}
            <div className="hooks-sidebar-item-list">
              {sectionItems.map((item) => (
                <DesktopNavItem
                  key={item.label}
                  item={item}
                  location={location}
                  collapsed={collapsed}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </nav>
    {!collapsed ? (
      <div className="hooks-sidebar-help">
        <strong>Need assistance?</strong>
        <span>View admin guides or contact the platform team.</span>
      </div>
    ) : null}
  </aside>
);

const MobileNavItem = ({ item, location, setMobileOpen }) => {
  const Icon = item.icon;
  const active = matchesItem(location, item);
  return (
    <Link
      to={buildTo(item)}
      onClick={() => setMobileOpen(false)}
      className={`hooks-sidebar-nav-link ${active ? "is-active" : ""}`}
      aria-current={active ? "page" : undefined}
    >
      <Icon className="hooks-sidebar-nav-icon" />
      <span className="hooks-sidebar-nav-label">{item.label}</span>
    </Link>
  );
};

const MobileDrawer = ({
  mobileOpen,
  setMobileOpen,
  location,
  onLogout,
  items,
}) => {
  useEffect(() => {
    if (!mobileOpen) return undefined;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [mobileOpen, setMobileOpen]);

  return (
    <Drawer
      anchor="left"
      open={mobileOpen}
      onClose={() => setMobileOpen(false)}
      ModalProps={{
        keepMounted: true,
      }}
      sx={{
        display: {
          xs: "block",
          lg: "none",
        },
        zIndex: 1400,
        "& .MuiBackdrop-root": {
          backgroundColor: "rgba(2, 6, 23, 0.48)",
        },
          "& .MuiDrawer-paper": {
          width: "min(280px, 84vw)",
          maxWidth: "280px",
          borderRight: "1px solid #263349",
          background: "var(--mx-sidebar-background)",
          color: "#fff",
          boxShadow: "0 24px 60px rgba(3,7,18,0.32)",
          padding: "0 8px 16px",
          overflow: "hidden",
        },
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        className="hooks-mobile-drawer"
      >
        <div className="hooks-mobile-drawer-brand">
          <Link
            to="/dashboard"
            onClick={() => setMobileOpen(false)}
            className="hooks-mobile-sidebar-brand"
          >
            <SidebarLogo />
            <span className="hooks-mobile-drawer-brand-copy">MobilesX</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="hooks-mobile-drawer-close"
            aria-label="Close sidebar"
          >
            <FaTimes className="text-base" />
          </button>
        </div>

        <nav className="hooks-mobile-drawer-navigation" aria-label="Main navigation">
          <div className="hooks-sidebar-section-list">
            {groupNavItems(items).map(({ section, items: sectionItems }) => (
              <section className="hooks-sidebar-section" key={section}>
                <span className="hooks-sidebar-section-label">{section}</span>
                <div className="hooks-sidebar-item-list">
                  {sectionItems.map((item) => (
                    <MobileNavItem
                      key={item.label}
                      item={item}
                      location={location}
                      setMobileOpen={setMobileOpen}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="hooks-sidebar-logout"
          >
            <FaUserShield className="hooks-sidebar-logout-icon" />
            Logout
          </button>
        </nav>
      </aside>
    </Drawer>
  );
};

const Sidebar = ({
  collapsed,
  isMobile = false,
  mobileOpen = false,
  setMobileOpen,
  onLogout,
}) => {
  const location = useLocation();
  const [authSnapshot, setAuthSnapshot] = useState(() => ({
    role: getCurrentRole(),
    permissions: getCurrentPermissions(),
  }));

  useEffect(() => {
    const syncAuthSnapshot = () => {
      setAuthSnapshot({
        role: getCurrentRole(),
        permissions: getCurrentPermissions(),
      });
    };

    syncAuthSnapshot();
    window.addEventListener("storage", syncAuthSnapshot);
    window.addEventListener("hooks-rbac-updated", syncAuthSnapshot);
    return () => {
      window.removeEventListener("storage", syncAuthSnapshot);
      window.removeEventListener("hooks-rbac-updated", syncAuthSnapshot);
    };
  }, []);

  const visibleItems = useMemo(
    () => filterNavItems(MENU_ITEMS, authSnapshot.role, authSnapshot.permissions),
    [authSnapshot.permissions, authSnapshot.role],
  );

  if (isMobile) {
    return (
      <MobileDrawer
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        location={location}
        onLogout={onLogout}
        items={visibleItems}
      />
    );
  }

  return (
    <DesktopSidebar
      collapsed={collapsed}
      location={location}
      items={visibleItems}
    />
  );
};

export default Sidebar;
