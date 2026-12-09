import React, { useState } from "react";
import { AlertCircle, CheckCircle, Eye, EyeOff } from "react-icons/fa";

/**
 * Advanced ERP Form Component
 * Supports 1, 2, 3, or 4 column layouts with mobile responsiveness
 */
export const ERPForm = ({
  children,
  onSubmit,
  columns = 1,
  gap = "gap-6",
  className = "",
  loading = false,
}) => {
  const gridClass =
    {
      1: "grid-cols-1",
      2: "grid-cols-1 md:grid-cols-2",
      3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
      4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-4",
    }[columns] || "grid-cols-1";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}

    >
      <div >{children}</div>
    </form>
  );
};

/**
 * Form Section Component
 * Groups related form fields with section header
 */
export const FormSection = ({
  title,
  subtitle,
  icon,
  children,
  columns = 1,
  className = "",
}) => {
  const gridClass =
    {
      1: "grid-cols-1",
      2: "grid-cols-1 md:grid-cols-2",
      3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
      4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-4",
    }[columns] || "grid-cols-1";

  return (
    <div >
      {/* Section Header */}
      {(title || subtitle) && (
        <div >
          <div >
            {icon && <span >{icon}</span>}
            <div>
              {title && (
                <h3 >
                  {title}
                </h3>
              )}
              {subtitle && (
                <p >{subtitle}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Grid Layout */}
      <div >{children}</div>
    </div>
  );
};

/**
 * Form Field Component
 * Wrapper for form inputs with label, error, and hint
 */
export const FormField = ({
  label,
  hint,
  error,
  required = false,
  children,
  fullWidth = false,
  className = "",
  layout = "vertical",
}) => {
  return (
    <div

    >
      {label && (
        <label >
          {label}
          {required && <span >*</span>}
        </label>
      )}

      <div >
        {children}

        {error && (
          <div >
            <AlertCircle size={16} />
            <span >{error}</span>
          </div>
        )}

        {hint && !error && (
          <p >{hint}</p>
        )}
      </div>
    </div>
  );
};

/**
 * Enhanced Text Input
 */
export const ERPInput = ({
  type = "text",
  placeholder,
  error,
  icon: Icon,
  showPassword = false,
  onTogglePassword,
  disabled = false,
  className = "",
  ...props
}) => {
  const [showPasswordState, setShowPasswordState] = useState(showPassword);

  const togglePassword = () => {
    setShowPasswordState(!showPasswordState);
    onTogglePassword?.(!showPasswordState);
  };

  const inputType = type === "password" && showPasswordState ? "text" : type;

  return (
    <div >
      {Icon && (
        <Icon

          size={18}
        />
      )}

      <input
        type={inputType}
        placeholder={placeholder}
        disabled={disabled}

        {...props}
      />

      {type === "password" && (
        <button
          type="button"
          onClick={togglePassword}

        >
          {showPasswordState ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      )}
    </div>
  );
};

/**
 * Enhanced Textarea
 */
export const ERPTextarea = ({
  placeholder,
  error,
  disabled = false,
  rows = 4,
  maxLength,
  showCount = true,
  value,
  className = "",
  ...props
}) => {
  return (
    <div >
      <textarea
        placeholder={placeholder}
        disabled={disabled}
        rows={rows}
        maxLength={maxLength}
        value={value}

        {...props}
      />
      {maxLength && showCount && (
        <div >
          {value?.length || 0}/{maxLength}
        </div>
      )}
    </div>
  );
};

/**
 * Form Actions (Buttons Row)
 */
export const FormActions = ({
  onSubmit,
  onCancel,
  submitLabel = "Save",
  cancelLabel = "Cancel",
  saveAndNew = false,
  onSaveAndNew,
  loading = false,
  deleteAction,
  className = "",
}) => {
  return (
    <div

    >
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}

        >
          {cancelLabel}
        </button>
      )}

      {deleteAction && (
        <button
          type="button"
          onClick={deleteAction.onClick}

        >
          {deleteAction.label || "Delete"}
        </button>
      )}

      {saveAndNew && onSaveAndNew && (
        <button
          type="button"
          onClick={onSaveAndNew}
          disabled={loading}

        >
          {loading ? "Saving..." : "+ Save & New"}
        </button>
      )}

      <button
        type="submit"
        onClick={onSubmit}
        disabled={loading}

      >
        {loading ? (
          <>
            <span >⏳</span>
            {submitLabel}...
          </>
        ) : (
          <>💾 {submitLabel}</>
        )}
      </button>
    </div>
  );
};

/**
 * Checkbox
 */
export const ERPCheckbox = ({
  label,
  checked,
  onChange,
  error,
  disabled = false,
  className = "",
}) => {
  return (
    <label >
      <div >
        <input
          type="checkbox"
          checked={checked}
          onChange={onChange}
          disabled={disabled}

        />
        <div

        >
          {checked && (
            <svg

              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </div>
      </div>
      {label && (
        <span >{label}</span>
      )}
    </label>
  );
};

/**
 * Radio Group
 */
export const ERPRadio = ({
  label,
  checked,
  onChange,
  disabled = false,
  className = "",
}) => {
  return (
    <label >
      <div >
        <input
          type="radio"
          checked={checked}
          onChange={onChange}
          disabled={disabled}

        />
        <div

        >
          {checked && (
            <div  />
          )}
        </div>
      </div>
      {label && (
        <span >{label}</span>
      )}
    </label>
  );
};

export default {
  ERPForm,
  FormSection,
  FormField,
  ERPInput,
  ERPTextarea,
  FormActions,
  ERPCheckbox,
  ERPRadio,
};
