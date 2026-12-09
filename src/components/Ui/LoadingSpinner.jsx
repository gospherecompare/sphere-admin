import React from "react";

/**
 * Loading Spinner Component
 * Displays a spinning loader with optional message
 */
export const LoadingSpinner = ({ message = "Loading...", fullPage = true }) => {
  const containerClasses = fullPage
    ? "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/20 px-4 backdrop-blur-sm"
    : "flex items-center justify-center p-8";

  return (
    <div >
      <div >
        <div >
          <div  />
          <div  />
        </div>
        <p >{message}</p>
        <p >
          Please wait while we prepare the workspace.
        </p>
      </div>
    </div>
  );
};

/**
 * Skeleton Loader Component
 * Displays skeleton placeholders while content loads
 */
export const SkeletonLoader = ({ count = 3, height = "h-12" }) => {
  return (
    <div >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}

        />
      ))}
    </div>
  );
};

export default LoadingSpinner;

