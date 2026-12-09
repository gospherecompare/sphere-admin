import CommonTable from "./CommonTable";
import React, { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Filter,
  Download,
  Plus,
  Trash2,
  Edit2,
} from "react-icons/fa";

/**
 * Advanced Data Table Component
 * Feature-rich table with sorting, filtering, pagination
 */
export const AdvancedDataTable = ({
  columns,
  data = [],
  onRowClick = null,
  onEdit = null,
  onDelete = null,
  selectable = true,
  sortable = true,
  filterable = true,
  exportable = true,
  pagination = true,
  pageSize = 10,
  title = "",
}) => {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [selectedRows, setSelectedRows] = useState(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [filterText, setFilterText] = useState("");

  // Filter data
  const filteredData = data.filter((row) =>
    Object.values(row).some((val) =>
      String(val).toLowerCase().includes(filterText.toLowerCase()),
    ),
  );

  // Sort data
  const sortedData = [...filteredData].sort((a, b) => {
    if (!sortConfig.key) return 0;

    const aVal = a[sortConfig.key];
    const bVal = b[sortConfig.key];

    if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
    if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  // Paginate data
  const startIdx = (currentPage - 1) * pageSize;
  const displayedData = pagination
    ? sortedData.slice(startIdx, startIdx + pageSize)
    : sortedData;
  const totalPages = Math.ceil(sortedData.length / pageSize);

  const handleSort = (key) => {
    setSortConfig({
      key,
      direction:
        sortConfig.key === key && sortConfig.direction === "asc"
          ? "desc"
          : "asc",
    });
  };

  const handleSelectAll = () => {
    if (selectedRows.size === displayedData.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(displayedData.map((_, i) => startIdx + i)));
    }
  };

  const handleSelectRow = (idx) => {
    const newSelected = new Set(selectedRows);
    if (newSelected.has(idx)) {
      newSelected.delete(idx);
    } else {
      newSelected.add(idx);
    }
    setSelectedRows(newSelected);
  };

  return (
    <div >
      {/* Header */}
      {(title || filterable || exportable) && (
        <div >
          {title && (
            <h3 >{title}</h3>
          )}
          <div >
            {filterable && (
              <div >
                <Filter

                  size={16}
                />
                <input
                  type="text"
                  placeholder="Filter..."
                  value={filterText}
                  onChange={(e) => {
                    setFilterText(e.target.value);
                    setCurrentPage(1);
                  }}

                />
              </div>
            )}
            {exportable && (
              <button >
                <Download size={16} />
                <span>Export</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bulk Actions */}
      {selectable && selectedRows.size > 0 && (
        <div >
          <p >
            {selectedRows.size} selected
          </p>
          <button >
            Delete Selected
          </button>
        </div>
      )}

      {/* Table */}
      <div >
        <CommonTable >
          <thead>
            <tr>
              {selectable && (
                <th>
                  <input
                    type="checkbox"
                    checked={
                      selectedRows.size === displayedData.length &&
                      displayedData.length > 0
                    }
                    onChange={handleSelectAll}

                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}

                  onClick={() => sortable && handleSort(col.key)}
                >
                  <div >
                    {col.label}
                    {sortable &&
                      sortConfig.key === col.key &&
                      (sortConfig.direction === "asc" ? (
                        <ChevronUp size={14} />
                      ) : (
                        <ChevronDown size={14} />
                      ))}
                  </div>
                </th>
              ))}
              {(onEdit || onDelete) && (
                <th>
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {displayedData.map((row, idx) => (
              <tr
                key={idx}

                onClick={() => onRowClick?.(row)}
              >
                {selectable && (
                  <td

                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      checked={selectedRows.has(startIdx + idx)}
                      onChange={() => handleSelectRow(startIdx + idx)}

                    />
                  </td>
                )}
                {columns.map((col) => (
                  <td key={col.key}>
                    {col.render ? col.render(row[col.key], row) : row[col.key]}
                  </td>
                ))}
                {(onEdit || onDelete) && (
                  <td

                    onClick={(e) => e.stopPropagation()}
                  >
                    <div >
                      {onEdit && (
                        <button
                          onClick={() => onEdit(row)}

                        >
                          <Edit2 size={16} />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          onClick={() => onDelete(row)}

                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </CommonTable>
      </div>

      {/* Pagination */}
      {pagination && totalPages > 1 && (
        <div >
          <p >
            Showing {startIdx + 1} to{" "}
            {Math.min(startIdx + pageSize, sortedData.length)} of{" "}
            {sortedData.length}
          </p>
          <div >
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}

              >
                {page}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Form Component
 */
export const Form = ({
  children,
  onSubmit,
  layout = "vertical",
  gap = "gap-6",
  className = "",
}) => {
  const layoutClass =
    layout === "horizontal"
      ? "flex flex-col md:flex-row md:items-end md:gap-4"
      : "flex flex-col";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}

    >
      {children}
    </form>
  );
};

/**
 * Modal Component
 */
export const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = "md",
  className = "",
}) => {
  if (!isOpen) return null;

  const sizeClass = {
    sm: "max-w-sm",
    md: "max-w-md",
    lg: "max-w-lg",
    xl: "max-w-xl",
    "2xl": "max-w-2xl",
  }[size];

  return (
    <div >
      <div

      >
        {/* Header */}
        {title && (
          <div >
            <h2 >{title}</h2>
            <button
              onClick={onClose}

              aria-label="Close"
            >
              ✕
            </button>
          </div>
        )}

        {/* Body */}
        <div >{children}</div>

        {/* Footer */}
        {footer && (
          <div >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Tabs Component
 */
export const Tabs = ({
  tabs = [],
  defaultTab = 0,
  onChange = null,
  variant = "default",
}) => {
  const [activeTab, setActiveTab] = useState(defaultTab);

  const handleChange = (idx) => {
    setActiveTab(idx);
    onChange?.(idx);
  };

  const variantClass = {
    default: "border-b border-gray-200",
    pills: "bg-gray-100 rounded-lg p-1 w-fit",
  }[variant];

  return (
    <div >
      {/* Tab buttons */}
      <div >
        {tabs.map((tab, idx) => (
          <button
            key={idx}
            onClick={() => handleChange(idx)}

          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div >{tabs[activeTab]?.content}</div>
    </div>
  );
};

/**
 * Accordion Component
 */
export const Accordion = ({ items = [], allowMultiple = false }) => {
  const [openItems, setOpenItems] = useState(new Set([0]));

  const toggleItem = (idx) => {
    const newOpen = new Set(openItems);
    if (newOpen.has(idx)) {
      newOpen.delete(idx);
    } else {
      if (!allowMultiple) newOpen.clear();
      newOpen.add(idx);
    }
    setOpenItems(newOpen);
  };

  return (
    <div >
      {items.map((item, idx) => (
        <div
          key={idx}

        >
          <button
            onClick={() => toggleItem(idx)}

          >
            <span >{item.title}</span>
            <ChevronDown
              size={20}

            />
          </button>
          {openItems.has(idx) && (
            <div >
              {item.content}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

export default {
  AdvancedDataTable,
  Form,
  Modal,
  Tabs,
  Accordion,
};
