import React, { Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import PropTypes from "prop-types";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import Breadcrumbs from "./Breadcrumbs";
import ROUTE_CONFIG from "../config/routes";
import { LoadingSpinner } from "./ui/LoadingSpinner";
import AccessGate from "./AccessGate";

/**
 * Main Layout Component for authenticated routes
 * Provides sidebar, navbar, breadcrumbs, and main content routing
 *
 * @param {Object} props - Component props
 * @param {boolean} props.isMobile - Is mobile device
 * @param {boolean} props.sidebarCollapsed - Sidebar collapsed state
 * @param {Function} props.setSidebarCollapsed - Sidebar toggle handler
 * @param {boolean} props.sidebarOpen - Mobile sidebar open state
 * @param {Function} props.setSidebarOpen - Mobile sidebar toggle handler
 * @param {Function} props.onLogout - Logout handler
 * @returns {ReactNode} Main layout with routing
 */
const MainLayout = ({
  isMobile,
  sidebarCollapsed,
  setSidebarCollapsed,
  sidebarOpen,
  setSidebarOpen,
  onLogout,
}) => {
  /**
   * Close sidebar when route changes on mobile
   */
  const handleRouteChange = () => {
    if (isMobile && sidebarOpen) {
      setSidebarOpen(false);
    }
  };

  return (
    <div >
      {/* Mobile Overlay */}
      {isMobile && sidebarOpen && (
        <div

          onClick={() => setSidebarOpen(false)}
          role="presentation"
          aria-label="Close sidebar overlay"
        />
      )}

      {/* Sidebar */}
      <div

      >
        <Sidebar
          collapsed={isMobile ? false : sidebarCollapsed}
          setCollapsed={setSidebarCollapsed}
          isMobile={isMobile}
          onClose={() => setSidebarOpen(false)}
          mobileOpen={sidebarOpen}
          setMobileOpen={setSidebarOpen}
        />
      </div>

      {/* Main Content Area */}
      <div

      >
        {/* Navbar */}
        <nav >
          <Navbar
            onToggleSidebar={() => {
              if (isMobile) {
                setSidebarOpen(!sidebarOpen);
              } else {
                setSidebarCollapsed(!sidebarCollapsed);
              }
            }}
            sidebarCollapsed={sidebarCollapsed}
            isMobile={isMobile}
            onLogout={onLogout}
          />
        </nav>

        {/* Main Content */}
        <main

          onClick={
            isMobile && sidebarOpen ? () => setSidebarOpen(false) : undefined
          }
          role="main"
        >
          <div >
            <Breadcrumbs />

            {/* Routes with Suspense Boundary */}
            <Suspense fallback={<LoadingSpinner />}>
              <Routes>
                {/* Dashboard */}
                <Route
                  path="/"
                  element={
                    <Navigate
                      to="/dashboard"
                      replace
                      onClick={handleRouteChange}
                    />
                  }
                />
                <Route
                  path="/dashboard"
                  element={
                    <ROUTE_CONFIG.dashboard.component isMobile={isMobile} />
                  }
                />

                {/* Search */}
                <Route
                  path="/search"
                  element={<ROUTE_CONFIG.search.component />}
                />

                {/* Smartphones */}
                <Route
                  path="/products/smartphones/create"
                  element={<ROUTE_CONFIG.createSmartphone.component />}
                />
                <Route
                  path="/products/smartphones/preview"
                  element={<ROUTE_CONFIG.smartphonePreview.component />}
                />
                <Route
                  path="/products/smartphones/preview/:slug"
                  element={<ROUTE_CONFIG.smartphonePreviewWithSlug.component />}
                />
                <Route
                  path="/products/smartphones/inventory"
                  element={<ROUTE_CONFIG.smartphoneInventory.component />}
                />
                <Route
                  path="/products/smartphones/upcoming"
                  element={<ROUTE_CONFIG.upcomingSmartphones.component />}
                />
                <Route
                  path="/edit-mobile/:id"
                  element={<ROUTE_CONFIG.editSmartphone.component />}
                />

                {/* Laptops */}
                <Route
                  path="/products/laptops/create"
                  element={<ROUTE_CONFIG.createLaptop.component />}
                />
                <Route
                  path="/products/laptops/inventory"
                  element={<ROUTE_CONFIG.laptopInventory.component />}
                />
                <Route
                  path="/products/laptops/:id/edit"
                  element={<ROUTE_CONFIG.editLaptop.component />}
                />

                {/* Home Appliances & TVs */}
                <Route
                  path="/products/appliances/create"
                  element={<ROUTE_CONFIG.createAppliance.component />}
                />
                <Route
                  path="/create-home-appliance"
                  element={<ROUTE_CONFIG.createHomeAppliance.component />}
                />
                <Route
                  path="/products/tvs/create"
                  element={<ROUTE_CONFIG.createTV.component />}
                />
                <Route
                  path="/products/homeappliances/inventory"
                  element={<ROUTE_CONFIG.applianceInventory.component />}
                />
                <Route
                  path="/products/tvs/inventory"
                  element={<ROUTE_CONFIG.tvInventory.component />}
                />
                <Route
                  path="/products/tvs/import"
                  element={<ROUTE_CONFIG.tvImport.component />}
                />
                <Route
                  path="/products/homeappliances/:id/edit"
                  element={<ROUTE_CONFIG.editAppliance.component />}
                />
                <Route
                  path="/products/tvs/:id/edit"
                  element={<ROUTE_CONFIG.editTV.component />}
                />

                {/* Products Redirect */}
                <Route
                  path="/products"
                  element={
                    <Navigate to="/products/smartphones/inventory" replace />
                  }
                />

                {/* User Management */}
                <Route
                  path="/user-management"
                  element={<ROUTE_CONFIG.userManagement.component />}
                />

                {/* Account */}
                <Route
                  path="/account-management"
                  element={<ROUTE_CONFIG.accountManagement.component />}
                />
                <Route
                  path="/change-password"
                  element={<ROUTE_CONFIG.changePassword.component />}
                />

                {/* Specifications */}
                <Route
                  path="/specifications-manager"
                  element={<ROUTE_CONFIG.specificationsManager.component />}
                />
                <Route
                  path="/specifications/memory-storage/configurations"
                  element={<ROUTE_CONFIG.ramStorageConfig.component />}
                />
                <Route
                  path="/specifications/categories"
                  element={<ROUTE_CONFIG.categoryManagement.component />}
                />
                <Route
                  path="/specifications/brands"
                  element={<ROUTE_CONFIG.brandManagement.component />}
                />

                {/* Permissions & Ratings */}
                <Route
                  path="/permission-management"
                  element={
                    <AccessGate
                      requiredAnyPermissions={[
                        "roles.manage",
                        "permissions.manage",
                      ]}
                      title="Permission management is restricted"
                      message="Your account needs role or permission management access to open this workspace."
                    >
                      <ROUTE_CONFIG.permissionManagement.component />
                    </AccessGate>
                  }
                />
                <Route
                  path="/smartphonesrating"
                  element={<ROUTE_CONFIG.smartphoneRating.component />}
                />

                {/* Settings */}
                <Route
                  path="/settings/compare-pages"
                  element={<ROUTE_CONFIG.comparePages.component />}
                />
                <Route
                  path="/settings/compare-scoring"
                  element={<ROUTE_CONFIG.compareScoring.component />}
                />
                <Route
                  path="/settings/spec-score-algorithms"
                  element={<ROUTE_CONFIG.specScoreAlgorithms.component />}
                />

                {/* Content */}
                <Route
                  path="/content/news-articles"
                  element={
                    <AccessGate
                      requiredPermissions={["content.news.view"]}
                      requiredAnyPermissions={[
                        "content.news.create",
                        "content.news.edit",
                        "content.news.publish",
                        "content.news.schedule",
                        "content.news.manage",
                      ]}
                      title="News & Articles access required"
                      message="This news studio is available to roles with News & Articles permissions."
                    >
                      <ROUTE_CONFIG.newsArticles.component />
                    </AccessGate>
                  }
                />
                <Route
                  path="/content/blogs"
                  element={<Navigate to="/content/news-articles" replace />}
                />

                <Route
                  path="/specifications/store"
                  element={<ROUTE_CONFIG.onlineStoreManagement.component />}
                />

                {/* Reports & Analytics */}
                <Route
                  path="/reports/productcategories"
                  element={<ROUTE_CONFIG.productCategoryReport.component />}
                />
                <Route
                  path="/reports/productpublishstatus"
                  element={
                    <ROUTE_CONFIG.productPublishStatusReport.component />
                  }
                />
                <Route
                  path="/reports/launch-timing"
                  element={<ROUTE_CONFIG.launchTimingReport.component />}
                />
                <Route
                  path="/analytics"
                  element={<Navigate to="/reports/useractivity" replace />}
                />
                <Route
                  path="/reports/useractivity"
                  element={<ROUTE_CONFIG.userActivityReport.component />}
                />
                <Route
                  path="/reports/recentactivity"
                  element={<ROUTE_CONFIG.recentActivityReport.component />}
                />
                <Route
                  path="/reports/trending"
                  element={<ROUTE_CONFIG.trendingReport.component />}
                />
                <Route
                  path="/reports/hook-score"
                  element={<ROUTE_CONFIG.hookScoreReport.component />}
                />
                <Route
                  path="/reports/feature-clicks"
                  element={<ROUTE_CONFIG.featureClicksReport.component />}
                />
                <Route
                  path="/reports/search-popularity"
                  element={<ROUTE_CONFIG.searchPopularityReport.component />}
                />
                <Route
                  path="/reports/career-submissions"
                  element={<ROUTE_CONFIG.careerSubmissionsReport.component />}
                />

                {/* Utilities */}
                <Route
                  path="/api-tester"
                  element={<ROUTE_CONFIG.apiTester.component />}
                />
              </Routes>
            </Suspense>

            {/* Footer */}
            <footer >
              <p >
                &copy; {new Date().getFullYear()}{" "}
                <span >
                  Hook
                </span>
                . All rights reserved. |{" "}
                <a
                  href="#"

                >
                  Privacy
                </a>{" "}
                |{" "}
                <a
                  href="#"

                >
                  Terms
                </a>
              </p>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
};

MainLayout.propTypes = {
  isMobile: PropTypes.bool.isRequired,
  sidebarCollapsed: PropTypes.bool.isRequired,
  setSidebarCollapsed: PropTypes.func.isRequired,
  sidebarOpen: PropTypes.bool.isRequired,
  setSidebarOpen: PropTypes.func.isRequired,
  onLogout: PropTypes.func.isRequired,
};

export default MainLayout;
