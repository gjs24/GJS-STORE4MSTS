"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Save } from "lucide-react";
import { AdminLoginNote } from "@/components/admin-login-note";
import { AdminLayout } from "@/components/admin-table";
import {
  ComboPackBuilder,
  DEFAULT_COMBO_PACK_CONFIG,
  appendComboPackFormData,
  comboConfigFromAsset,
  type ComboPackConfig,
} from "@/components/admin/combo-pack-builder";
import { Preview3DEditor, appendPreview3DFormData } from "@/components/admin/preview-3d-editor";
import { fallbackCategories, type Asset, type Category, type Preview3DVariant } from "@/lib/api";
import { adminGet, adminGetRequired, adminPatchForm, formatDateTimeLocal, toIsoDateTimeOrEmpty, type AdminNotifyRequest } from "@/lib/admin-api";
import type { DownloadLog } from "@/lib/store-api";

type EditableAsset = Asset & {
  category: Category | number;
  download_file?: string | null;
  external_download_url?: string;
  private_download_key?: string;
  google_drive_file_id?: string;
};

function categoryId(category: Category | number) {
  return typeof category === "number" ? category : category.id;
}

export default function EditAssetPage({ params }: { params: Promise<{ id: string }> }) {
  const [assetId, setAssetId] = useState("");
  const [asset, setAsset] = useState<EditableAsset | null>(null);
  const [categories, setCategories] = useState<Category[]>(fallbackCategories);
  const [isFree, setIsFree] = useState(false);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [thumbnailInfo, setThumbnailInfo] = useState("");
  const [packageInfo, setPackageInfo] = useState("");
  const [notifyRequests, setNotifyRequests] = useState<AdminNotifyRequest[]>([]);
  const [downloadHistory, setDownloadHistory] = useState<DownloadLog[]>([]);
  const [availableAssets, setAvailableAssets] = useState<Asset[]>([]);
  const [earlyAccessEnabled, setEarlyAccessEnabled] = useState(false);
  const [earlyAccessHasAccess, setEarlyAccessHasAccess] = useState(false);
  const [earlyAccessHasDiscount, setEarlyAccessHasDiscount] = useState(false);
  const [earlyAccessDiscountPercent, setEarlyAccessDiscountPercent] = useState<number>(0);
  const [earlyAccessPrice, setEarlyAccessPrice] = useState<string>("");
  const [earlyAccessRequiredAssets, setEarlyAccessRequiredAssets] = useState<number[]>([]);
  const [earlyAccessBadge, setEarlyAccessBadge] = useState("VIP Early Access");
  const [earlyAccessMessage, setEarlyAccessMessage] = useState("");
  const [earlyAccessStartsAt, setEarlyAccessStartsAt] = useState<string>("");
  const [earlyAccessEndsAt, setEarlyAccessEndsAt] = useState<string>("");
  const [prebookingEnabled, setPrebookingEnabled] = useState(false);
  const [prebookingPrice, setPrebookingPrice] = useState<string>("");
  const [prebookingBadge, setPrebookingBadge] = useState("PRE-BOOKING OPEN");
  const [prebookingMessage, setPrebookingMessage] = useState("Pre-book your copy now to lock in exclusive launch pricing and guarantee day-one access!");
  const [prebookingStartsAt, setPrebookingStartsAt] = useState<string>("");
  const [prebookingEndsAt, setPrebookingEndsAt] = useState<string>("");
  const [prebookingDownloadUnlockAt, setPrebookingDownloadUnlockAt] = useState<string>("");
  const [prebookingDownloadsUnlocked, setPrebookingDownloadsUnlocked] = useState(false);
  const [prebookingSlots, setPrebookingSlots] = useState<number | "">("");
  const [boardTemplates, setBoardTemplates] = useState<any[]>([]);
  const [selectedBoardTemplateId, setSelectedBoardTemplateId] = useState<string>("");
  const [bundleBoardTemplateFree, setBundleBoardTemplateFree] = useState<boolean>(false);
  const [allowSeparateBoardPurchase, setAllowSeparateBoardPurchase] = useState<boolean>(true);
  const [hasPaidUpdate, setHasPaidUpdate] = useState<boolean>(false);
  const [updatePrice, setUpdatePrice] = useState<string>("10.00");
  const [comboConfig, setComboConfig] = useState<ComboPackConfig>(DEFAULT_COMBO_PACK_CONFIG);
  const [has3dPreview, setHas3dPreview] = useState(false);
  const [preview3dModels, setPreview3dModels] = useState<Preview3DVariant[]>([]);
  const [paidUpdateVersion, setPaidUpdateVersion] = useState<string>("");
  const [updateNotes, setUpdateNotes] = useState<string>("");
  const [distributionStopped, setDistributionStopped] = useState<boolean>(false);
  const [distributionStoppedReason, setDistributionStoppedReason] = useState<string>("Distribution Stopped");
  const [distributionStoppedMessage, setDistributionStoppedMessage] = useState<string>(
    "New purchases for this product are temporarily paused by the creator."
  );
  const [distributionStopDownloads, setDistributionStopDownloads] = useState<boolean>(false);
  const [festivalPrice, setFestivalPrice] = useState<string>("");
  const [festivalOfferEnabled, setFestivalOfferEnabled] = useState<boolean>(true);

  useEffect(() => {
    params.then(({ id }) => {
      setAssetId(id);
      adminGet<AdminNotifyRequest[]>(`/admin/notify-requests/?asset=${id}`, []).then(setNotifyRequests);
      adminGet<DownloadLog[]>(`/admin/download-history/?asset=${id}`, []).then(setDownloadHistory);
      adminGetRequired<EditableAsset>(`/admin/assets/${id}/`)
        .then((data) => {
          setAsset(data);
          setSelectedBoardTemplateId(
            data.board_template?.id || (data as any).board_template_id || ""
          );
          setBundleBoardTemplateFree(Boolean((data as any).bundle_board_template_free));
          setAllowSeparateBoardPurchase((data as any).allow_separate_board_purchase !== false);
          setIsFree(data.is_free);
          setEarlyAccessEnabled(Boolean(data.early_access_enabled));
          setEarlyAccessHasAccess(Boolean(data.early_access_has_access));
          setEarlyAccessHasDiscount(Boolean(data.early_access_has_discount));
          setEarlyAccessDiscountPercent(Number(data.early_access_discount_percent) || 0);
          setEarlyAccessPrice(data.early_access_price && data.early_access_price !== "0.00" ? data.early_access_price : "");
          setEarlyAccessRequiredAssets(data.early_access_required_assets || []);
          setEarlyAccessBadge(data.early_access_badge || "VIP Early Access");
          setEarlyAccessMessage(data.early_access_message || "");
          setEarlyAccessStartsAt(data.early_access_starts_at ? formatDateTimeLocal(data.early_access_starts_at) : "");
          setEarlyAccessEndsAt(data.early_access_ends_at ? formatDateTimeLocal(data.early_access_ends_at) : "");
          setPrebookingEnabled(Boolean(data.prebooking_enabled));
          setPrebookingPrice(data.prebooking_price && data.prebooking_price !== "0.00" ? data.prebooking_price : "");
          setPrebookingBadge(data.prebooking_badge || "PRE-BOOKING OPEN");
          setPrebookingMessage(data.prebooking_message || "Pre-book your copy now to lock in exclusive launch pricing and guarantee day-one access!");
          setPrebookingStartsAt(data.prebooking_starts_at ? formatDateTimeLocal(data.prebooking_starts_at) : "");
          setPrebookingEndsAt(data.prebooking_ends_at ? formatDateTimeLocal(data.prebooking_ends_at) : "");
          setPrebookingDownloadUnlockAt(data.prebooking_download_unlock_at ? formatDateTimeLocal(data.prebooking_download_unlock_at) : "");
          setPrebookingDownloadsUnlocked(Boolean(data.prebooking_downloads_unlocked));
          setPrebookingSlots(data.prebooking_slots || 0);
          setHasPaidUpdate(Boolean((data as any).has_paid_update));
          setUpdatePrice((data as any).update_price && (data as any).update_price !== "0.00" ? (data as any).update_price : "10.00");
          setPaidUpdateVersion((data as any).paid_update_version || "");
          setUpdateNotes((data as any).update_notes || "");
          setDistributionStopped(Boolean(data.distribution_stopped));
          setDistributionStoppedReason(data.distribution_stopped_reason || "Distribution Stopped");
          setDistributionStoppedMessage(
            data.distribution_stopped_message || "New purchases for this product are temporarily paused by the creator."
          );
          setDistributionStopDownloads(Boolean(data.distribution_stop_downloads));
          setFestivalPrice(
            data.festival_price !== null && data.festival_price !== undefined ? String(data.festival_price) : ""
          );
          setFestivalOfferEnabled(data.festival_offer_enabled !== false);
          setComboConfig(comboConfigFromAsset(data));
          setHas3dPreview(Boolean(data.has_3d_preview));
          setPreview3dModels(Array.isArray(data.preview_3d_models) ? data.preview_3d_models : []);
          setMessage("");
        })
        .catch((error) => {
          setMessage(error instanceof Error ? error.message : "Could not load this asset.");
        });
    });
    adminGet<Category[]>("/admin/categories/", fallbackCategories).then(setCategories);
    adminGet<Asset[]>("/admin/assets/", []).then(setAvailableAssets);
    adminGet<any[]>("/board-templates/", []).then((data) => {
      const list = Array.isArray(data) ? data : (data as any)?.results || [];
      setBoardTemplates(list);
    });
  }, [params]);

  async function updateAsset(formData: FormData) {
    if (!asset) return;
    setSaving(true);
    setMessage(packageInfo || thumbnailInfo ? "Uploading selected files and updating asset..." : "Updating asset...");
    const price = isFree ? "0.00" : String(formData.get("price") || "0");
    const originalPrice = isFree ? "0.00" : String(formData.get("original_price") || price);
    const category = Number(formData.get("category"));
    const file = formData.get("download_file");
    const thumbnail = formData.get("thumbnail");

    formData.set("original_price", originalPrice);
    formData.set("price", price);
    formData.set("is_free", String(isFree));
    formData.set("is_published", String(formData.get("is_published") === "on"));
    formData.set("is_featured", String(formData.get("is_featured") === "on"));
    formData.set("is_upcoming", String(formData.get("is_upcoming") === "on"));
    formData.set("deal_is_open", String(formData.get("deal_is_open") === "on"));
    formData.set("early_access_enabled", String(earlyAccessEnabled));
    formData.set("early_access_has_access", String(earlyAccessHasAccess));
    formData.set("early_access_has_discount", String(earlyAccessHasDiscount));
    formData.set("early_access_discount_percent", String(earlyAccessDiscountPercent || 0));
    formData.set("early_access_price", earlyAccessPrice || "0.00");
    formData.set("early_access_badge", earlyAccessBadge);
    formData.set("early_access_starts_at", toIsoDateTimeOrEmpty(earlyAccessStartsAt));
    formData.set("early_access_ends_at", toIsoDateTimeOrEmpty(earlyAccessEndsAt));
    formData.set("prebooking_enabled", String(prebookingEnabled));
    if (prebookingPrice && prebookingPrice.trim() !== "") {
      formData.set("prebooking_price", prebookingPrice.trim());
    } else {
      formData.set("prebooking_price", "");
    }
    formData.set("prebooking_badge", prebookingBadge);
    formData.set("prebooking_message", prebookingMessage);
    formData.set("prebooking_starts_at", toIsoDateTimeOrEmpty(prebookingStartsAt));
    formData.set("prebooking_ends_at", toIsoDateTimeOrEmpty(prebookingEndsAt));
    formData.set("prebooking_download_unlock_at", toIsoDateTimeOrEmpty(prebookingDownloadUnlockAt));
    formData.set("prebooking_downloads_unlocked", String(prebookingDownloadsUnlocked));
    formData.set("prebooking_slots", String(prebookingSlots || 0));
    formData.delete("early_access_required_assets");
    if (earlyAccessRequiredAssets.length > 0) {
      earlyAccessRequiredAssets.forEach((id) => {
        formData.append("early_access_required_assets", String(id));
      });
    } else {
      formData.set("early_access_required_assets", "[]");
    }
    formData.set("deal_starts_at", toIsoDateTimeOrEmpty(String(formData.get("deal_starts_at") || "")));
    formData.set("deal_ends_at", toIsoDateTimeOrEmpty(String(formData.get("deal_ends_at") || "")));
    if (selectedBoardTemplateId) {
      formData.set("board_template", selectedBoardTemplateId);
      formData.set("bundle_board_template_free", bundleBoardTemplateFree ? "true" : "false");
      formData.set("allow_separate_board_purchase", allowSeparateBoardPurchase ? "true" : "false");
    } else {
      formData.delete("board_template");
      formData.set("bundle_board_template_free", "false");
      formData.set("allow_separate_board_purchase", "true");
    }
    formData.set("release_date", toIsoDateTimeOrEmpty(String(formData.get("release_date") || "")));
    formData.set("has_paid_update", String(hasPaidUpdate));
    formData.set("update_price", updatePrice.trim() || "0.00");
    formData.set("paid_update_version", paidUpdateVersion.trim());
    formData.set("update_notes", updateNotes.trim());
    formData.set("distribution_stopped", String(distributionStopped));
    formData.set("distribution_stopped_reason", distributionStoppedReason.trim() || "Distribution Stopped");
    formData.set(
      "distribution_stopped_message",
      distributionStoppedMessage.trim() || "New purchases for this product are temporarily paused by the creator."
    );
    formData.set("distribution_stop_downloads", String(distributionStopDownloads));
    formData.set("festival_price", !isFree && festivalPrice.trim() !== "" ? festivalPrice.trim() : "");
    formData.set("festival_offer_enabled", String(festivalOfferEnabled));
    appendComboPackFormData(formData, comboConfig);
    appendPreview3DFormData(formData, has3dPreview, preview3dModels);

    if (file instanceof File && file.size === 0) {
      formData.delete("download_file");
    } else if (file instanceof File && formData.get("external_download_url")) {
      formData.delete("download_file");
      setPackageInfo("");
    }
    if (thumbnail instanceof File && thumbnail.size === 0) {
      formData.delete("thumbnail");
    } else if (thumbnail instanceof File && formData.get("thumbnail_url")) {
      formData.delete("thumbnail");
      setThumbnailInfo("");
    }

    try {
      const updated = await adminPatchForm<EditableAsset>(`/admin/assets/${assetId}/`, formData);
      const nextCategory = categories.find((item) => item.id === category) || asset.category;
      setAsset({ ...asset, ...updated, category: nextCategory, original_price: originalPrice, price, is_free: isFree });
      setMessage(file instanceof File && file.size > 0 ? "Upload completed. Asset updated and new file uploaded." : "Asset updated successfully.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update asset.");
    } finally {
      setSaving(false);
    }
  }

  if (!asset) {
    return (
      <AdminLayout title="Edit Asset">
        <AdminLoginNote />
        <div className="rounded border border-white/10 bg-white/[0.03] p-5 text-slate-300">
          {message || "Loading asset..."}
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title={`Edit: ${asset.title}`}>
      <AdminLoginNote />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateAsset(new FormData(e.currentTarget));
        }}
        className="grid gap-4 rounded border border-white/10 bg-white/[0.03] p-5 md:grid-cols-2"
      >
        <label className="block">
          <span className="text-sm text-slate-300">Product title</span>
          <input name="title" required defaultValue={asset.title} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Slug</span>
          <input name="slug" required defaultValue={asset.slug} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Category</span>
          <select name="category" required defaultValue={categoryId(asset.category)} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3">
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Simulator</span>
          <select name="simulator_type" defaultValue={asset.simulator_type} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3">
            <option value="BOTH">MSTS + Open Rails</option>
            <option value="MSTS">MSTS</option>
            <option value="OPEN_RAILS">Open Rails</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Version</span>
          <input name="version" defaultValue={asset.version} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">File size</span>
          <input name="file_size" defaultValue={asset.file_size} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Price type</span>
          <select value={isFree ? "free" : "premium"} onChange={(event) => setIsFree(event.target.value === "free")} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3">
            <option value="premium">Premium / Paid</option>
            <option value="free">Free Download</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Original price in ₹ / INR</span>
          <input name="original_price" type="number" min="0" step="0.01" disabled={isFree} defaultValue={asset.original_price || asset.price} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 disabled:opacity-50" />
          <span className="mt-1 block text-xs text-slate-500">Old/MRP price. Keep higher than selling price to show an offer.</span>
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Selling price in ₹ / INR</span>
          <input name="price" type="number" min="0" step="0.01" disabled={isFree} defaultValue={asset.price} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 disabled:opacity-50" />
        </label>
        <div className="block space-y-2">
          <label className="block">
            <span className="text-sm text-amber-300">Pre-defined Festival Price in ₹ / INR (Optional)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              disabled={isFree || !festivalOfferEnabled}
              value={festivalPrice}
              onChange={(e) => setFestivalPrice(e.target.value)}
              placeholder="Leave empty to use Festival % discount"
              className="mt-2 w-full rounded border border-amber-500/30 bg-black/40 px-3 py-3 text-amber-100 disabled:opacity-50"
            />
          </label>
          <label className="flex items-center gap-2 rounded border border-amber-500/25 bg-amber-950/20 px-3 py-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={festivalOfferEnabled}
              onChange={(e) => setFestivalOfferEnabled(e.target.checked)}
              className="h-4 w-4 accent-amber-500"
            />
            <span className="text-xs font-semibold text-amber-200">
              🎉 Apply Active Festival Offer to This Product
            </span>
          </label>
          <span className="block text-xs text-slate-500">
            Uncheck to exclude this product from site-wide festival discounts and festival prices.
          </span>
        </div>
        <label className="block md:col-span-2">
          <span className="text-sm font-semibold text-slate-200">Short description (for product cards & sidebar)</span>
          <input name="short_description" required defaultValue={asset.short_description} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm font-semibold text-slate-200">Full description (Markdown supported: # Headings, * Lists, **Bold**)</span>
          <textarea name="description" required rows={10} defaultValue={asset.description || ""} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 font-mono text-sm leading-relaxed" />
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Preview video URL</span>
          <input name="preview_video_url" defaultValue={asset.preview_video_url || ""} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
        </label>
        <label className="block">
          <span className="text-sm text-slate-300">Replace product card / home image</span>
          <input name="thumbnail" type="file" accept="image/*" onChange={(event) => setThumbnailInfo(fileStatus(event.currentTarget.files?.[0]))} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 text-sm" />
          <span className="mt-1 block text-xs text-slate-500">
            Leave empty to keep the current image. For production, prefer the manual Cloudinary image URL below.
          </span>
          {thumbnailInfo ? <span className="mt-1 block text-xs text-rail-amber">{thumbnailInfo}</span> : null}
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">Manual Cloudinary image URL</span>
          <input name="thumbnail_url" type="url" defaultValue={asset.thumbnail_url || ""} placeholder="https://res.cloudinary.com/.../image/upload/..." className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
          <span className="mt-1 block text-xs text-slate-500">
            Paste the secure image URL here to show product card/home/detail image without uploading through Render.
          </span>
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">Product gallery image URLs</span>
          <textarea name="gallery_image_urls" rows={4} defaultValue={asset.gallery_image_urls || ""} placeholder={"https://res.cloudinary.com/.../image/upload/screenshot-1.jpg\nhttps://res.cloudinary.com/.../image/upload/screenshot-2.jpg"} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
          <span className="mt-1 block text-xs text-slate-500">Paste one screenshot URL per line. These appear on the product detail page.</span>
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">Demo media URLs</span>
          <textarea name="media_gallery_urls" rows={4} defaultValue={asset.media_gallery_urls || ""} placeholder={"https://youtube.com/watch?v=demo-video-id\nhttps://res.cloudinary.com/.../video/upload/demo-output.mp4"} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
          <span className="mt-1 block text-xs text-slate-500">Paste one demo video or output preview URL per line. YouTube and direct MP4/WebM links are shown as playable previews.</span>
        </label>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex items-center gap-3 rounded border border-white/10 bg-black/30 px-3 py-3">
            <input name="is_published" type="checkbox" defaultChecked={asset.is_published !== false} />
            <span>Visible to users</span>
          </label>
          <label className="flex items-center gap-3 rounded border border-white/10 bg-black/30 px-3 py-3">
            <input name="is_featured" type="checkbox" defaultChecked={asset.is_featured} />
            <span>Feature on homepage</span>
          </label>
          <label className="flex items-center gap-3 rounded border border-white/10 bg-black/30 px-3 py-3">
            <input name="is_upcoming" type="checkbox" defaultChecked={asset.is_upcoming} />
            <span>Upcoming product / coming soon</span>
          </label>
        </div>

        {/* Product Distribution Control */}
        <div className="space-y-3 rounded-lg border border-rose-500/35 bg-rose-950/20 p-4 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-rose-300 flex items-center gap-2">
                <span>🛑</span> Product Distribution Control
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Stop new purchases while keeping this product visible in the store with a customer notice.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 rounded-lg border border-rose-500/40 bg-black/40 px-3.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={distributionStopped}
                onChange={(e) => setDistributionStopped(e.target.checked)}
                className="h-4 w-4 accent-rose-500"
              />
              <span className="text-sm font-bold text-white">Stop Purchases / Distribution</span>
            </label>
          </div>
          {distributionStopped ? (
            <div className="grid gap-3 md:grid-cols-2 pt-2 border-t border-rose-500/20">
              <label className="block">
                <span className="text-xs font-semibold text-rose-200">Status Badge Label</span>
                <input
                  type="text"
                  value={distributionStoppedReason}
                  onChange={(e) => setDistributionStoppedReason(e.target.value)}
                  placeholder="Distribution Stopped"
                  className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
                />
              </label>
              <div className="flex items-center rounded border border-white/10 bg-black/30 px-3 py-2">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={distributionStopDownloads}
                    onChange={(e) => setDistributionStopDownloads(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-rose-500"
                  />
                  <div>
                    <span className="text-xs font-semibold text-rose-200 block">Also pause downloads for existing owners</span>
                    <span className="text-[11px] text-slate-400">Leave unchecked so past buyers can still download their files.</span>
                  </div>
                </label>
              </div>
              <label className="block md:col-span-2">
                <span className="text-xs font-semibold text-rose-200">Customer Notice Message</span>
                <textarea
                  rows={2}
                  value={distributionStoppedMessage}
                  onChange={(e) => setDistributionStoppedMessage(e.target.value)}
                  placeholder="New purchases for this product are temporarily paused by the creator."
                  className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
                />
              </label>
            </div>
          ) : null}
        </div>

        {/* Associated Name Board Template Selector */}
        <div className="space-y-3 rounded-lg border border-rail-amber/30 bg-rail-amber/5 p-4 md:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-rail-amber flex items-center gap-2">
              <span>🚂</span> Associated Name Board / LED Studio Template
            </h2>
            {selectedBoardTemplateId && (
              <span className="text-xs font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-800/40 px-2 py-0.5 rounded">
                Linked: {selectedBoardTemplateId}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Link this trainset asset to its official LED destination board or coach nameboard template. When users visit this trainset on the website, they will see a direct link to customize and export the matching 3D texture in the Board Studio.
          </p>
          <select
            value={selectedBoardTemplateId}
            onChange={(e) => setSelectedBoardTemplateId(e.target.value)}
            className="w-full rounded border border-white/10 bg-black/40 px-3 py-3 text-sm text-white focus:outline-none focus:border-rail-amber"
          >
            <option value="">-- No Associated Name Board Template --</option>
            {boardTemplates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} ({tpl.category || 'Board'}) {tpl.target_texture_name ? `[Texture: ${tpl.target_texture_name}.dds]` : ''}
              </option>
            ))}
          </select>

          {selectedBoardTemplateId && (
            <div className="space-y-3">
              <label className="flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 cursor-pointer hover:bg-emerald-500/15 transition-colors">
                <input
                  type="checkbox"
                  name="bundle_board_template_free"
                  checked={bundleBoardTemplateFree}
                  onChange={(e) => setBundleBoardTemplateFree(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-emerald-500 cursor-pointer"
                />
                <div>
                  <span className="text-sm font-bold text-emerald-300 flex items-center gap-1.5">
                    <span>🎁</span> Give Name Board Template FREE with this Asset (Whole Pack Bundle)
                  </span>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                    When enabled, buyers of this asset automatically unlock this matching Name Board template for free in the Board Studio without paying anything extra!
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-lg border border-sky-500/30 bg-sky-500/10 p-3.5 cursor-pointer hover:bg-sky-500/15 transition-colors">
                <input
                  type="checkbox"
                  name="allow_separate_board_purchase"
                  checked={allowSeparateBoardPurchase}
                  onChange={(e) => setAllowSeparateBoardPurchase(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-sky-500 cursor-pointer"
                />
                <div>
                  <span className="text-sm font-bold text-sky-300 flex items-center gap-1.5">
                    <span>🛒</span> Allow Separate Board Purchase (Show &quot;Buy Board Separately&quot; Option)
                  </span>
                  <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                    If checked, customers can also buy the board separately on its own. <strong>If unchecked</strong>, the &quot;Buy Board Separately&quot; option and standalone price are hidden because the board is included exclusively as part of the whole pack.
                  </p>
                </div>
              </label>
            </div>
          )}
        </div>
        <div className="space-y-4 rounded border border-emerald-400/20 bg-emerald-400/5 p-4 md:col-span-2">
          <h2 className="font-semibold text-emerald-300">Deal Open / Close</h2>
          <label className="flex items-center gap-3 rounded border border-white/10 bg-black/30 px-3 py-3">
            <input name="deal_is_open" type="checkbox" defaultChecked={asset.deal_is_open} />
            <span>Deal open - show launch offer badge to users</span>
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm text-slate-300">Deal title</span>
              <input name="deal_title" defaultValue={asset.deal_title || "Launch Offer"} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
            </label>
            <label className="block">
              <span className="text-sm text-slate-300">Deal badge</span>
              <input name="deal_badge" defaultValue={asset.deal_badge || "Limited Time"} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
            </label>
            <label className="block">
              <span className="text-sm text-slate-300">Deal status text</span>
              <input name="deal_status_text" defaultValue={asset.deal_status_text || ""} placeholder="Offer closes soon" className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
            </label>
            <div className="hidden md:block" />
            <label className="block">
              <span className="text-sm text-emerald-300 font-medium">⏱️ Deal Starts At (Optional Countdown)</span>
              <input name="deal_starts_at" type="datetime-local" defaultValue={formatDateTimeLocal(asset.deal_starts_at)} className="mt-2 w-full rounded border border-emerald-400/30 bg-black/40 px-3 py-3" />
              <span className="mt-1 block text-xs text-slate-400">Shows &quot;Special Offer Starts In&quot; countdown before the deal opens.</span>
            </label>
            <label className="block">
              <span className="text-sm text-emerald-300 font-medium">⏳ Deal Closes At (Optional Countdown)</span>
              <input name="deal_ends_at" type="datetime-local" defaultValue={formatDateTimeLocal(asset.deal_ends_at)} className="mt-2 w-full rounded border border-emerald-400/30 bg-black/40 px-3 py-3" />
              <span className="mt-1 block text-xs text-slate-400">Shows &quot;Special Offer Ends In&quot; countdown until the deal closes.</span>
            </label>
          </div>
        </div>
        <div className="space-y-4 rounded border border-rail-amber/20 bg-rail-amber/5 p-4 md:col-span-2">
          <h2 className="font-semibold text-rail-amber">Coming Soon Banner</h2>
          <label className="block">
            <span className="text-sm text-slate-300">Coming Soon Banner Title</span>
            <input name="coming_soon_banner_title" defaultValue={asset.coming_soon_banner_title || "Vande Bharat Express Train Pack"} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
          </label>
          <label className="block">
            <span className="text-sm text-slate-300">Coming Soon Message</span>
            <textarea
              name="coming_soon_message"
              rows={8}
              defaultValue={asset.coming_soon_message || `The highly detailed Indian Railways Vande Bharat Express Train Pack for MSTS and Open Rails is coming soon.\n\nFeatures include:\n- Detailed exterior and interior\n- Fully functional cab view\n- Working door animations\n- Custom sounds\n- Night textures\n- Realistic lighting\n- Open Rails compatibility\n\nStay tuned for the official release.`}
              className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3"
            />
          </label>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm text-slate-300">Button Text</span>
              <input name="coming_soon_button_text" defaultValue={asset.coming_soon_button_text || "Notify Me"} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
            </label>
            <label className="block">
              <span className="text-sm text-slate-300">Homepage Badge</span>
              <input name="coming_soon_badge" defaultValue={asset.coming_soon_badge || "COMING SOON"} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-sm text-slate-300">Official General Release Date & Time</span>
              <input
                name="release_date"
                type="datetime-local"
                defaultValue={formatDateTimeLocal(asset.release_date)}
                className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3"
              />
              <span className="mt-1 block text-xs text-slate-500">
                When this product officially launches for all public customers.
              </span>
            </label>
            <label className="block">
              <span className="text-sm text-slate-300">Product Status Text</span>
              <input name="coming_soon_status_text" defaultValue={asset.coming_soon_status_text || "Release Date: To Be Announced"} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
              <span className="mt-1 block text-xs text-slate-500">
                Shown to customers (e.g. &quot;Release Date: To Be Announced&quot;).
              </span>
            </label>
          </div>
        </div>

        {/* Early Access & Customer Loyalty Perks Section */}
        <div className="space-y-4 rounded border border-purple-500/30 bg-purple-500/5 p-5 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-500/20 pb-3">
            <div>
              <h2 className="text-lg font-bold text-purple-300 flex items-center gap-2">
                <span>⭐ Early Access & Customer Loyalty Perks</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Reward previous customers (who bought specific products) with early access to upcoming releases and/or exclusive discounts.
              </p>
            </div>
            <label className="flex items-center gap-2 rounded bg-purple-950/60 border border-purple-500/40 px-3 py-1.5 cursor-pointer hover:bg-purple-900/60">
              <input
                type="checkbox"
                checked={earlyAccessEnabled}
                onChange={(e) => setEarlyAccessEnabled(e.target.checked)}
                className="rounded accent-purple-500"
              />
              <span className="text-xs font-semibold text-purple-200">
                {earlyAccessEnabled ? "Feature ENABLED" : "Feature DISABLED"}
              </span>
            </label>
          </div>

          {earlyAccessEnabled ? (
            <div className="space-y-4 pt-1">
              {/* Prerequisite Products Selection */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-slate-200">
                    Selected Qualifying Product(s)
                  </span>
                  <span className="text-xs text-purple-300">
                    {earlyAccessRequiredAssets.length === 0
                      ? "None selected (Any prior purchase qualifies)"
                      : `${earlyAccessRequiredAssets.length} product(s) selected`}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-2">
                  Check the product(s) that the customer must have previously purchased to unlock these perks:
                </p>
                <div className="max-h-48 overflow-y-auto rounded border border-white/10 bg-black/40 p-2 space-y-1">
                  {availableAssets
                    .filter((a) => a.id !== Number(assetId))
                    .map((item) => {
                      const checked = earlyAccessRequiredAssets.includes(item.id);
                      return (
                        <label
                          key={item.id}
                          className={`flex items-center justify-between p-2 rounded cursor-pointer text-xs transition ${
                            checked ? "bg-purple-900/40 border border-purple-500/40" : "hover:bg-white/5"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setEarlyAccessRequiredAssets([...earlyAccessRequiredAssets, item.id]);
                                } else {
                                  setEarlyAccessRequiredAssets(earlyAccessRequiredAssets.filter((id) => id !== item.id));
                                }
                              }}
                              className="rounded accent-purple-500"
                            />
                            <span className="font-medium text-white">{item.title}</span>
                            <span className="text-slate-400">({item.category?.name || "Category"})</span>
                          </div>
                          <span className="text-slate-300 font-mono">
                            {item.is_free ? "Free" : `₹${item.price}`}
                          </span>
                        </label>
                      );
                    })}
                  {availableAssets.filter((a) => a.id !== Number(assetId)).length === 0 && (
                    <p className="text-xs text-slate-500 p-2">No other products found.</p>
                  )}
                </div>
              </div>

              {/* Perks Options (The 4 combinations requested by user) */}
              <div className="grid gap-3 md:grid-cols-2 pt-2 border-t border-purple-500/20">
                <label className="flex items-start gap-3 rounded border border-white/10 bg-black/30 p-3 cursor-pointer hover:bg-black/40">
                  <input
                    type="checkbox"
                    checked={earlyAccessHasAccess}
                    onChange={(e) => setEarlyAccessHasAccess(e.target.checked)}
                    className="mt-1 rounded accent-purple-500"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-white">1. Grant Early Access</span>
                    <span className="block text-xs text-slate-400 mt-0.5">
                      Eligible buyers can purchase & download this product before official release while it is marked as Upcoming.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded border border-white/10 bg-black/30 p-3 cursor-pointer hover:bg-black/40">
                  <input
                    type="checkbox"
                    checked={earlyAccessHasDiscount}
                    onChange={(e) => setEarlyAccessHasDiscount(e.target.checked)}
                    className="mt-1 rounded accent-purple-500"
                  />
                  <div>
                    <span className="block text-sm font-semibold text-white">2. Grant Exclusive Discount</span>
                    <span className="block text-xs text-slate-400 mt-0.5">
                      Eligible buyers receive a special loyalty/early-access discount on this product.
                    </span>
                  </div>
                </label>
              </div>

              {/* Mode Summary Indicator */}
              <div className="rounded bg-black/30 p-2.5 text-xs">
                {earlyAccessHasAccess && earlyAccessHasDiscount ? (
                  <p className="text-emerald-400 font-medium">
                    🌟 Active Mode: <strong>BOTH Early Access AND Discount</strong> will be granted to eligible buyers.
                  </p>
                ) : earlyAccessHasAccess ? (
                  <p className="text-amber-400 font-medium">
                    🚀 Active Mode: <strong>ONLY Early Access</strong> is granted (eligible buyers can buy early at regular price).
                  </p>
                ) : earlyAccessHasDiscount ? (
                  <p className="text-cyan-400 font-medium">
                    🏷️ Active Mode: <strong>ONLY Discount</strong> is granted (eligible buyers get discount, but cannot buy early while upcoming).
                  </p>
                ) : (
                  <p className="text-red-400 font-medium">
                    ⚠️ Active Mode: <strong>NEITHER perk selected</strong>. Enable at least one perk above or turn off the feature.
                  </p>
                )}
              </div>

              {/* Discount inputs if discount is enabled */}
              {earlyAccessHasDiscount ? (
                <div className="grid gap-4 md:grid-cols-2 rounded border border-purple-500/20 bg-purple-950/20 p-3">
                  <label className="block">
                    <span className="text-xs text-slate-300">Discount Percentage (%)</span>
                    <input
                      type="number"
                      min="1"
                      max="99"
                      value={earlyAccessDiscountPercent || ""}
                      onChange={(e) => setEarlyAccessDiscountPercent(Number(e.target.value))}
                      placeholder="e.g. 20 for 20% off"
                      className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-slate-300">Or Explicit Price in ₹ / INR (Optional Override)</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={earlyAccessPrice}
                      onChange={(e) => setEarlyAccessPrice(e.target.value)}
                      placeholder="e.g. 199.00"
                      className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                    />
                  </label>
                  <div className="md:col-span-2 text-xs text-purple-300">
                    💡 <strong>Live calculation:</strong> Regular price ₹{asset.price} →{" "}
                    {earlyAccessPrice && Number(earlyAccessPrice) > 0 ? (
                      <span>
                        Eligible buyers pay: <strong>₹{Number(earlyAccessPrice).toFixed(2)}</strong> (saves ₹
                        {Math.max(0, Number(asset.price) - Number(earlyAccessPrice)).toFixed(2)})
                      </span>
                    ) : earlyAccessDiscountPercent > 0 ? (
                      <span>
                        Eligible buyers pay:{" "}
                        <strong>
                          ₹{(Number(asset.price) * (1 - earlyAccessDiscountPercent / 100)).toFixed(2)}
                        </strong>{" "}
                        ({earlyAccessDiscountPercent}% off, saves ₹
                        {(Number(asset.price) * (earlyAccessDiscountPercent / 100)).toFixed(2)})
                      </span>
                    ) : (
                      <span>Set a discount percentage or explicit price above.</span>
                    )}
                  </div>
                </div>
              ) : null}

              {/* VIP Early Access Date & Time Scheduling */}
              <div className="grid gap-4 md:grid-cols-2 rounded border border-purple-500/20 bg-purple-950/20 p-3.5">
                <label className="block">
                  <span className="text-xs font-semibold text-purple-200">
                    VIP Early Access Starts At
                  </span>
                  <input
                    type="datetime-local"
                    value={earlyAccessStartsAt}
                    onChange={(e) => setEarlyAccessStartsAt(e.target.value)}
                    className="mt-1.5 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    When eligible VIPs can begin purchasing/downloading before official release.
                  </span>
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-purple-200">
                    VIP Early Access Ends At (Optional)
                  </span>
                  <input
                    type="datetime-local"
                    value={earlyAccessEndsAt}
                    onChange={(e) => setEarlyAccessEndsAt(e.target.value)}
                    className="mt-1.5 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    Leave empty to keep early access open until general release.
                  </span>
                </label>
              </div>

              {/* Badge & Custom note */}
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="text-xs text-slate-300">Early Access Badge</span>
                  <input
                    type="text"
                    value={earlyAccessBadge}
                    onChange={(e) => setEarlyAccessBadge(e.target.value)}
                    placeholder="VIP Early Access"
                    className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-300">Custom Message for Customers (Optional)</span>
                  <input
                    type="text"
                    value={earlyAccessMessage}
                    onChange={(e) => setEarlyAccessMessage(e.target.value)}
                    placeholder="Exclusive early access & loyalty discount for existing customers."
                    className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                  />
                </label>
              </div>
            </div>
          ) : null}
        </div>

        {/* Pre-Booking (Pre-Order) & Early Access Download Schedule */}
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-4 md:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-cyan-300">🚀 Pre-Booking (Pre-Order) & Early Download Schedule</span>
                <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-xs font-semibold text-cyan-200">
                  {prebookingEnabled ? "ACTIVE" : "DISABLED"}
                </span>
                {asset.prebooking_count ? (
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-xs font-semibold text-emerald-300">
                    {asset.prebooking_count} Pre-Booked
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Allow customers to pre-order this upcoming asset ahead of release. VIP loyalty discounts automatically stack on top of the pre-booking price.
              </p>
            </div>
            <label className="relative inline-flex cursor-pointer items-center">
              <input
                type="checkbox"
                checked={prebookingEnabled}
                onChange={(e) => setPrebookingEnabled(e.target.checked)}
                className="peer sr-only"
              />
              <div className="peer h-6 w-11 rounded-full bg-slate-700 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:bg-cyan-500 peer-checked:after:translate-x-full" />
            </label>
          </div>

          {prebookingEnabled ? (
            <div className="space-y-4 pt-2 border-t border-cyan-500/20">
              <div className="grid gap-4 md:grid-cols-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-300">Pre-Booking Price (₹ INR)</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prebookingPrice}
                    onChange={(e) => setPrebookingPrice(e.target.value)}
                    placeholder="Leave empty for regular price"
                    className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    Set a promotional pre-order price. VIP discounts stack on this.
                  </span>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-300">Pre-Booking Badge</span>
                  <input
                    type="text"
                    value={prebookingBadge}
                    onChange={(e) => setPrebookingBadge(e.target.value)}
                    placeholder="PRE-BOOKING OPEN"
                    className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    Badge shown on marketplace card & product page.
                  </span>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-300">Pre-Booking Slots Limit</span>
                  <input
                    type="number"
                    min="0"
                    value={prebookingSlots}
                    onChange={(e) => setPrebookingSlots(e.target.value === "" ? "" : Number(e.target.value))}
                    placeholder="0 for unlimited"
                    className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    Max number of pre-orders allowed (0 = no limit).
                  </span>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">Pre-Booking Promo Message</span>
                <input
                  type="text"
                  value={prebookingMessage}
                  onChange={(e) => setPrebookingMessage(e.target.value)}
                  placeholder="Pre-book your copy now to lock in exclusive launch pricing and guarantee day-one access!"
                  className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm"
                />
              </label>

              {/* Pre-Booking Open & Close Window */}
              <div className="grid gap-4 md:grid-cols-2 rounded-lg border border-cyan-500/30 bg-cyan-950/30 p-3.5">
                <label className="block">
                  <span className="text-xs font-semibold text-cyan-200">
                    🟢 Pre-Booking Opens At (Optional Start Timer)
                  </span>
                  <input
                    type="datetime-local"
                    value={prebookingStartsAt}
                    onChange={(e) => setPrebookingStartsAt(e.target.value)}
                    className="mt-1.5 w-full rounded border border-cyan-500/30 bg-black/50 px-3 py-2 text-sm text-cyan-100"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    Shows a &quot;Pre-Booking Opens In&quot; countdown before pre-orders open. Leave empty to open immediately.
                  </span>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-cyan-200">
                    🔴 Pre-Booking Closes At (Optional End Timer)
                  </span>
                  <input
                    type="datetime-local"
                    value={prebookingEndsAt}
                    onChange={(e) => setPrebookingEndsAt(e.target.value)}
                    className="mt-1.5 w-full rounded border border-cyan-500/30 bg-black/50 px-3 py-2 text-sm text-cyan-100"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    Shows a live &quot;Pre-Booking Closes In&quot; countdown and automatically closes pre-booking when expired.
                  </span>
                </label>
              </div>

              {/* Scheduled Pre-booking Download Release Date & Time */}
              <div className="rounded-lg border border-cyan-500/30 bg-cyan-950/40 p-3.5 space-y-3">
                <div className="grid gap-4 md:grid-cols-2">
                  <label className="block">
                    <span className="text-xs font-semibold text-cyan-200">
                      ⏰ Scheduled Pre-Booked Customer Download Unlock (Date & Time)
                    </span>
                    <input
                      type="datetime-local"
                      value={prebookingDownloadUnlockAt}
                      onChange={(e) => setPrebookingDownloadUnlockAt(e.target.value)}
                      className="mt-1.5 w-full rounded border border-cyan-500/30 bg-black/50 px-3 py-2 text-sm text-cyan-100"
                    />
                    <span className="mt-1 block text-xs text-slate-400">
                      Exact schedule when pre-booked customers and VIPs can download (e.g. 24–48 hours before official release).
                    </span>
                  </label>

                  <div className="flex flex-col justify-center rounded border border-white/10 bg-black/30 p-3">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={prebookingDownloadsUnlocked}
                        onChange={(e) => setPrebookingDownloadsUnlocked(e.target.checked)}
                        className="h-4 w-4 rounded border-white/20 bg-black/40 text-cyan-500 focus:ring-cyan-500"
                      />
                      <div>
                        <span className="text-sm font-semibold text-white">⚡ Unlock Downloads Immediately (1-Click Release)</span>
                        <span className="block text-xs text-slate-400">
                          Override schedule: Instantly grant download access to all pre-booked customers right now.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Paid Version Update Settings for Existing Owners */}
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-5 space-y-4 md:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-semibold text-amber-300">
                  ⚡ Paid Version Update for Existing Buyers
                </span>
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-200">
                  {hasPaidUpdate ? "ACTIVE" : "DISABLED"}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                When active, existing owners of previous versions must pay an update fee to download new files. New buyers simply pay the regular asset price.
              </p>
            </div>
            <label className="relative inline-flex cursor-pointer items-center">
              <input
                type="checkbox"
                checked={hasPaidUpdate}
                onChange={(e) => setHasPaidUpdate(e.target.checked)}
                className="peer sr-only"
              />
              <div className="peer h-6 w-11 rounded-full bg-slate-700 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all after:content-[''] peer-checked:bg-amber-500 peer-checked:after:translate-x-full" />
            </label>
          </div>

          {hasPaidUpdate ? (
            <div className="space-y-4 pt-2 border-t border-amber-500/20">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-300">Update Charge for Existing Owners (₹ INR)</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={updatePrice}
                    onChange={(e) => setUpdatePrice(e.target.value)}
                    placeholder="10.00"
                    className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    Price existing customers pay to unlock the updated download (e.g. ₹10.00).
                  </span>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-300">Update Version String (e.g. 2.0.0)</span>
                  <input
                    type="text"
                    value={paidUpdateVersion}
                    onChange={(e) => setPaidUpdateVersion(e.target.value)}
                    placeholder={asset.version || "2.0.0"}
                    className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
                  />
                  <span className="mt-1 block text-xs text-slate-400">
                    Leave blank to use the main asset version ({asset.version}).
                  </span>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">Update Notes / Changelog for Existing Owners</span>
                <textarea
                  value={updateNotes}
                  onChange={(e) => setUpdateNotes(e.target.value)}
                  placeholder="e.g. Added realistic 3D interior, brand new motor sounds, and improved physics for Open Rails."
                  rows={3}
                  className="mt-1 w-full rounded border border-white/10 bg-black/40 px-3 py-2 text-sm text-white"
                />
                <span className="mt-1 block text-xs text-slate-400">
                  Explains what is included in this update when existing owners visit the product page.
                </span>
              </label>
            </div>
          ) : null}
        </div>

        <label className="block">
          <span className="text-sm font-semibold text-slate-200">💻 System Requirements (Markdown)</span>
          <textarea name="requirements" defaultValue={asset.requirements || ""} placeholder="* Microsoft Train Simulator (MSTS) or Open Rails&#10;* Windows 10/11&#10;* At least 2 GB free disk space" rows={5} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 font-mono text-sm" />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-slate-200">🛠️ Installation Steps (Markdown)</span>
          <textarea name="installation_steps" defaultValue={asset.installation_steps || ""} placeholder="1. Download and extract archive.&#10;2. Copy into MSTS\TRAINS\TRAINSET." rows={5} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 font-mono text-sm" />
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm font-semibold text-slate-200">📋 Update Changelog & Release Notes (Markdown)</span>
          <textarea name="changelog" defaultValue={asset.changelog || ""} placeholder="### Version 1.0.0&#10;- Initial public release." rows={5} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 font-mono text-sm" />
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm font-semibold text-slate-200">📘 Official User Manual URL (Direct PDF or Google Drive Link)</span>
          <input name="manual_url" type="url" defaultValue={asset.manual_url || ""} placeholder="https://drive.google.com/... or https://res.cloudinary.com/.../manual.pdf" className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
          <span className="mt-1 block text-xs text-slate-400">Direct link to downloadable or viewable PDF manual. Appears as a 1-click button on product page.</span>
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm font-semibold text-slate-200">📘 Operations Manual & Custom Driver Guide (Markdown)</span>
          <textarea name="manual_content" defaultValue={asset.manual_content || ""} placeholder="### Train Operations Guide&#10;&#10;1. Reverser forward...&#10;2. Pantograph up..." rows={6} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 font-mono text-sm" />
          <span className="mt-1 block text-xs text-slate-400">Custom driving instructions, operating guidelines, and sound configurations for this train.</span>
        </label>
        <ComboPackBuilder
          config={comboConfig}
          onChange={setComboConfig}
          availableAssets={availableAssets}
          boardTemplates={boardTemplates}
          currentAssetId={asset.id}
          sellingPrice={isFree ? 0 : Number(asset.price || 0)}
          realSoldCount={asset.combo_sold_count}
          realSlotsRemaining={asset.combo_real_slots_remaining}
        />
        <Preview3DEditor
          enabled={has3dPreview}
          onEnabledChange={setHas3dPreview}
          variants={preview3dModels}
          onVariantsChange={setPreview3dModels}
          productTitle={asset.title}
        />
        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">Replace ZIP file</span>
          <input name="download_file" type="file" accept=".zip" onChange={(event) => setPackageInfo(fileStatus(event.currentTarget.files?.[0]))} className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3 text-sm" />
          <span className="mt-1 block text-xs text-slate-500">
            Leave empty to keep the current uploaded package. Cloudinary works best with .zip files.
          </span>
          {packageInfo ? <span className="mt-1 block text-xs text-rail-amber">{packageInfo}</span> : null}
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">Manual Cloudinary download URL</span>
          <input name="external_download_url" type="url" defaultValue={asset.external_download_url || ""} placeholder="https://res.cloudinary.com/.../raw/upload/..." className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
          <span className="mt-1 block text-xs text-slate-500">
            For large files, upload the ZIP directly in Cloudinary and paste the secure URL here. Leave empty if you use the uploaded package field.
          </span>
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">Private S3/R2 object key</span>
          <input name="private_download_key" defaultValue={asset.private_download_key || ""} placeholder="assets/gjs-pack-v1.zip" className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
          <span className="mt-1 block text-xs text-slate-500">
            Most secure option for paid files. Upload ZIP to a private S3/R2 bucket and paste only the object key here.
          </span>
        </label>
        <label className="block md:col-span-2">
          <span className="text-sm text-slate-300">Restricted Google Drive file ID</span>
          <input name="google_drive_file_id" defaultValue={asset.google_drive_file_id || ""} placeholder="1AbCDefGhIjKlMnOpQrStUvWxYz" className="mt-2 w-full rounded border border-white/10 bg-black/40 px-3 py-3" />
          <span className="mt-1 block text-xs text-slate-500">
            Keep the Drive file restricted. After payment, the backend grants access only to the logged-in user's email.
          </span>
        </label>
        <div className="flex flex-wrap gap-3 md:col-span-2">
          <button disabled={saving} className="rounded bg-rail-red px-5 py-3 font-semibold disabled:opacity-60">
            {saving ? <Loader2 className="mr-2 inline animate-spin" size={18} /> : <Save className="mr-2 inline" size={18} />}
            {saving ? "Uploading..." : "Save changes"}
          </button>
          <Link href={`/assets/${asset.slug}`} className="rounded border border-rail-amber px-5 py-3 font-semibold text-rail-amber">Preview Product</Link>
          <Link href="/admin-dashboard/assets" className="rounded border border-white/10 px-5 py-3 font-semibold">Back to assets</Link>
        </div>
        {message ? (
          <p className="flex items-center gap-2 text-sm text-slate-300 md:col-span-2">
            {message.includes("completed") ? <CheckCircle2 className="text-emerald-400" size={18} /> : null}
            {message}
          </p>
        ) : null}
      </form>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded border border-white/10 bg-white/[0.03] p-5">
          <h2 className="font-semibold text-white">Notify Me users</h2>
          <p className="mt-1 text-sm text-slate-400">{notifyRequests.length} interested user{notifyRequests.length === 1 ? "" : "s"}</p>
          <div className="mt-4 space-y-3">
            {notifyRequests.length ? notifyRequests.map((item) => (
              <div key={item.id} className="rounded border border-white/10 bg-black/20 p-3 text-sm">
                <p className="font-semibold">{item.email}</p>
                <p className="text-xs text-slate-400">{new Date(item.created_at).toLocaleString("en-IN")}</p>
              </div>
            )) : <p className="text-sm text-slate-400">No Notify Me requests yet.</p>}
          </div>
        </div>
        <div className="rounded border border-white/10 bg-white/[0.03] p-5">
          <h2 className="font-semibold text-white">Download history</h2>
          <p className="mt-1 text-sm text-slate-400">{downloadHistory.length} download record{downloadHistory.length === 1 ? "" : "s"}</p>
          <div className="mt-4 space-y-3">
            {downloadHistory.length ? downloadHistory.slice(0, 10).map((item) => (
              <div key={item.id} className="rounded border border-white/10 bg-black/20 p-3 text-sm">
                <p className="font-semibold">{item.user?.email || item.user?.username || "User"}</p>
                <p className="text-xs text-slate-400">{new Date(item.downloaded_at).toLocaleString("en-IN")} {item.ip_address ? `/ ${item.ip_address}` : ""}</p>
              </div>
            )) : <p className="text-sm text-slate-400">No downloads yet.</p>}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

function fileStatus(file?: File) {
  if (!file) return "";
  const sizeMb = file.size / (1024 * 1024);
  return `Selected: ${file.name} (${sizeMb.toFixed(sizeMb >= 10 ? 0 : 1)} MB)`;
}

