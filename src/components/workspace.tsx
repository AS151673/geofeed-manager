"use client";

import {
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clipboard,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Files,
  Globe2,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MapPin,
  Menu,
  Network,
  Pencil,
  Plus,
  RadioTower,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import type { MutationRunner } from "@/components/atlasfeed-app";
import {
  AddResourceDialog,
  ConfirmDialog,
  CreateFeedDialog,
  QuotaDialog,
  RecordDialog,
} from "@/components/dialogs";
import {
  EmptyState,
  FeedStatusBadge,
  InlineNotice,
  VerificationBadge,
} from "@/components/ui";
import type {
  AdminUserView,
  AppSnapshot,
  FeedView,
  GeoRecord,
  NetworkResource,
} from "@/lib/types";

type Page =
  | "overview"
  | "feeds"
  | "feed-detail"
  | "resources"
  | "resource-detail"
  | "geoinfo"
  | "admin";
type FeedTab = "records" | "publication" | "csv";

interface WorkspaceProps {
  snapshot: AppSnapshot;
  onMutate: MutationRunner;
  onRefresh: () => Promise<void>;
  onLogout: () => Promise<void>;
}

interface ConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  endpoint: string;
  successMessage: string;
  returnTo?: Page;
}

function initials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function feedAccess(feed: FeedView): string {
  if (feed.domainVerified && !feed.allowPlatformUrl) return "Custom only";
  if (feed.domainVerified) return "Custom + system";
  return "System URL";
}

function feedUrl(feed: FeedView, baseUrl: string): string {
  if (feed.domainVerified && feed.domain) return `https://${feed.domain}/geofeed.csv`;
  return `${baseUrl}/${feed.publicId}/geofeed.csv`;
}

function CopyButton({ value, label = "Copy" }: { value: string; label?: string }): React.ReactElement {
  const [copied, setCopied] = useState(false);
  async function copy(): Promise<void> {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }
  return (
    <button className="icon-button" type="button" onClick={copy} title={label}>
      {copied ? <Check size={16} /> : <Copy size={16} />}
    </button>
  );
}

