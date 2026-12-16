import CommonTable from "./Ui/CommonTable";
import "./Usermanagment.css";
// UserManagement.jsx
import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import axios from "axios";
import { buildUrl } from "../api";
import Cookies from "js-cookie";
import PermissionsMatrix from "./PermissionsMatrix";
import {
  getCurrentPermissions,
  hasAnyPermissions,
} from "../utils/access";
import { useToast } from "./Ui/ToastProvider";
import {
  RBAC_ACTIONS,
  expandPermissionSet,
  getPermissionMatrix,
  normalizePermissionToken,
} from "../utils/rbacCatalog";
import {
  deleteUser as removeStoredUser,
  getCurrentSessionUser,
  getUserPermissionSummary,
  listActivities,
  listPermissions as listStoredPermissions,
  listRoles as listStoredRoles,
  listUsers as listStoredUsers,
  setUserRole as setStoredUserRole,
  setUserPermissions as setStoredUserPermissions,
  syncRbacState,
  upsertUser as upsertStoredUser,
} from "../utils/rbacStore";
import {
  FaChevronLeft,
  FaChevronRight,
  FaDownload,
  FaSearch,
  FaPlus,
  FaEye,
  FaCheck,
  FaUser,
  FaUsers,
  FaLock,
  FaKey,
  FaShieldAlt,
  FaUserShield,
  FaUserTag,
  FaPhone,
  FaEnvelope,
} from "react-icons/fa";

const DEFAULT_PERMISSION_MODULES = getPermissionMatrix();
const DEFAULT_PERMISSION_ACTION_ORDER = RBAC_ACTIONS.map((action) =>
  normalizePermissionToken(action),
);
const DEFAULT_MODULE_ORDER = new Map(
  DEFAULT_PERMISSION_MODULES.map((module, index) => [
    normalizePermissionToken(module.key),
    index,
  ]),
);

const normalizeLookupKey = (value = "") => normalizePermissionToken(value);

const dedupePermissions = (values = []) =>
  Array.from(
    new Set(
      (Array.isArray(values) ? values : [])
        .map((permission) => normalizePermissionToken(permission))
        .filter(Boolean),
    ),
  );

const getPermissionSignature = (values = []) =>
  dedupePermissions(values).sort().join("|");

const expandPermissions = (values = []) =>
  expandPermissionSet(dedupePermissions(values));

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.response?.data?.error || fallback;

const buildPermissionMatrixConfig = (permissionRecords = []) => {
  const moduleMap = new Map(
    DEFAULT_PERMISSION_MODULES.map((module) => [
      normalizeLookupKey(module.key),
      {
        key: module.key,
        label: module.label,
        description: module.description || module.label || module.key,
        actions: dedupePermissions(module.actions),
      },
    ]),
  );

  (Array.isArray(permissionRecords) ? permissionRecords : []).forEach(
    (permission) => {
      const permissionToken = normalizePermissionToken(
        permission?.name || permission?.id || "",
      );
      const permissionParts = permissionToken.split(".").filter(Boolean);
      const fallbackAction =
        permissionParts[permissionParts.length - 1] || "";
      const fallbackModule = permissionParts.slice(0, -1).join(".");
      const moduleKey = normalizePermissionToken(
        permission?.module || fallbackModule,
      );
      const actionKey = normalizePermissionToken(
        permission?.action || fallbackAction,
      );

      if (!moduleKey || !actionKey) return;

      const existing = moduleMap.get(normalizeLookupKey(moduleKey));
      moduleMap.set(normalizeLookupKey(moduleKey), {
        key: existing?.key || permission?.module || fallbackModule || moduleKey,
        label:
          existing?.label ||
          permission?.module_label ||
          permission?.module ||
          fallbackModule ||
          moduleKey,
        description:
          existing?.description ||
          permission?.module_label ||
          permission?.description ||
          permission?.module ||
          fallbackModule ||
          moduleKey,
        actions: dedupePermissions([...(existing?.actions || []), actionKey]),
      });
    },
  );

  const modules = Array.from(moduleMap.values())
    .filter((module) => Array.isArray(module.actions) && module.actions.length)
    .sort((a, b) => {
      const aIndex = DEFAULT_MODULE_ORDER.get(normalizeLookupKey(a.key));
      const bIndex = DEFAULT_MODULE_ORDER.get(normalizeLookupKey(b.key));

      if (typeof aIndex === "number" && typeof bIndex === "number") {
        return aIndex - bIndex;
      }
      if (typeof aIndex === "number") return -1;
      if (typeof bIndex === "number") return 1;
      return String(a.label || a.key).localeCompare(String(b.label || b.key));
    });

  const actions = Array.from(
    new Set([
      ...DEFAULT_PERMISSION_ACTION_ORDER,
      ...modules.flatMap((module) =>
        Array.isArray(module.actions) ? module.actions : [],
      ),
    ]),
  ).sort((a, b) => {
    const aIndex = DEFAULT_PERMISSION_ACTION_ORDER.indexOf(a);
    const bIndex = DEFAULT_PERMISSION_ACTION_ORDER.indexOf(b);

    if (aIndex >= 0 && bIndex >= 0) return aIndex - bIndex;
    if (aIndex >= 0) return -1;
    if (bIndex >= 0) return 1;
    return a.localeCompare(b);
  });

  return { modules, actions };
};

const mergeRoleCatalog = (remoteRoles = [], localRoles = []) => {
  const roleMap = new Map();
  [...localRoles, ...remoteRoles].forEach((role) => {
    const normalizedName = normalizeLookupKey(role?.name || role?.id || "");
    if (!normalizedName) return;
    const previous = roleMap.get(normalizedName) || {};
    roleMap.set(normalizedName, {
      ...previous,
      ...role,
      id: role.id ?? previous.id ?? normalizedName,
      name: normalizedName,
      title: String(role.title || previous.title || normalizedName).trim(),
      description: String(role.description || previous.description || "").trim(),
      permissions: dedupePermissions(role.permissions || previous.permissions),
      effective_permissions: dedupePermissions(
        role.effective_permissions || previous.effective_permissions || role.permissions,
      ),
      built_in: Boolean(role.built_in || previous.built_in),
      source: role.source || previous.source || "local",
    });
  });

  return Array.from(roleMap.values()).sort((a, b) => {
    if (a?.built_in !== b?.built_in) {
      return a?.built_in ? -1 : 1;
    }
    return String(a?.title || a?.name || "").localeCompare(
      String(b?.title || b?.name || ""),
    );
  });
};

