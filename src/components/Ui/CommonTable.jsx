import React, { Children, Fragment, cloneElement, isValidElement } from "react";
import "./CommonTable.css";

const LAYOUT_CLASS_PATTERNS = [
  /^(?:min-|max-)?w-/,
  /^(?:min-|max-)?h-/,
  /^(?:block|inline|inline-block|flex|inline-flex|grid|inline-grid|contents|hidden)$/,
  /^(?:sm|md|lg|xl|2xl):(?:block|inline|inline-block|flex|inline-flex|grid|inline-grid|hidden)$/,
  /^(?:items|justify|self|place|content)-/,
  /^gap(?:-[xy])?-/,
  /^(?:flex|grow|shrink|basis|order|grid-cols|grid-rows|col|row)-/,
  /^(?:overflow|object|whitespace|align)-/,
  /^line-clamp-/,
  /^(?:relative|absolute|sticky)$/,
  /^(?:top|left|right|bottom)-/,
  /^z-/,
  /^cursor-/,
  /^pointer-events-/,
  /^sr-only$/,
];

const LAYOUT_STYLE_KEYS = new Set([
  "width",
  "height",
  "minWidth",
  "maxWidth",
  "minHeight",
  "maxHeight",
  "position",
  "top",
  "left",
  "right",
  "bottom",
  "zIndex",
  "whiteSpace",
  "overflow",
  "objectFit",
  "objectPosition",
  "display",
  "flex",
  "flexGrow",
  "flexShrink",
  "gap",
  "gridTemplateColumns",
  "gridTemplateRows",
]);

const filterLayoutClasses = (className) =>
  typeof className === "string"
    ? className
        .split(/\s+/)
        .filter((token) =>
          LAYOUT_CLASS_PATTERNS.some((pattern) => pattern.test(token)) ||
          /^hooks-table-[a-z0-9-]+$/i.test(token),
        )
        .join(" ")
    : "";

const filterLayoutStyles = (style) => {
  if (!style || typeof style !== "object") return undefined;

  return Object.fromEntries(
    Object.entries(style).filter(([key]) => LAYOUT_STYLE_KEYS.has(key)),
  );
};

const normalizeTableNode = (node) => {
  if (!isValidElement(node)) return node;

  const normalizedChildren = normalizeTableChildren(node.props.children);
  const nextProps = {};
  if (Object.prototype.hasOwnProperty.call(node.props, "className")) {
    nextProps.className = filterLayoutClasses(node.props.className);
  }
  if (Object.prototype.hasOwnProperty.call(node.props, "style")) {
    nextProps.style = filterLayoutStyles(node.props.style);
  }

  return cloneElement(node, nextProps, normalizedChildren);
};

const normalizeTableChildren = (children) =>
  Children.map(children, normalizeTableNode);

const CommonTable = ({ className = "", children, style, ...props }) => (
  <table
    {...props}
    className={`hooks-common-table ${filterLayoutClasses(className)}`.trim()}
    style={filterLayoutStyles(style)}
  >
    {normalizeTableChildren(children)}
  </table>
);

export default CommonTable;