function PageHeading({
  eyebrow,
  title,
  detail,
  actions,
}: {
  eyebrow?: string;
  title: string;
  detail?: string;
  actions?: ReactNode;
}): React.ReactElement {
  return (
    <div className="page-heading">
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1>{title}</h1>
        {detail ? <p>{detail}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

export function Workspace({
  snapshot,
  onMutate,
  onRefresh,
  onLogout,
}: WorkspaceProps): React.ReactElement {
  const [page, setPage] = useState<Page>("overview");
  const [selectedFeedId, setSelectedFeedId] = useState<string | null>(null);
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(null);
  const [createFeedOpen, setCreateFeedOpen] = useState(false);
  const [addResourceOpen, setAddResourceOpen] = useState(false);
  const [recordDialogOpen, setRecordDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<GeoRecord | null>(null);
  const [quotaUser, setQuotaUser] = useState<AdminUserView | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  const selectedFeed = snapshot.feeds.find((feed) => feed.id === selectedFeedId) ?? null;
  const selectedResource =
    snapshot.resources.find((resource) => resource.id === selectedResourceId) ?? null;
  const activeFeeds = snapshot.feeds.filter((feed) => feed.enabled);
  const atFeedLimit = activeFeeds.length >= snapshot.user.feedLimit;

  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  function openMobileNav(): void {
    setMobileNavOpen(true);
    window.setTimeout(() => sidebarRef.current?.querySelector<HTMLButtonElement>("button")?.focus(), 0);
  }

  function closeMobileNav(): void {
    setMobileNavOpen(false);
    menuButtonRef.current?.focus();
  }

  function navigate(nextPage: Page): void {
    setPage(nextPage);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openFeed(feed: FeedView): void {
    setSelectedFeedId(feed.id);
    navigate("feed-detail");
  }

  function openResource(resource: NetworkResource): void {
    setSelectedResourceId(resource.id);
    navigate("resource-detail");
  }

  async function refresh(): Promise<void> {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  }

  async function confirmAction(): Promise<boolean> {
    if (!confirm) return false;
    const success = await onMutate(
      confirm.endpoint,
      { method: "DELETE" },
      confirm.successMessage,
    );
    if (success && confirm.returnTo) navigate(confirm.returnTo);
    return success;
  }

  const section = page === "feed-detail" ? "feeds" : page === "resource-detail" ? "resources" : page;

  return (
    <div className="workspace-shell">
      {mobileNavOpen ? (
        <button className="mobile-scrim" aria-label="Close menu" onClick={closeMobileNav} />
      ) : null}
      <aside
        ref={sidebarRef}
        className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}
        aria-hidden={isMobile && !mobileNavOpen}
        inert={isMobile && !mobileNavOpen}
      >
        <div className="sidebar-brand">
          <div className="brand-mark"><span>AF</span></div>
          <div><strong>AtlasFeed</strong><small>Control plane</small></div>
          <button className="icon-button sidebar-close" onClick={closeMobileNav} title="Close menu">
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <p>Workspace</p>
          <button className={section === "overview" ? "active" : ""} onClick={() => navigate("overview")}>
            <LayoutDashboard size={18} /> Overview
          </button>
          <button data-nav="feeds" className={section === "feeds" ? "active" : ""} onClick={() => navigate("feeds")}>
            <Files size={18} /> Geofeeds
            <span className="nav-count">{activeFeeds.length}</span>
          </button>
          <button className={section === "resources" ? "active" : ""} onClick={() => navigate("resources")}>
            <Network size={18} /> Network resources
            {snapshot.resources.some((resource) => resource.verification === "pending") ? (
              <span className="nav-alert" title="Pending verification" />
            ) : null}
          </button>
          <button className={section === "geoinfo" ? "active" : ""} onClick={() => navigate("geoinfo")}>
            <MapPin size={18} /> Geo information
            <span className="nav-count">{snapshot.records.length}</span>
          </button>
          {snapshot.user.role === "admin" ? (
            <>
              <p className="nav-section">Administration</p>
              <button className={section === "admin" ? "active" : ""} onClick={() => navigate("admin")}>
                <Users size={18} /> Users & verification
                {snapshot.pendingResources.length > 0 ? (
                  <span className="nav-count nav-count-alert">{snapshot.pendingResources.length}</span>
                ) : null}
              </button>
            </>
          ) : null}
        </nav>

        <div className="sidebar-health">
          <div><span className="health-dot" /><strong>Publication service</strong></div>
          <small>All systems operational</small>
        </div>

        <div className="sidebar-account">
          <div className="avatar">{initials(snapshot.user.name)}</div>
          <div><strong>{snapshot.user.name}</strong><small>{snapshot.user.role === "admin" ? "Administrator" : "Member"}</small></div>
          <button className="icon-button" type="button" onClick={() => void onLogout()} title="Sign out">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="mobile-topbar">
          <button ref={menuButtonRef} className="icon-button" onClick={openMobileNav} title="Open menu"><Menu size={19} /></button>
          <div className="mobile-wordmark"><div className="brand-mark"><span>AF</span></div> AtlasFeed</div>
          <div className="avatar avatar-small">{initials(snapshot.user.name)}</div>
        </header>

        <main className="workspace-content">
          {page === "overview" ? (
            <Overview
              snapshot={snapshot}
              onCreateFeed={() => setCreateFeedOpen(true)}
              onViewFeeds={() => navigate("feeds")}
              onOpenFeed={openFeed}
              onOpenResource={openResource}
              atFeedLimit={atFeedLimit}
            />
          ) : null}
          {page === "feeds" ? (
            <FeedsView
              snapshot={snapshot}
              onCreateFeed={() => setCreateFeedOpen(true)}
              onOpenFeed={openFeed}
              atFeedLimit={atFeedLimit}
            />
          ) : null}
          {page === "feed-detail" && selectedFeed ? (
            <FeedDetail
              key={selectedFeed.id}
              feed={selectedFeed}
              snapshot={snapshot}
              onBack={() => navigate("feeds")}
              onMutate={onMutate}
              onArchive={() =>
                setConfirm({
                  title: "Archive geofeed?",
                  description: "Both public URLs will stop resolving. Location records stay in your account.",
                  confirmLabel: "Archive geofeed",
                  endpoint: `/api/feeds/${selectedFeed.id}`,
                  successMessage: "Geofeed archived.",
                  returnTo: "feeds",
                })
              }
              onRestore={() =>
                void onMutate(
                  `/api/feeds/${selectedFeed.id}`,
                  { method: "PATCH", body: JSON.stringify({ enabled: true }) },
                  "Geofeed restored.",
                )
              }
            />
          ) : null}
          {page === "resources" ? (
            <ResourcesView
              snapshot={snapshot}
              onAddResource={() => setAddResourceOpen(true)}
              onOpenResource={openResource}
            />
          ) : null}
          {page === "geoinfo" ? (
            <GeoinfoView
              snapshot={snapshot}
              onMutate={onMutate}
              onAdd={() => {
                setSelectedResourceId(null);
                setEditingRecord(null);
                setRecordDialogOpen(true);
              }}
              onEdit={(record) => {
                setSelectedResourceId(record.resourceId);
                setEditingRecord(record);
                setRecordDialogOpen(true);
              }}
              onDelete={(record) =>
                setConfirm({
                  title: "Delete geo information?",
                  description: `${record.prefix} will be removed from every geofeed link.`,
                  confirmLabel: "Delete geo information",
                  endpoint: `/api/records/${record.id}`,
                  successMessage: "Geo information deleted.",
                })
              }
            />
          ) : null}
          {page === "resource-detail" && selectedResource ? (
            <ResourceDetail
              resource={selectedResource}
              snapshot={snapshot}
              onBack={() => navigate("resources")}
              onAddRecord={() => { setEditingRecord(null); setRecordDialogOpen(true); }}
              onEditRecord={(record) => { setEditingRecord(record); setRecordDialogOpen(true); }}
              onDeleteRecord={(record) =>
                setConfirm({
                  title: "Delete geo information?",
                  description: `${record.prefix} will be removed from every assigned geofeed.`,
                  confirmLabel: "Delete geo information",
                  endpoint: `/api/records/${record.id}`,
                  successMessage: "Geo information deleted.",
                })
              }
              onDeleteResource={() =>
                setConfirm({
                  title: "Delete network resource?",
                  description: "The resource and all location records beneath it will be permanently deleted.",
                  confirmLabel: "Delete resource",
                  endpoint: `/api/resources/${selectedResource.id}`,
                  successMessage: "Network resource deleted.",
                  returnTo: "resources",
                })
              }
            />
          ) : null}
          {page === "admin" && snapshot.user.role === "admin" ? (
            <AdminView snapshot={snapshot} onMutate={onMutate} onEditQuota={setQuotaUser} />
          ) : null}
        </main>
      </div>

      <button className="refresh-fab" onClick={() => void refresh()} title="Refresh data" disabled={refreshing}>
        <RefreshCw size={17} className={refreshing ? "spin" : ""} />
      </button>

      <CreateFeedDialog open={createFeedOpen} onClose={() => setCreateFeedOpen(false)} onMutate={onMutate} />
      <AddResourceDialog open={addResourceOpen} onClose={() => setAddResourceOpen(false)} onMutate={onMutate} />
      <RecordDialog
        key={`${editingRecord?.id || "new"}-${selectedResource?.id || "global"}`}
        open={recordDialogOpen}
        onClose={() => { setRecordDialogOpen(false); setEditingRecord(null); }}
        onMutate={onMutate}
        snapshot={snapshot}
        resource={selectedResource}
        record={editingRecord}
      />
      {quotaUser ? (
        <QuotaDialog
          key={`${quotaUser.id}-${quotaUser.feedLimit}`}
          open
          onClose={() => setQuotaUser(null)}
          onMutate={onMutate}
          userId={quotaUser.id}
          userName={quotaUser.name}
          currentLimit={quotaUser.feedLimit}
          activeFeeds={quotaUser.feedCount}
        />
      ) : null}
      {confirm ? (
        <ConfirmDialog
          open
          onClose={() => setConfirm(null)}
          onMutate={async () => {
            const success = await confirmAction();
            if (success) setConfirm(null);
            return success;
          }}
          title={confirm.title}
          description={confirm.description}
          confirmLabel={confirm.confirmLabel}
          endpoint={confirm.endpoint}
          successMessage={confirm.successMessage}
        />
      ) : null}
    </div>
  );
}

function Overview({
  snapshot,
  onCreateFeed,
  onViewFeeds,
  onOpenFeed,
  onOpenResource,
  atFeedLimit,
}: {
  snapshot: AppSnapshot;
  onCreateFeed: () => void;
  onViewFeeds: () => void;
  onOpenFeed: (feed: FeedView) => void;
  onOpenResource: (resource: NetworkResource) => void;
  atFeedLimit: boolean;
}): React.ReactElement {
  const activeFeeds = snapshot.feeds.filter((feed) => feed.enabled);
  const verifiedResources = snapshot.resources.filter((resource) => resource.verification === "verified");
  const pendingResources = snapshot.resources.filter((resource) => resource.verification === "pending");
  const activeRecords = snapshot.records.filter((record) => record.active);

  return (
    <>
      <PageHeading
        eyebrow="Overview"
        title={`Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, ${snapshot.user.name.split(" ")[0]}`}
        detail="Your network publication status at a glance."
        actions={
          <button className="button button-primary" onClick={onCreateFeed} disabled={atFeedLimit} title={atFeedLimit ? "Geofeed allowance reached" : undefined}>
            <Plus size={17} /> Create geofeed
          </button>
        }
      />

      <section className="metric-strip" aria-label="Workspace metrics">
        <div><span>Active geofeeds</span><strong>{activeFeeds.length}<small> / {snapshot.user.feedLimit}</small></strong><p>{atFeedLimit ? "Allowance reached" : `${snapshot.user.feedLimit - activeFeeds.length} available`}</p></div>
        <div><span>Authorized prefixes</span><strong>{verifiedResources.length}</strong><p>{snapshot.resources.length} total resources</p></div>
        <div><span>Published records</span><strong>{activeRecords.length}</strong><p>Across {activeFeeds.length} geofeeds</p></div>
        <div><span>Verification issues</span><strong className={pendingResources.length ? "metric-warning" : ""}>{pendingResources.length}</strong><p>{pendingResources.length ? "Needs attention" : "No open issues"}</p></div>
      </section>

      <section className="content-section">
        <div className="section-heading"><div><h2>Your geofeeds</h2><p>Live publication targets and current access modes.</p></div><button className="text-button" onClick={onViewFeeds}>View all <ChevronRight size={15} /></button></div>
        {activeFeeds.length ? (
          <div className="table-shell">
            <table className="data-table feed-table">
              <thead><tr><th>Geofeed</th><th>Public URL</th><th>Records</th><th>Access</th><th>Status</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {activeFeeds.map((feed) => (
                  <tr key={feed.id} onClick={() => onOpenFeed(feed)}>
                    <td><div className="primary-cell"><span className="row-icon"><RadioTower size={16} /></span><span><strong>{feed.name}</strong><small>ID {feed.publicId}</small></span></div></td>
                    <td><span className="url-cell">{feedUrl(feed, snapshot.publicBaseUrl).replace(/^https?:\/\//, "")}</span></td>
                    <td>{feed.recordCount}</td>
                    <td><span className="access-label">{feed.domainVerified ? <Globe2 size={13} /> : <LockKeyhole size={13} />}{feedAccess(feed)}</span></td>
                    <td><FeedStatusBadge enabled={feed.enabled} /></td>
                    <td><button className="icon-button" onClick={(event) => { event.stopPropagation(); onOpenFeed(feed); }} title="Manage geofeed"><ChevronRight size={17} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={<Files size={22} />} title="No active geofeeds" detail="Create a geofeed to publish selected location records." action={<button className="button button-primary" onClick={onCreateFeed}><Plus size={16} /> Create geofeed</button>} />
        )}
      </section>

      <section className="content-section attention-section">
        <div className="section-heading"><div><h2>Needs attention</h2><p>Items that can affect publication coverage.</p></div></div>
        {pendingResources.length ? (
          <div className="attention-list">
            {pendingResources.map((resource) => (
              <button key={resource.id} onClick={() => onOpenResource(resource)}>
                <span className="attention-icon"><ShieldCheck size={18} /></span>
                <span><strong>{resource.prefix} is awaiting verification</strong><small>{resource.label} · submitted to {resource.rir}</small></span>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        ) : (
          <div className="all-clear"><CheckCircle2 size={18} /><span><strong>No open issues</strong><small>All active resources are ready for publication.</small></span></div>
        )}
      </section>
    </>
  );
}

function FeedsView({ snapshot, onCreateFeed, onOpenFeed, atFeedLimit }: { snapshot: AppSnapshot; onCreateFeed: () => void; onOpenFeed: (feed: FeedView) => void; atFeedLimit: boolean }): React.ReactElement {
  const [query, setQuery] = useState("");
  const filtered = snapshot.feeds.filter((feed) => feed.name.toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <PageHeading eyebrow="Publication" title="Geofeeds" detail={`${snapshot.feeds.filter((feed) => feed.enabled).length} of ${snapshot.user.feedLimit} active geofeeds used.`} actions={<button className="button button-primary" onClick={onCreateFeed} disabled={atFeedLimit} title={atFeedLimit ? "Geofeed allowance reached" : undefined}><Plus size={17} /> Create geofeed</button>} />
      {atFeedLimit ? <InlineNotice tone="info"><strong>Geofeed allowance reached.</strong> Archive an active feed or ask an administrator to increase the limit.</InlineNotice> : null}
      <section className="content-section section-no-top">
        <div className="table-toolbar"><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search geofeeds" aria-label="Search geofeeds" /></div><span>{filtered.length} result{filtered.length === 1 ? "" : "s"}</span></div>
        <div className="table-shell">
          <table className="data-table feed-table">
            <thead><tr><th>Geofeed</th><th>Active URL</th><th>Records</th><th>Access mode</th><th>Updated</th><th>Status</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {filtered.map((feed) => (
                <tr key={feed.id} onClick={() => onOpenFeed(feed)} className={!feed.enabled ? "row-muted" : ""}>
                  <td><div className="primary-cell"><span className="row-icon"><FileText size={16} /></span><span><strong>{feed.name}</strong><small>{feed.description || `Public ID ${feed.publicId}`}</small></span></div></td>
                  <td><span className="url-cell">{feedUrl(feed, snapshot.publicBaseUrl).replace(/^https?:\/\//, "")}</span></td>
                  <td>{feed.recordCount}</td><td><span className="access-label">{feed.domainVerified ? <Globe2 size={13} /> : <LockKeyhole size={13} />}{feedAccess(feed)}</span></td><td>{formatDate(feed.updatedAt)}</td><td><FeedStatusBadge enabled={feed.enabled} /></td>
                  <td><button className="icon-button" onClick={(event) => { event.stopPropagation(); onOpenFeed(feed); }} title="Manage geofeed"><ChevronRight size={17} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function FeedDetail({ feed, snapshot, onBack, onMutate, onArchive, onRestore }: { feed: FeedView; snapshot: AppSnapshot; onBack: () => void; onMutate: MutationRunner; onArchive: () => void; onRestore: () => void }): React.ReactElement {
  const [tab, setTab] = useState<FeedTab>("records");
  const [domain, setDomain] = useState(feed.domain || "");
  const [busy, setBusy] = useState(false);
  const relevantRecords = snapshot.records.filter((record) => record.active);
  const systemUrl = `${snapshot.publicBaseUrl}/${feed.publicId}/geofeed.csv`;
  const customUrl = feed.domain ? `https://${feed.domain}/geofeed.csv` : "";

  async function saveDomain(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true);
    await onMutate(`/api/feeds/${feed.id}`, { method: "PATCH", body: JSON.stringify({ domain }) }, domain ? "Custom domain saved." : "Custom domain removed.");
    setBusy(false);
  }

  async function toggleRecord(record: GeoRecord): Promise<void> {
    const feedIds = record.feedIds.includes(feed.id) ? record.feedIds.filter((id) => id !== feed.id) : [...record.feedIds, feed.id];
    await onMutate(`/api/records/${record.id}`, { method: "PATCH", body: JSON.stringify({ feedIds }) }, "Feed membership updated.");
  }

  function downloadCsv(): void {
    const blob = new Blob([feed.csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "geofeed.csv"; anchor.click(); URL.revokeObjectURL(url);
  }

  return (
    <>
      <button className="back-button" onClick={onBack}><ArrowLeft size={16} /> All geofeeds</button>
      <PageHeading eyebrow={`Geofeed ID ${feed.publicId}`} title={feed.name} detail={feed.description || "Geofeed publication settings"} actions={<><FeedStatusBadge enabled={feed.enabled} /><a className="button button-secondary" href={feedUrl(feed, snapshot.publicBaseUrl)} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Open CSV</a></>} />
      <div className="resource-summary feed-summary"><div><span>Active endpoint</span><strong className="mono-text">{feedUrl(feed, snapshot.publicBaseUrl)}</strong></div><div><span>Published records</span><strong>{feed.recordCount}</strong></div><div><span>Access mode</span><strong>{feedAccess(feed)}</strong></div><CopyButton value={feedUrl(feed, snapshot.publicBaseUrl)} label="Copy active URL" /></div>
      <div className="tabs" role="tablist" aria-label="Geofeed management"><button role="tab" aria-selected={tab === "records"} className={tab === "records" ? "active" : ""} onClick={() => setTab("records")}><MapPin size={16} /> Geo information <span>{feed.recordCount}</span></button><button role="tab" aria-selected={tab === "publication"} className={tab === "publication" ? "active" : ""} onClick={() => setTab("publication")}><Globe2 size={16} /> Publication</button><button role="tab" aria-selected={tab === "csv"} className={tab === "csv" ? "active" : ""} onClick={() => setTab("csv")}><FileText size={16} /> CSV preview</button></div>

      {tab === "records" ? <section className="content-section tab-section" role="tabpanel"><div className="section-heading"><div><h2>Geo information</h2><p>Choose which reusable entries are displayed on this link.</p></div></div>{relevantRecords.length ? <div className="table-shell"><table className="data-table"><thead><tr><th>Display</th><th>Prefix</th><th>Location</th><th>Parent resource</th><th>Other links</th></tr></thead><tbody>{relevantRecords.map((record) => { const resource = snapshot.resources.find((item) => item.id === record.resourceId); return <tr key={record.id}><td><label className="switch compact-switch"><input aria-label={`Display ${record.prefix} on ${feed.name}`} type="checkbox" checked={record.feedIds.includes(feed.id)} onChange={() => void toggleRecord(record)} /><span /></label></td><td><strong className="mono-text">{record.prefix}</strong></td><td><div className="location-cell"><strong>{[record.city, record.regionCode, record.countryCode].filter(Boolean).join(", ")}</strong><small>{record.postalCode || "No postal code"}</small></div></td><td>{resource?.label || "Unknown"}</td><td>{Math.max(0, record.feedIds.length - (record.feedIds.includes(feed.id) ? 1 : 0))}</td></tr>; })}</tbody></table></div> : <EmptyState icon={<MapPin size={22} />} title="No geo information" detail="Add geo information beneath a verified network resource first." />}</section> : null}

      {tab === "publication" ? <section className="publication-grid tab-section" role="tabpanel"><div className="settings-section"><div className="settings-heading"><span className="settings-icon"><RadioTower size={18} /></span><div><h2>System URL</h2><p>AtlasFeed managed endpoint for this geofeed.</p></div></div><div className={`endpoint-row ${!feed.allowPlatformUrl ? "endpoint-disabled" : ""}`}><div><span>{feed.allowPlatformUrl ? "Available" : "Disabled"}</span><strong className="mono-text">{systemUrl}</strong></div><CopyButton value={systemUrl} /></div>{feed.domainVerified ? <label className="toggle-setting"><span><strong>Disable system URL</strong><small>Only the verified custom domain will remain public.</small></span><span className="switch"><input aria-label="Disable system URL" type="checkbox" checked={!feed.allowPlatformUrl} onChange={() => void onMutate(`/api/feeds/${feed.id}`, { method: "PATCH", body: JSON.stringify({ allowPlatformUrl: !feed.allowPlatformUrl }) }, feed.allowPlatformUrl ? "System URL disabled." : "System URL enabled.")} /><span /></span></label> : null}</div><div className="settings-section"><div className="settings-heading"><span className="settings-icon"><Globe2 size={18} /></span><div><h2>Custom domain</h2><p>Publish from your own hostname at /geofeed.csv.</p></div>{feed.domain ? <span className={`badge ${feed.domainVerified ? "badge-success" : "badge-warning"}`}>{feed.domainVerified ? "Verified" : "Verification required"}</span> : null}</div><form className="domain-form" onSubmit={saveDomain}><label className="field"><span>Domain</span><div className="joined-input"><span>https://</span><input value={domain} onChange={(event) => setDomain(event.target.value)} placeholder="geo.example.net" /><span>/geofeed.csv</span></div></label><button className="button button-secondary" disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : null} Save domain</button></form>{feed.domain && !feed.domainVerified ? <div className="dns-panel"><div><span>DNS record</span><strong>TXT</strong></div><div><span>Host</span><code>_geofeed.{feed.domain}</code><CopyButton value={`_geofeed.${feed.domain}`} /></div><div><span>Value</span><code>atlasfeed-verification={feed.domainVerificationToken}</code><CopyButton value={`atlasfeed-verification=${feed.domainVerificationToken}`} /></div><button className="button button-primary" onClick={() => void onMutate(`/api/feeds/${feed.id}/verify-domain`, { method: "POST" }, "Custom domain verified.")}><ShieldCheck size={16} /> Verify DNS</button></div> : null}{feed.domainVerified && customUrl ? <div className="verified-domain"><CheckCircle2 size={17} /><div><strong>{customUrl}</strong><small>DNS ownership verified</small></div><a className="icon-button" href={customUrl} target="_blank" rel="noreferrer" title="Open custom URL"><ExternalLink size={16} /></a></div> : null}</div><div className="danger-zone"><div><h2>{feed.enabled ? "Archive geofeed" : "Restore geofeed"}</h2><p>{feed.enabled ? "Public endpoints return 404 while archived. Records and settings are retained." : "Restoring republishes the configured endpoints and counts toward the active allowance."}</p></div><button className={feed.enabled ? "button button-danger-quiet" : "button button-secondary"} onClick={feed.enabled ? onArchive : onRestore}>{feed.enabled ? <Archive size={16} /> : <RefreshCw size={16} />} {feed.enabled ? "Archive" : "Restore"}</button></div></section> : null}

      {tab === "csv" ? <section className="content-section tab-section" role="tabpanel"><div className="section-heading"><div><h2>CSV preview</h2><p>{feed.recordCount} row{feed.recordCount === 1 ? "" : "s"} · RFC 8805 · UTF-8</p></div><div className="section-actions"><CopyButton value={feed.csv} label="Copy CSV" /><button className="icon-button" onClick={downloadCsv} title="Download CSV"><Download size={17} /></button></div></div>{feed.csv ? <pre className="csv-preview">{feed.csv}</pre> : <EmptyState icon={<FileText size={22} />} title="No geo information is included" detail="Choose entries from the Geo information tab." />}</section> : null}
    </>
  );
}

function GeoinfoView({
  snapshot,
  onMutate,
  onAdd,
  onEdit,
  onDelete,
}: {
  snapshot: AppSnapshot;
  onMutate: MutationRunner;
  onAdd: () => void;
  onEdit: (record: GeoRecord) => void;
  onDelete: (record: GeoRecord) => void;
}): React.ReactElement {
  const [query, setQuery] = useState("");
  const activeFeeds = snapshot.feeds.filter((feed) => feed.enabled);
  const verifiedResources = snapshot.resources.filter(
    (resource) => resource.verification === "verified",
  );
  const records = snapshot.records.filter((record) =>
    `${record.prefix} ${record.countryCode} ${record.regionCode} ${record.city} ${record.postalCode}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  async function togglePublication(record: GeoRecord, feedId: string): Promise<void> {
    const feedIds = record.feedIds.includes(feedId)
      ? record.feedIds.filter((id) => id !== feedId)
      : [...record.feedIds, feedId];
    await onMutate(
      `/api/records/${record.id}`,
      { method: "PATCH", body: JSON.stringify({ feedIds }) },
      "Publication links updated.",
    );
  }

  return (
    <>
      <PageHeading
        eyebrow="Location catalog"
        title="Geo information"
        detail="Canonical locations and their geofeed publication assignments."
        actions={
          <button
            className="button button-primary"
            onClick={onAdd}
            disabled={verifiedResources.length === 0}
            title={verifiedResources.length === 0 ? "A verified network resource is required" : undefined}
          >
            <Plus size={17} /> Add geo information
          </button>
        }
      />

      {verifiedResources.length === 0 ? (
        <InlineNotice tone="warning">
          <strong>No verified network resources.</strong> A resource must be authorized before geo
          information can be added.
        </InlineNotice>
      ) : null}

      <section className="geo-matrix-summary" aria-label="Publication summary">
        <div>
          <span>Reusable entries</span>
          <strong>{snapshot.records.length}</strong>
        </div>
        <div>
          <span>Published assignments</span>
          <strong>{snapshot.records.reduce((total, record) => total + record.feedIds.length, 0)}</strong>
        </div>
        <div className="geo-link-list">
          <span>Active geofeed links</span>
          <div>
            {activeFeeds.map((feed) => (
              <span className="small-tag" key={feed.id}>{feed.name}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="content-section section-no-top geo-matrix-section">
        <div className="table-toolbar">
          <div className="search-field">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search prefix or location"
              aria-label="Search geo information"
            />
          </div>
          <span>{records.length} unique entr{records.length === 1 ? "y" : "ies"}</span>
        </div>

        {records.length ? (
          <div className="table-shell geo-matrix-shell">
            <table
              className="data-table geo-matrix-table"
              style={{ minWidth: `${650 + activeFeeds.length * 150}px` }}
            >
              <thead>
                <tr>
                  <th>Geo prefix</th>
                  <th>Location</th>
                  <th>Authorized by</th>
                  {activeFeeds.map((feed) => (
                    <th className="matrix-feed-heading" key={feed.id}>
                      <strong>{feed.name}</strong>
                      <small>/{feed.publicId}/geofeed.csv</small>
                    </th>
                  ))}
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {records.map((record) => {
                  const resource = snapshot.resources.find(
                    (candidate) => candidate.id === record.resourceId,
                  );
                  return (
                    <tr key={record.id}>
                      <td>
                        <div className="primary-cell geo-prefix-cell">
                          <span className="row-icon"><MapPin size={16} /></span>
                          <span>
                            <strong className="mono-text">{record.prefix}</strong>
                            <small>{record.active ? "Active" : "Paused"}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="location-cell">
                          <strong>
                            {[record.city, record.regionCode, record.countryCode]
                              .filter(Boolean)
                              .join(", ")}
                          </strong>
                          <small>{record.postalCode || "No postal code"}</small>
                        </div>
                      </td>
                      <td>
                        <div className="location-cell parent-resource-cell">
                          <strong>{resource?.label || "Unknown resource"}</strong>
                          <small className="mono-text">{resource?.prefix}</small>
                        </div>
                      </td>
                      {activeFeeds.map((feed) => (
                        <td className="matrix-toggle-cell" key={feed.id}>
                          <label className="matrix-check">
                            <input
                              type="checkbox"
                              checked={record.feedIds.includes(feed.id)}
                              onChange={() => void togglePublication(record, feed.id)}
                              aria-label={`Display ${record.prefix} on ${feed.name}`}
                            />
                            <span><Check size={14} /></span>
                          </label>
                        </td>
                      ))}
                      <td>
                        <div className="row-actions">
                          <button className="icon-button" onClick={() => onEdit(record)} title="Edit geo information">
                            <Pencil size={16} />
                          </button>
                          <button className="icon-button danger-icon" onClick={() => onDelete(record)} title="Delete geo information">
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<MapPin size={22} />}
            title={query ? "No matching geo information" : "No geo information"}
            detail={
              query
                ? "Try a different prefix or location."
                : "Add a location under one of your verified network resources."
            }
            action={
              !query && verifiedResources.length ? (
                <button className="button button-primary" onClick={onAdd}>
                  <Plus size={16} /> Add geo information
                </button>
              ) : undefined
            }
          />
        )}
      </section>
    </>
  );
}

function ResourcesView({ snapshot, onAddResource, onOpenResource }: { snapshot: AppSnapshot; onAddResource: () => void; onOpenResource: (resource: NetworkResource) => void }): React.ReactElement {
  const [query, setQuery] = useState("");
  const filtered = snapshot.resources.filter((resource) => `${resource.prefix} ${resource.label}`.toLowerCase().includes(query.toLowerCase()));
  return <><PageHeading eyebrow="Address space" title="Network resources" detail="Authorized parent prefixes for reusable geo information." actions={<button className="button button-primary" onClick={onAddResource}><Plus size={17} /> Add network resource</button>} /><section className="content-section section-no-top"><div className="table-toolbar"><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search prefix or label" aria-label="Search resources" /></div><span>{filtered.length} resource{filtered.length === 1 ? "" : "s"}</span></div>{filtered.length ? <div className="table-shell"><table className="data-table"><thead><tr><th>Prefix</th><th>Label</th><th>Registry</th><th>Authorization</th><th>Geo entries</th><th>Geofeeds</th><th aria-label="Actions" /></tr></thead><tbody>{filtered.map((resource) => { const records = snapshot.records.filter((record) => record.resourceId === resource.id); const feedCount = new Set(records.flatMap((record) => record.feedIds)).size; return <tr key={resource.id} onClick={() => onOpenResource(resource)}><td><div className="primary-cell"><span className="row-icon"><Network size={16} /></span><strong className="mono-text">{resource.prefix}</strong></div></td><td>{resource.label}</td><td>{resource.rir}</td><td><VerificationBadge status={resource.verification} /></td><td>{records.length}</td><td>{feedCount}</td><td><button className="icon-button" onClick={(event) => { event.stopPropagation(); onOpenResource(resource); }} title="Manage resource"><ChevronRight size={17} /></button></td></tr>; })}</tbody></table></div> : <EmptyState icon={<Network size={22} />} title="No network resources" detail="Add an authorized prefix before creating geo information." action={<button className="button button-primary" onClick={onAddResource}><Plus size={16} /> Add network resource</button>} />}</section></>;
}

function ResourceDetail({ resource, snapshot, onBack, onAddRecord, onEditRecord, onDeleteRecord, onDeleteResource }: { resource: NetworkResource; snapshot: AppSnapshot; onBack: () => void; onAddRecord: () => void; onEditRecord: (record: GeoRecord) => void; onDeleteRecord: (record: GeoRecord) => void; onDeleteResource: () => void }): React.ReactElement {
  const records = snapshot.records.filter((record) => record.resourceId === resource.id);
  return <><button className="back-button" onClick={onBack}><ArrowLeft size={16} /> Network resources</button><PageHeading eyebrow={resource.rir} title={resource.label} detail={resource.prefix} actions={<VerificationBadge status={resource.verification} />} /><div className="resource-summary"><div><span>Authorized prefix</span><strong className="mono-text">{resource.prefix}</strong></div><div><span>Location records</span><strong>{records.length}</strong></div><div><span>Last updated</span><strong>{formatDate(resource.updatedAt)}</strong></div><CopyButton value={resource.prefix} label="Copy prefix" /></div>{resource.verification !== "verified" ? <InlineNotice tone={resource.verification === "rejected" ? "danger" : "warning"}><strong>{resource.verification === "rejected" ? "Authorization rejected." : "Authorization pending."}</strong> Location records can be added after an administrator confirms the RIR allocation.</InlineNotice> : null}<section className="content-section"><div className="section-heading"><div><h2>Location records</h2><p>Equal or more-specific prefixes published through selected geofeeds.</p></div><button className="button button-primary" onClick={onAddRecord} disabled={resource.verification !== "verified"} title={resource.verification !== "verified" ? "Resource verification required" : undefined}><Plus size={17} /> Add location record</button></div>{records.length ? <div className="table-shell"><table className="data-table"><thead><tr><th>Prefix</th><th>Location</th><th>Included geofeeds</th><th>Status</th><th aria-label="Actions" /></tr></thead><tbody>{records.map((record) => { const assigned = snapshot.feeds.filter((feed) => record.feedIds.includes(feed.id)); return <tr key={record.id}><td><strong className="mono-text">{record.prefix}</strong></td><td><div className="location-cell"><strong>{[record.city, record.regionCode, record.countryCode].filter(Boolean).join(", ")}</strong><small>{record.postalCode || "No postal code"}</small></div></td><td><div className="tag-list">{assigned.slice(0, 2).map((feed) => <span key={feed.id} className="small-tag">{feed.name}</span>)}{assigned.length > 2 ? <span className="small-tag">+{assigned.length - 2}</span> : null}{assigned.length === 0 ? <span className="muted-text">Not included</span> : null}</div></td><td>{record.active ? <span className="badge badge-success"><span className="badge-dot" /> Active</span> : <span className="badge badge-neutral">Paused</span>}</td><td><div className="row-actions"><button className="icon-button" onClick={() => onEditRecord(record)} title="Edit record"><Pencil size={16} /></button><button className="icon-button danger-icon" onClick={() => onDeleteRecord(record)} title="Delete record"><Trash2 size={16} /></button></div></td></tr>; })}</tbody></table></div> : <EmptyState icon={<MapPin size={22} />} title="No location records" detail={resource.verification === "verified" ? `Add a prefix within ${resource.prefix}.` : "Records become available after resource verification."} action={resource.verification === "verified" ? <button className="button button-primary" onClick={onAddRecord}><Plus size={16} /> Add location record</button> : undefined} />}</section><div className="danger-zone"><div><h2>Delete network resource</h2><p>This permanently deletes every location record beneath the prefix.</p></div><button className="button button-danger-quiet" onClick={onDeleteResource}><Trash2 size={16} /> Delete resource</button></div></>;
}

function AdminView({ snapshot, onMutate, onEditQuota }: { snapshot: AppSnapshot; onMutate: MutationRunner; onEditQuota: (user: AdminUserView) => void }): React.ReactElement {
  const [query, setQuery] = useState("");
  const users = snapshot.adminUsers.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query.toLowerCase()));
  const totalFeeds = snapshot.adminUsers.reduce((sum, user) => sum + user.feedCount, 0);
  return <><PageHeading eyebrow="Administration" title="Users & verification" detail="Manage geofeed allowances and resource authorization." /><section className="metric-strip metric-strip-three"><div><span>Total users</span><strong>{snapshot.adminUsers.length}</strong><p>{snapshot.adminUsers.filter((user) => user.role === "admin").length} administrators</p></div><div><span>Active geofeeds</span><strong>{totalFeeds}</strong><p>Across all accounts</p></div><div><span>Pending resources</span><strong className={snapshot.pendingResources.length ? "metric-warning" : ""}>{snapshot.pendingResources.length}</strong><p>Awaiting review</p></div></section><section className="content-section"><div className="section-heading"><div><h2>User allowances</h2><p>Active geofeed usage and account limits.</p></div></div><div className="table-toolbar"><div className="search-field"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search users" aria-label="Search users" /></div><span>{users.length} user{users.length === 1 ? "" : "s"}</span></div><div className="table-shell"><table className="data-table"><thead><tr><th>User</th><th>Role</th><th>Resources</th><th>Active geofeeds</th><th>Allowance</th><th>Joined</th><th aria-label="Actions" /></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td><div className="primary-cell"><span className="avatar avatar-table">{initials(user.name)}</span><span><strong>{user.name}</strong><small>{user.email}</small></span></div></td><td><span className="access-label"><UserRound size={13} />{user.role === "admin" ? "Administrator" : "Member"}</span></td><td>{user.verifiedResourceCount}<span className="muted-text"> / {user.resourceCount}</span></td><td>{user.feedCount}</td><td><strong>{user.feedLimit}</strong></td><td>{formatDate(user.createdAt)}</td><td><button className="icon-button" onClick={() => onEditQuota(user)} title="Edit geofeed allowance"><SlidersHorizontal size={16} /></button></td></tr>)}</tbody></table></div></section><section className="content-section"><div className="section-heading"><div><h2>Resource verification</h2><p>Review pending RIR ownership claims.</p></div><span className="badge badge-warning">{snapshot.pendingResources.length} pending</span></div>{snapshot.pendingResources.length ? <div className="table-shell"><table className="data-table"><thead><tr><th>Prefix</th><th>Account</th><th>Registry</th><th>Submitted</th><th>Decision</th></tr></thead><tbody>{snapshot.pendingResources.map((resource) => <tr key={resource.id}><td><div className="primary-cell"><span className="row-icon"><Network size={16} /></span><span><strong className="mono-text">{resource.prefix}</strong><small>{resource.label}</small></span></div></td><td><div className="location-cell"><strong>{resource.ownerName}</strong><small>{resource.ownerEmail}</small></div></td><td>{resource.rir}</td><td>{formatDate(resource.createdAt)}</td><td><div className="decision-actions"><button className="button button-small button-secondary" onClick={() => void onMutate(`/api/admin/resources/${resource.id}`, { method: "PATCH", body: JSON.stringify({ verification: "rejected" }) }, "Resource claim rejected.")}><X size={14} /> Reject</button><button className="button button-small button-primary" onClick={() => void onMutate(`/api/admin/resources/${resource.id}`, { method: "PATCH", body: JSON.stringify({ verification: "verified" }) }, "Resource claim verified.")}><Check size={14} /> Approve</button></div></td></tr>)}</tbody></table></div> : <div className="all-clear"><CheckCircle2 size={18} /><span><strong>Verification queue is clear</strong><small>No network resource claims are waiting.</small></span></div>}</section></>;
}
