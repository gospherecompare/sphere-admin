import React, { useMemo } from "react";
import { Link, matchPath, useLocation } from "react-router-dom";
import { FaChevronRight } from "react-icons/fa";

const DASHBOARD_CRUMB = { label: "Dashboard", to: "/dashboard" };
const ADMIN_CRUMB = { label: "Admin", to: "/dashboard" };

const ROUTE_TRAILS = [
  {
    path: "/dashboard",
    trail: [DASHBOARD_CRUMB, { label: "Overview" }],
  },

  {
    path: "/products/smartphones/inventory",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Smartphones", to: "/products/smartphones/inventory" },
      { label: "Inventory" },
    ],
  },
  {
    path: "/products/smartphones/create",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Smartphones", to: "/products/smartphones/inventory" },
      { label: "Create Product" },
    ],
  },
  {
    path: "/products/smartphones/preview",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Smartphones", to: "/products/smartphones/inventory" },
      { label: "Preview" },
    ],
  },
  {
    path: "/products/smartphones/preview/:slug",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Smartphones", to: "/products/smartphones/inventory" },
      { label: "Preview" },
    ],
  },
  {
    path: "/edit-mobile/:id",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Smartphones", to: "/products/smartphones/inventory" },
      { label: "Edit Product" },
    ],
  },

  {
    path: "/products/laptops/inventory",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Laptops", to: "/products/laptops/inventory" },
      { label: "Inventory" },
    ],
  },
  {
    path: "/products/laptops/create",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Laptops", to: "/products/laptops/inventory" },
      { label: "Create Product" },
    ],
  },
  {
    path: "/products/laptops/:id/edit",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Laptops", to: "/products/laptops/inventory" },
      { label: "Edit Product" },
    ],
  },

  {
    path: "/products/homeappliances/inventory",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "TVs", to: "/products/tvs/inventory" },
      { label: "Inventory" },
    ],
  },
  {
    path: "/products/tvs/inventory",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "TVs", to: "/products/tvs/inventory" },
      { label: "Inventory" },
    ],
  },
  {
    path: "/products/appliances/create",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Television", to: "/products/tvs/inventory" },
      { label: "Create Television" },
    ],
  },
  {
    path: "/products/tvs/import",
    label: "Import TVs",
    breadcrumbs: [
      { label: "TVs", to: "/products/tvs/inventory" },
      { label: "Import TVs", to: "/products/tvs/import" },
    ],
  },
  {
    path: "/products/tvs/create",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Television", to: "/products/tvs/inventory" },
      { label: "Create Television" },
    ],
  },
  {
    path: "/products/homeappliances/:id/edit",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Television", to: "/products/tvs/inventory" },
      { label: "Edit Television" },
    ],
  },
  {
    path: "/products/tvs/:id/edit",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Products", to: "/products" },
      { label: "Television", to: "/products/tvs/inventory" },
      { label: "Edit Television" },
    ],
  },

  {
    path: "/specifications/memory-storage/configurations",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Specifications", to: "/specifications/brands" },
      { label: "Memory & Storage" },
      { label: "Configurations" },
    ],
  },
  {
    path: "/specifications/categories",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Specifications", to: "/specifications/brands" },
      { label: "Categories" },
    ],
  },
  {
    path: "/specifications/categories/create",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Specifications", to: "/specifications/brands" },
      { label: "Categories", to: "/specifications/categories" },
      { label: "Create" },
    ],
  },
  {
    path: "/specifications/categories/edit/:categoryId",
    trail: [
      ADMIN_CRUMB,
      { label: "Specifications", to: "/specifications/brands" },
      { label: "Categories", to: "/specifications/categories" },
      { label: "Edit" },
    ],
  },
  {
    path: "/specifications/brands",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Specifications", to: "/specifications/brands" },
      { label: "Brands" },
    ],
  },
  {
    path: "/specifications/store",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Specifications", to: "/specifications/brands" },
      { label: "Store" },
    ],
  },
  {
    path: "/specifications-manager",
    trail: [{ label: "Admin", to: "/dashboard" }, { label: "Specifications manager" }],
  },
  {
    path: "/smartphonesrating",
    trail: [DASHBOARD_CRUMB, { label: "Ratings & Reviews" }],
  },

  { path: "/user-management", trail: [DASHBOARD_CRUMB, { label: "Users" }] },
  {
    path: "/account-management",
    trail: [
      ADMIN_CRUMB,
      { label: "Settings", to: "/settings/compare-pages" },
      { label: "Account management" },
    ],
  },
  {
    path: "/permission-management",
    trail: [DASHBOARD_CRUMB, { label: "Roles & Permissions" }],
  },
  {
    path: "/change-password",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Settings", to: "/settings/compare-pages" },
      { label: "Change password" },
    ],
  },

  {
    path: "/settings/compare-pages",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Settings", to: "/settings/compare-pages" },
      { label: "Compare Pages" },
    ],
  },
  {
    path: "/settings/gemini/generations/:id/edit",
    trail: [
      ADMIN_CRUMB,
      { label: "Settings", to: "/settings/compare-pages" },
      { label: "Gemini", to: "/settings/gemini" },
      { label: "Edit generation" },
    ],
  },
  {
    path: "/settings/gemini/generations/:id",
    trail: [
      ADMIN_CRUMB,
      { label: "Settings", to: "/settings/compare-pages" },
      { label: "Gemini", to: "/settings/gemini" },
      { label: "Generation details" },
    ],
  },
  {
    path: "/settings/compare-scoring",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Settings", to: "/api-tester" },
      { label: "Compare Scoring" },
    ],
  },
  {
    path: "/settings/spec-score-algorithms",
    trail: [
      ADMIN_CRUMB,
      { label: "Settings", to: "/settings/compare-pages" },
      { label: "Spec score algorithms" },
    ],
  },
  {
    path: "/api-tester",
    trail: [
      DASHBOARD_CRUMB,
      { label: "Settings", to: "/api-tester" },
      { label: "API Tester" },
    ],
  },
  {
    path: "/content/news-articles",
    trail: [
      ADMIN_CRUMB,
      { label: "Content", to: "/content/news-articles" },
      { label: "News articles" },
    ],
  },
  {
    path: "/content/blogs",
    trail: [
      ADMIN_CRUMB,
      { label: "Content", to: "/content/news-articles" },
      { label: "News articles" },
    ],
  },
  {
    path: "/reports/productcategories",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Product Categories" },
    ],
  },
  {
    path: "/reports/productpublishstatus",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Product Publish Status" },
    ],
  },
  {
    path: "/reports/launch-timing",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Launch Timing" },
    ],
  },
  {
    path: "/reports/useractivity",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "User Activity" },
    ],
  },
  {
    path: "/reports/recentactivity",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Recent Publish Activity" },
    ],
  },
  {
    path: "/reports/trending",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Trending Manager" },
    ],
  },
  {
    path: "/reports/hook-score",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Hook Score Report" },
    ],
  },
  {
    path: "/reports/feature-clicks",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Feature Click Analytics" },
    ],
  },
  {
    path: "/reports/search-popularity",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Search Popularity Report" },
    ],
  },
  {
    path: "/reports/compare-analytics",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Compare Analytics" },
    ],
  },
  {
    path: "/reports/career-submissions",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Career Submissions" },
    ],
  },
  {
    path: "/reports/contact-submissions",
    trail: [
      ADMIN_CRUMB,
      { label: "Reports", to: "/reports/useractivity" },
      { label: "Contact Inbox" },
    ],
  },
];

