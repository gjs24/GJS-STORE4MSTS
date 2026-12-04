"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, Download, FileText, PackageCheck, Printer, ShoppingCart, Sparkles, TrainFront, Trash2 } from "lucide-react";
import { PriceDisplay } from "@/components/price-display";
import { formatVersion, type Asset, type AssetFeatureAddon } from "@/lib/api";
import { downloadAsset, downloadAddon, downloadInvoice, removeFromWishlist, type DownloadLog, type StoreOrder, type WishlistItem, userGet, verifyPayment } from "@/lib/store-api";

type AccountListProps = {
  type: "purchases" | "downloads" | "wishlist";
};

type Row = {
  id: number;
  orderType?: "BASE" | "UPGRADE" | "BUNDLE";
  isBundle?: boolean;
  asset?: Asset | null;
  assetAddon?: AssetFeatureAddon | null;
  unlockedAddons?: AssetFeatureAddon[];
  boardTemplate?: {
    id: string;
    name: string;
    category?: string;
    price?: number | string;
    is_paid?: boolean;
    background_image_url?: string;
  } | null;
  amount?: string;
  currency?: string;
  meta: string;
  status?: string;
  downloadEnabled?: boolean;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function AccountList({ type }: AccountListProps) {
  const [rows, setRows] = useState<Row[]>([]);
  const [message, setMessage] = useState("Loading your library...");
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    const path = type === "purchases" ? "/user/purchases/" : type === "downloads" ? "/user/downloads/" : "/wishlist/";
    const loadRows = () => userGet<Array<StoreOrder | DownloadLog | WishlistItem>>(path)
      .then((data) => {
        const nextRows = data.map((item) => {
          let downloadEnabled = false;
          if (type === "purchases") {
            downloadEnabled = "download_enabled" in item ? Boolean(item.download_enabled) : false;
          } else if (type === "downloads") {
            downloadEnabled = true;
          } else if (type === "wishlist") {
            downloadEnabled = "download_enabled" in item ? Boolean(item.download_enabled) : Boolean(item.asset?.is_free);
          }

          const order = item as StoreOrder;
          const isBoard = Boolean(order.board_template);
          return {
            id: item.id,
            orderType: order.order_type,
            isBundle: order.is_bundle,
            asset: "asset" in item ? (item as any).asset : null,
            assetAddon: order.asset_addon || null,
            unlockedAddons: order.unlocked_addons || [],
            boardTemplate: isBoard ? order.board_template : null,
            amount: "amount" in item ? (item as StoreOrder).amount : undefined,
            currency: "currency" in item ? (item as StoreOrder).currency : "INR",
            meta:
              type === "purchases"
                ? `Purchased ${formatDate((item as StoreOrder).created_at)}`
                : type === "downloads"
                  ? `Downloaded ${formatDate((item as DownloadLog).downloaded_at)}`
                  : `Saved ${formatDate((item as WishlistItem).created_at)}`,
            status: "status" in item ? item.status : undefined,
            downloadEnabled,
          };
        });
        setRows(nextRows);
        setMessage(nextRows.length ? "" : "No items yet. Browse the marketplace to build your simulator library.");
      })
      .catch((error) => setMessage(error instanceof Error ? error.message : "Please login to view this page."));
    const verifyReturnedOrder = async () => {
      if (type !== "purchases") return;
      const rawOrderId = new URLSearchParams(window.location.search).get("order_id")?.trim() || "";
      if (!rawOrderId) return;
      setMessage("Confirming payment...");
      try {
        const order = await verifyPayment(rawOrderId);
        setMessage(order.download_enabled ? "Payment confirmed. Download access is ready." : "Payment is not confirmed yet. Please refresh in a moment.");
        window.history.replaceState(null, "", window.location.pathname);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Could not confirm payment yet.");
      }
    };
    verifyReturnedOrder().finally(loadRows);
    if (type !== "purchases") return;
    const interval = window.setInterval(loadRows, 10000);
    return () => window.clearInterval(interval);
  }, [type]);

  async function handleDownload(asset: Asset) {
    setBusyId(asset.id);
    setMessage("Preparing secure download...");
    try {
      const download = await downloadAsset(asset.id);
      setMessage("Download ready. Starting package download...");
      const link = document.createElement("a");
      link.href = download.url;
      link.download = download.filename || `${asset.slug}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (download.revoke) setTimeout(download.revoke, 1000);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Could not start download.";
      if (errMsg.toLowerCase().includes("update")) {
        setRows((prev) =>
          prev.map((r) =>
            r.asset?.id === asset.id
              ? { ...r, asset: { ...r.asset, user_requires_update: true } }
              : r
          )
        );
      }
      setMessage(errMsg);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownloadAddon(addon: AssetFeatureAddon) {
    setBusyId(addon.id);
    setMessage(`Preparing secure download for ${addon.title}...`);
    try {
      const download = await downloadAddon(addon.id);
      setMessage(`Download ready for ${addon.title}. Starting download...`);
      const link = document.createElement("a");
      link.href = download.url;
      link.download = download.filename || `${addon.slug || "addon"}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (download.revoke) setTimeout(download.revoke, 1000);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start addon download.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleInvoice(orderId: number, openForPrint = false) {
    setBusyId(orderId);
    setMessage(openForPrint ? "Opening printable invoice..." : "Preparing invoice...");
    try {
      const invoice = await downloadInvoice(orderId);
      if (openForPrint) {
        const win = window.open(invoice.url, "_blank");
        if (win) {
          setMessage("Invoice opened in new tab — press Ctrl+P or click Print.");
          if (invoice.revoke) setTimeout(invoice.revoke, 60000);
          return;
        }
      }
      const link = document.createElement("a");
      link.href = invoice.url;
      link.download = invoice.filename || `GJS-${orderId}-invoice.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (invoice.revoke) setTimeout(invoice.revoke, 1000);
      setMessage("Invoice download started.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not download invoice.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveWishlist(wishlistId: number) {
    setBusyId(wishlistId);
    try {
      await removeFromWishlist(wishlistId);
      setRows((current) => current.filter((r) => r.id !== wishlistId));
      setMessage("Item removed from your wishlist.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not remove item from wishlist.");
    } finally {
      setBusyId(null);
    }
  }

  if (message && rows.length === 0) {
    return (
      <div className="rounded border border-white/10 bg-white/[0.03] p-6 text-slate-300">
        <p>{message}</p>
        <Link href="/assets" className="mt-4 inline-flex rounded bg-rail-red px-4 py-2 text-sm font-semibold text-white">
          Browse assets
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {message ? <p className="rounded border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-300">{message}</p> : null}
      <div className="grid gap-4">
        {rows.map((row) => (
          <div key={row.id} className="grid gap-4 rounded border border-white/10 bg-white/[0.03] p-4 md:grid-cols-[1fr_auto] md:items-center">
            {row.boardTemplate ? (
              <div>
                <p className="text-xs font-semibold uppercase text-rail-amber">{row.boardTemplate.category || "Railway Name Board"}</p>
                <Link href={`/board-studio?template=${row.boardTemplate.id}`} className="mt-1 block text-lg font-semibold text-white hover:text-rail-amber">
                  {row.boardTemplate.name}
                </Link>
                <p className="mt-2 text-sm text-slate-400">{row.meta}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
                  <span className="rounded border border-white/10 px-2 py-1">1024×1024 Texture</span>
                  <span className="rounded border border-white/10 px-2 py-1">DDS & PNG</span>
                  <span className="rounded border border-white/10 px-2 py-1">₹{row.amount || row.boardTemplate.price || "0.00"}</span>
                  {row.status ? <span className="rounded border border-white/10 px-2 py-1">{row.status}</span> : null}
                </div>
              </div>
            ) : row.assetAddon ? (
              <div>
                <p className="text-xs font-semibold uppercase text-amber-400">Feature Upgrade</p>
                <Link href={row.asset ? `/assets/${row.asset.slug}` : "#"} className="mt-1 block text-lg font-semibold text-white hover:text-rail-amber">
                  {row.assetAddon.title}
                </Link>
                <p className="mt-1 text-xs text-slate-300">
                  Add-on for {row.asset?.title || "Product"}
                </p>
                <p className="mt-2 text-sm text-slate-400">{row.meta}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
                  <span className="rounded border border-white/10 px-2 py-1">v{row.assetAddon.version}</span>
                  {row.assetAddon.file_size ? <span className="rounded border border-white/10 px-2 py-1">{row.assetAddon.file_size}</span> : null}
                  <span className="rounded border border-white/10 px-2 py-1">₹{row.amount || row.assetAddon.upgrade_price}</span>
                  {row.status ? <span className="rounded border border-white/10 px-2 py-1">{row.status}</span> : null}
                  <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-amber-300 font-semibold">
                    {row.assetAddon.badge || "UPGRADE"}
                  </span>
                </div>
              </div>
            ) : row.asset ? (
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold uppercase text-rail-amber">{row.asset.category?.name}</p>
                  {row.isBundle && (
                    <span className="rounded bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300 uppercase">
                      Complete Bundle
                    </span>
                  )}
                </div>
                <Link href={`/assets/${row.asset.slug}`} className="mt-1 block text-lg font-semibold text-white hover:text-rail-amber">
                  {row.asset.title}
                </Link>
                <p className="mt-2 text-sm text-slate-400">{row.meta}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
                  <span className="rounded border border-white/10 px-2 py-1">{formatVersion(row.asset.version)}</span>
                  <span className="rounded border border-white/10 px-2 py-1">{row.asset.file_size}</span>
                  <span className="rounded border border-white/10 px-2 py-1"><PriceDisplay asset={row.asset} compact /></span>
                  {row.status ? <span className="rounded border border-white/10 px-2 py-1">{row.status}</span> : null}
                  {row.asset.distribution_stopped ? (
                    <span className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-1 font-semibold text-rose-200">
                      {row.asset.distribution_stopped_reason || "Distribution Stopped"}
                    </span>
                  ) : null}
                  {row.asset.board_template && (row.asset.bundle_board_template_free || (row.asset.board_template as any).is_bundled_free) && (
                    <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-emerald-300 font-semibold flex items-center gap-1">
                      <span>🎁</span> Free Name Board: {row.asset.board_template.name}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <p className="text-xs font-semibold uppercase text-rail-amber">Store Item</p>
                <p className="mt-1 text-lg font-semibold text-white">Order #{row.id}</p>
                <p className="mt-2 text-sm text-slate-400">{row.meta}</p>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {type === "wishlist" && row.asset && (
                <>
                  <Link
                    href={`/assets/${row.asset.slug}`}
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/20 hover:text-white"
                  >
                    <ShoppingCart size={15} />
                    <span>View Product</span>
                  </Link>

                  {row.downloadEnabled ? (
                    <button
                      onClick={() => handleDownload(row.asset!)}
                      disabled={busyId === row.asset.id || Boolean(row.asset.distribution_stopped && row.asset.distribution_stop_downloads)}
                      className="flex items-center gap-1.5 rounded-lg bg-rail-red px-3.5 py-2 text-xs font-bold text-white shadow-glow transition-all hover:bg-rail-red/90 disabled:opacity-60"
                    >
                      <Download size={15} />
                      <span>
                        {row.asset.distribution_stopped && row.asset.distribution_stop_downloads
                          ? "Downloads Paused"
                          : "Download"}
                      </span>
                    </button>
                  ) : row.asset.distribution_stopped ? (
                    <span className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-200">
                      Purchases Paused
                    </span>
                  ) : !row.asset.is_upcoming ? (
                    <Link
                      href={`/assets/${row.asset.slug}`}
                      className="flex items-center gap-1.5 rounded-lg bg-rail-red px-3.5 py-2 text-xs font-bold text-white shadow-glow transition-all hover:bg-rail-red/90"
                    >
                      <span>Buy {row.asset.is_free ? "Free" : `₹${row.asset.price}`}</span>
                    </Link>
                  ) : null}

                  <button
                    onClick={() => handleRemoveWishlist(row.id)}
                    disabled={busyId === row.id}
                    className="flex items-center gap-1 rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/10 disabled:opacity-50"
                    title="Remove from wishlist"
                  >
                    <Trash2 size={14} />
                    <span>Remove</span>
                  </button>
                </>
              )}

              {type === "purchases" && (
                <>
                  {row.downloadEnabled && (
                    <>
                      <button
                        onClick={() => handleInvoice(row.id)}
                        disabled={busyId === row.id}
                        className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/20 hover:text-white disabled:opacity-60"
                      >
                        <FileText size={15} />
                        <span>Invoice</span>
                      </button>
                      <button
                        onClick={() => handleInvoice(row.id, true)}
                        disabled={busyId === row.id}
                        className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/20 hover:text-white disabled:opacity-60"
                        title="Open & Print Invoice"
                      >
                        <Printer size={15} />
                        <span>Print</span>
                      </button>
                    </>
                  )}

                  {row.assetAddon ? (
                    row.downloadEnabled ? (
                      <button
                        onClick={() => handleDownloadAddon(row.assetAddon!)}
                        disabled={busyId === row.assetAddon.id}
                        className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 px-3.5 py-2 text-xs font-bold text-white shadow-glow transition-all hover:from-amber-500 hover:to-orange-500 disabled:opacity-60"
                      >
                        <Download size={15} />
                        <span>Download Add-on</span>
                      </button>
                    ) : (
                      <span className="rounded-lg border border-rail-amber/30 bg-rail-amber/10 px-3 py-1.5 text-xs font-semibold text-rail-amber">
                        Payment Pending
                      </span>
                    )
                  ) : row.boardTemplate ? (
                    row.downloadEnabled ? (
                      <Link
                        href={`/board-studio?template=${row.boardTemplate.id}`}
                        className="flex items-center gap-1.5 rounded-lg bg-rail-red px-3.5 py-2 text-xs font-bold text-white shadow-glow transition-all hover:bg-rail-red/90"
                      >
                        <TrainFront size={15} />
                        <span>Customize in Studio</span>
                      </Link>
                    ) : (
                      <span className="rounded-lg border border-rail-amber/30 bg-rail-amber/10 px-3 py-1.5 text-xs font-semibold text-rail-amber">
                        Payment Pending
                      </span>
                    )
                  ) : row.asset ? (
                    row.downloadEnabled ? (
                      <>
                        {row.asset.distribution_stopped && row.asset.distribution_stop_downloads ? (
                          <span className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2 text-xs font-bold text-rose-200">
                            Downloads Paused
                          </span>
                        ) : row.asset.user_requires_update ? (
                          row.asset.distribution_stopped ? (
                            <span className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2 text-xs font-bold text-rose-200">
                              Update Purchases Paused
                            </span>
                          ) : (
                            <Link
                              href={`/assets/${row.asset.slug}`}
                              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 px-3.5 py-2 text-xs font-bold text-white shadow-glow transition-all hover:from-amber-500 hover:to-orange-500"
                            >
                              <Sparkles size={15} />
                              <span>Unlock {formatVersion(row.asset.paid_update_version || row.asset.version)} (₹{row.asset.update_price || "10"})</span>
                            </Link>
                          )
                        ) : row.asset.is_combo_pack && !row.asset.has_file ? (
                          <Link
                            href={`/assets/${row.asset.slug}#combo-pack-items`}
                            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 px-3.5 py-2 text-xs font-bold text-white shadow-glow transition-all hover:from-indigo-500 hover:to-purple-500"
                          >
                            <PackageCheck size={15} />
                            <span>Open Pack Items ({row.asset.combo_items_summary?.length || row.asset.combo_items?.length || 0})</span>
                          </Link>
                        ) : (
                          <button
                            onClick={() => handleDownload(row.asset!)}
                            disabled={busyId === row.asset.id}
                            className="flex items-center gap-1.5 rounded-lg bg-rail-red px-3.5 py-2 text-xs font-bold text-white shadow-glow transition-all hover:bg-rail-red/90 disabled:opacity-60"
                          >
                            <PackageCheck size={15} />
                            <span>Download</span>
                          </button>
                        )}
                        <Link
                          href={`/assets/${row.asset.slug}#specifications`}
                          className="flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-950/20 px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-900/40"
                          title="View Operating Manual & Controls Guide"
                        >
                          <BookOpen size={14} className="text-cyan-400" />
                          <span>Manual & Controls</span>
                        </Link>
                        {row.unlockedAddons && row.unlockedAddons.map((addon) => {
                          const addonDownloadsPaused = Boolean(row.asset?.distribution_stopped && row.asset?.distribution_stop_downloads);
                          return (
                            <button
                              key={addon.id}
                              onClick={() => handleDownloadAddon(addon)}
                              disabled={busyId === addon.id || addonDownloadsPaused}
                              className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-orange-600 px-3.5 py-2 text-xs font-bold text-white shadow-glow transition-all hover:from-amber-500 hover:to-orange-500 disabled:opacity-50"
                              title={addonDownloadsPaused ? "Downloads temporarily paused" : `Download ${addon.title}`}
                            >
                              <Download size={15} />
                              <span>{addonDownloadsPaused ? `${addon.title} (Paused)` : addon.title}</span>
                            </button>
                          );
                        })}
                        {row.asset.board_template && (row.asset.bundle_board_template_free || (row.asset.board_template as any).is_bundled_free) && (
                          <Link
                            href={`/board-studio?template=${row.asset.board_template.id}`}
                            className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-500/25"
                            title="Open free included Name Board in Board Studio"
                          >
                            <TrainFront size={15} />
                            <span>Free Name Board</span>
                          </Link>
                        )}
                      </>
                    ) : (
                      <span className="rounded-lg border border-rail-amber/30 bg-rail-amber/10 px-3 py-1.5 text-xs font-semibold text-rail-amber">
                        Payment Pending
                      </span>
                    )
                  ) : null}
                </>
              )}

              {type === "downloads" && row.asset && (
                <button
                  onClick={() => handleDownload(row.asset!)}
                  disabled={busyId === row.asset.id || Boolean(row.asset.distribution_stopped && row.asset.distribution_stop_downloads)}
                  className="flex items-center gap-1.5 rounded-lg bg-rail-red px-3.5 py-2 text-xs font-bold text-white shadow-glow transition-all hover:bg-rail-red/90 disabled:opacity-60"
                >
                  <Download size={15} />
                  <span>
                    {row.asset.distribution_stopped && row.asset.distribution_stop_downloads
                      ? "Downloads Paused"
                      : "Download Again"}
                  </span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
