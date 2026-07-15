"use client";

import { ReactNode, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MinusCircle,
  X,
} from "lucide-react";
import type { VerificationStatus } from "@/lib/types";

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  width?: "small" | "medium" | "large";
}

export function Modal({
  open,
  title,
  description,
  children,
  onClose,
  width = "medium",
}: ModalProps): React.ReactElement | null {
  const modalRef = useRef<HTMLElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const workspace = document.querySelector<HTMLElement>(".workspace-shell");
    workspace?.setAttribute("inert", "");

    function handleKey(event: KeyboardEvent): void {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !modalRef.current) return;
      const focusable = Array.from(
        modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]',
        ),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    document.body.classList.add("modal-open");
    window.setTimeout(() => {
      const preferred = modalRef.current?.querySelector<HTMLElement>("[autofocus]");
      const first = modalRef.current?.querySelector<HTMLElement>(
        'input:not([disabled]), button:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]',
      );
      (preferred || first)?.focus();
    }, 0);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.classList.remove("modal-open");
      workspace?.removeAttribute("inert");
      previouslyFocused?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        ref={modalRef}
        className={`modal modal-${width}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <button className="icon-button" type="button" onClick={onClose} title="Close">
            <X size={18} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>,
    document.body,
  );
}

export function VerificationBadge({ status }: { status: VerificationStatus }): React.ReactElement {
  if (status === "verified") {
    return <span className="badge badge-success"><CheckCircle2 size={12} /> Verified</span>;
  }
  if (status === "rejected") {
    return <span className="badge badge-danger"><MinusCircle size={12} /> Rejected</span>;
  }
  return <span className="badge badge-warning"><Clock3 size={12} /> Pending</span>;
}

export function FeedStatusBadge({ enabled }: { enabled: boolean }): React.ReactElement {
  return enabled ? (
    <span className="badge badge-success"><span className="badge-dot" /> Published</span>
  ) : (
    <span className="badge badge-neutral"><span className="badge-dot" /> Archived</span>
  );
}

export function EmptyState({
  icon,
  title,
  detail,
  action,
}: {
  icon: ReactNode;
  title: string;
  detail: string;
  action?: ReactNode;
}): React.ReactElement {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{detail}</p>
      {action}
    </div>
  );
}

export function InlineNotice({
  tone = "warning",
  children,
}: {
  tone?: "warning" | "info" | "danger";
  children: ReactNode;
}): React.ReactElement {
  return (
    <div className={`inline-notice notice-${tone}`}>
      <AlertTriangle size={16} />
      <div>{children}</div>
    </div>
  );
}