const toTitle = (segment) =>
  String(segment || "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

const buildFallbackTrail = (pathname) => {
  const segments = String(pathname || "")
    .split("/")
    .filter(Boolean);

  if (!segments.length) return [{ label: "Dashboard", to: "/dashboard" }];

  const crumbs = [{ label: "Dashboard", to: "/dashboard" }];
  let acc = "";
  segments.forEach((seg, idx) => {
    acc += `/${seg}`;
    crumbs.push({
      label: toTitle(seg),
      to: idx === segments.length - 1 ? undefined : acc,
    });
  });

  return crumbs;
};

const Breadcrumbs = () => {
  const location = useLocation();

  const trail = useMemo(() => {
    const pathname = location.pathname || "/";
    if (pathname === "/reports/trending") {
      const params = new URLSearchParams(location.search || "");
      const section = params.get("section") || "manager";
      const sectionLabel =
        section === "rules" ? "Trending Rules" : "Trending Manager";

      return [
        DASHBOARD_CRUMB,
        { label: "Trending", to: "/reports/trending" },
        { label: sectionLabel },
      ];
    }

    const matched = ROUTE_TRAILS.find((route) =>
      matchPath({ path: route.path, end: true }, pathname),
    );
    return matched ? matched.trail : buildFallbackTrail(pathname);
  }, [location.pathname, location.search]);

  if (!trail || trail.length === 0) return null;

  return (
    <div className="admin-route-breadcrumbs">
      <nav aria-label="Breadcrumb">
        <ol>
          {trail.map((item, idx) => {
            const isLast = idx === trail.length - 1;
            const key = `${item.label}-${idx}`;

            return (
              <li key={key}>
                {isLast || !item.to ? (
                  <span>{item.label}</span>
                ) : (
                  <Link to={item.to}>{item.label}</Link>
                )}

                {!isLast && (
                  <span aria-hidden="true">
                    <FaChevronRight />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
};

export default Breadcrumbs;
