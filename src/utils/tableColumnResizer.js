/**
 * Global column resizer for all HTML tables in HERMES.
 * Automatically attaches a subtle draggable resize handle to every
 * `thead th:not(:last-child)` across the application (including dynamically
 * mounted tables inside tabs, drawers, and modals).
 */

const HANDLE_CLASS = "hermes-col-resize-handle";

const enhanceTable = (table) => {
  if (!table || table.dataset?.colResizeCustom === "true") return;
  const headerRows = table.querySelectorAll(":scope > thead > tr");
  headerRows.forEach((tr) => {
    const ths = Array.from(tr.children).filter(
      (el) => el.tagName && el.tagName.toLowerCase() === "th",
    );
    ths.forEach((th, idx) => {
      if (idx === ths.length - 1) return; // no handle on last column
      if (th.querySelector(`:scope > .${HANDLE_CLASS}`)) return;

      const handle = document.createElement("span");
      handle.className = HANDLE_CLASS;
      handle.title = "Spaltenbreite ziehen / Drag to resize column";

      handle.addEventListener("mousedown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        handle.dataset.dragging = "1";

        const startX = e.clientX;
        const startWidth = th.getBoundingClientRect().width;
        const minWidth = 48;

        // Lock current column widths once before resizing (read all widths first, then write)
        if (table.style.tableLayout !== "fixed") {
          const measured = ths.map((cell) => ({
            cell,
            width: cell.style.width
              ? 0
              : Math.round(cell.getBoundingClientRect().width),
          }));
          measured.forEach(({ cell, width }) => {
            if (width > 0) cell.style.width = `${width}px`;
          });
          table.style.tableLayout = "fixed";
        }

        const onMouseMove = (moveEvent) => {
          const nextWidth = Math.max(
            minWidth,
            Math.round(startWidth + (moveEvent.clientX - startX)),
          );
          th.style.width = `${nextWidth}px`;
          th.style.minWidth = `${nextWidth}px`;
        };

        const onMouseUp = () => {
          delete handle.dataset.dragging;
          window.removeEventListener("mousemove", onMouseMove);
          window.removeEventListener("mouseup", onMouseUp);
        };

        window.addEventListener("mousemove", onMouseMove);
        window.addEventListener("mouseup", onMouseUp);
      });

      th.appendChild(handle);
    });
  });
};

const scanTables = (root = document) => {
  if (!root || typeof root.querySelectorAll !== "function") return;
  root.querySelectorAll("table").forEach(enhanceTable);
};

const nodeMayContainTableHeader = (node) => {
  if (!node || node.nodeType !== 1) return false;
  if (node.classList?.contains(HANDLE_CLASS)) return false;
  const tag = node.tagName ? node.tagName.toLowerCase() : "";
  if (tag === "table" || tag === "thead" || tag === "tr" || tag === "th") {
    return true;
  }
  return (
    typeof node.querySelector === "function" &&
    node.querySelector("table") !== null
  );
};

export function installTableColumnResizer() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__hermesTableResizerInstalled) return;
  window.__hermesTableResizerInstalled = true;

  let scanScheduled = false;
  const scheduleScan = () => {
    if (scanScheduled) return;
    scanScheduled = true;
    window.requestAnimationFrame(() => {
      scanScheduled = false;
      scanTables(document);
    });
  };

  scheduleScan();

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (!m.addedNodes || m.addedNodes.length === 0) continue;
      for (const node of m.addedNodes) {
        if (nodeMayContainTableHeader(node)) {
          scheduleScan();
          return;
        }
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
}
