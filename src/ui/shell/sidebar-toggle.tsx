"use client";

import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

const KEY = "xorn:sidebar";

/** Collapses the sidebar to an icon rail; the choice is remembered. */
export function SidebarToggle() {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setCollapsed(document.documentElement.dataset.sidebar === "collapsed"),
    );
    return () => cancelAnimationFrame(frame);
  }, []);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    if (next) document.documentElement.dataset.sidebar = "collapsed";
    else delete document.documentElement.dataset.sidebar;
    try {
      localStorage.setItem(KEY, next ? "collapsed" : "open");
    } catch {
      /* storage unavailable: the choice lasts for this page only */
    }
  }

  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <button
      type="button"
      className="px-sidebar-toggle"
      aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      aria-expanded={!collapsed}
      aria-controls="workspace-sidebar-navigation"
      title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      onClick={toggle}
    >
      <Icon size={18} aria-hidden="true" />
      <span className="px-sidebar-toggle-text">
        {collapsed ? "Show" : "Hide"}
      </span>
    </button>
  );
}
