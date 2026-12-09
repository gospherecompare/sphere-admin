import React, { useState, useRef, useEffect } from "react";
import { FaEllipsisV, FaToggleOn, FaToggleOff } from "react-icons/fa";
import Cookies from "js-cookie";
import { buildUrl } from "../api";
import { useToast } from "./Ui/ToastProvider";

export default function PublishAction({
  id,
  published: initialPublished,
  onChange,
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [published, setPublished] = useState(!!initialPublished);
  const ref = useRef(null);

  useEffect(() => {
    setPublished(!!initialPublished);
  }, [initialPublished]);

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    window.addEventListener("click", handleClick);
    return () => window.removeEventListener("click", handleClick);
  }, []);

  async function togglePublish() {
    setLoading(true);
    try {
      const token = Cookies.get("authToken");
      // decode token payload to extract user id (published_by)
      const parseJwt = (t) => {
        try {
          const base64Url = t.split(".")[1];
          const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
          const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
          const jsonPayload = decodeURIComponent(
            atob(padded)
              .split("")
              .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
              .join(""),
          );
          return JSON.parse(jsonPayload);
        } catch (e) {
          return null;
        }
      };

      const payload = token ? parseJwt(token) : null;
      const userId =
        payload?.id ||
        payload?._id ||
        payload?.userId ||
        payload?.user_id ||
        null;

      const body = {
        id,
        is_published: !published,
        published_by: userId,
      };

      const res = await fetch(buildUrl(`/api/products/${id}/publish`), {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || `Server ${res.status}`);
      }

      const data = await res.json().catch(() => null);
      // backend may return the updated product or a success flag
      const newPublished =
        (data &&
          (data.data?.is_published ??
            data.data?.published ??
            data.is_published ??
            data.published)) ??
        !published;
      setPublished(newPublished);
      if (onChange) onChange(newPublished);
      setOpen(false);
    } catch (err) {
      console.error("Publish toggle error:", err);
      toast.error(
        err?.message || "Failed to update publish status.",
        "Action failed",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div  ref={ref}>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}

        title="Actions"
      >
        <FaEllipsisV />
      </button>

      {open && (
        <div >
          <div >
            Actions
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (!loading) togglePublish();
            }}

          >
            {published ? (
              <FaToggleOn  />
            ) : (
              <FaToggleOff  />
            )}
            <div >
              <div >
                {published ? "Unpublish" : "Publish"}
              </div>
              <div >
                {published ? "Disable visibility" : "Make visible to users"}
              </div>
            </div>
            <div >{loading ? "..." : ""}</div>
          </button>
        </div>
      )}
    </div>
  );
}
