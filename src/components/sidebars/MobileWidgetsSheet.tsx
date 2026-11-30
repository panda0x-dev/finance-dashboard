"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LayoutGrid, X } from "lucide-react";
import { useTerminal } from "@/context/TerminalContext";
import { LeftSidebarContent } from "@/components/sidebars/LeftSidebar";
import { RightSidebarContent } from "@/components/sidebars/RightSidebar";

export function MobileWidgetsSheet() {
  const { t } = useTerminal();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 800) setOpen(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.widgetsButton}
        className="zen-btn-subtle fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold shadow-lg backdrop-blur-md transition-transform active:scale-95 min-[800px]:hidden"
      >
        <LayoutGrid className="h-3.5 w-3.5 text-[var(--accent-indigo)]" />
        <span>{t.widgetsButton}</span>
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
            className="fixed inset-0 z-[100] flex flex-col justify-end bg-black/50 backdrop-blur-xs min-[800px]:hidden"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t.widgetsButton}
              style={{
                background: "var(--bg-modal)",
                borderColor: "var(--border-rail)",
              }}
              className="animate-sheet-up flex max-h-[86dvh] flex-col overflow-hidden rounded-t-2xl border-t shadow-2xl"
            >
              <div
                style={{ borderColor: "var(--border-subtle)" }}
                className="shrink-0 border-b px-4 pb-2.5 pt-2"
              >
                <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--text-muted)]/40" />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="h-4 w-4 text-[var(--accent-indigo)]" />
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {t.widgetsButton}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-btn-hover)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-3">
                <LeftSidebarContent />
                <RightSidebarContent />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
