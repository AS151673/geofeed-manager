"use client";

import { FormEvent, useId, useMemo, useState } from "react";
import { AlertTriangle, LoaderCircle, MapPinned } from "lucide-react";
import type { MutationRunner } from "@/components/atlasfeed-app";
import { Modal } from "@/components/ui";
import {
  ISO_COUNTRY_OPTIONS,
  POSTAL_OPTIONS,
  isoRegionsForCountry,
} from "@/lib/location-options";
import type { AppSnapshot, GeoRecord, NetworkResource } from "@/lib/types";

interface DialogBaseProps {
  open: boolean;
  onClose: () => void;
  onMutate: MutationRunner;
}

export function CreateFeedDialog({ open, onClose, onMutate }: DialogBaseProps): React.ReactElement {
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const success = await onMutate(
      "/api/feeds",
      { method: "POST", body: JSON.stringify(Object.fromEntries(form.entries())) },
      "Geofeed created.",
    );
    setBusy(false);
    if (success) onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create geofeed"
      description="Create another publication target for selected location records."
    >
      <form className="stack-form" onSubmit={submit}>
        <label className="field">
          <span>Geofeed name</span>
          <input name="name" placeholder="EMEA edge" maxLength={80} autoFocus required />
        </label>
        <label className="field">
          <span>Description <small>Optional</small></span>
          <textarea name="description" placeholder="What this feed is used for" maxLength={180} rows={3} />
        </label>
        <div className="modal-actions">
          <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
          <button className="button button-primary" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={16} /> : null} Create geofeed
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function AddResourceDialog({ open, onClose, onMutate }: DialogBaseProps): React.ReactElement {
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const success = await onMutate(
      "/api/resources",
      { method: "POST", body: JSON.stringify(Object.fromEntries(form.entries())) },
      "Network resource submitted for verification.",
    );
    setBusy(false);
    if (success) onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add network resource"
      description="Location prefixes can be equal to or more specific than this authorized prefix."
    >
      <form className="stack-form" onSubmit={submit}>
        <label className="field">
          <span>Network prefix</span>
          <input
            name="prefix"
            className="mono-input"
            placeholder="2a14:7586:6000::/48"
            maxLength={64}
            autoFocus
            required
          />
          <small>Use a canonical IPv4 or IPv6 CIDR with no host bits.</small>
        </label>
        <label className="field">
          <span>Resource label</span>
          <input name="label" placeholder="Global IPv6 allocation" maxLength={80} required />
        </label>
        <label className="field">
          <span>Regional Internet Registry</span>
          <select name="rir" defaultValue="RIPE NCC">
            <option>ARIN</option>
            <option>RIPE NCC</option>
            <option>APNIC</option>
            <option>LACNIC</option>
            <option>AFRINIC</option>
          </select>
        </label>
        <div className="inline-notice notice-info compact-notice">
          <AlertTriangle size={16} />
          <div>New resources remain pending until an administrator confirms RIR authorization.</div>
        </div>
        <div className="modal-actions">
          <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
          <button className="button button-primary" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={16} /> : null} Submit resource
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface RecordDialogProps extends DialogBaseProps {
  snapshot: AppSnapshot;
  resource?: NetworkResource | null;
  record?: GeoRecord | null;
}

