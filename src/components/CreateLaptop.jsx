// components/CreateLaptop.js
import React, { useState, useEffect, useRef, createRef } from "react";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { uploadToCloudinary } from "../config/cloudinary";
import useFormDraft from "../hooks/useFormDraft";
import { saveProductNewsLinks } from "../utils/productNewsLinks";
import ProductNewsAssignments from "./ProductNewsAssignments";
import {
  FaLaptop,
  FaSave,
  FaTimes,
  FaUpload,
  FaPlus,
  FaSpinner,
  FaCamera,
  FaMicrochip,
  FaDesktop,
  FaWifi,
  FaTrash,
  FaPalette,
  FaBoxOpen,
  FaCog,
  FaCheckCircle,
  FaExclamationCircle,
  FaInfoCircle,
  FaTimesCircle,
  FaChevronDown,
  FaChevronRight,
  FaStar,
  FaBatteryFull,
  FaWeightHanging,
  FaMemory,
  FaHdd,
  FaPlug,
  FaCode,
  FaShieldAlt,
  FaSearch,
  FaCalendar,
  FaTag,
  FaPercent,
} from "react-icons/fa";

const createInitialLaptopFormData = () => ({
  product: {
    name: "",
    brand_id: "",
  },
  laptop: {
    category: "",
    brand: "",
    model: "",
    launch_date: "",
    colors: [],
    cpu: {},
    display: {},
    memory: {},
    storage: {},
    battery: {},
    connectivity: {},
    ports: {},
    multimedia: {},
    security: {},
    camera: {},
    physical: {},
    software: {},
    features: [],
    warranty: {},
  },
  images: [],
  variants: [],
});

