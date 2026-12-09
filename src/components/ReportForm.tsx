"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Eye,
  Lock,
  UploadCloud,
  Zap,
} from "lucide-react";
import { CaptchaField, type CaptchaValues } from "./CaptchaField";
import { PrivacyWarningBanner } from "./PrivacyWarningBanner";
import {
  CATEGORY_LABELS,
  ITEM_CATEGORIES,
  type ItemCategory,
} from "@/types/database";

interface PublishedResult {
  trackingId: string;
  listingId: string;
  itemName: string;
  status: string;
}

const INPUT_CLASS =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-indigo-900";

export function ReportForm({ type }: { type: "lost" | "found" }) {
  const isLost = type === "lost";
  const todayStr = new Date().toISOString().slice(0, 10);

  // Public fields (published immediately)
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState<ItemCategory>("electronics");
  const [publicDescription, setPublicDescription] = useState("");
  const [eventDate, setEventDate] = useState(todayStr);
  const [location, setLocation] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  // Private fields (admin-only, never published)
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [dropoffLocation, setDropoffLocation] = useState("");
  const [secretDetails, setSecretDetails] = useState("");
  const [sensitiveSerialNumber, setSensitiveSerialNumber] = useState("");

  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [captcha, setCaptcha] = useState<CaptchaValues>({
    token: "",
    challengeToken: "",
    honeypot: "",
  });
  const [resetSignal, setResetSignal] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<PublishedResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCaptchaChange = useCallback((vals: CaptchaValues) => {
    setCaptcha(vals);
  }, []);

  function handlePhotoSelect(file: File | null) {
    setError(null);
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Public item photograph must be 5 MB or smaller.");
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPEG, PNG, and WebP photographs are allowed.");
      return;
    }

    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result || ""));
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!privacyAcknowledged) {
      setError("Please confirm the privacy warning before publishing.");
      return;
    }

    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.set("itemName", itemName);
      formData.set("category", category);
      formData.set("publicDescription", publicDescription);
      formData.set("location", location);
      formData.set("privacyAcknowledged", String(privacyAcknowledged));
      formData.set("captchaToken", captcha.token);
      formData.set("challengeToken", captcha.challengeToken);
      formData.set("website", captcha.honeypot);

      if (isLost) {
        formData.set("lostDate", eventDate);
        formData.set("reporterName", contactName);
        formData.set("reporterEmail", contactEmail);
        formData.set("reporterPhone", contactPhone);
      } else {
        formData.set("foundDate", eventDate);
        formData.set("finderName", contactName);
        formData.set("finderEmail", contactEmail);
        formData.set("finderPhone", contactPhone);
        formData.set("dropoffLocation", dropoffLocation);
      }

      formData.set("secretDetails", secretDetails);
      formData.set("sensitiveSerialNumber", sensitiveSerialNumber);

      if (photoFile) {
        formData.set("photo", photoFile);
      }

      const endpoint = isLost ? "/api/reports/lost" : "/api/reports/found";
      const res = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not publish report.");
        setResetSignal((n) => n + 1);
        return;
      }

      setPublished({
        trackingId: data.trackingId,
        listingId: data.listing.id,
        itemName: data.listing.item_name,
        status: data.listing.status,
      });
    } catch {
      setError("Network error while submitting report.");
    } finally {
      setSubmitting(false);
    }
  }

  if (published) {
    const publicUrl = isLost
      ? `/lost/${published.listingId}`
      : `/found/${published.listingId}`;

    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm dark:border-emerald-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-8 w-8" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider">
              Published Immediately
            </p>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {isLost
                ? "Your Lost Report Is Now Live!"
                : "Found Item Is Now Live!"}
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
          <strong>{published.itemName}</strong> has been saved and published
          immediately to the public{" "}
          {isLost ? "Lost Items" : "Found Items"} board with initial status{" "}
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
            {published.status}
          </span>
          . Your private contact and verification details remain strictly hidden
          from the public.
        </p>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Your Unique Tracking ID (Save This)
          </p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="font-mono text-xl font-bold text-indigo-700 dark:text-indigo-400">
              {published.trackingId}
            </span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(published.trackingId);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copied!" : "Copy ID"}
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={publicUrl}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            View Live Public Listing
          </Link>
          <Link
            href={`/track?id=${encodeURIComponent(published.trackingId)}`}
            className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Track Report Status
          </Link>
          <Link
            href={isLost ? "/lost" : "/found"}
            className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Browse All {isLost ? "Lost" : "Found"} Items
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-3xl space-y-6">
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-950 dark:border-indigo-800/80 dark:bg-indigo-950/40 dark:text-indigo-100">
        <div className="flex items-center gap-2 font-semibold text-indigo-800 dark:text-indigo-300">
          <Zap className="h-4 w-4" />
          <span>Instant Publishing Enabled</span>
        </div>
        <p className="mt-1 text-xs text-indigo-900 dark:text-indigo-200">
          Valid submissions go live immediately without waiting for
          administrator approval. Public fields appear on the board right away;
          private fields stay restricted to campus administrators.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Section 1: Public Information */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <Eye className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Public Listing Details
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Published immediately to the{" "}
              {isLost ? "Lost Items" : "Found Items"} board. Do not include
              emails, phone numbers, or IDs here.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Item Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder={
                isLost
                  ? "e.g., Silver MacBook Pro 14-inch"
                  : "e.g., Black Hydro Flask Water Bottle"
              }
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Category *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ItemCategory)}
              className={INPUT_CLASS}
            >
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {isLost ? "Date Lost *" : "Date Found *"}
            </label>
            <input
              type="date"
              required
              max={todayStr}
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {isLost ? "Last Seen Campus Location *" : "Found Location *"}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Main Library 2nd Floor"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            General Public Description *
          </label>
          <textarea
            rows={4}
            required
            minLength={10}
            maxLength={1500}
            value={publicDescription}
            onChange={(e) => setPublicDescription(e.target.value)}
            placeholder="Describe color, brand, size, or general appearance without revealing secret identifying details or personal info..."
            className={INPUT_CLASS}
          />
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Public Item Photograph (optional — JPEG, PNG, or WebP, max 5 MB)
          </label>
          <label className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/30">
            <UploadCloud className="h-7 w-7 text-slate-400 dark:text-slate-500" />
            <span className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              {photoFile
                ? photoFile.name
                : "Click to select an item photograph"}
            </span>
            <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Validated server-side and published immediately to{" "}
              <code>public-item-images</code>
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handlePhotoSelect(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>
          {photoPreview && (
            <div className="mt-3 flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoPreview}
                alt="Selected item preview"
                className="h-24 w-24 rounded-xl border border-slate-200 object-cover dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => handlePhotoSelect(null)}
                className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
              >
                Remove photo
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Section 2: Private Details */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <Lock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Private Contact &amp; Verification Info
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Stored in a separate restricted table. Never published or
              broadcast via realtime updates.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {isLost ? "Your Name *" : "Finder Name *"}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              {isLost ? "Your Email *" : "Finder Email *"}
            </label>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="name@campus.edu"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Phone Number (optional)
            </label>
            <input
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          {!isLost && (
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Current Drop-off / Storage Desk (optional)
              </label>
              <input
                type="text"
                maxLength={160}
                value={dropoffLocation}
                onChange={(e) => setDropoffLocation(e.target.value)}
                placeholder="e.g., Student Center Security Desk"
                className={INPUT_CLASS}
              />
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Secret Identifying Characteristics (optional)
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              value={secretDetails}
              onChange={(e) => setSecretDetails(e.target.value)}
              placeholder="Stickers, engraving, contents inside pocket, wallpaper..."
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Sensitive Serial Number (optional)
            </label>
            <input
              type="text"
              maxLength={120}
              value={sensitiveSerialNumber}
              onChange={(e) => setSensitiveSerialNumber(e.target.value)}
              placeholder="Device serial / IMEI (kept private)"
              className={INPUT_CLASS}
            />
          </div>
        </div>
      </section>

      <PrivacyWarningBanner
        acknowledged={privacyAcknowledged}
        onToggle={setPrivacyAcknowledged}
      />

      <CaptchaField onChange={handleCaptchaChange} resetSignal={resetSignal} />

      <div className="flex items-center justify-end gap-3">
        <Link
          href={isLost ? "/lost" : "/found"}
          className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting
            ? "Publishing..."
            : isLost
            ? "Publish Lost Report Now"
            : "Publish Found Item Now"}
        </button>
      </div>
    </form>
  );
}
