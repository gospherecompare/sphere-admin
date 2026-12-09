/**
 * Responsive Form Components
 * Professional form inputs with mobile-first design
 */

const gridCols = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
};

const mdGridCols = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
};

const lgGridCols = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
};

/**
 * Responsive Form Wrapper
 */
export const ResponsiveForm = ({ children, onSubmit, className = "" }) => (
  <form onSubmit={onSubmit} >
    {children}
  </form>
);

/**
 * Responsive Form Group
 */
export const FormGroup = ({ children, className = "" }) => (
  <div >{children}</div>
);

/**
 * Responsive Label
 */
export const Label = ({ htmlFor, children, required = false }) => (
  <label
    htmlFor={htmlFor}

  >
    {children}
    {required && <span >*</span>}
  </label>
);

/**
 * Responsive Input
 */
export const Input = ({
  type = "text",
  placeholder,
  error,
  className = "",
  ...props
}) => (
  <div >
    <input
      type={type}
      placeholder={placeholder}

      {...props}
    />
    {error && <p >{error}</p>}
  </div>
);

/**
 * Responsive Textarea
 */
export const Textarea = ({
  placeholder,
  rows = 4,
  error,
  className = "",
  ...props
}) => (
  <div >
    <textarea
      placeholder={placeholder}
      rows={rows}

      {...props}
    />
    {error && <p >{error}</p>}
  </div>
);

/**
 * Responsive Select
 */
export const Select = ({
  options = [],
  placeholder,
  error,
  className = "",
  ...props
}) => (
  <div >
    <select

      {...props}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
    {error && <p >{error}</p>}
  </div>
);

/**
 * Responsive Checkbox
 */
export const Checkbox = ({ label, id, error, className = "", ...props }) => (
  <div >
    <div >
      <input
        id={id}
        type="checkbox"

        {...props}
      />
      {label && (
        <label
          htmlFor={id}

        >
          {label}
        </label>
      )}
    </div>
    {error && <p >{error}</p>}
  </div>
);

/**
 * Responsive Button
 */
export const Button = ({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  ...props
}) => {
  const variantClasses = {
    primary: "bg-blue-600 text-white hover:bg-blue-700",
    secondary:
      "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
    success: "bg-emerald-600 text-white hover:bg-emerald-700",
  };

  const sizeClasses = {
    sm: "px-3 py-2 text-xs",
    md: "px-4 py-2.5 text-sm",
    lg: "px-6 py-3 text-base",
  };

  return (
    <button
      disabled={disabled || loading}

      {...props}
    >
      {loading && (
        <span  />
      )}
      {children}
    </button>
  );
};

/**
 * Responsive Grid Layout
 */
export const ResponsiveGrid = ({
  children,
  columns = { mobile: 1, tablet: 2, desktop: 3 },
  gap = 4,
}) => {
  const gapClass = {
    2: "gap-2",
    3: "gap-3",
    4: "gap-4",
    5: "gap-5",
    6: "gap-6",
  }[gap] || "gap-4";

  return (
    <div

    >
      {children}
    </div>
  );
};

/**
 * Responsive Card
 */
export const Card = ({ children, className = "" }) => (
  <div >{children}</div>
);

export default {
  ResponsiveForm,
  FormGroup,
  Label,
  Input,
  Textarea,
  Select,
  Checkbox,
  Button,
  ResponsiveGrid,
  Card,
};