const mergePermissionCatalog = (remotePermissions = [], localPermissions = []) => {
  const permissionMap = new Map();
  [...localPermissions, ...remotePermissions].forEach((permission) => {
    const key = normalizeLookupKey(permission?.name || permission?.id || "");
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

const MANAGEMENT_TABS = [
  { id: 0, label: "Users" },
  { id: 1, label: "Roles & Permissions" },
];

const USER_DETAILS_TABS = ["Profile", "Permissions", "Activity"];
const USER_PAGE_SIZE = 10;

const getDisplayName = (user) =>
  user?.display_name ||
  [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
  user?.user_name ||
  user?.username ||
  user?.email ||
  "Unknown user";

const getUserHandle = (user) =>
  user?.user_name || user?.username || user?.email || "n/a";

const getUserInitial = (user) =>
  String(getDisplayName(user) || "U").trim().charAt(0).toUpperCase() || "U";

const formatDateLabel = (value, options = {}) => {
  if (!value) return "Not tracked";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not tracked";
  return date.toLocaleDateString(undefined, options);
};

const formatDateTimeLabel = (value) => {
  if (!value) return "Not tracked";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not tracked";
  return date.toLocaleString();
};

const getCreatedAtValue = (item = {}) =>
  item?.created_at || item?.createdAt || item?.created || null;

const countRecentEntries = (items = [], days = 30) => {
  const threshold = Date.now() - days * 24 * 60 * 60 * 1000;
  return (Array.isArray(items) ? items : []).filter((item) => {
    const date = new Date(getCreatedAtValue(item));
    return !Number.isNaN(date.getTime()) && date.getTime() >= threshold;
  }).length;
};

const ModalShell = ({
  open,
  onClose,
  maxWidth = "max-w-4xl",
  className = "",
  children,
}) => {
  if (!open) return null;

  return createPortal(
    <div
      className="admin-user-modal-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="admin-user-modal-position">
        <div
          className={`admin-user-modal${className ? ` ${className}` : ""}`}
          style={{
            maxWidth:
              {
                "max-w-3xl": "48rem",
                "max-w-4xl": "56rem",
                "max-w-5xl": "64rem",
                "max-w-6xl": "72rem",
              }[maxWidth] || "56rem",
          }}
          onClick={(event) => event.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
};

const UserManagement = () => {
  const hasFetchedRef = useRef(false);
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedTab, setSelectedTab] = useState(0);
  const [selectedAccessTab, setSelectedAccessTab] = useState("roles");
  const [selectedUser, setSelectedUser] = useState(null);
  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [roleAssignmentDialog, setRoleAssignmentDialog] = useState(false);
  const [userDetailsDialogOpen, setUserDetailsDialogOpen] = useState(false);
  const [userDetailsTab, setUserDetailsTab] = useState(0);
  const [userPermissionDraft, setUserPermissionDraft] = useState([]);
  const [savingUserPermissions, setSavingUserPermissions] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [userStatusFilter, setUserStatusFilter] = useState("all");
  const [userLastLoginFilter, setUserLastLoginFilter] = useState("all");
  const [userPage, setUserPage] = useState(1);
  const [authSnapshot, setAuthSnapshot] = useState(() => ({
    permissions: getCurrentPermissions(),
  }));

  // User form state
  const [userForm, setUserForm] = useState({
    id: null,
    user_name: "",
    display_name: "",
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    phone: "",
    gender: "",
    bio: "",
    department: "",
    status: "active",
    avatar: "",
    role: "",
  });

  // Get token from cookies
  const getAuthToken = () => {
    return Cookies.get("authToken");
  };

  // Set up axios defaults
  useEffect(() => {
    const token = getAuthToken();
    if (token) {
      axios.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    }
  }, []);

  useEffect(() => {
    const syncAuthSnapshot = () => {
      setAuthSnapshot({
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

  const hydrateFromStore = useCallback(() => {
    const nextUsers = listStoredUsers({ includeInactive: true });
    const nextRoles = listStoredRoles();
    const nextPermissions = listStoredPermissions();

    setUsers(nextUsers);
    setRoles(nextRoles);
    setPermissions(nextPermissions);
    setSelectedUser((current) => {
      if (!current) return current;
      return (
        nextUsers.find((user) => String(user.id) === String(current.id)) || current
      );
    });
  }, []);

  // Fetch data
  const fetchData = async () => {
    try {
      setLoading(true);
      const [usersRes, rolesRes, permissionsRes, activitiesRes] = await Promise.allSettled([
        axios.get(buildUrl("/api/users")),
        axios.get(buildUrl("/api/rbac/roles")),
        axios.get(buildUrl("/api/rbac/permissions")),
        axios.get(buildUrl("/api/rbac/activity?limit=200")),
      ]);

      const nextUsers =
        usersRes.status === "fulfilled"
          ? usersRes.value.data
          : listStoredUsers({ includeInactive: true });
      const nextRoles =
        rolesRes.status === "fulfilled"
          ? rolesRes.value.data
          : listStoredRoles();
      const nextPermissions =
        permissionsRes.status === "fulfilled"
          ? permissionsRes.value.data
          : listStoredPermissions();
      const nextActivities =
        activitiesRes.status === "fulfilled" ? activitiesRes.value.data : listActivities();
      const resolvedUsers = Array.isArray(nextUsers) ? nextUsers : [];
      const resolvedRoles = Array.isArray(nextRoles) ? nextRoles : [];
      const resolvedPermissions = Array.isArray(nextPermissions) ? nextPermissions : [];
      const resolvedActivities = Array.isArray(nextActivities) ? nextActivities : [];

      setUsers(resolvedUsers);
      setRoles(mergeRoleCatalog(resolvedRoles, listStoredRoles()));
      setPermissions(mergePermissionCatalog(resolvedPermissions, listStoredPermissions()));
      setSelectedUser((current) => {
        if (!current) return current;
        return (
          resolvedUsers.find((user) => String(user.id) === String(current.id)) ||
          current
        );
      });
      syncRbacState({
        users: resolvedUsers,
        roles: mergeRoleCatalog(resolvedRoles, listStoredRoles()),
        permissions: mergePermissionCatalog(
          resolvedPermissions,
          listStoredPermissions(),
        ),
        activities: resolvedActivities,
      });
    } catch (err) {
      console.error("Error fetching data:", err);
      const fallbackUsers = listStoredUsers({ includeInactive: true });
      setUsers(fallbackUsers);
      setRoles(listStoredRoles());
      setPermissions(listStoredPermissions());
      setSelectedUser((current) => {
        if (!current) return current;
        return (
          fallbackUsers.find((user) => String(user.id) === String(current.id)) ||
          current
        );
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;
    fetchData();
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

  const canCreateUsers = hasAnyPermissions(
    ["users.create", "users.manage"],
    authSnapshot.permissions,
  );
  const canEditUsers = hasAnyPermissions(
    ["users.edit", "users.manage"],
    authSnapshot.permissions,
  );
  const canDeleteUsers = hasAnyPermissions(
    ["users.delete", "users.manage"],
    authSnapshot.permissions,
  );
  const canAssignRoles = hasAnyPermissions(
    ["users.assign", "roles.manage", "users.manage"],
    authSnapshot.permissions,
  );
  const canEditUserOverrides = hasAnyPermissions(
    ["users.edit", "users.manage"],
    authSnapshot.permissions,
  );

  // Handle user form input changes
  const handleUserInputChange = (e) => {
    const { name, value } = e.target;
    setUserForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Open user dialog
  const handleOpenUserDialog = (user = null) => {
    if (user) {
      setUserForm({
        id: user.id,
        user_name: user.user_name || "",
        display_name:
          user.display_name ||
          [user.first_name, user.last_name].filter(Boolean).join(" ") ||
          user.user_name ||
          "",
        first_name: user.first_name || "",
        last_name: user.last_name || "",
        email: user.email || "",
        password: "",
        phone: user.phone || "",
        gender: user.gender || "",
        bio: user.bio || "",
        department: user.department || "",
        status: user.status || "active",
        avatar: user.avatar || "",
        role: user.role || roles[0]?.name || "",
      });
    } else {
      setUserForm({
        id: null,
        user_name: "",
        display_name: "",
        first_name: "",
        last_name: "",
        email: "",
        password: "",
        phone: "",
        gender: "",
        bio: "",
        department: "",
        status: "active",
        avatar: "",
        role: roles[0]?.name || "",
      });
    }
    setUserDialogOpen(true);
  };

  // Handle user save
  const handleSaveUser = async () => {
    const canSave = userForm.id ? canEditUsers : canCreateUsers;
    if (!canSave) {
      toast.warning(
        "You do not have permission to perform this action.",
        "Permission required",
      );
      return;
    }

    try {
      const payload = {
        ...userForm,
        display_name:
          userForm.display_name ||
          [userForm.first_name, userForm.last_name].filter(Boolean).join(" ") ||
          userForm.user_name ||
          userForm.email,
      };

      let savedUser = null;

      if (userForm.id) {
        try {
          const response = await axios.put(
            buildUrl(`/api/users/${userForm.id}`),
            payload,
          );
          savedUser = response?.data?.user || null;
        } catch {
          // fall back to local RBAC store
        }
        savedUser = upsertStoredUser(
          savedUser || { ...payload, id: userForm.id },
          {
            actor: getCurrentSessionUser()?.display_name || "System",
            actorRole: getCurrentSessionUser()?.role || "admin",
          },
        );
        toast.success("User updated successfully!", "Saved");
      } else {
        try {
          const response = await axios.post(
            buildUrl("/api/auth/register"),
            payload,
          );
          savedUser = response?.data?.user || null;
          if (savedUser?.id) {
            payload.id = savedUser.id;
          }
        } catch {
          // fall back to local RBAC store
        }
        savedUser = upsertStoredUser(
          savedUser || payload,
          {
            actor: getCurrentSessionUser()?.display_name || "System",
            actorRole: getCurrentSessionUser()?.role || "admin",
          },
        );
        toast.success("User created successfully!", "Saved");
      }

      setUserDialogOpen(false);
      fetchData();
      if (savedUser) {
        setSelectedUser(savedUser);
        setUserDetailsTab(userForm.id ? 0 : 1);
        setUserDetailsDialogOpen(true);
      }
    } catch (err) {
      console.error("Error saving user:", err);
      toast.error(getErrorMessage(err, "Failed to save user"), "Action failed");
    }
  };

  // Handle user delete
  const handleDeleteUser = async (id) => {
    if (!canDeleteUsers) {
      toast.warning(
        "You do not have permission to delete users.",
        "Permission required",
      );
      return;
    }

    if (!window.confirm("Are you sure you want to delete this user?")) {
      return;
    }

    try {
      try {
        await axios.delete(buildUrl(`/api/users/${id}`));
      } catch {
        // fall back to local RBAC store
      }
      removeStoredUser(id, {
        actor: getCurrentSessionUser()?.display_name || "System",
        actorRole: getCurrentSessionUser()?.role || "admin",
      });
      setUsers((prev) => prev.filter((user) => user.id !== id));
      setSelectedUser((current) =>
        String(current?.id) === String(id) ? null : current,
      );
      setUserDetailsDialogOpen(false);
      toast.success("User deleted successfully!", "Deleted");
    } catch (err) {
      console.error("Error deleting user:", err);
      toast.error(
        getErrorMessage(err, "Failed to delete user"),
        "Action failed",
      );
    }
  };

  // Open role assignment dialog
  const handleOpenRoleAssignment = (user) => {
    if (!canAssignRoles) {
      toast.warning(
        "You do not have permission to assign roles.",
        "Permission required",
      );
      return;
    }

    setSelectedUser(user);
    setRoleAssignmentDialog(true);
  };

  const handleOpenUserDetails = (user) => {
    setSelectedUser(user);
    setUserDetailsDialogOpen(true);
    setUserDetailsTab(0);
  };

  useEffect(() => {
    if (!selectedUser) {
      setUserPermissionDraft([]);
      return;
    }
    setUserPermissionDraft(dedupePermissions(selectedUser.permissions_override));
  }, [selectedUser]);

  // Handle role assignment
  const handleAssignRole = async (roleId) => {
    if (!canAssignRoles) {
      toast.warning(
        "You do not have permission to assign roles.",
        "Permission required",
      );
      return;
    }
    if (!selectedUser?.id) {
      toast.warning("Select a user before assigning a role.", "Selection needed");
      return;
    }

    try {
      const selectedRole =
        roles.find((role) => String(role.id) === String(roleId)) || null;
      const roleName = selectedRole?.name || roleId;
      let assignedUser = null;

      try {
        const response = await axios.post(buildUrl(`/api/rbac/users/${selectedUser.id}/roles`), {
          role_id: roleId,
        });
        if (response?.data?.user) {
          assignedUser = upsertStoredUser(response.data.user, {
            actor: getCurrentSessionUser()?.display_name || "System",
            actorRole: getCurrentSessionUser()?.role || "admin",
          });
        }
      } catch {
        // fall back to local RBAC store
      }

      if (!assignedUser) {
        assignedUser = setStoredUserRole(
          selectedUser.id,
          roleName,
          {
            actor: getCurrentSessionUser()?.display_name || "System",
            actorRole: getCurrentSessionUser()?.role || "admin",
          },
        );
      }

      if (assignedUser) {
        setSelectedUser(assignedUser);
        setUsers((prev) =>
          prev.map((user) =>
            String(user.id) === String(assignedUser.id) ? assignedUser : user,
          ),
        );
      }

      toast.success("Role assigned successfully!", "Saved");
      setRoleAssignmentDialog(false);
      fetchData();
    } catch (err) {
      console.error("Error assigning role:", err);
      toast.error(
        getErrorMessage(err, "Failed to assign role"),
        "Action failed",
      );
    }
  };

  const roleLookup = useMemo(
    () =>
      new Map(
        roles.map((role) => [
          normalizeLookupKey(role.name || role.id || ""),
          role,
        ]),
      ),
    [roles],
  );

  const permissionMatrixConfig = useMemo(
    () => buildPermissionMatrixConfig(permissions),
    [permissions],
  );

  const selectedUserRoleSummary = useMemo(
    () => {
      if (!selectedUser) return null;
      const matchedRole = roleLookup.get(
        normalizeLookupKey(selectedUser.role || ""),
      );

      return {
        name: matchedRole?.name || selectedUser.role || "",
        title:
          selectedUser.role_title ||
          matchedRole?.title ||
          selectedUser.role ||
          "No role assigned",
        description:
          selectedUser.role_description ||
          matchedRole?.description ||
          (selectedUser.role
            ? "Role record not found in the current catalog."
            : "No role assigned to this user."),
        permissions: dedupePermissions(matchedRole?.permissions || []),
      };
    },
    [roleLookup, selectedUser],
  );

  const selectedUserRolePermissions = useMemo(
    () => expandPermissions(selectedUserRoleSummary?.permissions),
    [selectedUserRoleSummary],
  );

  const selectedUserOverridePermissions = useMemo(
    () => dedupePermissions(selectedUser?.permissions_override),
    [selectedUser],
  );

  const selectedUserEffectivePermissions = useMemo(
    () => {
      if (!selectedUser) return [];

      const serverPermissions = dedupePermissions(
        selectedUser.effective_permissions || selectedUser.permissions,
      );
      if (serverPermissions.length) return expandPermissions(serverPermissions);

      return expandPermissions([
        ...selectedUserRolePermissions,
        ...selectedUserOverridePermissions,
        ...getUserPermissionSummary(selectedUser),
      ]);
    },
    [
      selectedUser,
      selectedUserOverridePermissions,
      selectedUserRolePermissions,
    ],
  );

  const selectedUserPreviewPermissions = useMemo(
    () => {
      if (!selectedUser) return [];
      if (selectedUserRolePermissions.length) {
        return expandPermissions([
          ...selectedUserRolePermissions,
          ...userPermissionDraft,
        ]);
      }
      return expandPermissions([
        ...selectedUserEffectivePermissions,
        ...userPermissionDraft,
      ]);
    },
    [
      selectedUser,
      selectedUserEffectivePermissions,
      selectedUserRolePermissions,
      userPermissionDraft,
    ],
  );

  const hasPendingPermissionChanges = useMemo(
    () =>
      getPermissionSignature(userPermissionDraft) !==
      getPermissionSignature(selectedUserOverridePermissions),
    [selectedUserOverridePermissions, userPermissionDraft],
  );

  const displayedEffectivePermissions = useMemo(
    () =>
      hasPendingPermissionChanges
        ? selectedUserPreviewPermissions
        : selectedUserEffectivePermissions,
    [
      hasPendingPermissionChanges,
      selectedUserEffectivePermissions,
      selectedUserPreviewPermissions,
    ],
  );

  const handleToggleUserPermissionOverride = (permissionCode, checked) => {
    setUserPermissionDraft((prev) => {
      const normalizedCode = normalizePermissionToken(permissionCode);
      const current = expandPermissions(prev);
      if (checked) return dedupePermissions([...current, normalizedCode]);
      return current.filter((permission) => permission !== normalizedCode);
    });
  };

  const handleSaveUserPermissions = async () => {
    if (!canEditUserOverrides) {
      toast.warning(
        "You do not have permission to update user permissions.",
        "Permission required",
      );
      return;
    }

    if (!selectedUser?.id) return;
    try {
      setSavingUserPermissions(true);
      const overridePermissions = dedupePermissions(userPermissionDraft);
      let nextUser = null;

      try {
        const response = await axios.put(
          buildUrl(`/api/users/${selectedUser.id}`),
          {
            permissions_override: overridePermissions,
          },
        );
        nextUser = response?.data?.user || null;
      } catch {
        // fall back to local RBAC store
      }

      const storedUser =
        nextUser
          ? upsertStoredUser(nextUser, {
              actor: getCurrentSessionUser()?.display_name || "System",
              actorRole: getCurrentSessionUser()?.role || "admin",
            })
          : setStoredUserPermissions(selectedUser.id, overridePermissions, {
              actor: getCurrentSessionUser()?.display_name || "System",
              actorRole: getCurrentSessionUser()?.role || "admin",
              note: "Updated user permission overrides.",
            });

      if (storedUser) {
        setSelectedUser(storedUser);
      }

      toast.success("User permissions updated successfully!", "Saved");
      fetchData();
    } catch (err) {
      console.error("Error saving user permissions:", err);
      toast.error(
        getErrorMessage(err, "Failed to save user permissions"),
        "Action failed",
      );
    } finally {
      setSavingUserPermissions(false);
    }
  };

  const selectedUserActivity = useMemo(() => {
    if (!selectedUser) return [];
    const label = String(
      selectedUser.display_name ||
        selectedUser.first_name ||
        selectedUser.user_name ||
        selectedUser.email ||
        "",
    )
      .trim()
      .toLowerCase();
    return listActivities()
      .filter((entry) => {
        const target = String(entry.target || "").toLowerCase();
        const actor = String(entry.actor || "").toLowerCase();
        return target.includes(label) || actor.includes(label);
      })
      .slice(0, 8);
  }, [selectedUser]);

  const getRoleChipColor = (roleName) => {
    const roleRecord = roleLookup.get(normalizeLookupKey(roleName));
    const rolePermissions = Array.isArray(roleRecord?.permissions)
      ? roleRecord.permissions
      : [];
    if (
      rolePermissions.some((permission) => String(permission || "").trim() === "*")
    ) {
      return "error";
    }
    if (
      rolePermissions.some((permission) =>
        String(permission || "").trim().toLowerCase().endsWith(".manage"),
      )
    ) {
      return "warning";
    }
    if (rolePermissions.length > 0) return "primary";
    return "default";
  };

  const managementSummary = useMemo(() => {
    const activeUsers = users.filter(
      (user) => normalizeLookupKey(user.status || "active") === "active",
    );
    const adminUsers = users.filter((user) =>
      normalizeLookupKey(user.role || "").includes("admin"),
    );
    const pendingInvitations = users.filter((user) =>
      ["invited", "pending"].includes(normalizeLookupKey(user.status || "")),
    );

    return [
      {
        label: "Total users",
        value: users.length,
        icon: FaUsers,
        tone: "blue",
        recent: countRecentEntries(users),
      },
      {
        label: "Active",
        value: activeUsers.length,
        icon: FaCheck,
        tone: "green",
        recent: countRecentEntries(activeUsers),
      },
      {
        label: "Administrators",
        value: adminUsers.length,
        icon: FaShieldAlt,
        tone: "orange",
        recent: countRecentEntries(adminUsers),
      },
      {
        label: "Invitations pending",
        value: pendingInvitations.length,
        icon: FaEnvelope,
        tone: "purple",
        recent: 0,
      },
    ];
  }, [users]);

  const filteredUsers = useMemo(() => {
    const query = String(userSearch || "").trim().toLowerCase();

    return users.filter((user) => {
      const roleName = normalizeLookupKey(user.role || "");
      const statusValue = normalizeLookupKey(user.status || "active");
      const lastLogin = user.last_login ? new Date(user.last_login) : null;
      const hasValidLastLogin =
        lastLogin && !Number.isNaN(lastLogin.getTime());
      const haystack = [
        getDisplayName(user),
        getUserHandle(user),
        user.email,
        user.phone,
        user.role,
        user.role_title,
        user.department,
        user.status,
      ]
        .map((value) => String(value || "").trim().toLowerCase())
        .join(" ");

      if (query && !haystack.includes(query)) return false;
      if (userRoleFilter !== "all" && roleName !== userRoleFilter) return false;
      if (userStatusFilter !== "all" && statusValue !== userStatusFilter)
        return false;
      if (userLastLoginFilter === "never" && hasValidLastLogin) return false;
      if (userLastLoginFilter === "recent") {
        const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
        if (!hasValidLastLogin || lastLogin.getTime() < cutoff) return false;
      }
      return true;
    });
  }, [userLastLoginFilter, userRoleFilter, userSearch, userStatusFilter, users]);

  const userPageCount = Math.max(
    1,
    Math.ceil(filteredUsers.length / USER_PAGE_SIZE),
  );

  useEffect(() => {
    setUserPage((page) => Math.min(Math.max(1, page), userPageCount));
  }, [userPageCount]);

  useEffect(() => {
    setUserPage(1);
  }, [userLastLoginFilter, userRoleFilter, userSearch, userStatusFilter]);

  const visibleUsers = useMemo(() => {
    const start = (userPage - 1) * USER_PAGE_SIZE;
    return filteredUsers.slice(start, start + USER_PAGE_SIZE);
  }, [filteredUsers, userPage]);

  const userStart = filteredUsers.length
    ? (userPage - 1) * USER_PAGE_SIZE + 1
    : 0;
  const userEnd = filteredUsers.length
    ? Math.min(userPage * USER_PAGE_SIZE, filteredUsers.length)
    : 0;

  const userPaginationItems = useMemo(() => {
    if (userPageCount <= 5) {
      return Array.from({ length: userPageCount }, (_, index) => index + 1);
    }

    const items = [1];
    const left = Math.max(2, userPage - 1);
    const right = Math.min(userPageCount - 1, userPage + 1);

    if (left > 2) items.push("ellipsis-left");
    for (let page = left; page <= right; page += 1) {
      if (!items.includes(page)) items.push(page);
    }
    if (right < userPageCount - 1) items.push("ellipsis-right");
    items.push(userPageCount);
    return items;
  }, [userPage, userPageCount]);

  const exportUsers = () => {
    const escapeCsvCell = (value) => {
      const text = String(value ?? "");
      const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    };
    const columns = [
      ["Name", getDisplayName],
      ["Email", (user) => user.email],
      ["Role", (user) => user.role],
      ["Status", (user) => user.status || "active"],
      ["Last login", (user) => user.last_login],
      ["Added", (user) => getCreatedAtValue(user)],
    ];
    const csv = [
      columns.map(([label]) => escapeCsvCell(label)).join(","),
      ...filteredUsers.map((user) =>
        columns.map(([, getValue]) => escapeCsvCell(getValue(user))).join(","),
      ),
    ].join("\r\n");
    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8",
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `users_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  // Render user row
  const renderUserRow = (user) => {
    const roleTone = getRoleChipColor(user.role);
    const status = normalizeLookupKey(user.status || "active");

    return (
      <tr key={user.id}>
        <td>
          <div className="hooks-table-user-identity">
            <div className="hooks-table-user-avatar">
              {getUserInitial(user)}
            </div>
            <div className="hooks-table-user-identity-copy">
              <div className="hooks-table-user-name">
                {getDisplayName(user)}
              </div>
              <div className="hooks-table-user-phone">
                <FaPhone aria-hidden="true" />
                <span>{user.phone || getUserHandle(user)}</span>
              </div>
            </div>
          </div>
        </td>
        <td>
          {user.email || "-"}
        </td>
        <td>
          <span className="hooks-table-user-role-pill" data-tone={roleTone}>
            {roleTone === "error" ? (
              <FaUserShield aria-hidden="true" />
            ) : (
              <FaUserTag aria-hidden="true" />
            )}
            <span className="hooks-table-user-role-label">
              {user.role || "No role"}
            </span>
          </span>
        </td>
        <td>
          <span className="hooks-table-user-status-pill" data-status={status}>
            <span className="hooks-table-user-status-label">
              {status.replace(/[-_]/g, " ")}
            </span>
          </span>
        </td>
        <td>{formatDateTimeLabel(user.last_login)}</td>
        <td>{formatDateLabel(getCreatedAtValue(user))}</td>
        <td>
          <div className="hooks-table-user-actions">
            <button
              type="button"
              title="View details"
              aria-label={`View ${getDisplayName(user)}`}
              onClick={() => handleOpenUserDetails(user)}
            >
              <FaEye aria-hidden="true" />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="admin-reference-screen admin-user-management">
      <header className="admin-reference-heading">
        <div>
          <h1>User management</h1>
          <p>Manage admin accounts, roles, access status, and login activity.</p>
        </div>
        {canCreateUsers ? (
          <button
            className="admin-action-button is-primary"
            type="button"
            onClick={() => handleOpenUserDialog()}
          >
            <FaPlus aria-hidden="true" />
            Add user
          </button>
        ) : null}
      </header>

      <section className="admin-user-stat-grid" aria-label="User summary">
        {managementSummary.map((item) => {
          const Icon = item.icon;
          return (
            <article className="admin-user-stat-card" key={item.label}>
              <span className={`admin-user-stat-icon tone-${item.tone}`}>
                <Icon aria-hidden="true" />
              </span>
              <div className="admin-user-stat-copy">
                <div className="admin-user-stat-value">{item.value}</div>
                <div className="admin-user-stat-label">{item.label}</div>
              </div>
              <span className="admin-user-stat-trend">
                {item.recent ? `+${item.recent}` : "—"}
              </span>
            </article>
          );
        })}
      </section>

      <section aria-label="User management sections">
        <div className="admin-workspace-tabs admin-user-management-tabs" role="tablist">
          {MANAGEMENT_TABS.map((tab) => {
            const active = selectedTab === tab.id;

            if (tab.id === 1) {
              return (
                <NavLink
                  key={tab.id}
                  to="/permission-management"
                  className={({ isActive }) =>
                    `admin-workspace-tab${isActive ? " is-active" : ""}`
                  }
                  role="tab"
                >
                  {tab.label}
                </NavLink>
              );
            }

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedTab(tab.id)}
                className={`admin-workspace-tab${active ? " is-active" : ""}`}
                role="tab"
                aria-selected={active}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {selectedTab === 1 ? (
        <div className="admin-user-subtabs" role="tablist" aria-label="Access settings">
          <button
            type="button"
            className={selectedAccessTab === "roles" ? "is-active" : ""}
            onClick={() => setSelectedAccessTab("roles")}
            role="tab"
            aria-selected={selectedAccessTab === "roles"}
          >
            Roles
          </button>
          <button
            type="button"
            className={selectedAccessTab === "permissions" ? "is-active" : ""}
            onClick={() => setSelectedAccessTab("permissions")}
            role="tab"
            aria-selected={selectedAccessTab === "permissions"}
          >
            Permissions
          </button>
        </div>
      ) : null}

      {selectedTab === 0 ? (
        <section className="admin-reference-table-card">
          <div className="admin-reference-toolbar admin-user-toolbar">
            <label className="admin-reference-search">
              <FaSearch aria-hidden="true" />
              <input
                type="search"
                value={userSearch}
                onChange={(event) => setUserSearch(event.target.value)}
                placeholder="Search by name, username, or email..."
                aria-label="Search users"
              />
            </label>

            <label className="admin-user-filter">
              <select
                value={userRoleFilter}
                onChange={(event) => setUserRoleFilter(event.target.value)}
                aria-label="Filter by role"
              >
                <option value="all">Role: All</option>
                {roles.map((role) => (
                  <option
                    key={role.id || role.name}
                    value={normalizeLookupKey(role.name || role.id || "")}
                  >
                    {role.title || role.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-user-filter">
              <select
                value={userStatusFilter}
                onChange={(event) => setUserStatusFilter(event.target.value)}
                aria-label="Filter by status"
              >
                <option value="all">Status: All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="invited">Invited</option>
                <option value="pending">Pending</option>
              </select>
            </label>

            <label className="admin-user-filter">
              <select
                value={userLastLoginFilter}
                onChange={(event) => setUserLastLoginFilter(event.target.value)}
                aria-label="Filter by last login"
              >
                <option value="all">Last login: All</option>
                <option value="recent">Within 30 days</option>
                <option value="never">Never logged in</option>
              </select>
            </label>

            <button
              className="admin-user-toolbar-button"
              type="button"
              onClick={exportUsers}
              title="Export filtered users"
            >
              <FaDownload aria-hidden="true" />
              Export
            </button>
          </div>

          <div className="admin-reference-table-scroll">
            <CommonTable className="hooks-table-compact">
              <thead>
                <tr>
                  <th className="hooks-table-user-col-user">User</th>
                  <th className="hooks-table-user-col-email">Email</th>
                  <th className="hooks-table-user-col-role">Role</th>
                  <th className="hooks-table-user-col-status">Status</th>
                  <th className="hooks-table-user-col-login">Last login</th>
                  <th className="hooks-table-user-col-added">Added</th>
                  <th className="hooks-table-user-col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7}>
                      Loading users...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      {users.length === 0
                        ? "No users found."
                        : "No users match the current search or filters."}
                    </td>
                  </tr>
                ) : (
                  visibleUsers.map(renderUserRow)
                )}
              </tbody>
            </CommonTable>
          </div>

          <div className="admin-reference-pagination admin-user-pagination">
            <p>
              Showing {userStart} to {userEnd} of {filteredUsers.length} user
              {filteredUsers.length === 1 ? "" : "s"}
            </p>

            <div className="admin-user-pagination-right">
              <div className="admin-reference-pagination-controls">
                <button
                  type="button"
                  onClick={() => setUserPage((page) => Math.max(1, page - 1))}
                  disabled={userPage <= 1 || filteredUsers.length === 0}
                  aria-label="Previous page"
                >
                  <FaChevronLeft aria-hidden="true" />
                </button>

                {userPaginationItems.map((item) =>
                  typeof item === "number" ? (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setUserPage(item)}
                      className={item === userPage ? "is-active" : ""}
                      aria-current={item === userPage ? "page" : undefined}
                    >
                      {item}
                    </button>
                  ) : (
                    <span key={item}>
                      ...
                    </span>
                  ),
                )}

                <button
                  type="button"
                  onClick={() =>
                    setUserPage((page) => Math.min(userPageCount, page + 1))
                  }
                  disabled={userPage >= userPageCount || filteredUsers.length === 0}
                  aria-label="Next page"
                >
                  <FaChevronRight aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {selectedTab === 1 && selectedAccessTab === "roles" ? (
        <section className="admin-user-panel">
          <div className="admin-user-panel-heading">
            <h2>
              <FaUsers aria-hidden="true" />
              Role Management
            </h2>
            <p>
              {roles.length} role profile{roles.length === 1 ? "" : "s"} with
              inherited access defaults.
            </p>
          </div>

          <div className="admin-user-card-grid">
            {roles.map((role) => {
              const roleTone = getRoleChipColor(role.name);
              const rolePermissionCount = expandPermissions(role.permissions).length;

              return (
                <article className="admin-user-card" key={role.id || role.name}>
                  <div className="admin-user-card-heading">
                    <div className="admin-user-card-title">
                      <div className={`admin-user-card-icon tone-${roleTone}`}>
                        {roleTone === "error" ? (
                          <FaUserShield aria-hidden="true" />
                        ) : (
                          <FaUserTag aria-hidden="true" />
                        )}
                      </div>
                      <div>
                        <h3>
                          {role.title || role.name}
                        </h3>
                        <p>
                          {role.description ||
                            "No description configured for this role."}
                        </p>
                      </div>
                    </div>
                    <div className="admin-user-card-badges">
                      <span className={`admin-user-role-pill tone-${roleTone}`}>
                          {role.name}
                      </span>
                        {role.built_in ? (
                          <span className="admin-user-meta-pill">
                            Built-in
                          </span>
                        ) : null}
                    </div>
                  </div>

                  <div className="admin-user-card-metrics">
                    <div>
                      <p>
                        Permission Count
                      </p>
                      <p>
                        {rolePermissionCount}
                      </p>
                    </div>
                    <div>
                      <p>
                        Created
                      </p>
                      <p>
                        {formatDateLabel(role.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="admin-user-card-id">
                    <span>
                      <FaKey aria-hidden="true" />
                      ID: {role.id || role.name}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {selectedTab === 1 && selectedAccessTab === "permissions" ? (
        <section className="admin-user-panel">
          <div className="admin-user-panel-heading">
            <h2>
              <FaLock aria-hidden="true" />
              System Permissions
            </h2>
            <p>
              {permissions.length} permission rule
              {permissions.length === 1 ? "" : "s"} available to roles and user
              overrides.
            </p>
          </div>

          <div className="admin-user-card-grid">
            {permissions.map((permission) => {
              const permissionCode = permission.name || permission.id || "permission";
              const permissionParts = String(permissionCode).split(".");
              const permissionModule =
                permission.module || permissionParts[0] || "general";
              const permissionAction =
                permission.action ||
                permissionParts[permissionParts.length - 1] ||
                "rule";

              return (
                <article className="admin-user-card" key={permission.id || permission.name}>
                  <div className="admin-user-card-heading">
                    <div className="admin-user-card-title">
                      <div className="admin-user-card-icon tone-blue">
                        <FaShieldAlt aria-hidden="true" />
                      </div>
                      <div>
                        <h3>
                          {permissionCode}
                        </h3>
                        <p>
                          {permission.description || "No description available."}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="admin-user-card-badges">
                    <span className="admin-user-meta-pill">
                      Module: {permissionModule}
                    </span>
                    <span className="admin-user-meta-pill">
                      Action: {permissionAction}
                    </span>
                  </div>

                  <div className="admin-user-card-id">
                    <span>
                      <FaKey aria-hidden="true" />
                      ID: {permission.id || permissionCode}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      <ModalShell
        open={userDialogOpen}
        onClose={() => setUserDialogOpen(false)}
        maxWidth="max-w-5xl"
        className="admin-user-modal--form"
      >
        <form
          className="admin-user-form"
          onSubmit={(event) => {
            event.preventDefault();
            handleSaveUser();
          }}
        >
          <div className="admin-user-form-header">
            <div>
              <div>
                <h2 >
                  <FaUser aria-hidden="true" />
                  {userForm.id ? "Edit User" : "Create New User"}
                </h2>
                <p >
                  Configure core identity details and the default role for this
                  account.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUserDialogOpen(false)}

              >
                Close
              </button>
            </div>
          </div>

          <div className="admin-user-form-body">
            <label>
              <span >
                Username
              </span>
              <input
                name="user_name"
                value={userForm.user_name}
                onChange={handleUserInputChange}

                placeholder="e.g. jdoe"
              />
            </label>

            <label >
              <span >
                Email
              </span>
              <input
                name="email"
                type="email"
                value={userForm.email}
                onChange={handleUserInputChange}

                placeholder="name@company.com"
                required
                disabled={!!userForm.id}
              />
            </label>

            <label >
              <span >
                First Name
              </span>
              <input
                name="first_name"
                value={userForm.first_name}
                onChange={handleUserInputChange}

              />
            </label>

            <label >
              <span >
                Last Name
              </span>
              <input
                name="last_name"
                value={userForm.last_name}
                onChange={handleUserInputChange}

              />
            </label>

            <label >
              <span >
                Password
              </span>
              <input
                name="password"
                type="password"
                value={userForm.password}
                onChange={handleUserInputChange}

                required={!userForm.id}
                placeholder={userForm.id ? "Leave blank to keep current password" : ""}
              />
            </label>

            <label >
              <span >
                Phone
              </span>
              <input
                name="phone"
                value={userForm.phone}
                onChange={handleUserInputChange}

                placeholder="+91 98765 43210"
              />
            </label>

            <label >
              <span >
                Gender
              </span>
              <select
                name="gender"
                value={userForm.gender}
                onChange={handleUserInputChange}

              >
                <option value="">Select gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label >
              <span >
                Default Role
              </span>
              <select
                name="role"
                value={userForm.role}
                onChange={handleUserInputChange}

              >
                {roles.length ? (
                  roles.map((role) => (
                    <option key={role.id || role.name} value={role.name || role.id}>
                      {role.title || role.name}
                    </option>
                  ))
                ) : (
                  <option value="">No roles available</option>
                )}
              </select>
            </label>

            <label >
              <span >
                Display Name
              </span>
              <input
                name="display_name"
                value={userForm.display_name}
                onChange={handleUserInputChange}

              />
              <span >
                Name shown in bylines and author dropdowns.
              </span>
            </label>

            <label >
              <span >
                Department
              </span>
              <input
                name="department"
                value={userForm.department}
                onChange={handleUserInputChange}

              />
            </label>

            <label className="admin-user-field-status">
              <span >
                Status
              </span>
              <select
                name="status"
                value={userForm.status}
                onChange={handleUserInputChange}

              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>

            <label className="admin-user-field-bio">
              <span >
                Bio / Notes
              </span>
              <textarea
                name="bio"
                value={userForm.bio}
                onChange={handleUserInputChange}

                rows={4}
                placeholder="Add onboarding context, role notes, or profile details."
              />
            </label>
          </div>

          <div className="admin-user-form-footer">
            <button
              type="button"
              onClick={() => setUserDialogOpen(false)}

            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!userForm.email || (!userForm.id && !userForm.password)}

            >
              {userForm.id ? "Update User" : "Create User"}
            </button>
          </div>
        </form>
      </ModalShell>

      <ModalShell
        open={roleAssignmentDialog}
        onClose={() => setRoleAssignmentDialog(false)}
        maxWidth="max-w-3xl"
      >
        <div >
          <div >
            <div>
              <h2 >
                <FaUserShield  />
                Assign Role to {getDisplayName(selectedUser)}
              </h2>
              <p >
                Choose the access profile this user should inherit by default.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRoleAssignmentDialog(false)}

            >
              Close
            </button>
          </div>
        </div>

        <div >
          {roles.map((role) => {
            const rolePermissionCount = expandPermissions(role.permissions).length;

            return (
              <div
                key={role.id || role.name}

              >
                <div >
                  <div >
                    <h3 >
                      {role.title || role.name}
                    </h3>
                    <span

                    >
                      {role.name}
                    </span>
                  </div>
                  <p >
                    {role.description || "No description configured for this role."}
                  </p>
                  <p >
                    {rolePermissionCount} permissions
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleAssignRole(role.id)}

                >
                  <FaUserTag  />
                  Assign
                </button>
              </div>
            );
          })}
        </div>
      </ModalShell>

      <ModalShell
        open={userDetailsDialogOpen}
        onClose={() => setUserDetailsDialogOpen(false)}
        maxWidth="max-w-6xl"
        className="admin-user-detail-modal"
      >
        <div className="admin-user-detail-header">
          <div className="admin-user-detail-identity">
            <div className="admin-user-detail-avatar">
              {getUserInitial(selectedUser)}
            </div>
            <div className="admin-user-detail-identity-copy">
              <h2>{getDisplayName(selectedUser)}</h2>
              <p>{selectedUser?.email || "No email configured"}</p>
            </div>
          </div>
          <div className="admin-user-detail-header-meta">
            <span
              className={`admin-user-detail-role${getRoleChipColor(selectedUser?.role) === "error" ? " is-error" : ""}`}
            >
              {getRoleChipColor(selectedUser?.role) === "error" ? (
                <FaUserShield aria-hidden="true" />
              ) : (
                <FaUserTag aria-hidden="true" />
              )}
              {selectedUser?.role || "No role"}
            </span>
            <div className="admin-user-detail-meta">
              <span>Status: {selectedUser?.status || "active"}</span>
              <span>Joined: {formatDateLabel(selectedUser?.created_at)}</span>
              <span>Last login: {formatDateTimeLabel(selectedUser?.last_login)}</span>
            </div>
          </div>
        </div>

        <div className="admin-user-detail-tabbar">
          <div
            className="admin-user-detail-tablist"
            role="tablist"
            aria-label="User details"
          >
            {USER_DETAILS_TABS.map((tabLabel, index) => (
              <button
                key={tabLabel}
                type="button"
                onClick={() => setUserDetailsTab(index)}
                className={`admin-user-detail-tab${userDetailsTab === index ? " is-active" : ""}`}
                id={`user-details-tab-${index}`}
                role="tab"
                aria-selected={userDetailsTab === index}
                aria-controls="user-details-panel"
                tabIndex={userDetailsTab === index ? 0 : -1}
              >
                {tabLabel}
              </button>
            ))}
          </div>
        </div>

        <div
          className="admin-user-detail-content"
          id="user-details-panel"
          role="tabpanel"
          aria-labelledby={`user-details-tab-${userDetailsTab}`}
        >
          {userDetailsTab === 0 ? (
            <div className="admin-user-detail-profile">
              <section className="admin-user-detail-card">
                <p className="admin-user-detail-eyebrow">Identity</p>
                <h3 className="admin-user-detail-name">{getDisplayName(selectedUser)}</h3>
                <p className="admin-user-detail-handle">@{getUserHandle(selectedUser)}</p>
                <p className="admin-user-detail-bio">
                  {selectedUser?.bio || "No bio available."}
                </p>

                <div className="admin-user-detail-facts">
                  <div className="admin-user-detail-fact">
                    <p>Phone</p>
                    <p>{selectedUser?.phone || "Not provided"}</p>
                  </div>
                  <div className="admin-user-detail-fact">
                    <p>Department</p>
                    <p>{selectedUser?.department || "General"}</p>
                  </div>
                </div>
              </section>

              <section className="admin-user-detail-card">
                <p className="admin-user-detail-eyebrow">Access Summary</p>
                <div className="admin-user-detail-access-tags">
                  <span className="admin-user-detail-access-role">
                    {selectedUserRoleSummary?.title || selectedUser?.role || "No role"}
                  </span>
                    <span
                      className={`admin-user-detail-access-status${String(selectedUser?.status || "active").toLowerCase() === "active" ? "" : " is-inactive"}`}
                    >
                    {selectedUser?.status || "active"}
                  </span>
                  <span className="admin-user-detail-access-department">
                    {selectedUser?.department || "General"}
                  </span>
                </div>
                <p className="admin-user-detail-access-description">
                  {selectedUserRoleSummary?.description ||
                    "This user inherits permissions from the currently assigned role configuration."}
                </p>

                <div className="admin-user-detail-facts">
                  <div className="admin-user-detail-fact">
                    <p>Created</p>
                    <p>{formatDateTimeLabel(selectedUser?.created_at)}</p>
                  </div>
                  <div className="admin-user-detail-fact">
                    <p>Last Login</p>
                    <p>{formatDateTimeLabel(selectedUser?.last_login)}</p>
                  </div>
                </div>
              </section>
            </div>
          ) : null}

          {userDetailsTab === 1 ? (
            <div className="admin-user-detail-permissions">
              <p className="admin-user-detail-help">
                This view separates role defaults from user-specific overrides so
                the access UI matches the underlying RBAC model for this account.
              </p>

              <div className="admin-user-detail-permission-stats">
                <span>
                  Role defaults: {selectedUserRolePermissions.length}
                </span>
                <span>
                  User overrides: {expandPermissions(userPermissionDraft).length}
                </span>
                <span>
                  Effective access: {displayedEffectivePermissions.length}
                </span>
              </div>

              <div className="admin-user-detail-permission-matrices">
                <section>
                  <PermissionsMatrix
                    permissions={selectedUserRolePermissions}
                    readOnly
                    modules={permissionMatrixConfig.modules}
                    actions={permissionMatrixConfig.actions}
                    title="Role Permissions"
                    description="Permissions inherited from the currently assigned role."
                  />
                </section>

                <section>
                  <PermissionsMatrix
                    permissions={userPermissionDraft}
                    onToggle={
                      canEditUserOverrides
                        ? handleToggleUserPermissionOverride
                        : undefined
                    }
                    readOnly={!canEditUserOverrides}
                    modules={permissionMatrixConfig.modules}
                    actions={permissionMatrixConfig.actions}
                    title="User Permission Overrides"
                    description="Extra permissions stored directly on this user record. These are sent to the backend as `permissions_override`."
                  />
                </section>

                <section>
                  <PermissionsMatrix
                    permissions={displayedEffectivePermissions}
                    readOnly
                    modules={permissionMatrixConfig.modules}
                    actions={permissionMatrixConfig.actions}
                    title={
                      hasPendingPermissionChanges
                        ? "Effective Permissions Preview"
                        : "Effective Permissions"
                    }
                    description={
                      hasPendingPermissionChanges
                        ? "Preview of role permissions plus the unsaved override changes in this dialog."
                        : "Server-backed effective permissions returned for this user."
                    }
                  />
                </section>
              </div>

              {canEditUserOverrides ? (
                <div className="admin-user-detail-permission-actions">
                  <button
                    type="button"
                    onClick={() =>
                      setUserPermissionDraft(selectedUserOverridePermissions)
                    }
                    disabled={!hasPendingPermissionChanges}
                    className="admin-user-detail-button"
                  >
                    Reset Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => setUserPermissionDraft([])}
                    disabled={!userPermissionDraft.length}
                    className="admin-user-detail-button"
                  >
                    Clear Overrides
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveUserPermissions}
                    disabled={
                      savingUserPermissions ||
                      !selectedUser?.id ||
                      !hasPendingPermissionChanges
                    }
                    className="admin-user-detail-button is-primary"
                  >
                    {savingUserPermissions ? "Saving..." : "Save Overrides"}
                  </button>
                </div>
              ) : null}

              <div className="admin-user-detail-effective-permissions">
                {displayedEffectivePermissions.length ? (
                  displayedEffectivePermissions.map((permission) => (
                    <span
                      key={permission}
                    >
                      {permission}
                    </span>
                  ))
                ) : (
                  <p>
                    No effective permission data found.
                  </p>
                )}
              </div>
            </div>
          ) : null}

          {userDetailsTab === 2 ? (
            <div className="admin-user-detail-activity">
              <p className="admin-user-detail-help">
                Recent activity associated with this user.
              </p>

              <div className="admin-user-detail-activity-list">
                {selectedUserActivity.length ? (
                  selectedUserActivity.map((entry) => (
                    <article
                      key={entry.id}
                      className="admin-user-detail-activity-item"
                    >
                      <div className="admin-user-detail-activity-row">
                        <div className="admin-user-detail-activity-copy">
                          <p>
                            {entry.module || "system"} | {entry.action || "activity"}
                          </p>
                          <p>
                            {entry.note || entry.target || "No details"}
                          </p>
                        </div>
                        <span>
                          {formatDateTimeLabel(entry.at)}
                        </span>
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="admin-user-detail-empty">
                    No activity logged for this user yet.
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="admin-user-detail-footer">
          <button
            type="button"
            onClick={() => setUserDetailsDialogOpen(false)}
            className="admin-user-detail-button"
          >
            Close
          </button>
          {canEditUsers ? (
            <button
              type="button"
              onClick={() => {
                setUserDetailsDialogOpen(false);
                if (selectedUser) {
                  handleOpenUserDialog(selectedUser);
                }
              }}
              className="admin-user-detail-button is-primary"
            >
              Edit User
            </button>
          ) : null}
          {canAssignRoles ? (
            <button
              type="button"
              onClick={() => {
                setUserDetailsDialogOpen(false);
                if (selectedUser) {
                  handleOpenRoleAssignment(selectedUser);
                }
              }}
              className="admin-user-detail-button"
            >
              Change Role
            </button>
          ) : null}
          {canDeleteUsers ? (
            <button
              className="admin-user-modal-danger admin-user-detail-button"
              type="button"
              disabled={!selectedUser?.id}
              onClick={() => handleDeleteUser(selectedUser?.id)}
            >
              Delete User
            </button>
          ) : null}
        </div>
      </ModalShell>
    </div>
  );
};

export default UserManagement;


