import { buildUrl, getAuthToken } from "../api";

const presets = {
  smartphones: "sphere_smartphones",
  laptops: "sphere_laptop",
  appliances: "sphere_appliance",
  brands: "sphere_brands",
  networking: "sphere_networking",
  banners: "sphere_banners",
};

async function uploadToCloudinary(file, type, options = {}) {
  const token = getAuthToken();
  const formData = new FormData();
  formData.append("file", file);
  formData.append("type", type);

  const res = await fetch(
    buildUrl("/api/admin/cloudinary/upload"),
    {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    },
  );
  let data;
  try {
    data = await res.json();
  } catch {
    const text = await res.text().catch(() => "");
    throw new Error(`Cloudinary returned non-JSON response: ${text}`);
  }

  if (!res.ok) {
    const errMsg =
      (data && data.error && data.error.message) || JSON.stringify(data);
    console.error("Cloudinary upload failed:", res.status, errMsg);
    throw new Error(`Cloudinary upload failed: ${errMsg}`);
  }

  if (!data.secure_url) {
    throw new Error("Cloudinary response missing secure_url");
  }

  return data;
}

async function uploadSmartphoneImage(productId, file) {
  const token = getAuthToken();
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    buildUrl(
      `/api/admin/smartphones/${encodeURIComponent(productId)}/images`,
    ),
    {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    },
  );
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Smartphone image upload returned a non-JSON response");
  }
  if (!response.ok) {
    throw new Error(data?.message || "Smartphone image upload failed");
  }
  if (!data.secure_url || !data.public_id) {
    throw new Error("Smartphone image response is missing its Cloudinary ID or URL");
  }
  return data;
}

async function uploadTvImage(productId, file, imageType) {
  const token = getAuthToken();
  const formData = new FormData();
  formData.append("file", file);
  formData.append("image_type", imageType);

  const response = await fetch(
    buildUrl(
      `/api/admin/tvs/${encodeURIComponent(productId)}/images`,
    ),
    {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    },
  );
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("TV image upload returned a non-JSON response");
  }
  if (!response.ok) {
    throw new Error(data?.message || "TV image upload failed");
  }
  if (!data.secure_url || !data.public_id) {
    throw new Error("TV image response is missing its Cloudinary ID or URL");
  }
  return data;
}

async function getImageSizes(productType, productId) {
  const token = getAuthToken();
  const response = await fetch(
    buildUrl(
      `/api/admin/${productType}/${encodeURIComponent(productId)}/images`,
    ),
    { headers: token ? { Authorization: `Bearer ${token}` } : {} },
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || "Could not load image sizes");
  }
  return Array.isArray(data.images) ? data.images : [];
}

const getSmartphoneImageSizes = (productId) =>
  getImageSizes("smartphones", productId);

const getTvImageSizes = (productId) => getImageSizes("tvs", productId);

async function deleteTvImage(productId, imageUrl) {
  return deleteProductImage("tvs", productId, imageUrl);
}

async function deleteSmartphoneImage(productId, imageUrl) {
  return deleteProductImage("smartphones", productId, imageUrl);
}

async function deleteProductImage(productType, productId, imageUrl) {
  const token = getAuthToken();
  const response = await fetch(
    buildUrl(
      `/api/admin/${productType}/${encodeURIComponent(productId)}/images`,
    ),
    {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ image_url: imageUrl }),
    },
  );
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Image deletion returned a non-JSON response");
  }
  if (!response.ok) {
    throw new Error(data?.message || "Image deletion failed");
  }
  if (!data.cloudinary_deleted) {
    throw new Error(
      data.cloudinary_message ||
        "Image was removed from the database but Cloudinary did not confirm deletion.",
    );
  }
  return data;
}

export {
  presets,
  uploadSmartphoneImage,
  uploadTvImage,
  getSmartphoneImageSizes,
  getTvImageSizes,
  deleteSmartphoneImage,
  deleteTvImage,
  uploadToCloudinary,
};
