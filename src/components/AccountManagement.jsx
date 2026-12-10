import CommonTable from "./Ui/CommonTable";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminWorkspaceTabs from "./Ui/AdminWorkspaceTabs";
import Cookies from "js-cookie";
import axios from "axios";
import { buildUrl } from "../api";
import { useToast } from "./Ui/ToastProvider";
import "./AccountManagement.css";
import {
  FaCalendarAlt,
  FaCheck,
  FaChevronRight,
  FaDesktop,
  FaEdit,
  FaEnvelope,
  FaExclamationCircle,
  FaHistory,
  FaKey,
  FaLock,
  FaPhone,
  FaRegCreditCard,
  FaSave,
  FaShieldAlt,
  FaSpinner,
  FaTimes,
  FaUser,
} from "react-icons/fa";

const PIN_PATTERN = /^\d{7}$/;
const DELETE_PIN_PATTERN = /^\d{4}$/;
const ADMIN_ROLE_TOKENS = new Set(["admin", "ceo"]);

const normalizeRoleToken = (role) =>
  String(role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const isAdminUser = (user) =>
  ADMIN_ROLE_TOKENS.has(normalizeRoleToken(user?.role));

const FieldError = ({ visible, children }) =>
  visible ? <p >{children}</p> : null;

const VisibilityButton = ({ visible, onClick, label }) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={visible}
    onClick={onClick}

  >
    {visible ? "Hide" : "Show"}
  </button>
);

