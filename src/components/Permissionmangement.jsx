import CommonTable from "./Ui/CommonTable";
// PermissionManagement.jsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { buildUrl } from "../api";
import Cookies from "js-cookie";
import "./Permissionmangement.css";
import PermissionsMatrix from "./PermissionsMatrix";
import {
  deletePermission as deleteStoredPermission,
  listPermissions as listStoredPermissions,
  listRoles as listStoredRoles,
  listUsers as listStoredUsers,
  syncRbacState,
  upsertPermission as upsertStoredPermission,
  upsertRole as upsertStoredRole,
} from "../utils/rbacStore";
import {
  expandPermissionSet,
  normalizePermissionToken,
} from "../utils/rbacCatalog";
import { useToast } from "./Ui/ToastProvider";
import {
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaEdit,
  FaSearch,
  FaTrash,
  FaPlus,
  FaKey,
  FaShieldAlt,
  FaUsers,
  FaUserShield,
} from "react-icons/fa";

const normalizePermissionList = (values = []) =>
  Array.from(
    new Set(
      (Array.isArray(values) ? values : [])
        .map((permission) => normalizePermissionToken(permission))
        .filter(Boolean),
    ),
  );

const mergeRoleCatalog = (remoteRoles = [], localRoles = []) => {
  const roleMap = new Map();
  [...localRoles, ...remoteRoles].forEach((role) => {
    const normalizedName = normalizePermissionToken(role?.name || role?.id || "");
    if (!normalizedName) return;
    const previous = roleMap.get(normalizedName) || {};
    roleMap.set(normalizedName, {
      ...previous,
      ...role,
      id: role.id ?? previous.id ?? normalizedName,
      name: normalizedName,
      title: String(role.title || previous.title || normalizedName).trim(),
      description: String(role.description || previous.description || "").trim(),
      permissions: normalizePermissionList(role.permissions || previous.permissions),
      effective_permissions: normalizePermissionList(
        role.effective_permissions || previous.effective_permissions || role.permissions,
      ),
      built_in: Boolean(role.built_in || previous.built_in),
      source: role.source || previous.source || "local",
    });
  });

  return Array.from(roleMap.values()).sort((a, b) => {
    if (Boolean(a?.built_in) !== Boolean(b?.built_in)) {
      return Boolean(a?.built_in) ? -1 : 1;
    }
    return String(a?.title || a?.name || "").localeCompare(
      String(b?.title || b?.name || ""),
    );
  });
};

const mergePermissionCatalog = (remotePermissions = [], localPermissions = []) => {
  const permissionMap = new Map();
  [...localPermissions, ...remotePermissions].forEach((permission) => {
    const key = normalizePermissionToken(permission?.name || permission?.id || "");
    if (!key) return;
    const previous = permissionMap.get(key) || {};
    permissionMap.set(key, {
      ...previous,
      ...permission,
      id: permission.id ?? previous.id ?? key,
      name: key,
      description: String(permission.description || previous.description || "").trim(),
      module: String(permission.module || previous.module || "").trim(),
      module_label: String(permission.module_label || previous.module_label || "").trim(),
      action: String(permission.action || previous.action || "").trim(),
      built_in: Boolean(permission.built_in || previous.built_in),
      source: permission.source || previous.source || "local",
    });
  });

  return Array.from(permissionMap.values()).sort((a, b) =>
    String(a.name || a.id || "").localeCompare(String(b.name || b.id || "")),
  );
};

const formatDateLabel = (value) => {
  if (!value) return "Not tracked";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not tracked";
  return date.toLocaleDateString();
};

const ROLE_ACCESS_MODULES = [
  { key: "products", label: "Products" },
  { key: "content", label: "Content" },
  { key: "reports", label: "Reports" },
  { key: "settings", label: "Settings" },
];

const ROLE_PAGE_SIZE = 10;

const getPermissionModuleKey = (permission, permissionRecords) => {
  const record = permissionRecords.find(
    (item) =>
      normalizePermissionToken(item?.name || item?.id || "") === permission,
  );
  const moduleName = String(
    record?.module || permission.split(".")[0] || "",
  ).toLowerCase();

  if (moduleName.includes("product")) return "products";
  if (
    moduleName.includes("content") ||
    moduleName.includes("news") ||
    moduleName.includes("article")
  ) {
    return "content";
  }
  if (
    moduleName.includes("report") ||
    moduleName.includes("analytic") ||
    moduleName.includes("activity")
  ) {
    return "reports";
  }
  if (
    moduleName.includes("setting") ||
    moduleName.includes("user") ||
    moduleName.includes("role") ||
    moduleName.includes("permission") ||
    moduleName.includes("system")
  ) {
    return "settings";
  }
  return "";
};

