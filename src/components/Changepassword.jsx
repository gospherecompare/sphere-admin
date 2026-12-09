import React, { useState } from "react";
import axios from "axios";
import Cookies from "js-cookie";
import { useNavigate } from "react-router-dom";
import { buildUrl } from "../api";
import AdminWorkspaceTabs from "./Ui/AdminWorkspaceTabs";
import { useToast } from "./Ui/ToastProvider";
import { FaCheck, FaEye, FaEyeSlash, FaSpinner } from "react-icons/fa";
import "./Changepassword.css";

const EMPTY_FORM = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

const PasswordField = ({
  id,
  name,
  label,
  value,
  onChange,
  onBlur,
  visible,
  onToggle,
  error,
  autoComplete,
  disabled,
}) => (
  <div className="change-password-field">
    <label htmlFor={id}>{label} <span aria-hidden="true">*</span></label>
    <div className="change-password-input-wrap">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        required
        autoComplete={autoComplete}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        disabled={disabled}
        placeholder={`Enter ${label.toLowerCase()}`}
      />
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        aria-pressed={visible}
      >
        {visible ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
      </button>
    </div>
    {error ? (
      <p className="change-password-error" id={`${id}-error`} role="alert">
        {error}
      </p>
    ) : null}
  </div>
);

const ChangePasswordPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const validateField = (name, value, nextForm = formData) => {
    if (name === "currentPassword") {
      return value ? "" : "Current password is required";
    }

    if (name === "newPassword") {
      if (!value) return "New password is required";
      if (value.length < 12) return "Use at least 12 characters";
      if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
        return "Include both letters and numbers";
      }
      if (!/[^A-Za-z0-9\s]/.test(value)) {
        return "Include at least one special character";
      }
      if (value === nextForm.currentPassword) {
        return "New password must differ from the current password";
      }
    }

    if (name === "confirmPassword") {
      if (!value) return "Please confirm your new password";
      if (value !== nextForm.newPassword) return "Passwords do not match";
    }

    return "";
  };

  const passwordRequirements = [
    {
      label: "At least 12 characters",
      met: formData.newPassword.length >= 12,
    },
    {
      label: "Mix letters and numbers",
      met:
        /[A-Za-z]/.test(formData.newPassword) &&
        /[0-9]/.test(formData.newPassword),
    },
    {
      label: "Include a special character",
      met: /[^A-Za-z0-9\s]/.test(formData.newPassword),
    },
    {
      label: "Avoid reusing passwords",
      met:
        Boolean(formData.newPassword) &&
        formData.newPassword !== formData.currentPassword,
    },
  ];

  const handleChange = (event) => {
    const { name, value } = event.target;
    const nextForm = { ...formData, [name]: value };
    setFormData(nextForm);
    setErrors((previous) => ({
      ...previous,
      [name]: "",
      ...(name === "newPassword" && nextForm.confirmPassword
        ? {
            confirmPassword: validateField(
              "confirmPassword",
              nextForm.confirmPassword,
              nextForm,
            ),
          }
        : {}),
      ...(name === "currentPassword" && nextForm.newPassword
        ? {
            newPassword: validateField(
              "newPassword",
              nextForm.newPassword,
              nextForm,
            ),
          }
        : {}),
    }));
  };

  const handleBlur = (event) => {
    const { name, value } = event.target;
    setErrors((previous) => ({
      ...previous,
      [name]: validateField(name, value),
    }));
  };

  const resetForm = () => {
    setFormData(EMPTY_FORM);
    setShowPasswords({ current: false, new: false, confirm: false });
    setErrors({});
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = Object.fromEntries(
      Object.entries(formData)
        .map(([name, value]) => [name, validateField(name, value)])
        .filter(([, error]) => error),
    );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast.warning("Please fix the highlighted fields.", "Check the form");
      return;
    }

    const token = Cookies.get("authToken");
    if (!token) {
      toast.error("Your session has expired. Please sign in again.", "Sign-in required");
      navigate("/login");
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(
        buildUrl("/api/auth/change-password"),
        {
          currentPassword: formData.currentPassword,
          newPassword: formData.newPassword,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        },
      );

      if (response.data.success || response.status === 200) {
        if (response.data.token) {
          Cookies.set("authToken", response.data.token, { expires: 7 });
        }
        resetForm();
        toast.success("Password changed successfully.", "Saved");
      }
    } catch (error) {
      console.error("Password change error:", error);
      if (error.response?.status === 401) {
        setErrors((previous) => ({
          ...previous,
          currentPassword: "Current password is incorrect",
        }));
      } else if (error.response?.status === 400) {
        setErrors((previous) => ({
          ...previous,
          newPassword:
            error.response.data?.message || "Password does not meet requirements",
        }));
      } else if (error.response) {
        toast.error(
          error.response.data?.message || "Failed to change password.",
          "Action failed",
        );
      } else {
        toast.error("Network error. Please check your connection.", "Action failed");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-reference-screen change-password-page">
      <header className="admin-reference-heading change-password-heading">
        <div>
          <h1>Change password</h1>
          <p>Update your account password and review account security.</p>
        </div>
        <div className="admin-reference-heading-actions change-password-actions">
          <button
            type="button"
            className="change-password-reset"
            onClick={resetForm}
            disabled={loading}
          >
            Reset form
          </button>
          <button
            type="submit"
            form="change-password-form"
            className="admin-action-button is-primary change-password-submit"
            disabled={loading}
          >
            {loading ? <FaSpinner className="change-password-spinner" aria-hidden="true" /> : <FaCheck aria-hidden="true" />}
            {loading ? "Updating..." : "Update password"}
          </button>
        </div>
      </header>

      <AdminWorkspaceTabs group="gemini" />

      <div className="change-password-layout">
        <section className="change-password-card">
          <header className="change-password-card-heading">
            <div>
              <h2>Password update</h2>
              <p>Choose a unique password for your admin account.</p>
            </div>
          </header>

          <form
            id="change-password-form"
            className="change-password-form"
            onSubmit={handleSubmit}
            noValidate
          >
            <PasswordField
              id="current-password"
              name="currentPassword"
              label="Current password"
              value={formData.currentPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              visible={showPasswords.current}
              onToggle={() =>
                setShowPasswords((previous) => ({
                  ...previous,
                  current: !previous.current,
                }))
              }
              error={errors.currentPassword}
              autoComplete="current-password"
              disabled={loading}
            />
            <PasswordField
              id="new-password"
              name="newPassword"
              label="New password"
              value={formData.newPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              visible={showPasswords.new}
              onToggle={() =>
                setShowPasswords((previous) => ({
                  ...previous,
                  new: !previous.new,
                }))
              }
              error={errors.newPassword}
              autoComplete="new-password"
              disabled={loading}
            />
            <PasswordField
              id="confirm-password"
              name="confirmPassword"
              label="Confirm new password"
              value={formData.confirmPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              visible={showPasswords.confirm}
              onToggle={() =>
                setShowPasswords((previous) => ({
                  ...previous,
                  confirm: !previous.confirm,
                }))
              }
              error={errors.confirmPassword}
              autoComplete="new-password"
              disabled={loading}
            />
          </form>
        </section>

        <aside className="change-password-card change-password-requirements">
          <header className="change-password-card-heading">
            <div>
              <h2>Password requirements</h2>
              <p>Use a strong password to protect your account.</p>
            </div>
          </header>
          <ul>
            {passwordRequirements.map((requirement) => (
              <li
                key={requirement.label}
                className={requirement.met ? "is-met" : ""}
              >
                <FaCheck aria-hidden="true" />
                <span>{requirement.label}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </main>
  );
};

export default ChangePasswordPage;