const AccountManagement = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState("profile");
  const [initialLoading, setInitialLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [pinSaving, setPinSaving] = useState(false);
  const [deletePinSaving, setDeletePinSaving] = useState(false);
  const [deletePinDeleting, setDeletePinDeleting] = useState(false);
  const [userData, setUserData] = useState(null);
  const [isEditing, setIsEditing] = useState(true);

  const [profileForm, setProfileForm] = useState({
    username: "",
    email: "",
    phone: "",
    first_name: "",
    last_name: "",
    full_name: "",
    gender: "",
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileTouched, setProfileTouched] = useState({});

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordTouched, setPasswordTouched] = useState({});
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [passwordStrength, setPasswordStrength] = useState(0);

  const [pinStatus, setPinStatus] = useState({
    isConfigured: false,
    updated_at: null,
    updated_by: null,
  });
  const [pinForm, setPinForm] = useState({
    currentPin: "",
    newPin: "",
    confirmPin: "",
  });
  const [pinErrors, setPinErrors] = useState({});
  const [pinTouched, setPinTouched] = useState({});
  const [showPins, setShowPins] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [deletePinStatus, setDeletePinStatus] = useState({
    isConfigured: false,
    updated_at: null,
    updated_by: null,
  });
  const [deletePinForm, setDeletePinForm] = useState({
    currentPin: "",
    newPin: "",
    confirmPin: "",
  });
  const [deletePinErrors, setDeletePinErrors] = useState({});
  const [deletePinTouched, setDeletePinTouched] = useState({});
  const [showDeletePins, setShowDeletePins] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [deletePinPasswordModal, setDeletePinPasswordModal] = useState({
    open: false,
    mode: "save",
    adminPassword: "",
    showPassword: false,
    error: "",
  });
  const [deleteAuditLogs, setDeleteAuditLogs] = useState([]);
  const [deleteAuditTotal, setDeleteAuditTotal] = useState(0);
  const [deleteAuditLoading, setDeleteAuditLoading] = useState(false);
  const [deleteAuditError, setDeleteAuditError] = useState("");

  const getToken = () => Cookies.get("authToken");
  const getAuthHeaders = (token) => ({ Authorization: `Bearer ${token}` });
  const isAdminRole = isAdminUser(userData);

  const populateProfileForm = (user) => {
    setProfileForm({
      username: user.username || "",
      email: user.email || "",
      phone: user.phone || "",
      first_name: user.first_name || "",
      last_name: user.last_name || "",
      full_name: [user.first_name, user.last_name].filter(Boolean).join(" "),
      gender: user.gender || "",
    });
  };

  const loadDeleteAuditLogs = async (token = getToken()) => {
    if (!token) return;

    try {
      setDeleteAuditLoading(true);
      setDeleteAuditError("");
      const response = await axios.get(
        buildUrl("/api/auth/data-delete-audit?limit=50"),
        {
          headers: getAuthHeaders(token),
        },
      );

      if (response.data.success) {
        setDeleteAuditLogs(
          Array.isArray(response.data.audits) ? response.data.audits : [],
        );
        setDeleteAuditTotal(Number(response.data.total) || 0);
      }
    } catch (error) {
      console.error("Error loading delete audit tracking:", error);
      setDeleteAuditError(
        error.response?.data?.message || "Failed to load delete audit tracking",
      );
    } finally {
      setDeleteAuditLoading(false);
    }
  };

  const loadAccountData = async () => {
    const token = getToken();
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      setInitialLoading(true);
      const [profileResponse, pinStatusResponse] = await Promise.all([
        axios.get(buildUrl("/api/auth/profile"), {
          headers: getAuthHeaders(token),
        }),
        axios.get(buildUrl("/api/auth/organization-pin/status"), {
          headers: getAuthHeaders(token),
        }),
      ]);

      if (profileResponse.data.success) {
        const loadedUser = profileResponse.data.user;
        setUserData(loadedUser);
        populateProfileForm(loadedUser);

        if (isAdminUser(loadedUser)) {
          const deletePinStatusResponse = await axios.get(
            buildUrl("/api/auth/data-delete-pin/status"),
            {
              headers: getAuthHeaders(token),
            },
          );

          if (deletePinStatusResponse.data.success) {
            setDeletePinStatus({
              isConfigured: Boolean(
                deletePinStatusResponse.data.isConfigured,
              ),
              updated_at: deletePinStatusResponse.data.updated_at || null,
              updated_by: deletePinStatusResponse.data.updated_by || null,
            });
          }
          await loadDeleteAuditLogs(token);
        } else {
          setDeletePinStatus({
            isConfigured: false,
            updated_at: null,
            updated_by: null,
          });
          setDeleteAuditLogs([]);
          setDeleteAuditTotal(0);
          setDeleteAuditError("");
        }
      }

      if (pinStatusResponse.data.success) {
        setPinStatus({
          isConfigured: Boolean(pinStatusResponse.data.isConfigured),
          updated_at: pinStatusResponse.data.updated_at || null,
          updated_by: pinStatusResponse.data.updated_by || null,
        });
      }

    } catch (error) {
      console.error("Error loading account management data:", error);
      if ([401, 403].includes(error.response?.status)) {
        navigate("/login");
        return;
      }
      toast.error("Failed to load account details", "Action failed");
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    loadAccountData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (activeTab === "delete-pin" && userData && !isAdminRole) {
      setActiveTab("profile");
    }
  }, [activeTab, isAdminRole, userData]);

  const validateProfileField = (name, value) => {
    if (name === "email") {
      if (!value.trim()) return "Email is required";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        return "Invalid email address";
      }
    }
    if (name === "phone" && value && !/^[\d\s+()-]+$/.test(value)) {
      return "Invalid phone number";
    }
    if (
      name === "full_name" &&
      value &&
      !/^[A-Za-z\s-]+$/.test(value)
    ) {
      return "Only letters allowed";
    }
    if (
      (name === "first_name" || name === "last_name") &&
      value &&
      !/^[A-Za-z\s-]+$/.test(value)
    ) {
      return "Only letters allowed";
    }
    return "";
  };

  const validatePasswordField = (name, value, nextForm = passwordForm) => {
    if (name === "currentPassword" && !value) {
      return "Current password is required";
    }
    if (name === "newPassword") {
      if (!value) return "New password is required";
      if (value.length < 8) return "Password must be at least 8 characters";
      if (!/[A-Z]/.test(value)) return "Must contain an uppercase letter";
      if (!/[a-z]/.test(value)) return "Must contain a lowercase letter";
      if (!/[0-9]/.test(value)) return "Must contain a number";
    }
    if (name === "confirmPassword") {
      if (!value) return "Please confirm your password";
      if (value !== nextForm.newPassword) return "Passwords do not match";
    }
    return "";
  };

  const validatePinField = (name, value, nextForm = pinForm) => {
    if (name === "currentPin") {
      if (pinStatus.isConfigured && !value) {
        return "Current organization PIN is required";
      }
      if (value && !PIN_PATTERN.test(value)) {
        return "PIN must be exactly 7 digits";
      }
    }
    if (name === "newPin") {
      if (!value) return "New organization PIN is required";
      if (!PIN_PATTERN.test(value)) return "PIN must be exactly 7 digits";
      if (pinStatus.isConfigured && value === nextForm.currentPin) {
        return "New PIN must be different from current PIN";
      }
    }
    if (name === "confirmPin") {
      if (!value) return "Please confirm the organization PIN";
      if (value !== nextForm.newPin) return "PINs do not match";
    }
    return "";
  };

  const validateDeletePinField = (
    name,
    value,
    nextForm = deletePinForm,
  ) => {
    if (name === "currentPin") {
      if (deletePinStatus.isConfigured && !value) {
        return "Current delete PIN is required";
      }
      if (value && !DELETE_PIN_PATTERN.test(value)) {
        return "Delete PIN must be exactly 4 digits";
      }
    }
    if (name === "newPin") {
      if (!value) return "New delete PIN is required";
      if (!DELETE_PIN_PATTERN.test(value)) {
        return "Delete PIN must be exactly 4 digits";
      }
      if (deletePinStatus.isConfigured && value === nextForm.currentPin) {
        return "New delete PIN must be different from current PIN";
      }
    }
    if (name === "confirmPin") {
      if (!value) return "Please confirm the delete PIN";
      if (value !== nextForm.newPin) return "Delete PINs do not match";
    }
    return "";
  };

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfileForm((previous) => ({ ...previous, [name]: value }));
    if (profileTouched[name]) {
      setProfileErrors((previous) => ({
        ...previous,
        [name]: validateProfileField(name, value),
      }));
    }
  };

  const handleProfileBlur = (event) => {
    const { name, value } = event.target;
    setProfileTouched((previous) => ({ ...previous, [name]: true }));
    setProfileErrors((previous) => ({
      ...previous,
      [name]: validateProfileField(name, value),
    }));
  };

  const checkPasswordStrength = (password) => {
    let score = 0;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password)) score += 1;
    if (/[a-z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;
    setPasswordStrength(score);
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;
    const nextForm = { ...passwordForm, [name]: value };
    setPasswordForm(nextForm);

    if (passwordTouched[name]) {
      setPasswordErrors((previous) => ({
        ...previous,
        [name]: validatePasswordField(name, value, nextForm),
      }));
    }
    if (name === "newPassword") {
      checkPasswordStrength(value);
      if (passwordTouched.confirmPassword) {
        setPasswordErrors((previous) => ({
          ...previous,
          confirmPassword: validatePasswordField(
            "confirmPassword",
            nextForm.confirmPassword,
            nextForm,
          ),
        }));
      }
    }
  };

  const handlePasswordBlur = (event) => {
    const { name, value } = event.target;
    setPasswordTouched((previous) => ({ ...previous, [name]: true }));
    setPasswordErrors((previous) => ({
      ...previous,
      [name]: validatePasswordField(name, value),
    }));
  };

  const handlePinChange = (event) => {
    const { name, value } = event.target;
    const normalizedValue = value.replace(/\D/g, "").slice(0, 7);
    const nextForm = { ...pinForm, [name]: normalizedValue };
    setPinForm(nextForm);

    if (pinTouched[name]) {
      setPinErrors((previous) => ({
        ...previous,
        [name]: validatePinField(name, normalizedValue, nextForm),
      }));
    }
    if (name === "newPin" && pinTouched.confirmPin) {
      setPinErrors((previous) => ({
        ...previous,
        confirmPin: validatePinField(
          "confirmPin",
          nextForm.confirmPin,
          nextForm,
        ),
      }));
    }
  };

  const handlePinBlur = (event) => {
    const { name, value } = event.target;
    const normalizedValue = value.replace(/\D/g, "").slice(0, 7);
    const nextForm = { ...pinForm, [name]: normalizedValue };
    setPinTouched((previous) => ({ ...previous, [name]: true }));
    setPinErrors((previous) => ({
      ...previous,
      [name]: validatePinField(name, normalizedValue, nextForm),
    }));
  };

  const handleDeletePinChange = (event) => {
    const { name, value } = event.target;
    const isPinInput = ["currentPin", "newPin", "confirmPin"].includes(name);
    const normalizedValue = isPinInput
      ? value.replace(/\D/g, "").slice(0, 4)
      : value;
    const nextForm = { ...deletePinForm, [name]: normalizedValue };
    setDeletePinForm(nextForm);

    if (deletePinTouched[name]) {
      setDeletePinErrors((previous) => ({
        ...previous,
        [name]: validateDeletePinField(name, normalizedValue, nextForm),
      }));
    }
    if (name === "newPin" && deletePinTouched.confirmPin) {
      setDeletePinErrors((previous) => ({
        ...previous,
        confirmPin: validateDeletePinField(
          "confirmPin",
          nextForm.confirmPin,
          nextForm,
        ),
      }));
    }
    if (name === "currentPin" && deletePinTouched.newPin) {
      setDeletePinErrors((previous) => ({
        ...previous,
        newPin: validateDeletePinField(
          "newPin",
          nextForm.newPin,
          nextForm,
        ),
      }));
    }
  };

  const handleDeletePinBlur = (event) => {
    const { name, value } = event.target;
    const isPinInput = ["currentPin", "newPin", "confirmPin"].includes(name);
    const normalizedValue = isPinInput
      ? value.replace(/\D/g, "").slice(0, 4)
      : value;
    const nextForm = { ...deletePinForm, [name]: normalizedValue };
    setDeletePinTouched((previous) => ({ ...previous, [name]: true }));
    setDeletePinErrors((previous) => ({
      ...previous,
      [name]: validateDeletePinField(name, normalizedValue, nextForm),
    }));
  };

  const validateProfileForm = () => {
    const errors = {};
    ["email", "full_name"].forEach((field) => {
      const error = validateProfileField(field, profileForm[field]);
      if (error) errors[field] = error;
    });
    return errors;
  };

  const validatePasswordForm = () => {
    const errors = {};
    Object.keys(passwordForm).forEach((field) => {
      const error = validatePasswordField(field, passwordForm[field]);
      if (error) errors[field] = error;
    });
    return errors;
  };

  const validatePinForm = () => {
    const errors = {};
    Object.keys(pinForm).forEach((field) => {
      if (!pinStatus.isConfigured && field === "currentPin") return;
      const error = validatePinField(field, pinForm[field], pinForm);
      if (error) errors[field] = error;
    });
    return errors;
  };

  const validateDeletePinForm = () => {
    const errors = {};
    Object.keys(deletePinForm).forEach((field) => {
      if (!deletePinStatus.isConfigured && field === "currentPin") return;
      const error = validateDeletePinField(field, deletePinForm[field]);
      if (error) errors[field] = error;
    });
    return errors;
  };

  const markDeletePinFormTouched = () => {
    setDeletePinTouched({
      currentPin: deletePinStatus.isConfigured,
      newPin: true,
      confirmPin: true,
    });
  };

  const resetDeletePinForm = () => {
    setDeletePinForm({
      currentPin: "",
      newPin: "",
      confirmPin: "",
    });
    setDeletePinErrors({});
    setDeletePinTouched({});
  };

  const handleUpdateProfile = async (event) => {
    event.preventDefault();
    const errors = validateProfileForm();
    if (Object.keys(errors).length) {
      setProfileErrors(errors);
      toast.warning("Please fix all errors.", "Check the form");
      return;
    }

    try {
      setProfileSaving(true);
      const response = await axios.put(
        buildUrl("/api/auth/profile"),
        {
          email: profileForm.email,
          phone: profileForm.phone,
          first_name: profileForm.full_name.trim().split(/\s+/)[0] || "",
          last_name: profileForm.full_name.trim().split(/\s+/).slice(1).join(" "),
          gender: profileForm.gender,
        },
        { headers: getAuthHeaders(getToken()) },
      );
      if (response.data.success) {
        setUserData(response.data.user);
        populateProfileForm(response.data.user);
        setIsEditing(false);
        toast.success("Profile updated successfully", "Saved");
      }
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error(
        error.response?.data?.message || "Failed to update profile",
        "Action failed",
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    const errors = validatePasswordForm();
    if (Object.keys(errors).length) {
      setPasswordErrors(errors);
      toast.warning("Please fix all errors.", "Check the form");
      return;
    }

    try {
      setPasswordSaving(true);
      const response = await axios.post(
        buildUrl("/api/auth/change-password"),
        {
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        },
        { headers: getAuthHeaders(getToken()) },
      );
      if (response.data.success || response.status === 200) {
        setPasswordForm({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
        setPasswordErrors({});
        setPasswordTouched({});
        setPasswordStrength(0);
        toast.success("Password changed successfully", "Saved");
      }
    } catch (error) {
      console.error("Error changing password:", error);
      toast.error(
        error.response?.data?.message || "Failed to change password",
        "Action failed",
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleUpdateOrganizationPin = async (event) => {
    event.preventDefault();
    const errors = validatePinForm();
    if (Object.keys(errors).length) {
      setPinErrors(errors);
      toast.warning("Please fix all errors.", "Check the form");
      return;
    }

    try {
      setPinSaving(true);
      const response = await axios.put(
        buildUrl("/api/auth/organization-pin"),
        {
          currentPin: pinStatus.isConfigured ? pinForm.currentPin : "",
          newPin: pinForm.newPin,
        },
        { headers: getAuthHeaders(getToken()) },
      );
      if (response.data.success) {
        setPinForm({ currentPin: "", newPin: "", confirmPin: "" });
        setPinErrors({});
        setPinTouched({});
        setPinStatus({
          isConfigured: Boolean(response.data.isConfigured),
          updated_at: response.data.updated_at || null,
          updated_by: response.data.updated_by || null,
        });
        toast.success(
          response.data.message || "Organization PIN updated successfully",
          "Saved",
        );
      }
    } catch (error) {
      console.error("Error updating organization PIN:", error);
      toast.error(
        error.response?.data?.message || "Failed to update organization PIN",
        "Action failed",
      );
    } finally {
      setPinSaving(false);
    }
  };

  const resetDeletePinPasswordModal = () => {
    setDeletePinPasswordModal({
      open: false,
      mode: "save",
      adminPassword: "",
      showPassword: false,
      error: "",
    });
  };

  const openDeletePinPasswordModal = (mode) => {
    setDeletePinPasswordModal({
      open: true,
      mode,
      adminPassword: "",
      showPassword: false,
      error: "",
    });
  };

  const closeDeletePinPasswordModal = () => {
    if (deletePinSaving || deletePinDeleting) return;
    resetDeletePinPasswordModal();
  };

  const handleDeletePinPasswordChange = (event) => {
    const { value } = event.target;
    setDeletePinPasswordModal((previous) => ({
      ...previous,
      adminPassword: value,
      error: previous.error && value.trim() ? "" : previous.error,
    }));
  };

  const submitDeletePinUpdate = async (adminPassword) => {
    try {
      setDeletePinSaving(true);
      const response = await axios.put(
        buildUrl("/api/auth/data-delete-pin"),
        {
          currentPassword: adminPassword,
          currentPin: deletePinStatus.isConfigured
            ? deletePinForm.currentPin
            : "",
          newPin: deletePinForm.newPin,
        },
        { headers: getAuthHeaders(getToken()) },
      );

      if (response.data.success) {
        resetDeletePinForm();
        resetDeletePinPasswordModal();
        setDeletePinStatus({
          isConfigured: Boolean(response.data.isConfigured),
          updated_at: response.data.updated_at || null,
          updated_by: response.data.updated_by || null,
        });
        toast.success(
          response.data.message || "Delete PIN updated successfully",
          "Saved",
        );
      }
    } catch (error) {
      console.error("Error updating delete PIN:", error);
      setDeletePinPasswordModal((previous) => ({
        ...previous,
        error: error.response?.data?.message || "Failed to update delete PIN",
      }));
    } finally {
      setDeletePinSaving(false);
    }
  };

  const submitDeletePinRemoval = async (adminPassword) => {
    try {
      setDeletePinDeleting(true);
      const response = await axios.delete(
        buildUrl("/api/auth/data-delete-pin"),
        {
          headers: getAuthHeaders(getToken()),
          data: {
            currentPassword: adminPassword,
          },
        },
      );

      if (response.data.success) {
        resetDeletePinForm();
        resetDeletePinPasswordModal();
        setDeletePinStatus({
          isConfigured: false,
          updated_at: null,
          updated_by: null,
        });
        toast.success(response.data.message || "Delete PIN removed", "Saved");
      }
    } catch (error) {
      console.error("Error removing delete PIN:", error);
      setDeletePinPasswordModal((previous) => ({
        ...previous,
        error: error.response?.data?.message || "Failed to remove delete PIN",
      }));
    } finally {
      setDeletePinDeleting(false);
    }
  };

  const handleUpdateDeletePin = (event) => {
    event.preventDefault();
    if (!isAdminRole) {
      toast.warning(
        "Only admin users can manage the delete audit PIN",
        "Permission required",
      );
      return;
    }

    const errors = validateDeletePinForm();
    if (Object.keys(errors).length) {
      markDeletePinFormTouched();
      setDeletePinErrors(errors);
      toast.warning("Please fix all errors.", "Check the form");
      return;
    }

    openDeletePinPasswordModal("save");
  };

  const handleRemoveDeletePin = () => {
    if (!isAdminRole) {
      toast.warning(
        "Only admin users can manage the delete audit PIN",
        "Permission required",
      );
      return;
    }

    openDeletePinPasswordModal("remove");
  };

  const handleSubmitDeletePinPassword = async (event) => {
    event.preventDefault();
    const adminPassword = deletePinPasswordModal.adminPassword;
    if (!adminPassword.trim()) {
      setDeletePinPasswordModal((previous) => ({
        ...previous,
        error: "Admin password is required",
      }));
      return;
    }

    if (deletePinPasswordModal.mode === "remove") {
      await submitDeletePinRemoval(adminPassword);
      return;
    }

    await submitDeletePinUpdate(adminPassword);
  };

  const formatPinUpdatedAt = (value) => {
    if (!value) return "Not updated yet";
    try {
      return new Date(value).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return "Recently updated";
    }
  };

  const humanizeAuditValue = (value) =>
    String(value || "")
      .trim()
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());

  const getAuditSnapshotValue = (audit, keys) => {
    const snapshot =
      audit?.target_snapshot && typeof audit.target_snapshot === "object"
        ? audit.target_snapshot
        : {};
    for (const key of keys) {
      const value = snapshot[key];
      if (value !== undefined && value !== null && String(value).trim()) {
        return String(value).trim();
      }
    }
    return "";
  };

  const getDeleteAuditTargetName = (audit) => {
    const snapshotName = getAuditSnapshotValue(audit, [
      "product_name",
      "productName",
      "name",
      "title",
      "model",
      "label",
      "slug",
    ]);
    const directName = String(audit?.target_name || "").trim();
    const targetName = directName || snapshotName;
    if (targetName) return targetName;

    const targetTable = humanizeAuditValue(audit?.target_table) || "Deleted Item";
    return audit?.target_id ? `${targetTable} #${audit.target_id}` : targetTable;
  };

  const getDeleteAuditTargetMeta = (audit) => {
    const parts = [
      humanizeAuditValue(audit?.target_type),
      humanizeAuditValue(audit?.target_table),
      audit?.target_id ? `ID ${audit.target_id}` : "",
    ].filter(Boolean);
    return parts.join(" | ") || "Target details unavailable";
  };

  const getDeleteAuditUserLabel = (audit) => {
    const fullName = [
      audit?.deleted_by_first_name,
      audit?.deleted_by_last_name,
    ]
      .map((value) => String(value || "").trim())
      .filter(Boolean)
      .join(" ");

    return (
      fullName ||
      audit?.deleted_by_user_name ||
      audit?.deleted_by_email ||
      audit?.deleted_by_current_email ||
      (audit?.deleted_by ? `User #${audit.deleted_by}` : "Unknown user")
    );
  };

  const getDeleteAuditUserMeta = (audit) => {
    const email =
      audit?.deleted_by_email || audit?.deleted_by_current_email || "";
    const role = humanizeAuditValue(audit?.deleted_by_role);
    return [email, role].filter(Boolean).join(" | ");
  };

  const getPasswordStrengthColor = () => {
    if (passwordStrength <= 1) return "bg-red-500";
    if (passwordStrength <= 2) return "bg-orange-500";
    if (passwordStrength <= 3) return "bg-yellow-500";
    return "bg-green-500";
  };

  const getPasswordStrengthText = () => {
    if (passwordStrength <= 1) return "Very weak";
    if (passwordStrength <= 2) return "Weak";
    if (passwordStrength <= 3) return "Fair";
    return "Strong";
  };

  const updatedByLabel = pinStatus.updated_by
    ? userData?.email || `Admin user #${pinStatus.updated_by}`
    : "Not updated yet";

  const deletePinUpdatedByLabel = deletePinStatus.updated_by
    ? userData?.email || `Admin user #${deletePinStatus.updated_by}`
    : "Not updated yet";
  const isDeletePinPasswordRemoval =
    deletePinPasswordModal.mode === "remove";
  const isDeletePinPasswordBusy = isDeletePinPasswordRemoval
    ? deletePinDeleting
    : deletePinSaving;

  const accountTabs = [
    { id: "profile", label: "Profile", icon: FaUser },
    { id: "preferences", label: "Preferences", icon: FaCalendarAlt },
    { id: "notifications", label: "Notifications", icon: FaEnvelope },
    { id: "sessions", label: "Sessions", icon: FaDesktop },
    { id: "password", label: "Change password", icon: FaLock },
    { id: "pin", label: "Organization PIN", icon: FaRegCreditCard },
    ...(isAdminRole
      ? [{ id: "delete-pin", label: "Delete PIN", icon: FaShieldAlt }]
      : []),
  ];
  const renderPreferencesCard = () => (
    <article className="admin-account-card admin-account-preferences-card">
      <div className="admin-account-card-heading">
        <div>
          <h2>Preferences</h2>
          <p>Manage these settings</p>
        </div>
      </div>
      <div className="admin-account-form">
        <div className="admin-account-field">
          <label htmlFor="account-language">Language</label>
          <input id="account-language" value="English" readOnly />
        </div>
        <div className="admin-account-field">
          <label htmlFor="account-date-format">Date format</label>
          <input
            id="account-date-format"
            value="DD MMM YYYY"
            readOnly
          />
        </div>
        <div className="admin-account-field">
          <label htmlFor="account-theme">Theme</label>
          <input id="account-theme" value="Light" readOnly />
        </div>
      </div>
    </article>
  );

  if (initialLoading && !userData) {
    return (
      <div className="admin-account-loading">
        <div>
          <FaSpinner aria-hidden="true" />
          <p>
            Loading account settings...
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="admin-reference-screen admin-account-settings">
      <header className="admin-reference-heading admin-account-heading">
        <div>
          <h1>Account management</h1>
          <p>
            Manage your administrator profile and personal preferences.
          </p>
        </div>
        {activeTab === "profile" ? (
          <div className="admin-reference-heading-actions">
            {isEditing ? (
              <button
                className="admin-account-button is-secondary"
                type="button"
                onClick={() => {
                  setIsEditing(false);
                  setProfileErrors({});
                  setProfileTouched({});
                  if (userData) populateProfileForm(userData);
                }}
              >
                <FaTimes aria-hidden="true" />
                Cancel
              </button>
            ) : null}
            <button
              className="admin-action-button is-primary admin-account-save-button"
              type={isEditing ? "submit" : "button"}
              form={isEditing ? "account-profile-form" : undefined}
              onClick={() => {
                if (!isEditing) setIsEditing(true);
              }}
              disabled={profileSaving}
            >
              {profileSaving ? (
                <FaSpinner className="admin-account-spinner" aria-hidden="true" />
              ) : isEditing ? (
                <FaSave aria-hidden="true" />
              ) : (
                <FaEdit aria-hidden="true" />
              )}
              {isEditing ? "Save profile" : "Edit profile"}
            </button>
          </div>
        ) : null}
      </header>

      <AdminWorkspaceTabs group="gemini" />

      <div className="admin-account-layout">
        <nav className="admin-account-nav" aria-label="Account settings">
          {accountTabs.map(({ id, label, icon: Icon }) => (
            <React.Fragment key={id}>
              {id === "password" ? (
                <span className="admin-account-nav-divider">Security</span>
              ) : null}
              <button
                type="button"
                className={activeTab === id ? "is-active" : ""}
                aria-current={activeTab === id ? "page" : undefined}
                onClick={() => {
                  setActiveTab(id);
                  if (id !== "profile") setIsEditing(false);
                }}
              >
                {React.createElement(Icon, { "aria-hidden": true })}
                {label}
              </button>
            </React.Fragment>
          ))}
        </nav>

        <div className="admin-account-content">

      {activeTab === "profile" && (
        <section className="admin-account-profile-grid">
          <article className="admin-account-card admin-account-profile-card">
            <div className="admin-account-card-heading">
              <div>
                <h2>Personal information</h2>
                <p>Manage these settings</p>
              </div>
            </div>

            <form
              id="account-profile-form"
              className="admin-account-form"
              onSubmit={handleUpdateProfile}
            >
              <div className="admin-account-field">
                <label htmlFor="account-full-name">Full name</label>
                <input
                  id="account-full-name"
                  type="text"
                  name="full_name"
                  value={profileForm.full_name}
                  onChange={handleProfileChange}
                  onBlur={handleProfileBlur}
                  disabled={!isEditing}
                />
                <FieldError
                  visible={profileErrors.full_name && profileTouched.full_name}
                >
                  {profileErrors.full_name}
                </FieldError>
              </div>

              <div className="admin-account-field">
                <label htmlFor="account-email">Email address</label>
                <input
                  id="account-email"
                  type="email"
                  name="email"
                  value={profileForm.email}
                  onChange={handleProfileChange}
                  onBlur={handleProfileBlur}
                  disabled={!isEditing}
                />
                <FieldError
                  visible={profileErrors.email && profileTouched.email}
                >
                  {profileErrors.email}
                </FieldError>
              </div>

              <div className="admin-account-field">
                <label htmlFor="account-role">Role</label>
                <input
                  id="account-role"
                  type="text"
                  value={humanizeAuditValue(
                    userData?.role || Cookies.get("role") || "Not set",
                  )}
                  disabled
                  readOnly
                />
              </div>

              <div className="admin-account-field">
                <label htmlFor="account-timezone">Timezone</label>
                <input
                  id="account-timezone"
                  type="text"
                  value={
                    Intl.DateTimeFormat().resolvedOptions().timeZone ||
                    "Local time zone"
                  }
                  disabled
                  readOnly
                />
              </div>

              <details className="admin-account-extra-profile">
                <summary>Additional profile details</summary>
                <div className="admin-account-extra-profile-grid">
                  <div className="admin-account-field">
                    <label htmlFor="account-phone">Phone number</label>
                    <input
                      id="account-phone"
                      type="tel"
                      name="phone"
                      value={profileForm.phone}
                      onChange={handleProfileChange}
                      onBlur={handleProfileBlur}
                      disabled={!isEditing}
                      placeholder="+1 (555) 000-0000"
                    />
                    <FieldError
                      visible={profileErrors.phone && profileTouched.phone}
                    >
                      {profileErrors.phone}
                    </FieldError>
                  </div>
                  <div className="admin-account-field">
                    <label htmlFor="account-gender">Gender</label>
                    <select
                      id="account-gender"
                      name="gender"
                      value={profileForm.gender}
                      onChange={handleProfileChange}
                      disabled={!isEditing}
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>
              </details>
            </form>
          </article>
          {renderPreferencesCard()}
        </section>
      )}

      {activeTab === "preferences" && (
        <section className="admin-account-profile-grid">
          {renderPreferencesCard()}
        </section>
      )}

      {activeTab === "notifications" && (
        <section className="admin-account-profile-grid">
          <article className="admin-account-card">
            <div className="admin-account-card-heading">
              <div>
                <h2>Notifications</h2>
                <p>Notification preferences are not available in this workspace yet.</p>
              </div>
            </div>
          </article>
        </section>
      )}

      {activeTab === "sessions" && (
        <section className="admin-account-profile-grid">
          <article className="admin-account-card">
            <div className="admin-account-card-heading">
              <div>
                <h2>Sessions</h2>
                <p>Session management is not available in this workspace yet.</p>
              </div>
            </div>
          </article>
        </section>
      )}

      {activeTab === "password" && (
        <section className="admin-account-password-panel">
          <article className="admin-account-card">
            <div className="admin-account-card-heading">
              <div>
              <h2>
                Change Password
              </h2>
              <p>
                Use a strong, unique password for your admin account.
              </p>
              </div>
            </div>
            <form onSubmit={handleChangePassword} className="admin-account-password-form">
              {[
                {
                  name: "currentPassword",
                  label: "Current Password",
                  visibility: "current",
                },
                {
                  name: "newPassword",
                  label: "New Password",
                  visibility: "new",
                },
                {
                  name: "confirmPassword",
                  label: "Confirm Password",
                  visibility: "confirm",
                },
              ].map(({ name, label, visibility }) => (
                <div key={name}>
                  <label >
                    {label}
                  </label>
                  <div >
                    <input
                      type={showPasswords[visibility] ? "text" : "password"}
                      name={name}
                      value={passwordForm[name]}
                      onChange={handlePasswordChange}
                      onBlur={handlePasswordBlur}

                    />
                    <VisibilityButton
                      visible={showPasswords[visibility]}
                      label={`${showPasswords[visibility] ? "Hide" : "Show"} ${label.toLowerCase()}`}
                      onClick={() =>
                        setShowPasswords((previous) => ({
                          ...previous,
                          [visibility]: !previous[visibility],
                        }))
                      }
                    />
                  </div>
                  <FieldError
                    visible={passwordErrors[name] && passwordTouched[name]}
                  >
                    {passwordErrors[name]}
                  </FieldError>
                </div>
              ))}

              {passwordForm.newPassword && (
                <div >
                  <div >
                    <span >
                      Password strength
                    </span>
                    <span >
                      {getPasswordStrengthText()}
                    </span>
                  </div>
                  <div className="admin-account-strength-bar">
                    <div

                      className={`admin-account-strength-fill ${getPasswordStrengthColor()}`}
                      style={{ width: `${passwordStrength * 20}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={passwordSaving}

              >
                {passwordSaving ? (
                  <FaSpinner  />
                ) : (
                  <FaLock />
                )}
                Change Password
              </button>
            </form>
          </article>

          <aside >
            <div >
              <span >
                <FaShieldAlt />
              </span>
              <h3 >
                Password guidance
              </h3>
              <p >
                Use a unique password with uppercase and lowercase letters,
                numbers, and symbols. Avoid reusing credentials from another
                service.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("pin")}

            >
              <span className="admin-account-security-link-icon">
                <FaKey />
              </span>
              <span className="admin-account-security-link-copy">
                <span>
                  Organization PIN
                </span>
                <span>
                  Review your second login step
                </span>
              </span>
              <FaChevronRight  />
            </button>
          </aside>
        </section>
      )}

      {activeTab === "pin" && (
        <section className="admin-account-pin-panel">
          <article className="admin-account-card">
            <div className="admin-account-panel-heading">
              <div className="admin-account-panel-heading-copy">
                <h2 >
                  {pinStatus.isConfigured
                    ? "Change Organization PIN"
                    : "Create Organization PIN"}
                </h2>
                <p >
                  This shared seven-digit PIN is required after email and
                  password verification.
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateOrganizationPin} >
              {pinStatus.isConfigured && (
                <div>
                  <label >
                    Current Organization PIN
                  </label>
                  <div >
                    <input
                      type={showPins.current ? "text" : "password"}
                      name="currentPin"
                      value={pinForm.currentPin}
                      onChange={handlePinChange}
                      onBlur={handlePinBlur}
                      inputMode="numeric"
                      maxLength={7}

                    />
                    <VisibilityButton
                      visible={showPins.current}
                      label="Toggle current organization PIN visibility"
                      onClick={() =>
                        setShowPins((previous) => ({
                          ...previous,
                          current: !previous.current,
                        }))
                      }
                    />
                  </div>
                  <FieldError
                    visible={pinErrors.currentPin && pinTouched.currentPin}
                  >
                    {pinErrors.currentPin}
                  </FieldError>
                </div>
              )}

              {[
                {
                  name: "newPin",
                  label: pinStatus.isConfigured
                    ? "New Organization PIN"
                    : "Organization PIN",
                  visibility: "new",
                },
                {
                  name: "confirmPin",
                  label: "Confirm Organization PIN",
                  visibility: "confirm",
                },
              ].map(({ name, label, visibility }) => (
                <div key={name}>
                  <label >
                    {label}
                  </label>
                  <div >
                    <input
                      type={showPins[visibility] ? "text" : "password"}
                      name={name}
                      value={pinForm[name]}
                      onChange={handlePinChange}
                      onBlur={handlePinBlur}
                      inputMode="numeric"
                      maxLength={7}

                    />
                    <VisibilityButton
                      visible={showPins[visibility]}
                      label={`Toggle ${label.toLowerCase()} visibility`}
                      onClick={() =>
                        setShowPins((previous) => ({
                          ...previous,
                          [visibility]: !previous[visibility],
                        }))
                      }
                    />
                  </div>
                  <FieldError visible={pinErrors[name] && pinTouched[name]}>
                    {pinErrors[name]}
                  </FieldError>
                </div>
              ))}

              <div >
                Use an exact seven-digit PIN for your admin team. The stored PIN
                is protected with one-way hashing.
              </div>

              <button
                type="submit"
                disabled={pinSaving}

              >
                {pinSaving
                  ? "Saving..."
                  : pinStatus.isConfigured
                    ? "Update Organization PIN"
                    : "Create Organization PIN"}
              </button>
            </form>
          </article>

          <aside>
            <div className="admin-account-status-block">
              <h3 >
                PIN security status
              </h3>
              <p >
                {pinStatus.isConfigured
                  ? "Your organization PIN is configured and required after password verification."
                  : "No organization PIN exists yet. Create one to complete the admin login flow."}
              </p>
              <dl className="admin-account-status-details admin-account-labeled-status-details">
                <div>
                  <dt>Last updated</dt>
                  <dd>{formatPinUpdatedAt(pinStatus.updated_at)}</dd>
                </div>
                <div>
                  <dt>Applies to</dt>
                  <dd>All admin logins</dd>
                </div>
                <div>
                  <dt>Updated by</dt>
                  <dd>{updatedByLabel}</dd>
                </div>
              </dl>
            </div>

            <div className="admin-account-security-note">
              <div>
                <p >
                  Keep this PIN private
                </p>
                <p >
                  Share the organization PIN only with authorized admin team
                  members and rotate it when access changes.
                </p>
              </div>
            </div>
          </aside>
        </section>
      )}

      {activeTab === "delete-pin" && isAdminRole && (
        <>
        <section className="admin-account-pin-panel">
          <article className="admin-account-card">
            <div className="admin-account-panel-heading">
              <div className="admin-account-panel-heading-copy">
                <span >
                  Step 1 of 2
                </span>
                <h2 >
                  {deletePinStatus.isConfigured
                    ? "Manage Delete Audit PIN"
                    : "Create Delete Audit PIN"}
                </h2>
                <p >
                  This four-digit PIN is required with a delete reason before
                  audited delete actions can complete.
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateDeletePin} >
              {deletePinStatus.isConfigured && (
                <div>
                  <label >
                    Current Delete PIN
                  </label>
                  <div >
                    <input
                      type={showDeletePins.current ? "text" : "password"}
                      name="currentPin"
                      value={deletePinForm.currentPin}
                      onChange={handleDeletePinChange}
                      onBlur={handleDeletePinBlur}
                      inputMode="numeric"
                      maxLength={4}

                    />
                    <VisibilityButton
                      visible={showDeletePins.current}
                      label="Toggle current delete PIN visibility"
                      onClick={() =>
                        setShowDeletePins((previous) => ({
                          ...previous,
                          current: !previous.current,
                        }))
                      }
                    />
                  </div>
                  <FieldError
                    visible={
                      deletePinErrors.currentPin &&
                      deletePinTouched.currentPin
                    }
                  >
                    {deletePinErrors.currentPin}
                  </FieldError>
                </div>
              )}

              {[
                {
                  name: "newPin",
                  label: deletePinStatus.isConfigured
                    ? "New Delete PIN"
                    : "Delete PIN",
                  visibility: "new",
                },
                {
                  name: "confirmPin",
                  label: "Confirm Delete PIN",
                  visibility: "confirm",
                },
              ].map(({ name, label, visibility }) => (
                <div key={name}>
                  <label >
                    {label}
                  </label>
                  <div >
                    <input
                      type={showDeletePins[visibility] ? "text" : "password"}
                      name={name}
                      value={deletePinForm[name]}
                      onChange={handleDeletePinChange}
                      onBlur={handleDeletePinBlur}
                      inputMode="numeric"
                      maxLength={4}

                    />
                    <VisibilityButton
                      visible={showDeletePins[visibility]}
                      label={`Toggle ${label.toLowerCase()} visibility`}
                      onClick={() =>
                        setShowDeletePins((previous) => ({
                          ...previous,
                          [visibility]: !previous[visibility],
                        }))
                      }
                    />
                  </div>
                  <FieldError
                    visible={deletePinErrors[name] && deletePinTouched[name]}
                  >
                    {deletePinErrors[name]}
                  </FieldError>
                </div>
              ))}

              <div >
                First enter and confirm the exact four-digit delete PIN. The
                next screen asks for your admin password before anything is
                saved.
              </div>

              <div

              >
                <button
                  type="submit"
                  disabled={deletePinSaving || deletePinDeleting}

                >
                  {deletePinSaving
                    ? "Saving..."
                    : "Continue to Admin Password"}
                </button>

                {deletePinStatus.isConfigured && (
                  <button
                    type="button"
                    onClick={handleRemoveDeletePin}
                    disabled={deletePinSaving || deletePinDeleting}

                  >
                    {deletePinDeleting
                      ? "Removing..."
                      : "Verify Password to Remove"}
                  </button>
                )}
              </div>
            </form>
          </article>

          <aside>
            <div className="admin-account-status-block admin-account-delete-status-block">
              <h3 >
                Delete audit status
              </h3>
              <p >
                {deletePinStatus.isConfigured
                  ? "Delete approval is configured. Admins must provide the delete PIN and a reason before audited deletes run."
                  : "No delete PIN exists yet. Create one here before admins can complete audited delete actions."}
              </p>
              <dl className="admin-account-status-details admin-account-labeled-status-details">
                <div>
                  <dt>Last updated</dt>
                  <dd>{formatPinUpdatedAt(deletePinStatus.updated_at)}</dd>
                </div>
                <div>
                  <dt>Updated by</dt>
                  <dd>{deletePinUpdatedByLabel}</dd>
                </div>
                <div>
                  <dt>Access</dt>
                  <dd>Admin role only</dd>
                </div>
              </dl>
            </div>

            <div className="admin-account-security-note">
              <div>
                <p >
                  Admin password required
                </p>
                <p >
                  Creating, rotating, or removing this delete PIN requires the
                  signed-in admin account password.
                </p>
              </div>
            </div>
          </aside>
        </section>
        <section className="admin-account-audit-panel">
          <div >
            <div>
              <div className="admin-account-audit-title-row">
                <h2 >
                  Delete Audit Tracking
                </h2>
                <span >
                  {deleteAuditTotal} records
                </span>
              </div>
              <p >
                Tracks reason, deleted product or target, date, status and the
                admin user who approved the delete.
              </p>
            </div>
            <button
              type="button"
              onClick={() => loadDeleteAuditLogs()}
              disabled={deleteAuditLoading}

            >
              {deleteAuditLoading ? (
                <FaSpinner  />
              ) : (
                <FaHistory />
              )}
              Refresh
            </button>
          </div>

          {deleteAuditError && (
            <div >
              <FaExclamationCircle />
              {deleteAuditError}
            </div>
          )}

          <div className="admin-reference-table-scroll">
            <div>
              <CommonTable className="hooks-table-compact">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>User Name</th>
                    <th>Product / Target</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Route / IP</th>
                  </tr>
                </thead>
                <tbody>
                  {deleteAuditLoading && !deleteAuditLogs.length && (
                    <tr>
                      <td
                        colSpan={6}

                      >
                        <FaSpinner  />
                        Loading delete audit tracking...
                      </td>
                    </tr>
                  )}

                  {!deleteAuditLoading && !deleteAuditLogs.length && (
                    <tr>
                      <td
                        colSpan={6}

                      >
                        No audited deletes found yet.
                      </td>
                    </tr>
                  )}

                  {deleteAuditLogs.map((audit) => (
                    <tr key={audit.id}>
                      <td>
                        {formatPinUpdatedAt(audit.created_at)}
                      </td>
                      <td>
                        <p >
                          {getDeleteAuditUserLabel(audit)}
                        </p>
                        <p >
                          {getDeleteAuditUserMeta(audit) || "No user metadata"}
                        </p>
                      </td>
                      <td>
                        <p >
                          {getDeleteAuditTargetName(audit)}
                        </p>
                        <p >
                          {getDeleteAuditTargetMeta(audit)}
                        </p>
                      </td>
                      <td>
                        <p >
                          {audit.reason || "No reason recorded"}
                        </p>
                      </td>
                      <td>
                        <span
                          className="hooks-table-account-audit-outcome"
                          data-outcome={
                            String(audit.outcome || "").toLowerCase() === "deleted" ||
                            (Number(audit.http_status) >= 200 &&
                              Number(audit.http_status) < 300)
                              ? "success"
                              : "failure"
                          }
                        >
                          {humanizeAuditValue(audit.outcome) || "Unknown"}
                        </span>
                        {audit.http_status && (
                          <p >
                            HTTP {audit.http_status}
                          </p>
                        )}
                      </td>
                      <td>
                        <p >
                          {audit.target_route || "Route unavailable"}
                        </p>
                        <p >
                          {audit.request_ip || "IP unavailable"}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </CommonTable>
            </div>
          </div>
        </section>
        </>
      )}

        </div>
      </div>

      {deletePinPasswordModal.open && (
        <div className="admin-account-modal-backdrop">
          <button
            type="button"
            aria-label="Close admin password confirmation"

            onClick={closeDeletePinPasswordModal}
          />
          <section
            className="admin-account-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-pin-password-title"

          >
            <div >
              <span

              >
                {isDeletePinPasswordRemoval ? <FaTimes /> : <FaShieldAlt />}
              </span>
              <div >
                <h2
                  id="delete-pin-password-title"

                >
                  {isDeletePinPasswordRemoval
                    ? "Verify Admin Password"
                    : "Step 2: Admin Password"}
                </h2>
                <p >
                  {isDeletePinPasswordRemoval
                    ? "Enter your admin password to remove the delete audit PIN."
                    : "Your 4-digit delete PIN entries match. Enter your admin password to save this change."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close admin password modal"
                onClick={closeDeletePinPasswordModal}
                disabled={isDeletePinPasswordBusy}

              >
                <FaTimes />
              </button>
            </div>

            <form
              onSubmit={handleSubmitDeletePinPassword}

            >
              {!isDeletePinPasswordRemoval && (
                <div >
                  <FaCheck  />
                  <div>
                    <p >
                      PIN confirmed
                    </p>
                    <p >
                      The admin password is the final approval step before the
                      delete audit PIN is saved.
                    </p>
                  </div>
                </div>
              )}

              {isDeletePinPasswordRemoval && (
                <div >
                  <FaExclamationCircle  />
                  <div>
                    <p >
                      Removing this PIN blocks audited deletes
                    </p>
                    <p >
                      Delete actions cannot complete again until an admin
                      creates a new delete PIN.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label >
                  Admin Password
                </label>
                <div >
                  <input
                    type={
                      deletePinPasswordModal.showPassword ? "text" : "password"
                    }
                    value={deletePinPasswordModal.adminPassword}
                    onChange={handleDeletePinPasswordChange}
                    autoComplete="current-password"
                    autoFocus

                  />
                  <VisibilityButton
                    visible={deletePinPasswordModal.showPassword}
                    label="Toggle admin password visibility"
                    onClick={() =>
                      setDeletePinPasswordModal((previous) => ({
                        ...previous,
                        showPassword: !previous.showPassword,
                      }))
                    }
                  />
                </div>
                <FieldError visible={Boolean(deletePinPasswordModal.error)}>
                  {deletePinPasswordModal.error}
                </FieldError>
              </div>

              <div >
                <button
                  type="button"
                  onClick={closeDeletePinPasswordModal}
                  disabled={isDeletePinPasswordBusy}

                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isDeletePinPasswordBusy}

                >
                  {isDeletePinPasswordBusy ? (
                    <FaSpinner  />
                  ) : (
                    <FaShieldAlt />
                  )}
                  {isDeletePinPasswordRemoval
                    ? "Remove Delete PIN"
                    : deletePinStatus.isConfigured
                      ? "Save Updated PIN"
                      : "Save Delete PIN"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};

export default AccountManagement;
