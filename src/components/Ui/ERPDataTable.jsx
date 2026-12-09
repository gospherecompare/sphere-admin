import CommonTable from "./CommonTable";
import React, { useState, useMemo } from "react";
import {
  ChevronUp,
  ChevronDown,
  Search,
  Download,
  Trash2,
  Edit2,
  Share2,
  MoreVertical,
} from "react-icons/fa";

/**
 * Advanced ERP Data Table Component
 * Desktop: Full table | Mobile: Card layout
 * Features: Sorting, Filtering, Pagination, Selection, Actions
 */
export const ERPDataTable = ({
  columns = [],
  data = [],
  onRowClick,
  onEdit,
  onDelete,
  onShare,
  onExport,
  selectable = true,
  sortable = true,
  filterable = true,
  exportable = true,
  pagination = true,
  pageSize = 10,
  title = "",
  description = "",
  actions = [],
  loading = false,
  emptyState,
  className = "",
}) => {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [selectedRows, setSelectedRows] = useState(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [filterText, setFilterText] = useState("");
  const [openActionMenu, setOpenActionMenu] = useState(null);

  // Filter data
  const filteredData = useMemo(
    () =>
      data.filter((row) =>
        columns.some((col) =>
          String(row[col.key] || "")
            .toLowerCase()
            .includes(filterText.toLowerCase()),
        ),
      ),
    [data, filterText, columns],
  );

  // Sort data
  const sortedData = useMemo(() => {
    const sorted = [...filteredData];
    if (!sortConfig.key) return sorted;

    return sorted.sort((a, b) => {
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];

      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;

      const comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;

      return sortConfig.direction === "asc" ? comparison : -comparison;
    });
  }, [filteredData, sortConfig]);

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
      {(title ||
        description ||
        filterable ||
        exportable ||
        actions.length > 0) && (
        <div >
          {(title || description) && (
            <div>
              {title && (
                <h3 >{title}</h3>
              )}
              {description && (
                <p >{description}</p>
              )}
            </div>
          )}

          <div >
            {filterable && (
              <div >
                <Search

                  size={18}
                />
                <input
                  type="text"
                  placeholder="Search..."
                  value={filterText}
                  onChange={(e) => {
                    setFilterText(e.target.value);
                    setCurrentPage(1);
                  }}

                />
              </div>
            )}

            <div >
              {exportable && onExport && (
                <button
                  onClick={onExport}

                >
                  <Download size={18} />
                  <span >Export</span>
                </button>
              )}

              {actions.map((action, idx) => (
                <button
                  key={idx}
                  onClick={action.onClick}

                >
                  {action.icon && <action.icon size={18} />}
                  <span >{action.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bulk Actions */}
      {selectable && selectedRows.size > 0 && (
        <div >
          <p >
            {selectedRows.size} selected
          </p>
          <button
            onClick={() => setSelectedRows(new Set())}

          >
            Clear
          </button>
        </div>
      )}

      {/* Loading State */}
      {loading && (
        <div >
          <div >⏳</div>
        </div>
      )}

      {/* Shared table layout at every viewport */}
      {!loading && (
        <>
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
                            <ChevronUp size={16}  />
                          ) : (
                            <ChevronDown size={16}  />
                          ))}
                      </div>
                    </th>
                  ))}
                  {(onEdit || onDelete || onShare) && (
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
                      <td
                        key={col.key}

                      >
                        {col.render
                          ? col.render(row[col.key], row)
                          : row[col.key]}
                      </td>
                    ))}
                    {(onEdit || onDelete || onShare) && (
                      <td

                        onClick={(e) => e.stopPropagation()}
                      >
                        <div >
                          {onEdit && (
                            <button
                              onClick={() => onEdit(row)}

                              title="Edit"
                            >
                              <Edit2 size={18} />
                            </button>
                          )}
                          {onShare && (
                            <button
                              onClick={() => onShare(row)}

                              title="Share"
                            >
                              <Share2 size={18} />
                            </button>
                          )}

                          {onDelete && (
                            <div >
                              <button
                                onClick={() =>
                                  setOpenActionMenu(
                                    openActionMenu === idx ? null : idx,
                                  )
                                }

                                title="More"
                              >
                                <MoreVertical size={18} />
                              </button>

                              {openActionMenu === idx && (
                                <button
                                  onClick={() => {
                                    onDelete(row);
                                    setOpenActionMenu(null);
                                  }}

                                >
                                  <Trash2 size={16}  />
                                  Delete
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </CommonTable>
          </div>

          {/* Empty State */}
          {displayedData.length === 0 && !loading && (
            <div >
              {emptyState ? (
                emptyState
              ) : (
                <>
                  <p >No records found</p>
                  <p >
                    Try adjusting your search or filters
                  </p>
                </>
              )}
            </div>
          )}

          {/* Pagination */}
          {pagination && totalPages > 1 && (
            <div >
              <p >
                Showing {startIdx + 1} to{" "}
                {Math.min(startIdx + pageSize, sortedData.length)} of{" "}
                {sortedData.length} records
              </p>

              <div >
                <button
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}

                >
                  ← Previous
                </button>

                <div >
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let page;
                    if (totalPages <= 5) {
                      page = i + 1;
                    } else if (currentPage <= 3) {
                      page = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      page = totalPages - 4 + i;
                    } else {
                      page = currentPage - 2 + i;
                    }
                    return (
                      <button
                        key={page}
                        onClick={() => setCurrentPage(page)}

                      >
                        {page}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() =>
                    setCurrentPage(Math.min(totalPages, currentPage + 1))
                  }
                  disabled={currentPage === totalPages}

                >
                  Next →
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ERPDataTable;

