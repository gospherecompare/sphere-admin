import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import { FaLock, FaArrowLeft } from "react-icons/fa";
import {
  canAccessRoute,
  getCurrentPermissions,
  getCurrentRole,
} from "../utils/access";

const AccessGate = ({
  allowedRoles,
  requiredPermissions = [],
  requiredAnyPermissions = [],
  moduleKey = "",
  action = "view",
  title,
  message,
  fallbackPath = "/dashboard",
  children,
}) => {
  const [authSnapshot, setAuthSnapshot] = useState(() => ({
    role: getCurrentRole(),
    permissions: getCurrentPermissions(),
  }));
  const role = authSnapshot.role;
  const permissions = authSnapshot.permissions;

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
  const normalizedAllowed = Array.isArray(allowedRoles)
    ? allowedRoles.map((value) => String(value || "").trim().toLowerCase())
    : [];
  const roleAllowed = normalizedAllowed.length
    ? normalizedAllowed.includes(role)
    : true;
  const permissionAllowed = canAccessRoute({
    allowedRoles: [],
    requiredPermissions,
    requiredAnyPermissions,
    moduleKey,
    action,
    permissions,
    role,
  });
  const allowed = roleAllowed && permissionAllowed;

  if (allowed) return children;

  return (
    <div >
      <div >
        <div >
          <div >
            <FaLock  />
          </div>
          <div >
            <h1 >
              {title || "Access restricted"}
            </h1>
            <p >
              {message ||
                "Your account does not have access to this workspace section."}
            </p>
            <p >
              Current role: {role || "unknown"}
            </p>
          </div>
        </div>

        <div >
          <Link
            to={fallbackPath}

          >
            <FaArrowLeft  />
            Back to dashboard
          </Link>
        </div>
      </div>
    </div>
  );
};

AccessGate.propTypes = {
  allowedRoles: PropTypes.arrayOf(PropTypes.string),
  requiredPermissions: PropTypes.arrayOf(PropTypes.string),
  requiredAnyPermissions: PropTypes.arrayOf(PropTypes.string),
  moduleKey: PropTypes.string,
  action: PropTypes.string,
  title: PropTypes.string,
  message: PropTypes.string,
  fallbackPath: PropTypes.string,
  children: PropTypes.node.isRequired,
};

export default AccessGate;
