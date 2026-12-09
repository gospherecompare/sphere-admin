/**
 * Responsive Breadcrumbs Component
 * Mobile-optimized navigation breadcrumbs
 */
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { FaHome, FaChevronRight } from "react-icons/fa";
import PropTypes from "prop-types";

const formatLabel = (segment) =>
  segment
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
      <div >
        <div >
          <nav aria-label="Breadcrumb" >
            <div >
              <Link to="/" >
                <FaHome  />
                <span >Dashboard</span>
              </Link>
              <FaChevronRight  />
            </div>

            {breadcrumbs.map((breadcrumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              if (breadcrumb.isEllipsis) {
                return (
                  <div key={index} >
                    <span >{breadcrumb.label}</span>
                  </div>
                );
              }

              return (
                <div key={breadcrumb.index || index} >
                  {!isLast ? (
                    <Link to={breadcrumb.path} >
                      <span >{breadcrumb.label}</span>
                    </Link>
                  ) : (
                    <span >{breadcrumb.label}</span>
                  )}

                  {!isLast ? <FaChevronRight  /> : null}
                </div>
              );
            })}
          </nav>
        </div>
      </div>
    );
    <nav

      aria-label="Breadcrumb"
    >
      <ol >
        <li>
          <Link
            to="/"

            title="Home"
          >
            <FaHome  />
            <span >Dashboard</span>
          </Link>
        </li>

        {breadcrumbs.map((breadcrumb, index) => (
          <li
            key={breadcrumb.index || index}

          >
            <FaChevronRight  />

            {breadcrumb.isEllipsis ? (
              <span >{breadcrumb.label}</span>
            ) : index === breadcrumbs.length - 1 ? (
              <span >
                {breadcrumb.label}
              </span>
            ) : (
              <Link
                to={breadcrumb.path}

              >
                {breadcrumb.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
};

ResponsiveBreadcrumbs.propTypes = {
  maxItemsOnMobile: PropTypes.number,
};

export default ResponsiveBreadcrumbs;

