import CommonTable from "./Ui/CommonTable";
import React from "react";
import PropTypes from "prop-types";
import { FaCheck } from "react-icons/fa";
import {
  RBAC_ACTIONS,
  buildPermissionCode,
  getPermissionMatrix,
  hasPermissionSet,
  isActionSupported,
  normalizePermissionToken,
} from "../utils/rbacCatalog";

const ACTION_LABELS = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  publish: "Publish",
  schedule: "Schedule",
  approve: "Approve",
  reject: "Reject",
  feature: "Feature",
  pin: "Pin",
  manage: "Manage",
  export: "Export",
  import: "Import",
  assign: "Assign",
};

const DEFAULT_ACTIONS = RBAC_ACTIONS;

const PermissionsMatrix = ({
  permissions = [],
  onToggle,
  readOnly = false,
  showHeader = true,
  modules = getPermissionMatrix(),
  actions = [],
  title = "Permissions Matrix",
  description = "",
  className = "",
  compact = false,
  maxBodyHeight = "",
}) => {
  const grantedPermissions = Array.isArray(permissions) ? permissions : [];
  const resolvedActions =
    Array.isArray(actions) && actions.length
      ? Array.from(
          new Set(
            actions
              .map((action) => normalizePermissionToken(action))
              .filter(Boolean),
          ),
        )
      : Array.from(
          new Set(
            [
              ...DEFAULT_ACTIONS,
              ...modules.flatMap((module) =>
                Array.isArray(module.actions) ? module.actions : [],
              ),
            ]
              .map((action) => normalizePermissionToken(action))
              .filter(Boolean),
          ),
        );
  const resolvedMaxBodyHeight =
    maxBodyHeight === "max-h-[42vh]"
      ? "42vh"
      : maxBodyHeight === "max-h-[calc(100vh-10rem)]"
        ? "calc(100vh - 10rem)"
        : undefined;
  const matrixClassName = [
    "permissions-matrix",
    compact && "is-compact",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={matrixClassName}>
      {showHeader ? (
        <div className="permissions-matrix-header">
          <h3>{title}</h3>
          {description ? (
            <p>{description}</p>
          ) : null}
        </div>
      ) : null}

      <div
        className="permissions-matrix-scroll"
        style={
          resolvedMaxBodyHeight
            ? { maxHeight: resolvedMaxBodyHeight }
            : undefined
        }
      >
        <CommonTable className={compact ? "hooks-table-compact" : ""}>
          <thead>
            <tr>
              <th

              >
                Module
              </th>
              {resolvedActions.map((action) => (
                <th
                  key={action}

                >
                  {ACTION_LABELS[action] || action}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {modules.map((module) => (
              <tr key={module.key}>
                <td

                >
                  <div >
                    {module.label}
                  </div>
                  <div >
                    {module.description || module.key}
                  </div>
                </td>
                {resolvedActions.map((action) => {
                  const moduleActions = Array.isArray(module.actions)
                    ? module.actions
                        .map((moduleAction) => normalizePermissionToken(moduleAction))
                        .filter(Boolean)
                    : [];
                  const supported = moduleActions.length
                    ? moduleActions.includes(normalizePermissionToken(action))
                    : isActionSupported(module.key, action);
                  const permissionCode = buildPermissionCode(module.key, action);
                  const checked = hasPermissionSet(grantedPermissions, permissionCode);

                  return (
                    <td
                      key={`${module.key}:${action}`}
                      data-label={ACTION_LABELS[action] || action}
                      data-supported={supported}
                      data-action-count={
                        moduleActions.filter((moduleAction) =>
                          resolvedActions.includes(moduleAction),
                        ).length
                      }
                    >
                      {supported ? (
                        readOnly ? (
                          <span

                            title={checked ? "Enabled" : "Disabled"}
                          >
                            {checked ? <FaCheck  /> : "-"}
                          </span>
                        ) : (
                          <input
                            type="checkbox"
                            checked={checked}
                            aria-label={`${module.label} ${
                              ACTION_LABELS[action] || action
                            }`}
                            onChange={(event) =>
                              onToggle?.(permissionCode, event.target.checked, {
                                module,
                                action,
                              })
                            }

                          />
                        )
                      ) : (
                        <span >-</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </CommonTable>
      </div>
    </div>
  );
};

PermissionsMatrix.propTypes = {
  permissions: PropTypes.arrayOf(PropTypes.string),
  onToggle: PropTypes.func,
  readOnly: PropTypes.bool,
  modules: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      description: PropTypes.string,
      actions: PropTypes.arrayOf(PropTypes.string),
    }),
  ),
  actions: PropTypes.arrayOf(PropTypes.string),
  title: PropTypes.string,
  description: PropTypes.string,
  className: PropTypes.string,
  showHeader: PropTypes.bool,
  compact: PropTypes.bool,
  maxBodyHeight: PropTypes.string,
};

export default PermissionsMatrix;