export function RecordDialog({
  open,
  onClose,
  onMutate,
  snapshot,
  resource,
  record,
}: RecordDialogProps): React.ReactElement {
  const [busy, setBusy] = useState(false);
  const activeFeeds = useMemo(() => snapshot.feeds.filter((feed) => feed.enabled), [snapshot.feeds]);
  const availableResources = useMemo(
    () =>
      snapshot.resources.filter(
        (candidate) =>
          candidate.verification === "verified" || candidate.id === record?.resourceId,
      ),
    [record?.resourceId, snapshot.resources],
  );
  const [resourceId, setResourceId] = useState(
    record?.resourceId || resource?.id || availableResources[0]?.id || "",
  );
  const [countryCode, setCountryCode] = useState(record?.countryCode || "");
  const [regionCode, setRegionCode] = useState(record?.regionCode || "");
  const [city, setCity] = useState(record?.city || "");
  const [postalCode, setPostalCode] = useState(record?.postalCode || "");
  const cityListId = useId();
  const postalListId = useId();
  const selectedResource =
    snapshot.resources.find((candidate) => candidate.id === resourceId) || resource || null;
  const countryOptions = useMemo(() => {
    return ISO_COUNTRY_OPTIONS;
  }, []);
  const regionOptions = useMemo(() => {
    return isoRegionsForCountry(countryCode);
  }, [countryCode]);
  const postalOptions = useMemo(
    () =>
      POSTAL_OPTIONS.filter(
        (option) =>
          option.countryCode === countryCode &&
          (!regionCode || option.regionCode === regionCode),
      ),
    [countryCode, regionCode],
  );

  function changeCountry(nextCountry: string): void {
    setCountryCode(nextCountry);
    setRegionCode("");
    setCity("");
    setPostalCode("");
  }

  function changeRegion(nextRegion: string): void {
    setRegionCode(nextRegion);
    setCity("");
    setPostalCode("");
  }

  function changeCity(nextCity: string): void {
    setCity(nextCity);
    const match = postalOptions.find(
      (option) => option.city.toLowerCase() === nextCity.trim().toLowerCase(),
    );
    if (match) setPostalCode(match.postalCode);
  }

  function changePostalCode(nextPostalCode: string): void {
    setPostalCode(nextPostalCode);
    const match = postalOptions.find(
      (option) => option.postalCode.toLowerCase() === nextPostalCode.trim().toLowerCase(),
    );
    if (match) setCity(match.city);
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const feedIds = form.getAll("feedIds").map(String);
    const payload = { ...Object.fromEntries(form.entries()), resourceId, feedIds };
    const success = await onMutate(
      record ? `/api/records/${record.id}` : "/api/records",
      { method: record ? "PATCH" : "POST", body: JSON.stringify(payload) },
      record ? "Geo information updated." : "Geo information created.",
    );
    setBusy(false);
    if (success) onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="large"
      title={record ? "Edit geo information" : "Add geo information"}
      description={
        selectedResource
          ? `Authorized by ${selectedResource.prefix}`
          : "Choose a verified network resource."
      }
    >
      <form className="stack-form" onSubmit={submit} key={record?.id || "new-record"}>
        <div className="form-grid form-grid-two">
          <label className="field form-span-two">
            <span>Authorized network resource</span>
            <select
              value={resourceId}
              onChange={(event) => setResourceId(event.target.value)}
              disabled={Boolean(record)}
              required
            >
              {availableResources.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.prefix} - {candidate.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field form-span-two">
            <span>Geo prefix</span>
            <input
              name="prefix"
              className="mono-input"
              defaultValue={record?.prefix}
              placeholder={selectedResource?.prefix.includes(":") ? "2a14:7586:6000:100::/56" : "203.0.113.0/25"}
              required
              autoFocus
            />
            <small>
              {selectedResource
                ? `Must be equal to or more specific than ${selectedResource.prefix}.`
                : "A verified resource is required."}
            </small>
          </label>
          <label className="field">
            <span>Country</span>
            <select
              name="countryCode"
              value={countryCode}
              onChange={(event) => changeCountry(event.target.value)}
              required
            >
              <option value="" disabled>Select country</option>
              {countryOptions.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name} ({country.code})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Region <small>Optional</small></span>
            <select
              name="regionCode"
              value={regionCode}
              onChange={(event) => changeRegion(event.target.value)}
              disabled={!countryCode}
            >
              <option value="">Country level</option>
              {regionOptions.map((region) => (
                <option key={region.code} value={region.code}>
                  {region.name} ({region.code})
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>City <small>Optional</small></span>
            <input
              name="city"
              value={city}
              onChange={(event) => changeCity(event.target.value)}
              list={cityListId}
              placeholder={regionCode ? "Choose or enter city" : "Select a region first"}
              maxLength={100}
              disabled={!countryCode}
              autoComplete="address-level2"
            />
            <datalist id={cityListId}>
              {postalOptions.map((option) => (
                <option key={`${option.city}-${option.postalCode}`} value={option.city}>
                  {option.postalCode}
                </option>
              ))}
            </datalist>
          </label>
          <label className="field">
            <span>Postal code <small>Optional</small></span>
            <input
              name="postalCode"
              value={postalCode}
              onChange={(event) => changePostalCode(event.target.value)}
              list={postalListId}
              placeholder={postalOptions[0]?.postalCode || "Enter postal code"}
              maxLength={32}
              disabled={!countryCode}
              autoComplete="postal-code"
            />
            <datalist id={postalListId}>
              {postalOptions.map((option) => (
                <option key={`${option.postalCode}-${option.city}`} value={option.postalCode}>
                  {option.city}
                </option>
              ))}
            </datalist>
          </label>
        </div>

        {/* TODO: Replace this planned action with an interactive map and reverse geocoder. */}
        <div className="map-picker-action">
          <span className="map-picker-icon"><MapPinned size={20} /></span>
          <span className="map-picker-copy">
            <strong>Map picker</strong>
            <small>Coordinate-assisted location</small>
          </span>
          <span className="badge badge-neutral">Planned</span>
          <button className="button button-secondary" type="button" disabled title="Map picker is planned">
            <MapPinned size={16} /> Select on map
          </button>
        </div>

        <fieldset className="feed-assignment">
          <legend>Display on geofeed links</legend>
          <p>Select every link that should include this geo information.</p>
          <div className="checkbox-list">
            {activeFeeds.map((feed) => (
              <label key={feed.id} className="checkbox-row">
                <input
                  type="checkbox"
                  name="feedIds"
                  value={feed.id}
                  defaultChecked={record?.feedIds.includes(feed.id) ?? feed.name === "Primary geofeed"}
                />
                <span className="custom-check" />
                <span><strong>{feed.name}</strong><small>/{feed.publicId}/geofeed.csv</small></span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="modal-actions">
          <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
          <button className="button button-primary" disabled={busy || !selectedResource}>
            {busy ? <LoaderCircle className="spin" size={16} /> : null}
            {record ? "Save changes" : "Add geo information"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface QuotaDialogProps extends DialogBaseProps {
  userId: string;
  userName: string;
  currentLimit: number;
  activeFeeds: number;
}

export function QuotaDialog({
  open,
  onClose,
  onMutate,
  userId,
  userName,
  currentLimit,
  activeFeeds,
}: QuotaDialogProps): React.ReactElement {
  const [busy, setBusy] = useState(false);
  const [value, setValue] = useState(currentLimit);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    const success = await onMutate(
      `/api/admin/users/${userId}`,
      { method: "PATCH", body: JSON.stringify({ feedLimit: value }) },
      `${userName}'s geofeed allowance was updated.`,
    );
    setBusy(false);
    if (success) onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="small"
      title="Edit geofeed allowance"
      description={`${userName} currently uses ${activeFeeds} active geofeed${activeFeeds === 1 ? "" : "s"}.`}
    >
      <form className="stack-form" onSubmit={submit}>
        <label className="field">
          <span>Maximum active geofeeds</span>
          <div className="stepper">
            <button type="button" onClick={() => setValue((current) => Math.max(1, current - 1))}>−</button>
            <input
              type="number"
              min={1}
              max={25}
              value={value}
              onChange={(event) => setValue(Number(event.target.value))}
            />
            <button type="button" onClick={() => setValue((current) => Math.min(25, current + 1))}>+</button>
          </div>
        </label>
        {value < activeFeeds ? (
          <div className="inline-notice notice-warning compact-notice">
            <AlertTriangle size={16} />
            <div>Archive {activeFeeds - value} geofeed{activeFeeds - value === 1 ? "" : "s"} first.</div>
          </div>
        ) : null}
        <div className="modal-actions">
          <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
          <button className="button button-primary" disabled={busy || value < activeFeeds}>
            {busy ? <LoaderCircle className="spin" size={16} /> : null} Save allowance
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface ConfirmDialogProps extends DialogBaseProps {
  title: string;
  description: string;
  confirmLabel: string;
  endpoint: string;
  successMessage: string;
}

export function ConfirmDialog({
  open,
  onClose,
  onMutate,
  title,
  description,
  confirmLabel,
  endpoint,
  successMessage,
}: ConfirmDialogProps): React.ReactElement {
  const [busy, setBusy] = useState(false);

  async function confirm(): Promise<void> {
    setBusy(true);
    const success = await onMutate(endpoint, { method: "DELETE" }, successMessage);
    setBusy(false);
    if (success) onClose();
  }

  return (
    <Modal open={open} onClose={onClose} width="small" title={title} description={description}>
      <div className="modal-actions">
        <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
        <button type="button" className="button button-danger" onClick={confirm} disabled={busy}>
          {busy ? <LoaderCircle className="spin" size={16} /> : null} {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
