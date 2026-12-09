/**
 * Responsive Main Layout Wrapper
 * Integrates Sidebar and Navbar with mobile-responsive design
 */

import React, { useState } from "react";
import { useResponsive } from "@/hooks/useResponsive";
import { FaBars, FaTimes } from "react-icons/fa";

const shellClass =
  "rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur-sm";

export const ResponsiveMainLayout = ({
  sidebar: SidebarComponent,
  navbar: NavbarComponent,
  children,
  showSidebar = true,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isMobile } = useResponsive();

  const toggleSidebar = () => setSidebarOpen((open) => !open);
  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div >
      {NavbarComponent && (
        <div >
          <div >
            {showSidebar && isMobile && (
              <button
                onClick={toggleSidebar}

                aria-label="Toggle sidebar"
              >
                {sidebarOpen ? <FaTimes size={16} /> : <FaBars size={16} />}
              </button>
            )}
            <div >{NavbarComponent}</div>
          </div>
        </div>
      )}

      <div >
        {showSidebar && SidebarComponent && (
          <>
            {sidebarOpen && isMobile && (
              <div

                onClick={closeSidebar}
                aria-hidden="true"
              />
            )}

            <div

              onClick={(e) => {
                if (isMobile) {
                  e.stopPropagation();
                }
              }}
            >
              <div >
                {SidebarComponent}
              </div>
            </div>
          </>
        )}

        <main >
          <div >{children}</div>
        </main>
      </div>
    </div>
  );
};

export default ResponsiveMainLayout;
