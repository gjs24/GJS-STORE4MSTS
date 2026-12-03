import { AssetCard } from "@/components/asset-card";
import { PageShell } from "@/components/page-shell";
import { MarketplaceFilters } from "@/components/marketplace-filters";
import { apiGetFresh, getAssets, getCategories } from "@/lib/api";
import Link from "next/link";
import { ArrowRight, LayoutTemplate, RotateCcw, Sparkles, TrainFront } from "lucide-react";

type AssetsSearchParams = Record<string, string | string[] | undefined>;

type PublicBoardTemplate = {
  id: string;
  name: string;
  category?: string;
  description?: string;
  is_paid?: boolean;
  price?: string | number;
  base_width?: number;
  base_height?: number;
  target_texture_name?: string;
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AssetsPage({ searchParams }: { searchParams: Promise<AssetsSearchParams> }) {
  const params = await searchParams;
  const query = new URLSearchParams();
  ["search", "category", "price", "version", "simulator_type", "upcoming", "deal"].forEach((key) => {
    const value = firstParam(params[key]);
    if (value) query.set(key, value);
  });
  const selectedCategory = firstParam(params.category) || "";
  const isNameboardCategory = selectedCategory === "nameboard" || selectedCategory === "nameboards";
  const searchStr = (firstParam(params.search) || "").trim().toLowerCase();

  const [assets, categories, rawTemplates] = await Promise.all([
    getAssets(`/assets/?${query}`),
    getCategories(),
    isNameboardCategory
      ? apiGetFresh<PublicBoardTemplate[]>("/board-templates/").catch(() => [])
      : Promise.resolve([] as PublicBoardTemplate[]),
  ]);

  const boardTemplates = (Array.isArray(rawTemplates) ? rawTemplates : []).filter((tpl) => {
    if (!searchStr) return true;
    return (
      tpl.name.toLowerCase().includes(searchStr) ||
      (tpl.description || "").toLowerCase().includes(searchStr) ||
      (tpl.target_texture_name || "").toLowerCase().includes(searchStr)
    );
  });

  const totalFound = assets.length + boardTemplates.length;
  const hasFilters = query.size > 0;

  return (
    <PageShell title="Asset Marketplace" eyebrow="Search, Filter & Download">
      {/* Modern Themed Filter Toolbar with Railway Dropdowns */}
      <MarketplaceFilters
        categories={categories}
        initialParams={{
          search: firstParam(params.search),
          version: firstParam(params.version),
          category: firstParam(params.category),
          simulator_type: firstParam(params.simulator_type),
          price: firstParam(params.price),
          upcoming: firstParam(params.upcoming),
          deal: firstParam(params.deal),
        }}
        totalCount={totalFound}
      />

      {/* Results Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-400">
        <p className="flex items-center gap-2">
          <Sparkles size={16} className="text-rail-amber" />
          <span>
            <strong className="text-white">{totalFound}</strong> {isNameboardCategory && assets.length === 0 ? "nameboard" : "asset"}{totalFound === 1 ? "" : "s"} found. All paid items priced in Indian Rupees (INR).
          </span>
        </p>

        {hasFilters && (
          <Link
            href="/assets"
            className="flex items-center gap-1.5 rounded-lg border border-rail-amber/30 bg-rail-amber/10 px-3 py-1 font-semibold text-rail-amber transition-colors hover:bg-rail-amber/20"
          >
            <RotateCcw size={14} />
            <span>Reset filters</span>
          </Link>
        )}
      </div>

      {/* Nameboard Templates Grid when Nameboard category is selected */}
      {boardTemplates.length > 0 && (
        <div className="mb-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {boardTemplates.map((tpl) => (
            <Link
              key={tpl.id}
              href={`/board-studio?template=${encodeURIComponent(tpl.id)}`}
              className="group flex flex-col justify-between rounded-xl border border-amber-500/30 bg-gradient-to-b from-[#131d31]/85 via-rail-navy/60 to-rail-black/95 p-5 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:border-rail-amber/60"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <LayoutTemplate size={12} />
                    {tpl.category || "LED Nameboard"}
                  </span>
                  <span className="rounded bg-black/60 border border-white/10 px-2 py-0.5 text-[11px] font-mono text-slate-300">
                    {tpl.base_width || 1024}×{tpl.base_height || 1024}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-white group-hover:text-rail-amber transition-colors">
                  {tpl.name}
                </h3>

                {tpl.target_texture_name && (
                  <p className="text-xs font-mono text-cyan-300">
                    📄 {tpl.target_texture_name}.dds
                  </p>
                )}

                <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
                  {tpl.description || "Customize train number, destination names, and export ready-to-use .dds texture in Board Studio."}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3">
                <span className="text-sm font-black text-white">
                  {tpl.is_paid ? `₹${tpl.price || "0"}` : "Free"}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-rail-amber">
                  Customize in Studio <ArrowRight size={14} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Asset Grid */}
      {assets.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((asset) => (
            <AssetCard key={asset.id} asset={asset} />
          ))}
        </div>
      ) : boardTemplates.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-12 text-center text-slate-300">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.04] text-slate-400">
            <TrainFront size={32} />
          </div>
          <h3 className="text-lg font-bold text-white">No matching railway assets found</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            Try adjusting your search query, or clear simulator and category filters to browse all available depot assets.
          </p>
          {hasFilters && (
            <Link
              href="/assets"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rail-red px-5 py-2.5 text-sm font-bold text-white shadow-glow"
            >
              <RotateCcw size={15} />
              <span>Show All Assets</span>
            </Link>
          )}
        </div>
      ) : null}
    </PageShell>
  );
}

