import React, { useState, useEffect } from "react";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import {
  FaStar,
  FaEdit,
  FaTrash,
  FaSync,
  FaSearch,
  FaEye,
  FaChartBar,
  FaSort,
  FaFilter,
  FaTimes,
  FaCheck,
  FaExclamationTriangle,
  FaSpinner,
} from "react-icons/fa";

const AdminRatingManagement = () => {
  // State management
  const [smartphones, setSmartphones] = useState([]);
  const [selectedSmartphone, setSelectedSmartphone] = useState(null);
  const [ratings, setRatings] = useState([]);
  const [averageRating, setAverageRating] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [editForm, setEditForm] = useState({
    display: 0,
    performance: 0,
    camera: 0,
    battery: 0,
    design: 0,
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [sortConfig, setSortConfig] = useState({
    key: "created_at",
    direction: "desc",
  });
  const [viewMode, setViewMode] = useState("list"); // 'list' or 'details'

  // Toast notification system
  const showToast = (title, message, type = "success") => {
    const id = Date.now();
    const newToast = {
      id,
      title,
      message,
      type,
      show: true,
    };

    setToasts((prev) => [...prev, newToast]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 5000);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  // Fetch smartphones list
  useEffect(() => {
    fetchSmartphones();
  }, []);

  // Fetch ratings when smartphone is selected
  useEffect(() => {
    if (selectedSmartphone) {
      fetchRatings(selectedSmartphone.id);
      fetchAverageRating(selectedSmartphone.id);
    }
  }, [selectedSmartphone]);

  const fetchSmartphones = async () => {
    setLoading(true);
    try {
      const token = Cookies.get("authToken");
      const res = await fetch(buildUrl("/api/smartphones"), {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (res.ok) {
        const data = await res.json();
        // API may return either an array or an object like { smartphones: [...] }
        // Normalize to always set an array in state to avoid `.filter` errors.
        const phones = Array.isArray(data)
          ? data
          : Array.isArray(data?.smartphones)
            ? data.smartphones
            : [];
        setSmartphones(phones);
      } else {
        throw new Error("Failed to fetch smartphones");
      }
    } catch (error) {
      console.error("Error fetching smartphones:", error);
      showToast("Error", "Failed to load smartphones", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchRatings = async (smartphoneId) => {
    setLoading(true);
    try {
      const res = await fetch(
        buildUrl(`/api/public/smartphone/${smartphoneId}/rating`),
      );

      if (res.ok) {
        const data = await res.json();
        // This endpoint returns average, but we need all ratings
        // Let's assume we have another endpoint for all ratings
        // For now, we'll use the average as a single rating
        setRatings([data]);
      }
    } catch (error) {
      console.error("Error fetching ratings:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAverageRating = async (smartphoneId) => {
    try {
      const res = await fetch(
        buildUrl(`/api/public/smartphone/${smartphoneId}/rating`),
      );

      if (res.ok) {
        const data = await res.json();
        setAverageRating(data);
      }
    } catch (error) {
      console.error("Error fetching average rating:", error);
    }
  };

  const handleUpdateRating = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const token = Cookies.get("authToken");
      const res = await fetch(
        buildUrl(`/api/private/smartphone/${selectedSmartphone.id}/rating`),
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(editForm),
        },
      );

      if (res.ok) {
        const data = await res.json();
        showToast("Success", "Rating updated successfully", "success");
        setEditMode(false);
        fetchRatings(selectedSmartphone.id);
        fetchAverageRating(selectedSmartphone.id);
      } else {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to update rating");
      }
    } catch (error) {
      console.error("Error updating rating:", error);
      showToast("Error", error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAllRatings = async () => {
    setLoading(true);
    try {
      const token = Cookies.get("authToken");
      const res = await fetch(
        buildUrl(`/api/private/smartphone/${selectedSmartphone.id}/rating`),
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (res.ok) {
        showToast("Success", "All ratings deleted successfully", "success");
        setRatings([]);
        setAverageRating(null);
        setShowDeleteConfirm(false);
      } else {
        throw new Error("Failed to delete ratings");
      }
    } catch (error) {
      console.error("Error deleting ratings:", error);
      showToast("Error", "Failed to delete ratings", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitNewRating = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(
        buildUrl(`/api/public/smartphone/${selectedSmartphone.id}/rating`),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(editForm),
        },
      );

      if (res.ok) {
        const data = await res.json();
        showToast("Success", "New rating submitted successfully", "success");
        setEditMode(false);
        fetchRatings(selectedSmartphone.id);
        fetchAverageRating(selectedSmartphone.id);
      } else {
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to submit rating");
      }
    } catch (error) {
      console.error("Error submitting rating:", error);
      showToast("Error", error.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const phonesArray = Array.isArray(smartphones) ? smartphones : [];

  const filteredSmartphones = phonesArray.filter(
    (phone) =>
      (phone?.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (phone?.brand || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (phone?.model || "").toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const sortedSmartphones = [...filteredSmartphones].sort((a, b) => {
    if (sortConfig.key === "name") {
      return sortConfig.direction === "asc"
        ? a.name.localeCompare(b.name)
        : b.name.localeCompare(a.name);
    }
    if (sortConfig.key === "brand") {
      return sortConfig.direction === "asc"
        ? a.brand.localeCompare(b.brand)
        : b.brand.localeCompare(a.brand);
    }
    return 0;
  });

  // Star Rating Component
  const StarRating = ({ rating, size = "md", editable = false, onChange }) => {
    const [hoverRating, setHoverRating] = useState(0);

    const sizes = {
      sm: "text-lg",
      md: "text-xl",
      lg: "text-2xl",
      xl: "text-3xl",
    };

    return (
      <div >
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type={editable ? "button" : undefined}
            onClick={editable ? () => onChange(star) : undefined}
            onMouseEnter={editable ? () => setHoverRating(star) : undefined}
            onMouseLeave={editable ? () => setHoverRating(0) : undefined}

            disabled={!editable}
          >
            <FaStar />
          </button>
        ))}
      </div>
    );
  };

  // Rating Category Component
  const RatingCategory = ({ label, value, editable = false, onChange }) => {
    return (
      <div >
        <div>
          <h4 >{label}</h4>
          <p >Rate from 0 to 5</p>
        </div>
        <div >
          <StarRating rating={value} editable={editable} onChange={onChange} />
          <span >
            {value.toFixed(1)}
          </span>
        </div>
      </div>
    );
  };

  // Toast Component
  const Toast = ({ toast }) => {
    const bgColor = {
      success: "bg-green-50 border-green-200",
      error: "bg-red-50 border-red-200",
      warning: "bg-yellow-50 border-yellow-200",
      info: "bg-blue-50 border-blue-200",
    };

    const iconColor = {
      success: "text-green-500",
      error: "text-red-500",
      warning: "text-yellow-500",
      info: "text-blue-500",
    };

    const icon = {
      success: <FaCheck  />,
      error: <FaExclamationTriangle  />,
      warning: <FaExclamationTriangle  />,
      info: <FaExclamationTriangle  />,
    };

    return (
      <div

      >
        <div >
          <div >{icon[toast.type]}</div>
          <div >
            <div >
              <p >{toast.title}</p>
              <button
                onClick={() => removeToast(toast.id)}

              >
                <FaTimes  />
              </button>
            </div>
            <p >{toast.message}</p>
          </div>
        </div>
        <div  />
      </div>
    );
  };

  // Toast Container
  const ToastContainer = () => {
    return (
      <div >
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} />
        ))}
      </div>
    );
  };

  // Overall Rating Stats Component
  const RatingStats = ({ averageRating }) => {
    if (!averageRating) return null;

    const categories = [
      { label: "Display", value: averageRating.display, color: "bg-blue-500" },
      {
        label: "Performance",
        value: averageRating.performance,
        color: "bg-green-500",
      },
      { label: "Camera", value: averageRating.camera, color: "bg-purple-500" },
      {
        label: "Battery",
        value: averageRating.battery,
        color: "bg-yellow-500",
      },
      { label: "Design", value: averageRating.design, color: "bg-pink-500" },
    ];

    return (
      <div >
        <div >
          <div>
            <h3 >
              Rating Statistics
            </h3>
            <p >
              Average ratings for {selectedSmartphone?.name}
            </p>
          </div>
          <div >
            <div >
              {Number.isFinite(Number(averageRating?.averageRating))
                ? Number(averageRating.averageRating).toFixed(1)
                : "N/A"}
            </div>
            <div >
              <StarRating rating={Number(averageRating?.averageRating) || 0} />
            </div>
            <p >
              {averageRating.totalRatings || 0} total ratings
            </p>
          </div>
        </div>

        <div >
          {categories.map((category) => (
            <div key={category.label} >
              <div >
                <span >
                  {category.label}
                </span>
                <span >
                  {Number.isFinite(Number(category.value))
                    ? Number(category.value).toFixed(1)
                    : "0.0"}
                </span>
              </div>
              <div >
                <div


                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div >
      <ToastContainer />

      {/* Header */}
      <div >
        <div >
          <div>
            <h1 >
              Rating Management
            </h1>
            <p >
              Manage user ratings for smartphones
            </p>
          </div>
          <button
            onClick={fetchSmartphones}

            disabled={loading}
          >
            <FaSync  />
            <span>Refresh</span>
          </button>
        </div>

        {/* Search and Filter */}
        <div >
          <div >
            <div >
              <div >
                <FaSearch  />
                <input
                  type="text"
                  placeholder="Search smartphones by name, brand, or model..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}

                />
              </div>
            </div>
            <div >
              <button
                onClick={() => setViewMode("list")}

              >
                List View
              </button>
              <button
                onClick={() => setViewMode("details")}

              >
                Details View
              </button>
            </div>
          </div>
        </div>
      </div>

      <div >
        {/* Left Column: Smartphones List */}
        <div >
          <div >
            <div >
              <h2 >Smartphones</h2>
              <p >
                Select a smartphone to manage ratings
              </p>
            </div>

            <div >
              {loading ? (
                <div >
                  <FaSpinner  />
                  <p >Loading smartphones...</p>
                </div>
              ) : sortedSmartphones.length === 0 ? (
                <div >
                  <FaExclamationTriangle  />
                  <p >No smartphones found</p>
                </div>
              ) : (
                <div >
                  {sortedSmartphones.map((phone) => (
                    <div
                      key={phone.id}
                      onClick={() => {
                        setSelectedSmartphone(phone);
                        setEditMode(false);
                      }}

                    >
                      <div >
                        <div>
                          <h3 >
                            {phone.name}
                          </h3>
                          <p >
                            {phone.brand} • {phone.model}
                          </p>
                        </div>
                        <div >
                          <span >
                            {phone.category}
                          </span>
                          <FaEye  />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Rating Management */}
        <div >
          {selectedSmartphone ? (
            <div >
              {/* Selected Smartphone Header */}
              <div >
                <div >
                  <div>
                    <h2 >
                      {selectedSmartphone.name}
                    </h2>
                    <p >
                      {selectedSmartphone.brand} {selectedSmartphone.model}
                    </p>
                  </div>
                  <div >
                    <button
                      onClick={() => setEditMode(!editMode)}

                    >
                      <FaEdit />
                      <span>{editMode ? "Cancel Edit" : "Edit Rating"}</span>
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(true)}

                    >
                      <FaTrash />
                      <span>Delete All</span>
                    </button>
                  </div>
                </div>

                {/* Rating Stats */}
                <RatingStats averageRating={averageRating} />
              </div>

              {/* Edit/Add Rating Form */}
              {editMode && (
                <div >
                  <h3 >
                    {ratings.length > 0 ? "Update Rating" : "Add New Rating"}
                  </h3>

                  <form
                    onSubmit={
                      ratings.length > 0
                        ? handleUpdateRating
                        : handleSubmitNewRating
                    }
                  >
                    <div >
                      <RatingCategory
                        label="Display Quality"
                        value={editForm.display}
                        editable={true}
                        onChange={(value) =>
                          setEditForm({ ...editForm, display: value })
                        }
                      />

                      <RatingCategory
                        label="Performance"
                        value={editForm.performance}
                        editable={true}
                        onChange={(value) =>
                          setEditForm({ ...editForm, performance: value })
                        }
                      />

                      <RatingCategory
                        label="Camera Quality"
                        value={editForm.camera}
                        editable={true}
                        onChange={(value) =>
                          setEditForm({ ...editForm, camera: value })
                        }
                      />

                      <RatingCategory
                        label="Battery Life"
                        value={editForm.battery}
                        editable={true}
                        onChange={(value) =>
                          setEditForm({ ...editForm, battery: value })
                        }
                      />

                      <RatingCategory
                        label="Design & Build"
                        value={editForm.design}
                        editable={true}
                        onChange={(value) =>
                          setEditForm({ ...editForm, design: value })
                        }
                      />
                    </div>

                    <div >
                      <div >
                        <div >
                          {(
                            (editForm.display +
                              editForm.performance +
                              editForm.camera +
                              editForm.battery +
                              editForm.design) /
                            5
                          ).toFixed(1)}
                        </div>
                        <p >Overall Rating</p>
                      </div>

                      <div >
                        <button
                          type="button"
                          onClick={() => setEditMode(false)}

                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={loading}

                        >
                          {loading ? (
                            <FaSpinner  />
                          ) : ratings.length > 0 ? (
                            "Update Rating"
                          ) : (
                            "Submit Rating"
                          )}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              )}

              {/* Individual Ratings List (if we had endpoint for all ratings) */}
              {viewMode === "list" && ratings.length > 0 && (
                <div >
                  <div >
                    <h3 >
                      All Ratings
                    </h3>
                    <p >
                      Individual user ratings
                    </p>
                  </div>

                  <div >
                    {ratings.map((rating, index) => (
                      <div key={index} >
                        <div >
                          <div >
                            <div >
                              <span >U</span>
                            </div>
                            <div>
                              <p >
                                User Rating
                              </p>
                              <p >
                                {new Date(
                                  rating.created_at,
                                ).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <div >
                            <div >
                              {Number.isFinite(Number(rating?.overall_rating))
                                ? Number(rating.overall_rating).toFixed(1)
                                : "N/A"}
                            </div>
                            <StarRating
                              rating={Number(rating?.overall_rating) || 0}
                              size="sm"
                            />
                          </div>
                        </div>

                        <div >
                          {[
                            { label: "Display", value: rating.display },
                            { label: "Performance", value: rating.performance },
                            { label: "Camera", value: rating.camera },
                            { label: "Battery", value: rating.battery },
                            { label: "Design", value: rating.design },
                          ].map((cat) => (
                            <div
                              key={cat.label}

                            >
                              <p >
                                {cat.label}
                              </p>
                              <p >
                                {Number.isFinite(Number(cat.value))
                                  ? Number(cat.value).toFixed(1)
                                  : "N/A"}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div >
              <FaStar  />
              <h3 >
                Select a Smartphone
              </h3>
              <p >
                Choose a smartphone from the list to view and manage its ratings
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div >
          <div >
            <div >
              <div >
                <FaExclamationTriangle  />
              </div>
              <h3 >
                Delete All Ratings
              </h3>
              <p >
                Are you sure you want to delete all ratings for{" "}
                <span >{selectedSmartphone?.name}</span>?
                This action cannot be undone.
              </p>

              <div >
                <button
                  onClick={() => setShowDeleteConfirm(false)}

                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteAllRatings}
                  disabled={loading}

                >
                  {loading ? (
                    <FaSpinner  />
                  ) : (
                    "Delete All Ratings"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminRatingManagement;
