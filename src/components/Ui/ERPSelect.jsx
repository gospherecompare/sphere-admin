import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, X, Search, Check } from "react-icons/fa";

/**
 * Advanced Multi-Select Dropdown Component
 * Features: Searchable, multi-select, icons, badges, keyboard navigation
 */
export const ERPMultiSelect = ({
  options = [],
  selected = [],
  onChange,
  placeholder = "Select options...",
  searchable = true,
  disabled = false,
  error,
  maxSelected,
  showCount = true,
  groupBy,
  renderOption,
  icon: Icon,
  className = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  // Group options if groupBy provided
  const groupedOptions = groupBy
    ? options.reduce((acc, opt) => {
        const group = opt[groupBy];
        if (!acc[group]) acc[group] = [];
        acc[group].push(opt);
        return acc;
      }, {})
    : null;

  // Filter options by search term
  const filteredOptions = options.filter((opt) =>
    opt.label.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  // Check if option is selected
  const isSelected = (optionValue) =>
    selected.some((s) => s.value === optionValue);

  // Handle option click
  const handleSelectOption = (option) => {
    if (
      maxSelected &&
      selected.length >= maxSelected &&
      !isSelected(option.value)
    ) {
      return;
    }

    const newSelected = isSelected(option.value)
      ? selected.filter((s) => s.value !== option.value)
      : [...selected, option];

    onChange(newSelected);
  };

  // Handle remove tag
  const handleRemoveTag = (value, e) => {
    e.stopPropagation();
    const newSelected = selected.filter((s) => s.value !== value);
    onChange(newSelected);
  };

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === "Enter" || e.key === " ") {
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex((i) =>
          i < filteredOptions.length - 1 ? i + 1 : 0,
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex((i) =>
          i > 0 ? i - 1 : filteredOptions.length - 1,
        );
        break;
      case "Enter":
        e.preventDefault();
        if (filteredOptions[highlightedIndex]) {
          handleSelectOption(filteredOptions[highlightedIndex]);
        }
        break;
      case "Escape":
        setIsOpen(false);
        break;
      default:
        break;
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && searchable && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen, searchable]);

  return (
    <div
      ref={containerRef}

      onKeyDown={handleKeyDown}
    >
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}

      >
        <div >
          <div >
            {Icon && (
              <Icon  size={18} />
            )}

            {selected.length === 0 ? (
              <span >{placeholder}</span>
            ) : (
              <div >
                {selected.slice(0, 2).map((option) => (
                  <span
                    key={option.value}

                  >
                    {option.label}
                    <button
                      onClick={(e) => handleRemoveTag(option.value, e)}

                    >
                      <X size={14} />
                    </button>
                  </span>
                ))}
                {selected.length > 2 && (
                  <span >
                    +{selected.length - 2} more
                  </span>
                )}
              </div>
            )}
          </div>

          <ChevronDown
            size={18}

          />
        </div>
      </button>

      {/* Count Badge */}
      {showCount && selected.length > 0 && (
        <span >
          {selected.length}
        </span>
      )}

      {/* Dropdown Menu */}
      {isOpen && (
        <div >
          {/* Search Input */}
          {searchable && (
            <div >
              <div >
                <Search

                  size={16}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setHighlightedIndex(0);
                  }}

                />
              </div>
            </div>
          )}

          {/* Options List */}
          <div >
            {filteredOptions.length === 0 ? (
              <div >
                No options found
              </div>
            ) : groupedOptions ? (
              // Grouped Options
              Object.entries(
                filteredOptions.reduce((acc, opt) => {
                  const group = opt[groupBy];
                  if (!acc[group]) acc[group] = [];
                  acc[group].push(opt);
                  return acc;
                }, {}),
              ).map(([group, groupItems]) => (
                <div key={group}>
                  {/* Group Header */}
                  <div >
                    {group}
                  </div>

                  {/* Group Items */}
                  {groupItems.map((option, idx) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleSelectOption(option)}

                    >
                      {/* Checkbox */}
                      <div

                      >
                        {isSelected(option.value) && (
                          <Check size={14}  />
                        )}
                      </div>

                      {/* Option Content */}
                      <div >
                        {renderOption ? (
                          renderOption(option)
                        ) : (
                          <div >
                            {option.icon && (
                              <span >
                                {option.icon}
                              </span>
                            )}
                            <div >
                              <p >
                                {option.label}
                              </p>
                              {option.description && (
                                <p >
                                  {option.description}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Badge */}
                      {option.badge && (
                        <span >
                          {option.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ))
            ) : (
              // Flat Options
              filteredOptions.map((option, idx) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelectOption(option)}
                  disabled={
                    maxSelected &&
                    selected.length >= maxSelected &&
                    !isSelected(option.value)
                  }

                >
                  {/* Checkbox */}
                  <div

                  >
                    {isSelected(option.value) && (
                      <Check size={14}  />
                    )}
                  </div>

                  {/* Option Content */}
                  <div >
                    {renderOption ? (
                      renderOption(option)
                    ) : (
                      <div >
                        {option.icon && (
                          <span >
                            {option.icon}
                          </span>
                        )}
                        <div >
                          <p >
                            {option.label}
                          </p>
                          {option.description && (
                            <p >
                              {option.description}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Badge */}
                  {option.badge && (
                    <span >
                      {option.badge}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>

          {/* Max Selected Warning */}
          {maxSelected && selected.length >= maxSelected && (
            <div >
              Maximum {maxSelected} items selected
            </div>
          )}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div >
          <AlertCircle size={16} />
          <span >{error}</span>
        </div>
      )}
    </div>
  );
};

/**
 * Single Select Dropdown (Similar to Multi-Select but only one selection)
 */
export const ERPSelect = ({
  options = [],
  value,
  onChange,
  placeholder = "Select...",
  searchable = true,
  disabled = false,
  error,
  icon: Icon,
  className = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const filteredOptions = options.filter((opt) =>
    opt.label.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const selectedOption = options.find((opt) => opt.value === value);

  const handleSelectOption = (option) => {
    onChange(option);
    setIsOpen(false);
    setSearchTerm("");
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === "Enter" || e.key === " ") {
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex((i) =>
          i < filteredOptions.length - 1 ? i + 1 : 0,
        );
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex((i) =>
          i > 0 ? i - 1 : filteredOptions.length - 1,
        );
        break;
      case "Enter":
        e.preventDefault();
        if (filteredOptions[highlightedIndex]) {
          handleSelectOption(filteredOptions[highlightedIndex]);
        }
        break;
      case "Escape":
        setIsOpen(false);
        break;
      default:
        break;
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && searchable && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen, searchable]);

  return (
    <div
      ref={containerRef}

      onKeyDown={handleKeyDown}
    >
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}

      >
        <div >
          <div >
            {Icon && (
              <Icon  size={18} />
            )}
            {selectedOption ? (
              <div >
                {selectedOption.icon && (
                  <span >
                    {selectedOption.icon}
                  </span>
                )}
                <span >
                  {selectedOption.label}
                </span>
              </div>
            ) : (
              <span >{placeholder}</span>
            )}
          </div>
          <ChevronDown
            size={18}

          />
        </div>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div >
          {/* Search Input */}
          {searchable && (
            <div >
              <div >
                <Search

                  size={16}
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setHighlightedIndex(0);
                  }}

                />
              </div>
            </div>
          )}

          {/* Options List */}
          <div >
            {filteredOptions.length === 0 ? (
              <div >
                No options found
              </div>
            ) : (
              filteredOptions.map((option, idx) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelectOption(option)}

                >
                  {/* Checkmark */}
                  {value === option.value && (
                    <Check size={18}  />
                  )}

                  {/* Option Content */}
                  <div >
                    {option.icon && (
                      <span >
                        {option.icon}
                      </span>
                    )}
                    <p >{option.label}</p>
                    {option.description && (
                      <p >
                        {option.description}
                      </p>
                    )}
                  </div>

                  {/* Badge */}
                  {option.badge && (
                    <span >
                      {option.badge}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div >
          <AlertCircle size={16} />
          <span >{error}</span>
        </div>
      )}
    </div>
  );
};

export default { ERPMultiSelect, ERPSelect };