const CreateLaptop = () => {
  const [formData, setFormData] = useState(createInitialLaptopFormData);

  const [isLoading, setIsLoading] = useState(false);
  const [activeSpecTab, setActiveSpecTab] = useState("cpu");
  const [customJsonFields, setCustomJsonFields] = useState({});
  const [brandsList, setBrandsList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [storesList, setStoresList] = useState([]);
  const [memoryOptions, setMemoryOptions] = useState({
    rams: [],
    storages: [],
  });
  const [publishEnabled, setPublishEnabled] = useState(false);
  const [linkedArticleIds, setLinkedArticleIds] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    images: true,
    colors: true,
    features: true,
    variants: true,
    specs: true,
    warranty: true,
  });

  // Custom dropdown states
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");

  // Memory and store dropdown states
  const [showRamDropdown, setShowRamDropdown] = useState({});
  const [showStorageDropdown, setShowStorageDropdown] = useState({});
  const [showStoreDropdown, setShowStoreDropdown] = useState({});
  const [ramSearch, setRamSearch] = useState({});
  const [storageSearch, setStorageSearch] = useState({});
  const [storeSearch, setStoreSearch] = useState({});

  // Refs for variant dropdowns
  const ramDropdownRefs = useRef({});
  const storageDropdownRefs = useRef({});
  const storeDropdownRefs = useRef({});

  // Date picker states
  const [selectedDate, setSelectedDate] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth(),
    day: new Date().getDate(),
  });

  // Refs for dropdown closing
  const brandDropdownRef = useRef(null);
  const categoryDropdownRef = useRef(null);
  const datePickerRef = useRef(null);

  const { clearDraft } = useFormDraft({
    draftKey: "hooks-admin:create-laptop:draft",
    value: formData,
    setValue: setFormData,
  });

  // Filter categories based on search (use fetched categories only)
  const filteredCategories = (categoriesList || []).filter((category) =>
    (category.label || "").toLowerCase().includes(categorySearch.toLowerCase()),
  );

  // Months array
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  // Generate years for dropdown (2000 to current year + 2)
  const generateYears = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let year = 2000; year <= currentYear + 2; year++) {
      years.push(year);
    }
    return years.reverse();
  };

  // Generate days based on selected month and year
  const getDaysInMonth = (year, month) => {
    return new Date(year, month + 1, 0).getDate();
  };

  // Fetch brands
  useEffect(() => {
    const fetchBrands = async () => {
      try {
        const res = await fetch(buildUrl("/api/brands"));
        if (!res.ok) return;
        const data = await res.json();
        const brandsArray = data.brands || data || [];
        setBrandsList(brandsArray);
      } catch (err) {
        console.error("Failed to fetch brands:", err);
      }
    };
    fetchBrands();
  }, []);

  // Fetch online stores and ram/storage options for dropdowns
  useEffect(() => {
    const fetchAuxiliary = async () => {
      try {
        const token = Cookies.get("authToken");
        const storesEndpoint = token
          ? buildUrl("/api/online-stores")
          : buildUrl("/api/public/online-stores");
        const storesRes = await fetch(storesEndpoint, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (storesRes.ok) {
          const data = await storesRes.json();
          const rows = (data && (data.data || data.rows || data)) || [];
          const opts = (rows || []).map((r) => ({ id: r.id, name: r.name }));
          setStoresList(opts);
        }

        const ramRes = await fetch(buildUrl("/api/ram-storage-config"), {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (ramRes.ok) {
          const d = await ramRes.json();
          const rows = (d && (d.data || d.rows || d)) || [];
          const rams = Array.from(
            new Set(
              (rows || [])
                .map((r) => (r.ram ? String(r.ram).trim() : null))
                .filter(Boolean),
            ),
          ).map((v) => ({ id: v, name: v }));
          const storages = Array.from(
            new Set(
              (rows || [])
                .map((r) => (r.storage ? String(r.storage).trim() : null))
                .filter(Boolean),
            ),
          ).map((v) => ({ id: v, name: v }));
          setMemoryOptions({ rams, storages });
        }
      } catch (err) {
        console.error("Failed to fetch auxiliary data:", err);
      }
    };
    fetchAuxiliary();
  }, []);

  // Fetch categories and map laptop categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const token = Cookies.get("authToken");
        const res = await fetch(buildUrl("/api/categories"), {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) return;
        const data = await res.json();
        let rows = [];
        if (Array.isArray(data)) rows = data;
        else if (data && Array.isArray(data.categories)) rows = data.categories;
        else if (data && Array.isArray(data.data)) rows = data.data;
        else rows = data || [];

        rows = rows.map((r) => ({
          ...r,
          type: r.product_type || r.type || "",
          name: r.name || r.title || "",
        }));

        const laptopCats = rows
          .filter((r) => r.type || "")
          .map((r) => ({
            value: r.name || r.value || `cat_${r.id}`,
            label: r.name || r.title || r.value || `Category ${r.id}`,
          }))
          .filter((c) => c.label);

        setCategoriesList(laptopCats);
      } catch (err) {
        console.error("Failed to fetch categories:", err);
        setCategoriesList([]);
      }
    };
    fetchCategories();
  }, []);

  // Initialize date from form data
  useEffect(() => {
    if (formData.laptop.launch_date) {
      const date = new Date(formData.laptop.launch_date);
      setSelectedDate({
        year: date.getFullYear(),
        month: date.getMonth(),
        day: date.getDate(),
      });
    }
  }, [formData.laptop.launch_date]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        brandDropdownRef.current &&
        !brandDropdownRef.current.contains(event.target)
      ) {
        setShowBrandDropdown(false);
      }
      if (
        categoryDropdownRef.current &&
        !categoryDropdownRef.current.contains(event.target)
      ) {
        setShowCategoryDropdown(false);
      }
      if (
        datePickerRef.current &&
        !datePickerRef.current.contains(event.target)
      ) {
        setShowDatePicker(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Filter brands based on search
  const filteredBrands = brandsList.filter((brand) =>
    brand.name.toLowerCase().includes(brandSearch.toLowerCase()),
  );

  // Toast system
  const showToast = (title, message, type = "success") => {
    const id = Date.now();
    const newToast = { id, title, message, type };
    setToasts((prev) => [...prev, newToast]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 5000);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  // Toggle section expansion
  const toggleSection = (section) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // Handle basic input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      product: {
        ...prev.product,
        [name]: value,
      },
    }));
  };

  // Handle laptop field changes
  const handleLaptopChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        [name]: value,
      },
    }));
  };

  // Handle brand selection
  const handleBrandSelect = (brand) => {
    setFormData((prev) => ({
      ...prev,
      product: {
        ...prev.product,
        brand_id: brand.id,
      },
      laptop: {
        ...prev.laptop,
        brand: brand.name,
      },
    }));
    setShowBrandDropdown(false);
    setBrandSearch("");
  };

  // Handle category selection
  const handleCategorySelect = (category) => {
    const value = category && category.value ? category.value : category;
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        category: value,
      },
    }));
    setShowCategoryDropdown(false);
    setCategorySearch("");
  };

  // Handle date selection
  const handleDateSelect = () => {
    const dateStr = `${selectedDate.year}-${(selectedDate.month + 1)
      .toString()
      .padStart(2, "0")}-${selectedDate.day.toString().padStart(2, "0")}`;
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        launch_date: dateStr,
      },
    }));
    setShowDatePicker(false);
  };

  // Handle JSONB object changes
  const handleJsonbChange = (field, key, value) => {
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        [field]: {
          ...prev.laptop[field],
          [key]: value,
        },
      },
    }));
  };

  // Add color with name and code
  const addColor = () => {
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        colors: [...prev.laptop.colors, { name: "", code: "#cccccc" }],
      },
    }));
    showToast("Color Added", "New color option added", "success");
  };

  // Add feature
  const addFeature = () => {
    setFormData((prev) => ({
      ...prev,
      laptop: {
        ...prev.laptop,
        features: [...prev.laptop.features, ""],
      },
    }));
    showToast("Feature Added", "New feature added", "success");
  };

  // Add variant with updated store fields
  const addVariant = () => {
    setFormData((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          ram: "",
          storage: "",
          base_price: "",
          stores: [],
        },
      ],
    }));
    showToast("Variant Added", "New variant added", "success");
  };

  // Add store to variant with offers and discount
  const addStoreToVariant = (variantIndex) => {
    setFormData((prev) => {
      const updatedVariants = [...prev.variants];
      updatedVariants[variantIndex] = {
        ...updatedVariants[variantIndex],
        stores: [
          ...(updatedVariants[variantIndex].stores || []),
          {
            store_name: "",
            price: "",
            url: "",
            offer_text: "",
            discount: "",
            offers: "",
          },
        ],
      };
      return { ...prev, variants: updatedVariants };
    });
    showToast("Store Added", "New store added to variant", "success");
  };

  // Handle image upload
  const handleImageUpload = async (files) => {
    if (!files || files.length === 0) return;
    const fileList = Array.from(files);
    setIsLoading(true);

    try {
      const uploadedImages = [];
      for (const file of fileList) {
        const data = await uploadToCloudinary(file, "laptops");
        if (data && data.secure_url) uploadedImages.push(data.secure_url);
      }

      setFormData((prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedImages],
      }));

      showToast(
        "Upload Successful",
        `${uploadedImages.length} image(s) uploaded`,
        "success",
      );
    } catch (error) {
      console.error("Image upload error:", error);
      showToast("Upload Failed", "Error uploading images", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // Remove image
  const removeImage = (index) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
    showToast("Image Removed", "Image removed successfully", "info");
  };

  // Get selected brand name
  const getSelectedBrandName = () => {
    const selectedBrand = brandsList.find(
      (brand) => brand.id === Number(formData.product.brand_id),
    );
    return selectedBrand ? selectedBrand.name : "";
  };

  // Laptop specification tabs
  const specTabs = [
    { id: "cpu", label: "Processor", icon: FaMicrochip },
    { id: "display", label: "Display", icon: FaDesktop },
    { id: "memory", label: "Memory", icon: FaMemory },
    { id: "storage", label: "Storage", icon: FaHdd },
    { id: "battery", label: "Battery", icon: FaBatteryFull },
    { id: "connectivity", label: "Connectivity", icon: FaWifi },
    { id: "ports", label: "Ports", icon: FaPlug },
    { id: "multimedia", label: "Multimedia", icon: FaDesktop },
    { id: "security", label: "Security", icon: FaShieldAlt },
    { id: "camera", label: "Camera", icon: FaCamera },
    { id: "physical", label: "Physical", icon: FaWeightHanging },
    { id: "software", label: "Software", icon: FaCode },
    { id: "warranty", label: "Warranty", icon: FaShieldAlt },
  ];

  // Get default fields for each specification category
  const getDefaultFields = (category) => {
    const defaults = {
      cpu: [
        "brand",
        "model",
        "cores",
        "threads",
        "base_clock",
        "max_clock",
        "cache",
        "generation",
      ],
      display: [
        "size",
        "type",
        "resolution",
        "refresh_rate",
        "brightness",
        "color_gamut",
        "aspect_ratio",
        "touch_support",
      ],
      memory: [
        "type",
        "capacity",
        "speed",
        "slots",
        "max_capacity",
        "configurable",
      ],
      storage: [
        "type",
        "capacity",
        "interface",
        "read_speed",
        "write_speed",
        "extra_slot",
      ],
      battery: [
        "capacity",
        "type",
        "backup_time",
        "fast_charging",
        "wireless_charging",
        "replaceable",
      ],
      connectivity: [
        "wifi",
        "bluetooth",
        "ethernet",
        "hdmi",
        "usb_ports",
        "thunderbolt",
        "audio_jack",
        "card_reader",
      ],
      ports: [
        "usb_type_a",
        "usb_type_c",
        "hdmi",
        "thunderbolt",
        "audio_jack",
        "sd_card_reader",
      ],
      multimedia: [
        "speaker",
        "webcam",
        "microphone",
        "keyboard",
        "trackpad",
        "stylus_support",
      ],
      security: [
        "fingerprint",
        "face_unlock",
        "tpm",
        "camera_shutter",
        "kensington_lock",
      ],
      camera: [
        "webcam_resolution",
        "ir_camera",
        "privacy_shutter",
        "camera_features",
      ],
      physical: [
        "weight",
        "height",
        "width",
        "depth",
        "material",
        "color",
        "keyboard",
        "touchpad",
      ],
      software: [
        "os",
        "os_version",
        "preinstalled_software",
        "bios",
        "recovery",
      ],
      warranty: [
        "years",
        "type",
        "onsite_service",
        "international_warranty",
        "extendable",
      ],
    };
    return defaults[category] || [];
  };

  // Add custom field
  const addCustomJsonField = (field) => {
    const fieldName = prompt("Enter field name:");
    if (fieldName && fieldName.trim()) {
      const cleanFieldName = fieldName.trim();
      setCustomJsonFields((prev) => ({
        ...prev,
        [field]: [...(prev[field] || []), cleanFieldName],
      }));
      setFormData((prev) => ({
        ...prev,
        laptop: {
          ...prev.laptop,
          [field]: {
            ...prev.laptop[field],
            [cleanFieldName]: "",
          },
        },
      }));
      showToast(
        "Field Added",
        `Custom field "${cleanFieldName}" added`,
        "success",
      );
    }
  };

  // Remove custom field
  const removeCustomJsonField = (field, fieldName) => {
    setCustomJsonFields((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((name) => name !== fieldName),
    }));
    setFormData((prev) => {
      const updatedField = { ...prev.laptop[field] };
      delete updatedField[fieldName];
      return {
        ...prev,
        laptop: {
          ...prev.laptop,
          [field]: updatedField,
        },
      };
    });
    showToast("Field Removed", `Custom field "${fieldName}" removed`, "info");
  };

  const buildCanonicalLaptopPayload = ({ images = [], variants = [] } = {}) => {
    const colors = (formData.laptop.colors || []).filter(
      (color) => color.name && color.code,
    );
    const features = (formData.laptop.features || []).filter(Boolean);

    const cpu = formData.laptop.cpu || {};
    const display = formData.laptop.display || {};
    const memory = formData.laptop.memory || {};
    const storage = formData.laptop.storage || {};
    const battery = formData.laptop.battery || {};
    const connectivity = formData.laptop.connectivity || {};
    const ports = formData.laptop.ports || {};
    const multimedia = formData.laptop.multimedia || {};
    const security = formData.laptop.security || {};
    const camera = formData.laptop.camera || {};
    const physical = formData.laptop.physical || {};
    const software = formData.laptop.software || {};
    const warranty = formData.laptop.warranty || {};

    return {
      basic_info: {
        product_name: formData.product.name || null,
        title: formData.product.name || null,
        category: formData.laptop.category || null,
        laptop_type: formData.laptop.category || null,
        brand_name: formData.laptop.brand || null,
        brand: formData.laptop.brand || null,
        model: formData.laptop.model || null,
        launch_date: formData.laptop.launch_date || null,
        product_type: "Laptop",
        colors,
      },
      performance: {
        ...cpu,
        processor:
          cpu.processor ||
          [cpu.brand, cpu.model].filter(Boolean).join(" ").trim() ||
          null,
      },
      display,
      memory: {
        ...memory,
        ram: memory.ram || memory.capacity || null,
        ram_type: memory.ram_type || memory.type || null,
      },
      storage: {
        ...storage,
        storage: storage.storage || storage.capacity || null,
        storage_type: storage.storage_type || storage.type || null,
      },
      battery,
      multimedia: {
        ...multimedia,
        ...(features.length ? { features } : {}),
      },
      ports,
      security,
      camera,
      physical,
      software,
      metadata: {
        spec_schema_version: 2,
        build_design: {
          ...physical,
          colors,
          thickness: physical.thickness || physical.depth || null,
        },
        connectivity: { ...connectivity },
        warranty: { ...warranty },
        environmental: {},
        in_the_box: {},
        import_details: {},
        images,
        variants,
        dynamic: {
          publish: null,
        },
      },
    };
  };

  // Form submit handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    // Basic validation
    if (!formData.product.name.trim()) {
      showToast("Validation Error", "Laptop name is required", "error");
      setIsLoading(false);
      return;
    }

    if (!formData.product.brand_id) {
      showToast("Validation Error", "Brand is required", "error");
      setIsLoading(false);
      return;
    }

    if (!formData.laptop.model.trim()) {
      showToast("Validation Error", "Model is required", "error");
      setIsLoading(false);
      return;
    }

    try {
      const token = Cookies.get("authToken");
      const normalizedVariants = formData.variants.map((v) => ({
        ram: v.ram || null,
        storage: v.storage || null,
        base_price: v.base_price ? Number(v.base_price) : null,
        stores: (v.stores || []).map((s) => ({
          store_name: s.store_name || null,
          price: s.price ? Number(s.price) : null,
          url: s.url || null,
          offer_text: s.offer_text || null,
          discount: s.discount || null,
          offers: s.offers || null,
        })),
      }));
      const laptopPayload = buildCanonicalLaptopPayload({
        images: formData.images,
        variants: normalizedVariants,
      });
      const submitData = {
        product: {
          name: formData.product.name,
          brand_id: Number(formData.product.brand_id),
        },
        laptop: laptopPayload,
        published: publishEnabled,
      };

      const res = await fetch(buildUrl("/api/laptops"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(submitData),
      });

      const responseData = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(responseData.message || "Failed to create laptop");
      }

      const createdProductId = Number(responseData?.product_id) || null;
      let linkedNewsError = "";

      if (createdProductId && linkedArticleIds.length) {
        try {
          await saveProductNewsLinks(createdProductId, linkedArticleIds);
        } catch (linkError) {
          console.error("Link laptop news error:", linkError);
          linkedNewsError =
            linkError?.message || "Failed to save linked news articles";
        }
      }

      showToast(
        "Success",
        `Laptop "${formData.product.name}" created ${
          publishEnabled ? "and published" : "as draft"
        } successfully${
          linkedArticleIds.length && !linkedNewsError
            ? ", and linked news was saved too."
            : "!"
        }`,
        "success",
      );

      if (linkedNewsError) {
        showToast(
          "News Linking Pending",
          `The laptop was created, but linked news could not be saved. Open the product edit screen to retry. (${linkedNewsError})`,
          "info",
        );
      }

      // Reset form
      clearDraft();
      setFormData(createInitialLaptopFormData());
      setCustomJsonFields({});
      setPublishEnabled(false);
      setLinkedArticleIds([]);
    } catch (error) {
      console.error("Create laptop error:", error);
      showToast(
        "Creation Failed",
        `Error creating laptop: ${error.message}`,
        "error",
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Toast Component
  const Toast = ({ toast }) => {
    const bgColor = {
      success: "bg-green-50 border-green-200",
      error: "bg-red-50 border-red-200",
      warning: "bg-yellow-50 border-yellow-200",
      info: "bg-blue-50 border-blue-200",
    };

    const icon = {
      success: <FaCheckCircle  />,
      error: <FaExclamationCircle  />,
      warning: <FaExclamationCircle  />,
      info: <FaInfoCircle  />,
    };

    return (
      <div

      >
        {icon[toast.type]}
        <div >
          <p >{toast.title}</p>
          <p >{toast.message}</p>
        </div>
        <button
          onClick={() => removeToast(toast.id)}

        >
          <FaTimesCircle  />
        </button>
      </div>
    );
  };

  // Custom Dropdown Component
  const CustomDropdown = ({
    value,
    placeholder,
    isOpen,
    setIsOpen,
    searchValue,
    setSearchValue,
    filteredOptions,
    onSelect,
    selectedLabel,
    dropdownRef,
    type = "brand",
  }) => {
    return (
      <div  ref={dropdownRef}>
        <button
          type="button"
          onClick={() => {
            setIsOpen(!isOpen);
            setSearchValue("");
          }}

        >
          <span

          >
            {selectedLabel || placeholder}
          </span>
          <FaChevronDown

          />
        </button>

        {isOpen && (
          <div >
            {/* Search input */}
            <div >
              <div >
                <FaSearch  />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}

                  placeholder={`Search ${
                    type === "brand" ? "brands" : "categories"
                  }...`}
                  autoFocus
                />
              </div>
            </div>

            {/* Options list */}
            <div >
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option, idx) => (
                  <button
                    key={type === "brand" ? option.id : option.value}
                    type="button"
                    onClick={() => onSelect(option)}

                  >
                    <span >
                      {type === "brand" ? option.name : option.label}
                    </span>
                    {(type === "brand"
                      ? option.id === value
                      : option.value === value) && (
                      <span >
                        <FaCheckCircle  />
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <div >
                  <p>
                    {type === "brand"
                      ? "No brands found"
                      : "No categories found"}
                  </p>
                  <p >
                    Try different search term
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Custom Date Picker Component with Calendar Grid
  const DatePicker = () => {
    const daysInMonth = getDaysInMonth(selectedDate.year, selectedDate.month);
    const firstDay = new Date(
      selectedDate.year,
      selectedDate.month,
      1,
    ).getDay();
    const today = new Date();
    const isToday = (day) =>
      day === today.getDate() &&
      selectedDate.month === today.getMonth() &&
      selectedDate.year === today.getFullYear();

    // Generate calendar days
    const calendarDays = [];
    // Add empty cells for days before month starts
    for (let i = 0; i < firstDay; i++) {
      calendarDays.push(null);
    }
    // Add days of current month
    for (let day = 1; day <= daysInMonth; day++) {
      calendarDays.push(day);
    }

    const handlePrevMonth = () => {
      setSelectedDate((prev) => {
        if (prev.month === 0) {
          return { ...prev, month: 11, year: prev.year - 1 };
        }
        return { ...prev, month: prev.month - 1 };
      });
    };

    const handleNextMonth = () => {
      setSelectedDate((prev) => {
        if (prev.month === 11) {
          return { ...prev, month: 0, year: prev.year + 1 };
        }
        return { ...prev, month: prev.month + 1 };
      });
    };

    const handleDaySelect = (day) => {
      if (day) {
        setSelectedDate((prev) => ({ ...prev, day }));
      }
    };

    const handleToday = () => {
      setSelectedDate({
        year: today.getFullYear(),
        month: today.getMonth(),
        day: today.getDate(),
      });
    };

    return (
      <div  ref={datePickerRef}>
        <button
          type="button"
          onClick={() => setShowDatePicker(!showDatePicker)}

        >
          <div >
            <FaCalendar

            />
            <div>
              <span

              >
                {formData.laptop.launch_date
                  ? new Date(formData.laptop.launch_date).toLocaleDateString(
                      "en-US",
                      {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      },
                    )
                  : "Select Launch Date"}
              </span>
              {formData.laptop.launch_date && (
                <span >
                  {new Date(formData.laptop.launch_date).toLocaleDateString(
                    "en-US",
                    {
                      weekday: "short",
                    },
                  )}
                </span>
              )}
            </div>
          </div>
          <FaChevronDown

          />
        </button>

        {showDatePicker && (
          <div >
            {/* Header */}
            <div >
              <h3 >
                {months[selectedDate.month]} {selectedDate.year}
              </h3>
              <p >
                {selectedDate.day
                  ? `${selectedDate.day} ${months[selectedDate.month]} ${selectedDate.year}`
                  : "Pick a date"}
              </p>
            </div>

            {/* Month/Year Navigation */}
            <div >
              <button
                type="button"
                onClick={handlePrevMonth}

              >
                <FaChevronDown  />
              </button>

              <div >
                <select
                  value={selectedDate.month}
                  onChange={(e) =>
                    setSelectedDate((prev) => ({
                      ...prev,
                      month: parseInt(e.target.value),
                    }))
                  }

                >
                  {months.map((month, idx) => (
                    <option key={month} value={idx}>
                      {month}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedDate.year}
                  onChange={(e) =>
                    setSelectedDate((prev) => ({
                      ...prev,
                      year: parseInt(e.target.value),
                    }))
                  }

                >
                  {generateYears().map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}

              >
                <FaChevronDown  />
              </button>
            </div>

            {/* Weekday Headers */}
            <div >
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div
                  key={day}

                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar Grid */}
            <div >
              {calendarDays.map((day, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleDaySelect(day)}
                  disabled={!day}

                >
                  {day}
                </button>
              ))}
            </div>

            {/* Today & Action Buttons */}
            <div >
              <button
                type="button"
                onClick={handleToday}

              >
                Today
              </button>
              <div >
                <button
                  type="button"
                  onClick={() => setShowDatePicker(false)}

                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDateSelect}

                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div >
      {/* Toast Container */}
      <div >
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} />
        ))}
      </div>

      {/* Header */}
      <div >
        <div >
          <div>
            <h1 >
              Create New Laptop
            </h1>
            <p >
              Add a new laptop to your inventory
            </p>
          </div>

          <div >
            <button
              onClick={() => window.history.back()}

            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isLoading}

            >
              {isLoading ? <FaSpinner  /> : <FaSave />}
              {isLoading ? "Creating..." : "Create Laptop"}
            </button>
          </div>
        </div>
      </div>

      <div >
        {/* Basic Information Section */}
        <div >
          <button
            onClick={() => toggleSection("basic")}

          >
            <div >
              <div >
                <FaLaptop  />
              </div>
              <div >
                <h2 >
                  Basic Information
                </h2>
                <p >
                  Name, brand, model and category
                </p>
              </div>
            </div>
            {expandedSections.basic ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.basic && (
            <div >
              <div >
                <div>
                  <label >
                    Laptop Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.product.name}
                    onChange={handleChange}
                    required

                    placeholder="e.g., HP Pavilion 13"
                  />
                </div>

                <div>
                  <label >
                    Brand *
                  </label>
                  <CustomDropdown
                    value={formData.product.brand_id}
                    placeholder="Select Brand"
                    isOpen={showBrandDropdown}
                    setIsOpen={setShowBrandDropdown}
                    searchValue={brandSearch}
                    setSearchValue={setBrandSearch}
                    filteredOptions={filteredBrands}
                    onSelect={handleBrandSelect}
                    selectedLabel={getSelectedBrandName()}
                    dropdownRef={brandDropdownRef}
                    type="brand"
                  />
                </div>

                <div>
                  <label >
                    Model *
                  </label>
                  <input
                    type="text"
                    name="model"
                    value={formData.laptop.model}
                    onChange={handleLaptopChange}
                    required

                    placeholder="e.g., 14-dv2056TU"
                  />
                </div>

                <div>
                  <label >
                    Category *
                  </label>
                  <CustomDropdown
                    value={formData.laptop.category}
                    placeholder="Select Category"
                    isOpen={showCategoryDropdown}
                    setIsOpen={setShowCategoryDropdown}
                    searchValue={categorySearch}
                    setSearchValue={setCategorySearch}
                    filteredOptions={filteredCategories}
                    onSelect={handleCategorySelect}
                    selectedLabel={(() => {
                      const sel = (categoriesList || []).find(
                        (c) => (c.value || c) === formData.laptop.category,
                      );
                      return sel ? sel.label : formData.laptop.category;
                    })()}
                    dropdownRef={categoryDropdownRef}
                    type="category"
                  />
                </div>

                <div >
                  <label >
                    Launch Date
                  </label>
                  <DatePicker />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Images Section */}
        <div >
          <button
            onClick={() => toggleSection("images")}

          >
            <div >
              <div >
                <FaCamera  />
              </div>
              <div >
                <h2 >Images</h2>
                <p >
                  {formData.images.length} images uploaded
                </p>
              </div>
            </div>
            {expandedSections.images ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.images && (
            <div >
              {formData.images.length > 0 && (
                <div >
                  <div >
                    {formData.images.map((src, idx) => (
                      <div key={idx} >
                        <div >
                          <img
                            src={src}
                            alt={`img-${idx}`}

                          />
                        </div>
                        <button
                          onClick={() => removeImage(idx)}

                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div >
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length) handleImageUpload(files);
                  }}

                />
                <div >
                  <FaCamera  />
                  <p >
                    {isLoading ? "Uploading..." : "Click to upload images"}
                  </p>
                  <p >
                    PNG, JPG, GIF up to 10MB each
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Colors Section with name and color picker */}
        <div >
          <button
            onClick={() => toggleSection("colors")}

          >
            <div >
              <div >
                <FaPalette  />
              </div>
              <div >
                <h2 >Colors</h2>
                <p >
                  {formData.laptop.colors.length} colors added
                </p>
              </div>
            </div>
            {expandedSections.colors ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.colors && (
            <div >
              <button
                onClick={addColor}

              >
                <FaPlus  />
                <span>Add Color</span>
              </button>

              {formData.laptop.colors.map((color, index) => (
                <div
                  key={index}

                >
                  <div >
                    <h4 >
                      Color #{index + 1}
                    </h4>
                    <button
                      onClick={() => {
                        const newColors = formData.laptop.colors.filter(
                          (_, i) => i !== index,
                        );
                        setFormData((prev) => ({
                          ...prev,
                          laptop: { ...prev.laptop, colors: newColors },
                        }));
                      }}

                    >
                      <FaTrash />
                    </button>
                  </div>

                  <div >
                    <div>
                      <label >
                        Color Name
                      </label>
                      <input
                        type="text"
                        value={color.name}
                        onChange={(e) => {
                          const newColors = [...formData.laptop.colors];
                          newColors[index] = {
                            ...newColors[index],
                            name: e.target.value,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            laptop: { ...prev.laptop, colors: newColors },
                          }));
                        }}
                        placeholder="e.g., Natural Silver, Space Gray"

                      />
                    </div>
                    <div>
                      <label >
                        Color Code
                      </label>
                      <div >
                        <div


                        />
                        <input
                          type="color"
                          value={color.code}
                          onChange={(e) => {
                            const newColors = [...formData.laptop.colors];
                            newColors[index] = {
                              ...newColors[index],
                              code: e.target.value,
                            };
                            setFormData((prev) => ({
                              ...prev,
                              laptop: { ...prev.laptop, colors: newColors },
                            }));
                          }}

                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Features Section */}
        <div >
          <button
            onClick={() => toggleSection("features")}

          >
            <div >
              <div >
                <FaStar  />
              </div>
              <div >
                <h2 >Features</h2>
                <p >
                  {formData.laptop.features.length} features added
                </p>
              </div>
            </div>
            {expandedSections.features ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.features && (
            <div >
              <button
                onClick={addFeature}

              >
                <FaPlus  />
                <span>Add Feature</span>
              </button>

              {formData.laptop.features.map((feature, index) => (
                <div
                  key={index}

                >
                  <input
                    type="text"
                    value={feature}
                    onChange={(e) => {
                      const newFeatures = [...formData.laptop.features];
                      newFeatures[index] = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        laptop: { ...prev.laptop, features: newFeatures },
                      }));
                    }}
                    placeholder="e.g., Backlit Keyboard"

                  />
                  <button
                    onClick={() => {
                      const newFeatures = formData.laptop.features.filter(
                        (_, i) => i !== index,
                      );
                      setFormData((prev) => ({
                        ...prev,
                        laptop: { ...prev.laptop, features: newFeatures },
                      }));
                    }}

                  >
                    <FaTrash />
                  </button>
                </div>
              ))}
              <p >
                Tip: Add features like "Fingerprint Sensor", "Backlit Keyboard",
                "Webcam", "Numeric Keypad", "HDMI Port", "USB-C", etc.
              </p>
            </div>
          )}
        </div>

        {/* Variants Section with updated store fields */}
        <div >
          <button
            onClick={() => toggleSection("variants")}

          >
            <div >
              <div >
                <FaBoxOpen  />
              </div>
              <div >
                <h2 >
                  Variants & Stores
                </h2>
                <p >
                  {formData.variants.length} variants added
                </p>
              </div>
            </div>
            {expandedSections.variants ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.variants && (
            <div >
              <button
                onClick={addVariant}

              >
                <FaPlus  />
                <span>Add Variant</span>
              </button>

              {formData.variants.map((variant, index) => (
                <div
                  key={index}

                >
                  <div >
                    <h3 >
                      Variant #{index + 1}
                    </h3>
                    <button
                      onClick={() => {
                        const newVariants = formData.variants.filter(
                          (_, i) => i !== index,
                        );
                        setFormData((prev) => ({
                          ...prev,
                          variants: newVariants,
                        }));
                      }}

                    >
                      <FaTrash />
                    </button>
                  </div>

                  <div >
                    <div>
                      <label >
                        RAM
                      </label>
                      <CustomDropdown
                        value={variant.ram || ""}
                        placeholder="Select RAM"
                        isOpen={showRamDropdown[index] || false}
                        setIsOpen={(val) =>
                          setShowRamDropdown((prev) => ({
                            ...prev,
                            [index]: val,
                          }))
                        }
                        searchValue={ramSearch[index] || ""}
                        setSearchValue={(val) =>
                          setRamSearch((prev) => ({
                            ...prev,
                            [index]: val,
                          }))
                        }
                        filteredOptions={(memoryOptions.rams || []).filter(
                          (opt) =>
                            opt.name
                              .toLowerCase()
                              .includes((ramSearch[index] || "").toLowerCase()),
                        )}
                        onSelect={(opt) => {
                          const newVariants = [...formData.variants];
                          newVariants[index] = {
                            ...newVariants[index],
                            ram: opt.name,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            variants: newVariants,
                          }));
                          setShowRamDropdown((prev) => ({
                            ...prev,
                            [index]: false,
                          }));
                        }}
                        selectedLabel={
                          memoryOptions.rams?.find(
                            (r) => r.name === variant.ram,
                          )?.name || ""
                        }
                        dropdownRef={
                          ramDropdownRefs.current[index] ||
                          (ramDropdownRefs.current[index] = createRef())
                        }
                        type="memory"
                        showSearch={true}
                      />
                    </div>
                    <div>
                      <label >
                        Storage
                      </label>
                      <CustomDropdown
                        value={variant.storage || ""}
                        placeholder="Select Storage"
                        isOpen={showStorageDropdown[index] || false}
                        setIsOpen={(val) =>
                          setShowStorageDropdown((prev) => ({
                            ...prev,
                            [index]: val,
                          }))
                        }
                        searchValue={storageSearch[index] || ""}
                        setSearchValue={(val) =>
                          setStorageSearch((prev) => ({
                            ...prev,
                            [index]: val,
                          }))
                        }
                        filteredOptions={(memoryOptions.storages || []).filter(
                          (opt) =>
                            opt.name
                              .toLowerCase()
                              .includes(
                                (storageSearch[index] || "").toLowerCase(),
                              ),
                        )}
                        onSelect={(opt) => {
                          const newVariants = [...formData.variants];
                          newVariants[index] = {
                            ...newVariants[index],
                            storage: opt.name,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            variants: newVariants,
                          }));
                          setShowStorageDropdown((prev) => ({
                            ...prev,
                            [index]: false,
                          }));
                        }}
                        selectedLabel={
                          memoryOptions.storages?.find(
                            (s) => s.name === variant.storage,
                          )?.name || ""
                        }
                        dropdownRef={
                          storageDropdownRefs.current[index] ||
                          (storageDropdownRefs.current[index] = createRef())
                        }
                        type="memory"
                        showSearch={true}
                      />
                    </div>
                    <div>
                      <label >
                        Base Price (₹)
                      </label>
                      <input
                        type="number"
                        value={variant.base_price}
                        onChange={(e) => {
                          const newVariants = [...formData.variants];
                          newVariants[index] = {
                            ...newVariants[index],
                            base_price: e.target.value,
                          };
                          setFormData((prev) => ({
                            ...prev,
                            variants: newVariants,
                          }));
                        }}
                        placeholder="e.g., 65999"

                      />
                    </div>
                  </div>

                  <div >
                    <div >
                      <h4 >
                        Stores
                      </h4>
                      <button
                        onClick={() => addStoreToVariant(index)}

                      >
                        <FaPlus  />
                        Add Store
                      </button>
                    </div>

                    {variant.stores.map((store, storeIndex) => (
                      <div
                        key={storeIndex}

                      >
                        <div >
                          <div>
                            <label >
                              Store Name
                            </label>
                            <CustomDropdown
                              value={store.store_name || ""}
                              placeholder="Select Store"
                              isOpen={
                                showStoreDropdown[`${index}-${storeIndex}`] ||
                                false
                              }
                              setIsOpen={(val) =>
                                setShowStoreDropdown((prev) => ({
                                  ...prev,
                                  [`${index}-${storeIndex}`]: val,
                                }))
                              }
                              searchValue={
                                storeSearch[`${index}-${storeIndex}`] || ""
                              }
                              setSearchValue={(val) =>
                                setStoreSearch((prev) => ({
                                  ...prev,
                                  [`${index}-${storeIndex}`]: val,
                                }))
                              }
                              filteredOptions={(storesList || []).filter(
                                (opt) =>
                                  opt.name
                                    .toLowerCase()
                                    .includes(
                                      (
                                        storeSearch[`${index}-${storeIndex}`] ||
                                        ""
                                      ).toLowerCase(),
                                    ),
                              )}
                              onSelect={(opt) => {
                                const newVariants = [...formData.variants];
                                newVariants[index].stores[storeIndex] = {
                                  ...newVariants[index].stores[storeIndex],
                                  store_name: opt.name,
                                };
                                setFormData((prev) => ({
                                  ...prev,
                                  variants: newVariants,
                                }));
                                setShowStoreDropdown((prev) => ({
                                  ...prev,
                                  [`${index}-${storeIndex}`]: false,
                                }));
                              }}
                              selectedLabel={
                                storesList?.find(
                                  (s) => s.name === store.store_name,
                                )?.name || ""
                              }
                              dropdownRef={
                                storeDropdownRefs.current[
                                  `${index}-${storeIndex}`
                                ] ||
                                (storeDropdownRefs.current[
                                  `${index}-${storeIndex}`
                                ] = createRef())
                              }
                              type="store"
                              showSearch={true}
                            />
                          </div>
                          <div>
                            <label >
                              Price (₹)
                            </label>
                            <input
                              type="number"
                              value={store.price}
                              onChange={(e) => {
                                const newVariants = [...formData.variants];
                                newVariants[index].stores[storeIndex] = {
                                  ...newVariants[index].stores[storeIndex],
                                  price: e.target.value,
                                };
                                setFormData((prev) => ({
                                  ...prev,
                                  variants: newVariants,
                                }));
                              }}
                              placeholder="Actual price"

                            />
                          </div>
                        </div>

                        <div >
                          <div>
                            <label >
                              <FaTag  />
                              Discount (%)
                            </label>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={store.discount}
                              onChange={(e) => {
                                const newVariants = [...formData.variants];
                                newVariants[index].stores[storeIndex] = {
                                  ...newVariants[index].stores[storeIndex],
                                  discount: e.target.value,
                                };
                                setFormData((prev) => ({
                                  ...prev,
                                  variants: newVariants,
                                }));
                              }}
                              placeholder="e.g., 15"

                            />
                          </div>
                          <div >
                            <label >
                              <FaPercent  />
                              Special Offers
                            </label>
                            <input
                              type="text"
                              value={store.offers}
                              onChange={(e) => {
                                const newVariants = [...formData.variants];
                                newVariants[index].stores[storeIndex] = {
                                  ...newVariants[index].stores[storeIndex],
                                  offers: e.target.value,
                                };
                                setFormData((prev) => ({
                                  ...prev,
                                  variants: newVariants,
                                }));
                              }}
                              placeholder="e.g., Bank Offer, Exchange Bonus"

                            />
                          </div>
                        </div>

                        <div >
                          <div>
                            <label >
                              Affiliate URL
                            </label>
                            <input
                              type="url"
                              value={store.url}
                              onChange={(e) => {
                                const newVariants = [...formData.variants];
                                newVariants[index].stores[storeIndex] = {
                                  ...newVariants[index].stores[storeIndex],
                                  url: e.target.value,
                                };
                                setFormData((prev) => ({
                                  ...prev,
                                  variants: newVariants,
                                }));
                              }}
                              placeholder="https://store.com/product"

                            />
                          </div>
                          <div>
                            <label >
                              Offer Text
                            </label>
                            <input
                              type="text"
                              value={store.offer_text}
                              onChange={(e) => {
                                const newVariants = [...formData.variants];
                                newVariants[index].stores[storeIndex] = {
                                  ...newVariants[index].stores[storeIndex],
                                  offer_text: e.target.value,
                                };
                                setFormData((prev) => ({
                                  ...prev,
                                  variants: newVariants,
                                }));
                              }}
                              placeholder="e.g., Limited time offer"

                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Specifications Section */}
        <div >
          <button
            onClick={() => toggleSection("specs")}

          >
            <div >
              <div >
                <FaMicrochip  />
              </div>
              <div >
                <h2 >
                  Technical Specifications
                </h2>
                <p >
                  Configure all technical details
                </p>
              </div>
            </div>
            {expandedSections.specs ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.specs && (
            <div >
              {/* Specification Tabs */}
              <div >
                <div >
                  {specTabs.map((tab) => {
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        onClick={() => setActiveSpecTab(tab.id)}

                      >
                        <Icon  />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Specification Fields */}
              <div >
                <div >
                  {getDefaultFields(activeSpecTab).map((field) => (
                    <div key={field}>
                      <label >
                        {field.replace(/_/g, " ")}
                      </label>
                      <input
                        type="text"
                        value={formData.laptop[activeSpecTab]?.[field] || ""}
                        onChange={(e) =>
                          handleJsonbChange(
                            activeSpecTab,
                            field,
                            e.target.value,
                          )
                        }

                        placeholder={`Enter ${field.replace(/_/g, " ")}`}
                      />
                    </div>
                  ))}

                  {(customJsonFields[activeSpecTab] || []).map(
                    (customField) => (
                      <div key={customField} >
                        <label >
                          {customField.replace(/_/g, " ")}
                        </label>
                        <input
                          type="text"
                          value={
                            formData.laptop[activeSpecTab]?.[customField] || ""
                          }
                          onChange={(e) =>
                            handleJsonbChange(
                              activeSpecTab,
                              customField,
                              e.target.value,
                            )
                          }

                          placeholder={`Enter ${customField.replace(
                            /_/g,
                            " ",
                          )}`}
                        />
                        <button
                          onClick={() =>
                            removeCustomJsonField(activeSpecTab, customField)
                          }

                        >
                          <FaTrash  />
                        </button>
                      </div>
                    ),
                  )}
                </div>

                <button
                  onClick={() => addCustomJsonField(activeSpecTab)}

                >
                  <FaPlus  />
                  <span>Add Custom Field</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Warranty Section (expanded for easy access) */}
        <div >
          <button
            onClick={() => toggleSection("warranty")}

          >
            <div >
              <div >
                <FaShieldAlt  />
              </div>
              <div >
                <h2 >
                  Warranty Details
                </h2>
                <p >
                  Warranty information and support
                </p>
              </div>
            </div>
            {expandedSections.warranty ? <FaChevronDown /> : <FaChevronRight />}
          </button>

          {expandedSections.warranty && (
            <div >
              <div >
                <div>
                  <label >
                    Warranty Years
                  </label>
                  <input
                    type="text"
                    value={formData.laptop.warranty.years || ""}
                    onChange={(e) =>
                      handleJsonbChange("warranty", "years", e.target.value)
                    }

                    placeholder="e.g., 1 year"
                  />
                </div>
                <div>
                  <label >
                    Warranty Type
                  </label>
                  <input
                    type="text"
                    value={formData.laptop.warranty.type || ""}
                    onChange={(e) =>
                      handleJsonbChange("warranty", "type", e.target.value)
                    }

                    placeholder="e.g., Onsite, Carry-in"
                  />
                </div>
                <div>
                  <label >
                    Onsite Service
                  </label>
                  <select
                    value={formData.laptop.warranty.onsite_service || ""}
                    onChange={(e) =>
                      handleJsonbChange(
                        "warranty",
                        "onsite_service",
                        e.target.value,
                      )
                    }

                  >
                    <option value="">Select</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label >
                    International Warranty
                  </label>
                  <select
                    value={
                      formData.laptop.warranty.international_warranty || ""
                    }
                    onChange={(e) =>
                      handleJsonbChange(
                        "warranty",
                        "international_warranty",
                        e.target.value,
                      )
                    }

                  >
                    <option value="">Select</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
                <div>
                  <label >
                    Extendable
                  </label>
                  <select
                    value={formData.laptop.warranty.extendable || ""}
                    onChange={(e) =>
                      handleJsonbChange(
                        "warranty",
                        "extendable",
                        e.target.value,
                      )
                    }

                  >
                    <option value="">Select</option>
                    <option value="Yes">Yes</option>
                    <option value="No">No</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>

        <ProductNewsAssignments
          productLabel="laptop"
          selectedArticleIds={linkedArticleIds}
          onSelectedArticleIdsChange={setLinkedArticleIds}
        />

        {/* Publish Toggle */}
        <div >
          <div >
            <div >
              <div >
                <div

                >
                  <FaStar

                  />
                </div>
                <div>
                  <div >
                    Publish Status
                  </div>
                  <div >
                    {publishEnabled
                      ? "Laptop will be published immediately"
                      : "Save as draft"}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setPublishEnabled(!publishEnabled)}

              >
                {publishEnabled ? "Published" : "Draft"}
              </button>
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div >
          <button
            onClick={handleSubmit}
            disabled={isLoading}

          >
            {isLoading ? (
              <>
                <FaSpinner  />
                <span>Creating...</span>
              </>
            ) : (
              <>
                <FaSave />
                <span>Create Laptop</span>
              </>
            )}
          </button>

          <button
            onClick={() => window.history.back()}

          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateLaptop;