const getRoleModuleAccess = (role, moduleKey, permissionRecords) => {
  const granted = normalizePermissionList(role?.permissions);
  if (granted.includes("*") || granted.includes(`${moduleKey}.*`)) return "full";

  let level = "none";
  granted.forEach((permission) => {
    const module = getPermissionModuleKey(permission, permissionRecords);
    if (module !== moduleKey) return;

    const action = permission.split(".").pop();
    if (action === "*" || action === "manage") {
      level = "full";
    } else if (
      level !== "full" &&
      ["create", "edit", "update", "delete", "write", "publish", "approve"].includes(
        action,
      )
    ) {
      level = "edit";
    } else if (level === "none" && ["view", "read", "list", "export"].includes(action)) {
      level = "view";
    }
  });
  return level;
};

const getRoleAssignedValue = (user) =>
  normalizePermissionToken(user?.role || user?.default_role || "");

const csvCell = (value) => {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const ModalShell = ({
  open,
  onClose,
  maxWidth = "max-w-4xl",
  placement = "center",
  className = "",
  children,
}) => {
  if (!open) return null;

  const placementClass =
    placement === "left"
      ? "justify-start"
      : placement === "right"
        ? "justify-end"
        : "justify-center";

  return (
    <div
      className="admin-permission-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className={`admin-permission-modal-position ${placementClass}`}>
        <div
          className={`admin-permission-modal${className ? ` ${className}` : ""}`}
          data-max-width={maxWidth}
          onClick={(event) => event.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          <div className="admin-permission-modal-content">{children}</div>
        </div>
      </div>
    </div>
  );
};

const PermissionManagement = () => {
  const hasFetchedRef = useRef(false);
  const toast = useToast();
  const [permissions, setPermissions] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [currentPermission, setCurrentPermission] = useState({
    id: null,
    name: "",
    description: "",
  });
  const [currentRole, setCurrentRole] = useState({
    id: null,
    name: "",
    title: "",
    description: "",
    permissions: [],
    built_in: false,
  });
  const [dialogMode, setDialogMode] = useState("create");
  const [roleDialogMode, setRoleDialogMode] = useState("edit");
  const [permissionSearch, setPermissionSearch] = useState("");
  const [permissionPage, setPermissionPage] = useState(1);
  const [matrixExpanded, setMatrixExpanded] = useState(false);
  const [roleSearch, setRoleSearch] = useState("");
  const [roleTypeFilter, setRoleTypeFilter] = useState("all");
  const [accessScopeFilter, setAccessScopeFilter] = useState("all");
  const [rolePage, setRolePage] = useState(1);
  const [showPermissionCatalog, setShowPermissionCatalog] = useState(false);

  useEffect(() => {
    const token = Cookies.get("authToken");
    if (token) {
      axios.defaults.headers.common.Authorization = `Bearer ${token}`;
    }
  }, []);

  const hydrateFromStore = useCallback(() => {
    setPermissions(listStoredPermissions());
    setRoles(listStoredRoles());
  }, []);

  const fetchPermissions = async () => {
    try {
      setLoading(true);
      const [permissionsRes, rolesRes] = await Promise.allSettled([
        axios.get(buildUrl("/api/rbac/permissions")),
        axios.get(buildUrl("/api/rbac/roles")),
      ]);

      const remotePermissions =
        permissionsRes.status === "fulfilled" ? permissionsRes.value.data : [];
      const remoteRoles = rolesRes.status === "fulfilled" ? rolesRes.value.data : [];
      const resolvedPermissions = mergePermissionCatalog(
        remotePermissions,
        listStoredPermissions(),
      );
      const resolvedRoles = mergeRoleCatalog(remoteRoles, listStoredRoles());

      setPermissions(resolvedPermissions);
      setRoles(resolvedRoles);
      syncRbacState({
        permissions: resolvedPermissions,
        roles: resolvedRoles,
      });
    } catch (err) {
      console.error("Error fetching permissions:", err);
      setPermissions(listStoredPermissions());
      setRoles(listStoredRoles());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;
    fetchPermissions();
  }, []);

  useEffect(() => {
    hydrateFromStore();
    window.addEventListener("storage", hydrateFromStore);
    window.addEventListener("hooks-rbac-updated", hydrateFromStore);
    return () => {
      window.removeEventListener("storage", hydrateFromStore);
      window.removeEventListener("hooks-rbac-updated", hydrateFromStore);
    };
  }, [hydrateFromStore]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentPermission((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleCreateClick = () => {
    setCurrentPermission({
      id: null,
      name: "",
      description: "",
    });
    setDialogMode("create");
    setOpenDialog(true);
  };

  const handleEditClick = (permission) => {
    setCurrentPermission({
      id: permission.id,
      name: permission.name,
      description: permission.description,
      built_in: Boolean(permission.built_in),
    });
    setDialogMode("edit");
    setOpenDialog(true);
  };

  const handleSubmit = async () => {
    try {
      if (dialogMode === "create") {
        let created = null;
        try {
          const response = await axios.post(buildUrl("/api/rbac/permissions"), {
            name: currentPermission.name,
            description: currentPermission.description,
          });
          created = response.data;
        } catch {
          created = upsertStoredPermission(
            {
              name: currentPermission.name,
              description: currentPermission.description,
            },
            {
              actor: Cookies.get("username") || "System",
              actorRole: Cookies.get("role") || "admin",
            },
          );
        }

        setPermissions(listStoredPermissions());
        toast.success("Permission created successfully!", "Saved");
        setOpenDialog(false);
        if (created) {
          fetchPermissions();
        }
      } else {
        if (currentPermission.built_in) {
          toast.warning(
            "Built-in permissions are managed by the system.",
            "System managed",
          );
          return;
        }
        try {
          await axios.put(buildUrl(`/api/rbac/permissions/${currentPermission.id}`), {
            name: currentPermission.name,
            description: currentPermission.description,
          });
        } catch {
          upsertStoredPermission(
            {
              id: currentPermission.id,
              name: currentPermission.name,
              description: currentPermission.description,
            },
            {
              actor: Cookies.get("username") || "System",
              actorRole: Cookies.get("role") || "admin",
            },
          );
          setPermissions(listStoredPermissions());
        }
        toast.success("Permission updated successfully!", "Saved");
        setOpenDialog(false);
        fetchPermissions();
      }
    } catch (err) {
      console.error("Error saving permission:", err);
      toast.error(
        err.response?.data?.error || "Failed to save permission",
        "Action failed",
      );
    }
  };

  const handleDelete = async (id) => {
    const permission = permissions.find(
      (item) => String(item.id) === String(id) || String(item.name) === String(id),
    );
    if (permission?.built_in) {
      toast.warning(
        "Built-in permissions cannot be deleted.",
        "System managed",
      );
      return;
    }

    if (!window.confirm("Are you sure you want to delete this permission?")) {
      return;
    }

    try {
      try {
        await axios.delete(buildUrl(`/api/rbac/permissions/${id}`));
      } catch {
        // Fall back to local RBAC store.
      }

      deleteStoredPermission(id, {
        actor: Cookies.get("username") || "System",
        actorRole: Cookies.get("role") || "admin",
      });
      setPermissions(listStoredPermissions());
      toast.success("Permission deleted successfully!", "Deleted");
    } catch (err) {
      console.error("Error deleting permission:", err);
      toast.error(
        err.response?.data?.error || "Failed to delete permission",
        "Action failed",
      );
    }
  };

  const handleOpenRoleDialog = (role = null) => {
    setCurrentRole({
      id: role?.id ?? null,
      name: role?.name || "",
      title: role?.title || "",
      description: role?.description || "",
      permissions: normalizePermissionList(role?.permissions),
      built_in: Boolean(role?.built_in),
    });
    setRoleDialogMode(role?.id ? "edit" : "create");
    setRoleDialogOpen(true);
  };

  const handleRoleInputChange = (e) => {
    const { name, value } = e.target;
    setCurrentRole((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleToggleRolePermission = (permissionCode, checked) => {
    setCurrentRole((prev) => {
      const normalizedCode = normalizePermissionToken(permissionCode);
      const nextPermissions = expandPermissionSet(prev.permissions);

      return {
        ...prev,
        permissions: checked
          ? normalizePermissionList([...nextPermissions, normalizedCode])
          : nextPermissions.filter((permission) => permission !== normalizedCode),
      };
    });
  };

  const handleSaveRole = async () => {
    try {
      if (roleDialogMode === "edit" && currentRole.built_in) {
        toast.warning(
          "Built-in roles are managed by the system and cannot be edited.",
          "System managed",
        );
        return;
      }

      const payload = {
        name: currentRole.name,
        title: currentRole.title,
        description: currentRole.description,
        permissions: normalizePermissionList(currentRole.permissions),
        built_in: currentRole.built_in,
      };

      if (roleDialogMode === "create" && !payload.name.trim()) {
        toast.warning("Role name is required.", "Missing information");
        return;
      }

      if (roleDialogMode === "create") {
        try {
          await axios.post(buildUrl("/api/rbac/roles"), payload);
        } catch {
          upsertStoredRole(payload, {
            actor: Cookies.get("username") || "System",
            actorRole: Cookies.get("role") || "admin",
          });
        }
        toast.success("Role created successfully!", "Saved");
      } else {
        try {
          await axios.put(buildUrl(`/api/rbac/roles/${currentRole.id}`), payload);
        } catch {
          upsertStoredRole(
            {
              ...payload,
              id: currentRole.id,
            },
            {
              actor: Cookies.get("username") || "System",
              actorRole: Cookies.get("role") || "admin",
            },
          );
        }
        toast.success("Role updated successfully!", "Saved");
      }

      setRoleDialogOpen(false);
      fetchPermissions();
    } catch (err) {
      console.error("Error saving role:", err);
      toast.error(
        err.response?.data?.message || "Failed to save role",
        "Action failed",
      );
    }
  };

  const allUsers = listStoredUsers({ includeInactive: true });
  const displayedRoles = useMemo(
    () =>
      roles
        .filter((role) => {
          const query = roleSearch.trim().toLowerCase();
          const roleText = `${role.title || ""} ${role.name || ""} ${
            role.description || ""
          }`.toLowerCase();
          if (query && !roleText.includes(query)) return false;
          if (roleTypeFilter === "built-in" && !role.built_in) return false;
          if (roleTypeFilter === "custom" && role.built_in) return false;
          if (accessScopeFilter !== "all") {
            const accessLevels = ROLE_ACCESS_MODULES.map(({ key }) =>
              getRoleModuleAccess(role, key, permissions),
            );
            const hasScope =
              accessScopeFilter === "none"
                ? accessLevels.every((level) => level === "none")
                : accessLevels.includes(accessScopeFilter);
            if (!hasScope) return false;
          }
          return true;
        })
        .sort((a, b) => {
          if (Boolean(a?.built_in) !== Boolean(b?.built_in)) {
            return a?.built_in ? -1 : 1;
          }
          return String(a?.title || a?.name || "").localeCompare(
            String(b?.title || b?.name || ""),
          );
        }),
    [accessScopeFilter, permissions, roleSearch, roleTypeFilter, roles],
  );
  const rolePageCount = Math.max(1, Math.ceil(displayedRoles.length / ROLE_PAGE_SIZE));

  useEffect(() => {
    setRolePage((page) => Math.min(Math.max(1, page), rolePageCount));
  }, [rolePageCount]);

  useEffect(() => {
    setRolePage(1);
  }, [roleSearch, roleTypeFilter, accessScopeFilter]);

  const visibleRoles = useMemo(() => {
    const start = (rolePage - 1) * ROLE_PAGE_SIZE;
    return displayedRoles.slice(start, start + ROLE_PAGE_SIZE);
  }, [displayedRoles, rolePage]);
  const roleStart = displayedRoles.length ? (rolePage - 1) * ROLE_PAGE_SIZE + 1 : 0;
  const roleEnd = Math.min(rolePage * ROLE_PAGE_SIZE, displayedRoles.length);

  const getRoleUserCount = (role) =>
    allUsers.filter((user) => getRoleAssignedValue(user) === role.name).length;

  const exportRoles = () => {
    const headers = [
      "Role",
      "Users",
      ...ROLE_ACCESS_MODULES.map((module) => module.label),
    ];
    const rows = displayedRoles.map((role) => [
      role.title || role.name,
      getRoleUserCount(role),
      ...ROLE_ACCESS_MODULES.map(({ key }) =>
        getRoleModuleAccess(role, key, permissions),
      ),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n");
    const link = document.createElement("a");
    const objectUrl = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    link.href = objectUrl;
    link.download = "roles-permissions.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  };

  const filteredPermissions = useMemo(() => {
    const query = permissionSearch.trim().toLowerCase();
    const sortedPermissions = [...permissions].sort((a, b) =>
      String(a?.name || a?.id || "").localeCompare(String(b?.name || b?.id || "")),
    );

    if (!query) return sortedPermissions;

    return sortedPermissions.filter((permission) => {
      const fields = [
        permission?.id,
        permission?.name,
        permission?.description,
        permission?.module,
        permission?.action,
      ];

      return fields.some((field) =>
        String(field || "")
          .trim()
          .toLowerCase()
          .includes(query),
      );
    });
  }, [permissionSearch, permissions]);

  const permissionPageSize = 8;
  const totalPermissionPages = Math.max(
    1,
    Math.ceil(filteredPermissions.length / permissionPageSize),
  );

  useEffect(() => {
    setPermissionPage((page) => Math.min(Math.max(1, page), totalPermissionPages));
  }, [totalPermissionPages]);

  useEffect(() => {
    setPermissionPage(1);
  }, [permissionSearch]);

  const visiblePermissions = useMemo(() => {
    const start = (permissionPage - 1) * permissionPageSize;
    return filteredPermissions.slice(start, start + permissionPageSize);
  }, [filteredPermissions, permissionPage]);

  const permissionStart = filteredPermissions.length
    ? (permissionPage - 1) * permissionPageSize + 1
    : 0;
  const permissionEnd = filteredPermissions.length
    ? Math.min(permissionPage * permissionPageSize, filteredPermissions.length)
    : 0;

  const paginationItems = useMemo(() => {
    if (totalPermissionPages <= 5) {
      return Array.from({ length: totalPermissionPages }, (_, index) => index + 1);
    }

    const items = [1];
    const left = Math.max(2, permissionPage - 1);
    const right = Math.min(totalPermissionPages - 1, permissionPage + 1);

    if (left > 2) items.push("ellipsis-left");
    for (let page = left; page <= right; page += 1) {
      if (!items.includes(page)) items.push(page);
    }
    if (right < totalPermissionPages - 1) items.push("ellipsis-right");
    items.push(totalPermissionPages);
    return items;
  }, [permissionPage, totalPermissionPages]);

  return (
    <main className="admin-reference-screen admin-permission-management">
      <header className="admin-reference-heading">
        <div>
          <h1>Roles &amp; permissions</h1>
          <p>Define role-based access for products, content, reporting, and settings.</p>
        </div>
        {showPermissionCatalog ? (
          <button
            className="admin-action-button is-primary"
            type="button"
            onClick={handleCreateClick}
          >
            <FaPlus aria-hidden="true" />
            Add permission
          </button>
        ) : (
          <button
            className="admin-action-button is-primary"
            type="button"
            onClick={() => handleOpenRoleDialog()}
          >
            <FaPlus aria-hidden="true" />
            Create role
          </button>
        )}
      </header>

      <section className="admin-permission-summary-grid" aria-label="Role summary">
        {[
          {
            label: "Total roles",
            value: roles.length,
            icon: FaUserShield,
            tone: "blue",
          },
          {
            label: "Built-in roles",
            value: roles.filter((role) => role.built_in).length,
            icon: FaShieldAlt,
            tone: "green",
          },
          {
            label: "Custom roles",
            value: roles.filter((role) => !role.built_in).length,
            icon: FaUsers,
            tone: "orange",
          },
          {
            label: "Permissions",
            value: permissions.length,
            icon: FaKey,
            tone: "purple",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <article className="admin-permission-summary-card" key={item.label}>
              <span className={`admin-permission-summary-icon tone-${item.tone}`}>
                <Icon aria-hidden="true" />
              </span>
              <div className="admin-permission-summary-copy">
                <div className="admin-permission-summary-value">{item.value}</div>
                <div className="admin-permission-summary-label">{item.label}</div>
              </div>
            </article>
          );
        })}
      </section>

      <nav className="admin-workspace-tabs" aria-label="User access sections">
        <Link className="admin-workspace-tab" to="/user-management">
          Users
        </Link>
        <span className="admin-workspace-tab is-active" aria-current="page">
          Roles &amp; Permissions
        </span>
      </nav>

      <section className="admin-reference-table-card">
        {showPermissionCatalog ? (
          <>
            <div className="admin-reference-toolbar admin-permission-toolbar">
              <button
                type="button"
                className="admin-permission-back"
                onClick={() => setShowPermissionCatalog(false)}
              >
                <FaChevronLeft aria-hidden="true" />
                Back to roles
              </button>
              <label className="admin-reference-search">
                <FaSearch aria-hidden="true" />
                <input
                  type="search"
                  value={permissionSearch}
                  onChange={(event) => setPermissionSearch(event.target.value)}
                  placeholder="Search permissions..."
                  aria-label="Search permissions"
                />
              </label>
              <button
                type="button"
                onClick={() => setMatrixExpanded(true)}
                title="View permission matrix"
              >
                <FaShieldAlt aria-hidden="true" />
                View matrix
              </button>
            </div>

            <div className="admin-reference-table-scroll">
              <CommonTable className="hooks-table-compact">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Permission</th>
                    <th>Description</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={5}>Loading permissions...</td></tr>
                  ) : visiblePermissions.length === 0 ? (
                    <tr><td colSpan={5}>No permissions found.</td></tr>
                  ) : (
                    visiblePermissions.map((permission) => (
                      <tr key={permission.id}>
                        <td>{permission.id}</td>
                        <td>
                          <span className="hooks-table-permission-code">
                            <FaKey aria-hidden="true" />
                            {permission.name}
                          </span>
                        </td>
                        <td>{permission.description || "No description"}</td>
                        <td>{formatDateLabel(permission.created_at)}</td>
                        <td>
                          <div className="hooks-table-permission-actions">
                            <button
                              type="button"
                              onClick={() => handleEditClick(permission)}
                              title="Edit permission"
                              aria-label={`Edit ${permission.name}`}
                            >
                              <FaEdit aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(permission.id)}
                              title="Delete permission"
                              aria-label={`Delete ${permission.name}`}
                            >
                              <FaTrash aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </CommonTable>
            </div>

            <div className="admin-reference-pagination admin-permission-pagination">
              <p>
                {filteredPermissions.length
                  ? `Showing ${permissionStart} to ${permissionEnd} of ${filteredPermissions.length} permissions`
                  : "No permissions available"}
              </p>
              <div className="admin-reference-pagination-controls">
                <button
                  type="button"
                  onClick={() => setPermissionPage((page) => Math.max(1, page - 1))}
                  disabled={permissionPage <= 1}
                  aria-label="Previous page"
                >
                  <FaChevronLeft aria-hidden="true" />
                </button>
                {paginationItems.map((item) =>
                  typeof item === "string" ? (
                    <span key={item}>...</span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPermissionPage(item)}
                      className={permissionPage === item ? "is-active" : ""}
                      aria-current={permissionPage === item ? "page" : undefined}
                    >
                      {item}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() =>
                    setPermissionPage((page) => Math.min(totalPermissionPages, page + 1))
                  }
                  disabled={permissionPage >= totalPermissionPages}
                  aria-label="Next page"
                >
                  <FaChevronRight aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="admin-reference-toolbar admin-permission-toolbar">
              <label className="admin-reference-search">
                <FaSearch aria-hidden="true" />
                <input
                  type="search"
                  value={roleSearch}
                  onChange={(event) => setRoleSearch(event.target.value)}
                  placeholder="Search by name, model or SKU..."
                  aria-label="Search roles"
                />
              </label>
              <label className="admin-permission-filter">
                <span className="sr-only">Role type</span>
                <select
                  value={roleTypeFilter}
                  onChange={(event) => setRoleTypeFilter(event.target.value)}
                  aria-label="Filter by role type"
                >
                  <option value="all">Role type: All</option>
                  <option value="built-in">Built-in</option>
                  <option value="custom">Custom</option>
                </select>
              </label>
              <label className="admin-permission-filter">
                <span className="sr-only">Access scope</span>
                <select
                  value={accessScopeFilter}
                  onChange={(event) => setAccessScopeFilter(event.target.value)}
                  aria-label="Filter by access scope"
                >
                  <option value="all">Access scope: All</option>
                  <option value="full">Full access</option>
                  <option value="edit">Can edit</option>
                  <option value="view">View only</option>
                  <option value="none">No access</option>
                </select>
              </label>
              <button type="button" onClick={exportRoles} className="admin-permission-export">
                <FaDownload aria-hidden="true" />
                Export
              </button>
            </div>

            <div className="admin-reference-table-scroll">
              <CommonTable className="hooks-table-compact">
                <thead>
                  <tr>
                    <th className="hooks-table-permission-col-role">Role</th>
                    <th className="hooks-table-permission-col-users">Users</th>
                    {ROLE_ACCESS_MODULES.map((module) => (
                      <th key={module.key}>{module.label}</th>
                    ))}
                    <th className="hooks-table-permission-col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7}>Loading roles and permissions...</td></tr>
                  ) : visibleRoles.length === 0 ? (
                    <tr><td colSpan={7}>No roles match the current search or filters.</td></tr>
                  ) : (
                    visibleRoles.map((role) => (
                      <tr key={role.id || role.name}>
                        <td>
                          <span className="hooks-table-permission-role">
                            {role.title || role.name}
                          </span>
                        </td>
                        <td>{getRoleUserCount(role)}</td>
                        {ROLE_ACCESS_MODULES.map((module) => {
                          const level = getRoleModuleAccess(role, module.key, permissions);
                          const label = {
                            full: "Full",
                            edit: "Edit",
                            view: "View",
                            none: "None",
                          }[level];
                          return (
                            <td key={module.key}>
                              <span
                                className="hooks-table-permission-level"
                                data-level={level}
                              >
                                {label}
                              </span>
                            </td>
                          );
                        })}
                        <td>
                          <div className="hooks-table-permission-actions">
                            <button
                              type="button"
                              onClick={() => handleOpenRoleDialog(role)}
                              title={role.built_in ? "View role" : "Edit role"}
                              aria-label={`${role.built_in ? "View" : "Edit"} ${
                                role.title || role.name
                              }`}
                            >
                              <FaEdit aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </CommonTable>
            </div>

            <div className="admin-reference-pagination admin-permission-pagination">
              <p>
                Showing {roleStart}-{roleEnd} of {displayedRoles.length} roles
              </p>
              <div className="admin-reference-pagination-controls">
                <button
                  type="button"
                  onClick={() => setRolePage((page) => Math.max(1, page - 1))}
                  disabled={rolePage <= 1}
                  aria-label="Previous page"
                >
                  <FaChevronLeft aria-hidden="true" />
                </button>
                {Array.from({ length: rolePageCount }, (_, index) => index + 1)
                  .slice(Math.max(0, rolePage - 2), rolePage + 1)
                  .map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setRolePage(page)}
                      className={rolePage === page ? "is-active" : ""}
                      aria-current={rolePage === page ? "page" : undefined}
                    >
                      {page}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => setRolePage((page) => Math.min(rolePageCount, page + 1))}
                  disabled={rolePage >= rolePageCount}
                  aria-label="Next page"
                >
                  <FaChevronRight aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="admin-permission-catalog-link">
              <button type="button" onClick={() => setShowPermissionCatalog(true)}>
                Manage permission catalog ({permissions.length})
              </button>
            </div>
          </>
        )}
      </section>

      <ModalShell
        open={matrixExpanded}
        onClose={() => setMatrixExpanded(false)}
        maxWidth="max-w-7xl"
        placement="center"
      >
        <div className="admin-permission-modal-header">
          <div>
            <div>
              <p className="admin-permission-modal-eyebrow">
                Permission Matrix
              </p>
              <h2>Catalog Matrix</h2>
            </div>
            <button
              type="button"
              onClick={() => setMatrixExpanded(false)}
            >
              Close
            </button>
          </div>
        </div>
        <div className="admin-permission-modal-body">
          <PermissionsMatrix
            permissions={permissions.map((permission) => permission.name)}
            readOnly
            showHeader={false}
            maxBodyHeight="max-h-[calc(100vh-10rem)]"
          />
        </div>
      </ModalShell>

      <ModalShell
        open={roleDialogOpen}
        onClose={() => setRoleDialogOpen(false)}
        maxWidth="max-w-7xl"
        placement="center"
        className="admin-permission-modal--role"
      >
        <form
          className="admin-permission-modal-form admin-permission-role-form"
          onSubmit={(event) => {
            event.preventDefault();
            handleSaveRole();
          }}
        >
          <div className="admin-permission-role-header">
            <div className="admin-permission-role-header-content">
              <div>
                <h2>
                  <FaUserShield  />
                  {roleDialogMode === "create"
                    ? "Create role"
                    : currentRole.built_in
                      ? "Role details"
                      : "Edit role"}
                </h2>
                <p>
                  Configure role identity and assign the module actions this role
                  can perform.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoleDialogOpen(false)}
                aria-label="Close role dialog"
              >
                Close
              </button>
            </div>
          </div>

          <div className="admin-permission-role-form-body">
            <div className="admin-permission-role-fields">
              <label>
                <span className="admin-permission-field-label">Role Name</span>
                <input
                  name="name"
                  value={currentRole.name}
                  onChange={handleRoleInputChange}

                  placeholder="news_analyst"
                  disabled={roleDialogMode === "edit" || currentRole.built_in}
                />
                <span className="admin-permission-field-help">
                  Use a stable identifier like `news_analyst` or `product_editor`.
                </span>
              </label>

              <label>
                <span className="admin-permission-field-label">Title</span>
                <input
                  name="title"
                  value={currentRole.title}
                  onChange={handleRoleInputChange}
                  placeholder="News Analyst"
                  disabled={currentRole.built_in}
                />
                <span className="admin-permission-field-help">
                  Human readable label shown in the admin UI.
                </span>
              </label>

              <label>
                <span className="admin-permission-field-label">
                  Description
                </span>
                <textarea
                  name="description"
                  value={currentRole.description}
                  onChange={handleRoleInputChange}
                  placeholder="Short summary of what this role can do"
                  disabled={currentRole.built_in}
                  rows={2}
                />
                <span className="admin-permission-field-help">
                  Keep this short and useful for admins assigning roles.
                </span>
              </label>
            </div>

            <div className="admin-permission-role-matrix">
              <PermissionsMatrix
                permissions={currentRole.permissions}
                onToggle={handleToggleRolePermission}
                title="Role Permission Matrix"
                description="Toggle the actions this role is allowed to perform."
                compact
                readOnly={currentRole.built_in}
                maxBodyHeight="max-h-[42vh]"
                className="admin-permission-role-matrix-content"
              />
            </div>
          </div>

          <div className="admin-permission-role-footer">
            <div className="admin-permission-role-footer-actions">
              <button
                type="button"
                onClick={() => setRoleDialogOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  currentRole.built_in ||
                  !currentRole.name.trim() ||
                  !currentRole.title.trim()
                }
              >
                {roleDialogMode === "create" ? "Create role" : "Save role"}
              </button>
            </div>
          </div>
        </form>
      </ModalShell>

      <ModalShell
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        maxWidth="max-w-2xl"
        placement="left"
      >
        <form
          className="admin-permission-modal-form"
          onSubmit={(event) => {
            event.preventDefault();
            handleSubmit();
          }}
        >
          <div >
            <div >
              <div>
                <h2 >
                  <FaShieldAlt  />
                  {dialogMode === "create"
                    ? "Create New Permission"
                    : "Edit Permission"}
                </h2>
                <p >
                  Add or update an RBAC permission entry in the catalog.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenDialog(false)}

              >
                Close
              </button>
            </div>
          </div>

          <div >
            <label >
              <span >
                Permission Name
              </span>
              <input
                name="name"
                value={currentPermission.name}
                onChange={handleInputChange}

                required
                disabled={dialogMode === "edit"}
                placeholder="create_smartphone"
              />
              <span >
                Unique name for the permission, for example `create_smartphone`.
              </span>
            </label>

            <label >
              <span >
                Description
              </span>
              <textarea
                name="description"
                value={currentPermission.description}
                onChange={handleInputChange}

                rows={4}
                placeholder="Brief description of what this permission allows"
              />
            </label>
          </div>

          <div >
            <div >
            <button
              type="button"
              onClick={() => setOpenDialog(false)}

            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!currentPermission.name.trim()}

            >
              {dialogMode === "create" ? "Create Permission" : "Update Permission"}
            </button>
            </div>
          </div>
        </form>
      </ModalShell>
    </main>
  );
};

export default PermissionManagement;


