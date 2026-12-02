"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BadgeIndianRupee,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Sliders,
  TrainFront,
  Trash2,
  X,
  ArrowLeft,
  Lock,
  Unlock,
  Check,
  Gift,
  Link2,
  Copy,
  Share2,
  Users,
  Mail
} from "lucide-react";
import { AdminLayout } from "@/components/admin-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { storageService } from "@/lib/board-studio/storage-service";
import { BoardTemplate, BoardCategory } from "@/lib/board-studio/types";
import { AdminTemplateStudio } from "@/components/board-studio/admin-template-studio";
import {
  adminGet,
  adminPatch,
  adminUpdateSpecialAccess,
  adminGetSpecialAccessLinks,
  adminCreateSpecialAccessLink,
  adminDeleteSpecialAccessLink,
  type AdminSettings,
  type AdminUser,
  type SpecialAccessInviteLink
} from "@/lib/admin-api";
import { convertGoogleDriveUrl } from "@/lib/board-studio/image-utils";
import "@/styles/board-studio.css";

type TemplateFilter = "all" | "published" | "hidden" | "free" | "paid";

export default function AdminBoardTemplatesPage() {
  const [templates, setTemplates] = useState<BoardTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<TemplateFilter>("all");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [boardStudioEnabled, setBoardStudioEnabled] = useState(true);
  const [togglingStudio, setTogglingStudio] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  // Visual studio active template
  const [visualStudioTemplate, setVisualStudioTemplate] = useState<BoardTemplate | null>(null);

  // Special Access Modal state for a specific Nameboard Template
  const [specialTemplate, setSpecialTemplate] = useState<BoardTemplate | null>(null);
  const [adminUsers, setAdminUsers] = useState<AdminUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [sendNotifyEmail, setSendNotifyEmail] = useState(true);
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null);
  const [specialModalFeedback, setSpecialModalFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [templateLinks, setTemplateLinks] = useState<SpecialAccessInviteLink[]>([]);
  const [newLinkMode, setNewLinkMode] = useState<"APPROVAL" | "AUTO_GRANT">("AUTO_GRANT");
  const [newLinkMaxUses, setNewLinkMaxUses] = useState<number>(1);
  const [creatingLink, setCreatingLink] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  // Create / Edit modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<BoardTemplate | null>(null);
  const [formId, setFormId] = useState("");
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState<BoardCategory>("LED Texture Sheet");
  const [formDescription, setFormDescription] = useState("");
  const [formIsPaid, setFormIsPaid] = useState(false);
  const [formPrice, setFormPrice] = useState("0");
  const [formPublished, setFormPublished] = useState(true);
  const [formWidth, setFormWidth] = useState(1024);
  const [formHeight, setFormHeight] = useState(1024);
  const [formTargetTextureName, setFormTargetTextureName] = useState("");
  const [formAllowUserEditTextureName, setFormAllowUserEditTextureName] = useState(false);
  const [formBackgroundImageUrl, setFormBackgroundImageUrl] = useState("");

  const loadData = async () => {
    setLoading(true);
    const local = storageService.getAllTemplates();
    setTemplates(local);

    try {
      const cloud = await storageService.fetchCloudTemplates();
      if (cloud && cloud.length > 0) {
        setTemplates(cloud);
        storageService.saveAllTemplates(cloud);
      }
    } catch (err) {
      console.warn("Cloud templates sync notice:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    adminGet<AdminSettings>("/admin/settings/", { site: { board_studio_enabled: true } } as any)
      .then((data) => {
        if (data?.site) {
          setBoardStudioEnabled(data.site.board_studio_enabled !== false);
        }
      })
      .catch(() => {});
  }, []);

  const stats = useMemo(() => {
    const total = templates.length;
    const published = templates.filter((t) => t.published !== false).length;
    const free = templates.filter((t) => !t.isPaid).length;
    const paid = templates.filter((t) => t.isPaid).length;
    return { total, published, free, paid };
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      const matchesSearch =
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.category.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesFilter =
        filter === "all" ||
        (filter === "published" && t.published !== false) ||
        (filter === "hidden" && t.published === false) ||
        (filter === "free" && !t.isPaid) ||
        (filter === "paid" && t.isPaid);

      return matchesSearch && matchesFilter;
    });
  }, [templates, searchQuery, filter]);

  const showFeedback = (type: "success" | "error", message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 3500);
  };

  // Toggle global public visibility of Board Studio
  const handleToggleStudioVisibility = async () => {
    setTogglingStudio(true);
    try {
      const nextVal = !boardStudioEnabled;
      await adminPatch<AdminSettings>("/admin/settings/", { site: { board_studio_enabled: nextVal } });
      setBoardStudioEnabled(nextVal);
      showFeedback(
        "success",
        nextVal
          ? "🟢 Railway Board Studio is now LIVE to all public visitors."
          : "🚨 Railway Board Studio is now HIDDEN from public visitors (Maintenance Mode)."
      );
    } catch (err) {
      showFeedback("error", "Failed to update Board Studio visibility.");
    } finally {
      setTogglingStudio(false);
    }
  };

  // Toggle publish status
  const handleTogglePublish = async (tpl: BoardTemplate) => {
    const nextPublished = tpl.published === false;
    const updated = { ...tpl, published: nextPublished };
    storageService.saveTemplate(updated);
    await storageService.syncCloudTemplate(updated);
    setTemplates((prev) => prev.map((item) => (item.id === tpl.id ? updated : item)));
    showFeedback("success", `Template "${tpl.name}" is now ${nextPublished ? "Published" : "Hidden"}.`);
  };

  // Delete template
  const handleDelete = async (tpl: BoardTemplate) => {
    if (!window.confirm(`Are you sure you want to delete "${tpl.name}"?`)) return;
    storageService.deleteTemplate(tpl.id);
    await storageService.deleteCloudTemplate(tpl.id);
    setTemplates((prev) => prev.filter((item) => item.id !== tpl.id));
    showFeedback("success", `Deleted "${tpl.name}".`);
  };

  // Duplicate template (deep-clones fields, graphics, variations, and UV layout as a hidden draft)
  const handleDuplicate = async (tpl: BoardTemplate) => {
    if (duplicatingId) return;
    setDuplicatingId(tpl.id);
    try {
      const nowIso = new Date().toISOString();
      const baseName = tpl.name.replace(/\s+\(Copy(?:\s+\d+)?\)$/i, "");
      let copyName = `${baseName} (Copy)`;
      let counter = 2;
      const existingNames = new Set(templates.map((t) => t.name.toLowerCase()));
      while (existingNames.has(copyName.toLowerCase())) {
        copyName = `${baseName} (Copy ${counter})`;
        counter += 1;
      }

      const safePrefix = tpl.id.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32);
      const newId = `${safePrefix}_copy_${Date.now().toString(36)}`;
      const cloned: BoardTemplate = {
        ...JSON.parse(JSON.stringify(tpl)),
        id: newId,
        name: copyName,
        published: false,
        createdAt: nowIso,
        updatedAt: nowIso
      };

      storageService.saveTemplate(cloned);
      const synced = await storageService.syncCloudTemplate(cloned);
      setTemplates((prev) => [cloned, ...prev]);
      showFeedback(
        "success",
        synced
          ? `Duplicated "${tpl.name}" as "${copyName}" (Hidden draft).`
          : `Duplicated "${tpl.name}" locally as "${copyName}". Cloud sync pending.`
      );
    } catch {
      showFeedback("error", `Failed to duplicate "${tpl.name}".`);
    } finally {
      setDuplicatingId(null);
    }
  };

  // Open Special Access Assign & Link Modal for a Nameboard Template
  const handleOpenSpecialAccess = async (tpl: BoardTemplate) => {
    setSpecialTemplate(tpl);
    setSpecialModalFeedback(null);
    setUserSearch("");
    setLoadingUsers(true);
    try {
      // Ensure this template is synced to the backend DB so its ID exists for M2M relations
      await storageService.syncCloudTemplate(tpl);
      const [usersData, linksData] = await Promise.all([
        adminGet<AdminUser[]>("/admin/users/", []),
        adminGetSpecialAccessLinks()
      ]);
      setAdminUsers(Array.isArray(usersData) ? usersData : []);
      setTemplateLinks(
        (Array.isArray(linksData) ? linksData : []).filter(
          (l) => l.is_all_access_free || (l.granted_board_templates || []).includes(tpl.id)
        )
      );
    } catch (err) {
      setSpecialModalFeedback({
        type: "error",
        message: "Could not load users or special access links."
      });
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleToggleUserBoardAccess = async (user: AdminUser, tpl: BoardTemplate) => {
    setTogglingUserId(user.id);
    setSpecialModalFeedback(null);
    try {
      const currentAccess = user.special_access;
      const currentBoards = currentAccess?.granted_board_templates || [];
      const currentAssets = currentAccess?.granted_assets || [];
      const isCurrentlyGranted = currentBoards.includes(tpl.id);
      const nextBoards = isCurrentlyGranted
        ? currentBoards.filter((id) => id !== tpl.id)
        : [...currentBoards, tpl.id];

      const updatedAccess = await adminUpdateSpecialAccess(user.id, {
        is_all_access_free: Boolean(currentAccess?.is_all_access_free),
        granted_asset_ids: currentAssets,
        granted_board_template_ids: nextBoards,
        admin_note: currentAccess?.admin_note || `Nameboard Access: ${tpl.name}`,
        expires_at: currentAccess?.expires_at || null,
        send_email_notification: !isCurrentlyGranted && sendNotifyEmail
      });

      setAdminUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, special_access: updatedAccess } : u))
      );
      setSpecialModalFeedback({
        type: "success",
        message: isCurrentlyGranted
          ? `Revoked "${tpl.name}" special access from ${user.username}.`
          : `Granted free access to "${tpl.name}" for ${user.username}!`
      });
    } catch (err) {
      setSpecialModalFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to update user special access."
      });
    } finally {
      setTogglingUserId(null);
    }
  };

  const buildShareableUrl = (token: string) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://gjs-msts-store.vercel.app";
    return `${origin}/special-access?token=${encodeURIComponent(token)}`;
  };

  const copyShareableLink = async (token: string) => {
    const url = buildShareableUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(null), 2500);
    } catch {
      // ignore
    }
  };

  const shareLinkOnWhatsApp = (link: SpecialAccessInviteLink, tpl: BoardTemplate) => {
    const url = buildShareableUrl(link.token);
    const text = `🎁 *MSTS-GJS Railway Board Studio Special Access*\nYou are invited to unlock complimentary VIP access to Nameboard Template *${tpl.name}*:\n${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const handleCreateTemplateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!specialTemplate) return;
    setCreatingLink(true);
    setSpecialModalFeedback(null);
    try {
      const created = await adminCreateSpecialAccessLink({
        title: `Nameboard VIP Access: ${specialTemplate.name}`,
        mode: newLinkMode,
        is_all_access_free: false,
        granted_asset_ids: [],
        granted_board_template_ids: [specialTemplate.id],
        max_uses: Math.max(0, Number(newLinkMaxUses) || 0)
      });
      setTemplateLinks((prev) => [created, ...prev]);
      await copyShareableLink(created.token);
      setSpecialModalFeedback({
        type: "success",
        message: "Shareable Special Access link generated & copied to clipboard!"
      });
    } catch (err) {
      setSpecialModalFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to generate invite link."
      });
    } finally {
      setCreatingLink(false);
    }
  };

  const handleDeleteTemplateLink = async (link: SpecialAccessInviteLink) => {
    try {
      await adminDeleteSpecialAccessLink(link.id);
      setTemplateLinks((prev) => prev.filter((item) => item.id !== link.id));
    } catch {
      // ignore
    }
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingTemplate(null);
    setFormId(`board_${Date.now()}`);
    setFormName("");
    setFormCategory("LED Texture Sheet");
    setFormDescription("");
    setFormIsPaid(false);
    setFormPrice("0");
    setFormPublished(true);
    setFormWidth(1024);
    setFormHeight(1024);
    setFormTargetTextureName("");
    setFormAllowUserEditTextureName(false);
    setFormBackgroundImageUrl("");
    setIsEditModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (tpl: BoardTemplate) => {
    setEditingTemplate(tpl);
    setFormId(tpl.id);
    setFormName(tpl.name);
    setFormCategory(tpl.category);
    setFormDescription(tpl.description || "");
    setFormIsPaid(!!tpl.isPaid);
    setFormPrice(String(tpl.price || 0));
    setFormPublished(tpl.published !== false);
    setFormWidth(tpl.baseWidth || 1024);
    setFormHeight(tpl.baseHeight || 1024);
    setFormTargetTextureName(tpl.targetTextureName || "");
    setFormAllowUserEditTextureName(tpl.allowUserEditTextureName === true);
    setFormBackgroundImageUrl(tpl.backgroundImageUrl || "");
    setIsEditModalOpen(true);
  };

  // Save Modal Form
  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      showFeedback("error", "Template Name is required.");
      return;
    }

    const cleanPrice = formIsPaid ? Math.max(0, parseFloat(formPrice) || 0) : 0;
    const cleanBg = formBackgroundImageUrl.trim()
      ? convertGoogleDriveUrl(formBackgroundImageUrl.trim()).url
      : undefined;

    let targetTemplate: BoardTemplate;
    if (editingTemplate) {
      targetTemplate = {
        ...editingTemplate,
        name: formName.trim(),
        category: formCategory,
        description: formDescription.trim(),
        targetTextureName: formTargetTextureName.trim(),
        allowUserEditTextureName: formAllowUserEditTextureName,
        backgroundImageUrl: cleanBg,
        isPaid: formIsPaid,
        price: cleanPrice,
        published: formPublished,
        baseWidth: formWidth,
        baseHeight: formHeight,
        updatedAt: new Date().toISOString()
      };
    } else {
      targetTemplate = {
        id: formId.trim() || `board_tpl_${Date.now()}`,
        name: formName.trim(),
        category: formCategory,
        description: formDescription.trim(),
        targetTextureName: formTargetTextureName.trim(),
        allowUserEditTextureName: formAllowUserEditTextureName,
        backgroundImageUrl: cleanBg,
        aspectRatio: `${formWidth}:${formHeight}`,
        baseWidth: formWidth,
        baseHeight: formHeight,
        backgroundColor: "#0c0f12",
        backgroundType: cleanBg ? "transparent" : "solid",
        borderColor: "#ef3b2d",
        borderWidth: 2,
        borderRadius: 0,
        showBolts: false,
        isTextureSheet: true,
        textureResolution: 1024,
        allowUserCustomBackground: false,
        fixedGraphics: [],
        fields: [
          {
            id: "field_train_no",
            label: "Train Number Slot",
            defaultValue: "12627",
            placeholder: "12627",
            x: 50,
            y: 20,
            width: 80,
            height: 12,
            fontFamily: "'VT323', 'DotGothic16', monospace",
            fontSize: 72,
            fontWeight: 700,
            color: "#ff9f1c",
            align: "center",
            textTransform: "uppercase",
            ledGlow: true,
            glowColor: "#ff6200",
            glowRadius: 12,
            isDotMatrix: true
          },
          {
            id: "field_train_name",
            label: "Train Name Slot",
            defaultValue: "KARNATAKA EXPRESS",
            placeholder: "TRAIN NAME",
            x: 50,
            y: 40,
            width: 90,
            height: 12,
            fontFamily: "'VT323', 'DotGothic16', monospace",
            fontSize: 68,
            fontWeight: 700,
            color: "#ff9f1c",
            align: "center",
            textTransform: "uppercase",
            ledGlow: true,
            glowColor: "#ff6200",
            glowRadius: 14,
            isDotMatrix: true
          }
        ],
        published: formPublished,
        isPaid: formIsPaid,
        price: cleanPrice,
        currency: "INR",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        author: "Admin"
      };
    }

    storageService.saveTemplate(targetTemplate);
    await storageService.syncCloudTemplate(targetTemplate);
    await loadData();
    setIsEditModalOpen(false);
    showFeedback("success", `Successfully saved "${targetTemplate.name}".`);
  };

  // If Visual Studio is open, render visual studio view with Back to Admin Dashboard
  if (visualStudioTemplate) {
    return (
      <AdminLayout title={`Visual UV Studio · ${visualStudioTemplate.name}`}>
        <div style={{ marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Button
            variant="secondary"
            onClick={() => {
              setVisualStudioTemplate(null);
              loadData();
            }}
            className="flex items-center gap-2 border-white/10 bg-white/5 hover:bg-white/10 text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Templates List
          </Button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Editing visual UV coordinates for:</span>
            <Badge variant="warning" className="text-rail-amber border-rail-amber/30">
              {visualStudioTemplate.name}
            </Badge>
          </div>
        </div>

        <div className="gjs-board-studio-root" style={{ background: "#0b1016", borderRadius: 12, overflow: "hidden", border: "1px solid rgba(255,255,255,0.08)", height: "calc(100vh - 130px)", minHeight: "750px", display: "flex", flexDirection: "column" }}>
          <AdminTemplateStudio
            templates={templates}
            activeTemplate={visualStudioTemplate}
            onSaveTemplate={async (updated) => {
              storageService.saveTemplate(updated);
              await storageService.syncCloudTemplate(updated);
              setVisualStudioTemplate(updated);
              setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
              showFeedback("success", `Saved UV layout for "${updated.name}".`);
            }}
            onSelectTemplate={(tpl) => setVisualStudioTemplate(tpl)}
            onDeleteTemplate={(id) => {
              storageService.deleteTemplate(id);
              storageService.deleteCloudTemplate(id);
              setVisualStudioTemplate(null);
              loadData();
            }}
            onCreateNewTemplate={handleOpenCreate}
          />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout title="Railway Board Templates">
      <div className="space-y-6">
        {/* Feedback Alert */}
        {feedback && (
          <div
            className={`p-4 rounded-lg flex items-center gap-3 border ${
              feedback.type === "success"
                ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-300"
                : "bg-red-950/40 border-red-500/30 text-red-300"
            }`}
          >
            {feedback.type === "success" ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
            <span className="text-sm font-medium">{feedback.message}</span>
          </div>
        )}

        {/* Top Header & Actions */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <TrainFront className="h-7 w-7 text-rail-red" />
              Railway Board Templates
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Create, configure, and price Indian Railways LED matrix sheets and coach destination boards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              disabled={togglingStudio}
              onClick={handleToggleStudioVisibility}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition shadow-sm ${
                boardStudioEnabled
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                  : "border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20"
              }`}
              title="Click to toggle public visibility of Board Studio"
            >
              <span className={`h-2 w-2 rounded-full ${boardStudioEnabled ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`} />
              <span>Public Studio: {boardStudioEnabled ? "LIVE (Visible)" : "OFFLINE (Hidden)"}</span>
            </button>

            <Link href="/board-studio" target="_blank" className="w-full sm:w-auto">
              <Button variant="secondary" className="w-full border-white/10 bg-white/5 hover:bg-white/10 text-white gap-2">
                <Eye className="h-4 w-4" /> Preview Studio
              </Button>
            </Link>

            <Button
              onClick={handleOpenCreate}
              className="w-full sm:w-auto bg-gradient-to-r from-rail-red to-rail-amber hover:opacity-95 text-white font-semibold gap-2 shadow-lg shadow-rail-red/20"
            >
              <Plus className="h-4 w-4" /> Create Template
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-white/10 bg-slate-900/50 backdrop-blur-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Total Templates</p>
                <p className="text-2xl font-bold text-white mt-1">{stats.total}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-white/5 text-muted-foreground">
                <Layers className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-slate-900/50 backdrop-blur-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Published</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.published}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                <Eye className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-slate-900/50 backdrop-blur-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Free Templates</p>
                <p className="text-2xl font-bold text-cyan-400 mt-1">{stats.free}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-cyan-500/10 text-cyan-400">
                <Unlock className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-slate-900/50 backdrop-blur-sm">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wider">Paid Templates</p>
                <p className="text-2xl font-bold text-rail-amber mt-1">{stats.paid}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-rail-amber/10 text-rail-amber">
                <BadgeIndianRupee className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-900/40 p-3.5 rounded-xl border border-white/10">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by name, category, ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 rounded-lg bg-slate-950/60 border border-white/10 text-sm text-white focus:outline-none focus:border-rail-red/50"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            {(["all", "published", "hidden", "free", "paid"] as TemplateFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                  filter === f
                    ? "bg-rail-red text-white shadow-sm"
                    : "text-muted-foreground hover:text-white hover:bg-white/5"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Templates Table / Cards */}
        <div className="rounded-xl border border-white/10 bg-slate-900/50 overflow-hidden backdrop-blur-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/60 text-xs uppercase font-semibold text-muted-foreground border-b border-white/10">
                <tr>
                  <th className="px-4 py-3.5">Template</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Resolution</th>
                  <th className="px-4 py-3.5">Pricing</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredTemplates.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                      No board templates found matching your filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredTemplates.map((tpl) => (
                    <tr key={tpl.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-slate-950 border border-white/10 flex items-center justify-center text-rail-amber font-mono font-bold text-xs shrink-0 shadow-inner">
                            LED
                          </div>
                          <div>
                            <p className="font-semibold text-white leading-tight">{tpl.name}</p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-xs font-mono text-muted-foreground">{tpl.id}</span>
                              {tpl.targetTextureName && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-800/40">
                                  📄 {tpl.targetTextureName}.dds
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300">
                          {tpl.category}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-mono text-muted-foreground">
                        {tpl.baseWidth || 1024} × {tpl.baseHeight || 1024}
                      </td>
                      <td className="px-4 py-3.5">
                        {tpl.isPaid ? (
                          <span className="text-xs font-bold text-rail-amber flex items-center gap-1">
                            <Lock className="h-3 w-3" /> ₹{tpl.price}
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                            <Unlock className="h-3 w-3" /> Free
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(tpl)}
                          className="flex items-center gap-1.5 text-xs font-medium focus:outline-none"
                          title={tpl.published !== false ? "Click to Hide" : "Click to Publish"}
                        >
                          {tpl.published !== false ? (
                            <span className="flex items-center gap-1 text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                              <Eye className="h-3 w-3" /> Published
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-muted-foreground bg-white/5 border border-white/10 px-2 py-0.5 rounded-full">
                              <EyeOff className="h-3 w-3" /> Hidden
                            </span>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleOpenSpecialAccess(tpl)}
                            className="h-8 border-purple-400/40 bg-purple-500/15 text-purple-200 hover:bg-purple-500/25 gap-1.5 text-xs font-bold"
                            title="Assign Free Special Access to Users or Generate Shareable Invite Link"
                          >
                            <Gift className="h-3.5 w-3.5 text-purple-300" /> Special Access
                          </Button>

                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setVisualStudioTemplate(tpl)}
                            className="h-8 border-rail-amber/30 text-rail-amber hover:bg-rail-amber/10 gap-1.5 text-xs"
                            title="Open Visual UV Coordinate Editor"
                          >
                            <Sliders className="h-3.5 w-3.5" /> Visual UV Studio
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenEdit(tpl)}
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-white hover:bg-white/10"
                            title="Edit Details"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={duplicatingId === tpl.id}
                            onClick={() => handleDuplicate(tpl)}
                            className="h-8 px-2 text-cyan-300 hover:text-cyan-200 hover:bg-cyan-500/10 gap-1 text-xs"
                            title="Duplicate Template (copies all fields, UV layout & styling)"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>{duplicatingId === tpl.id ? "Copying..." : "Duplicate"}</span>
                          </Button>

                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(tpl)}
                            className="h-8 w-8 p-0 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                            title="Delete Template"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Create / Edit Template Modal */}
        {isEditModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
            <div className="w-full max-w-xl max-h-[90vh] my-auto bg-slate-900 border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in-0 zoom-in-95">
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/10 shrink-0 bg-slate-900">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-rail-red/10 text-rail-red">
                    <TrainFront className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base">
                      {editingTemplate ? "Edit Board Template" : "Create New Board Template"}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Configure template details, 3D texture mapping, and dimensions.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="p-1 rounded-lg text-muted-foreground hover:text-white hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveModal} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                {/* Scrollable form body */}
                <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 overscroll-contain">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Template Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Amrit Bharat LED Destination Board (1024×1024)"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-rail-red"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Unique Slug ID *</label>
                      <input
                        type="text"
                        required
                        disabled={!!editingTemplate}
                        placeholder="e.g. amrit-bharat-led"
                        value={formId}
                        onChange={(e) => setFormId(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-white/10 text-sm font-mono text-white focus:outline-none focus:border-rail-red disabled:opacity-50"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                      <select
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value as BoardCategory)}
                        className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-rail-red"
                      >
                        <option value="LED Texture Sheet">LED Texture Sheet</option>
                        <option value="Coach Board">Coach Board</option>
                        <option value="Station Board">Station Board</option>
                        <option value="SLR Board">SLR Board</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-300">
                        Target Texture Name (MSTS 3D Model Filename)
                      </label>
                      <span className="text-[11px] font-mono text-rail-amber font-bold">
                        {formTargetTextureName ? `${formTargetTextureName}.dds` : 'Standard Name'}
                      </span>
                    </div>
                    <input
                      type="text"
                      placeholder="e.g. nameboard_BaseColor or VB_NAME (saves as nameboard_BaseColor.dds)"
                      value={formTargetTextureName}
                      onChange={(e) => setFormTargetTextureName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-white/10 text-sm font-mono text-white focus:outline-none focus:border-rail-red"
                    />

                    {/* Quick Presets for Admin */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="text-[11px] text-slate-400 font-semibold mr-1">Presets:</span>
                      {['nameboard_BaseColor', 'VB_NAME', 'AMRIT_LED', 'COACH_LED', 'STATION_BOARD'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setFormTargetTextureName(preset)}
                          className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                            formTargetTextureName === preset
                              ? 'bg-rail-amber text-slate-950 font-bold border border-rail-amber'
                              : 'bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                      {formTargetTextureName && (
                        <button
                          type="button"
                          onClick={() => setFormTargetTextureName('')}
                          className="px-2 py-0.5 rounded text-[11px] text-red-400 hover:text-red-300 border border-dashed border-red-500/30"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-muted-foreground mt-1.5">
                      Simulator models map to this filename (e.g. <code>nameboard_BaseColor</code> exports directly as <code>nameboard_BaseColor.dds</code>).
                    </p>

                    {/* Permission Toggle */}
                    <div className="mt-2.5 p-2.5 rounded-lg bg-slate-950/60 border border-white/10">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formAllowUserEditTextureName}
                          onChange={(e) => setFormAllowUserEditTextureName(e.target.checked)}
                          className="rounded border-white/20 bg-slate-900 text-rail-red focus:ring-0"
                        />
                        <span className="text-xs font-semibold text-white">
                          Allow Regular Users to Edit Export Texture Filename
                        </span>
                      </label>
                      <p className="text-[10px] text-slate-400 ml-5 mt-1 leading-normal">
                        {formAllowUserEditTextureName
                          ? '⚠️ Unlocked: Users can edit the filename and choose presets in their board editor.'
                          : '🔒 Locked (Recommended): Filename is fixed to the 3D model specification so train textures work automatically.'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-300">
                        Background Texture URL (Google Drive / Web Link)
                      </label>
                      <span className="text-[10px] text-emerald-400 font-semibold bg-emerald-950/50 border border-emerald-800/40 px-1.5 py-0.5 rounded">
                        0 KB Server Space Used
                      </span>
                    </div>
                    <input
                      type="text"
                      placeholder="Paste Google Drive sharing link (drive.google.com/file/d/...) or web image URL"
                      value={formBackgroundImageUrl}
                      onChange={(e) => {
                        const info = convertGoogleDriveUrl(e.target.value);
                        setFormBackgroundImageUrl(info.url);
                      }}
                      className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-white/10 text-sm font-mono text-white focus:outline-none focus:border-rail-red"
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Google Drive links are automatically converted to direct high-speed CDN URLs (0 KB database space).
                    </p>
                    {formBackgroundImageUrl && (
                      <div className="mt-2 p-2 rounded-lg bg-slate-950/80 border border-white/10 flex items-center gap-3">
                        <img
                          src={formBackgroundImageUrl}
                          alt="Preview"
                          className="w-10 h-10 object-contain rounded bg-black/50 border border-white/10"
                          onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                        />
                        <div className="text-xs text-slate-300 overflow-hidden truncate">
                          <div className="font-semibold text-emerald-400">✓ Texture URL Linked</div>
                          <div className="text-[10px] text-muted-foreground font-mono truncate">{formBackgroundImageUrl}</div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Description</label>
                    <textarea
                      rows={2}
                      placeholder="Texture details, simulator compatibility..."
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg bg-slate-950 border border-white/10 text-sm text-white focus:outline-none focus:border-rail-red resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-950/60 border border-white/5">
                    <div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer mb-2">
                        <input
                          type="checkbox"
                          checked={formIsPaid}
                          onChange={(e) => setFormIsPaid(e.target.checked)}
                          className="rounded border-white/20 bg-slate-900 text-rail-red focus:ring-0"
                        />
                        <span>Paid Template (MSTS Checkout)</span>
                      </label>
                      {formIsPaid ? (
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-bold">₹</span>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            required
                            value={formPrice}
                            onChange={(e) => setFormPrice(e.target.value)}
                            className="w-full pl-7 pr-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-sm text-white focus:outline-none focus:border-rail-red"
                          />
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">Free for all store visitors</p>
                      )}
                    </div>

                    <div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-white cursor-pointer mb-2">
                        <input
                          type="checkbox"
                          checked={formPublished}
                          onChange={(e) => setFormPublished(e.target.checked)}
                          className="rounded border-white/20 bg-slate-900 text-rail-red focus:ring-0"
                        />
                        <span>Published to Public Store</span>
                      </label>
                      <p className="text-xs text-muted-foreground">
                        {formPublished ? "Visible to users immediately" : "Hidden from public gallery"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Sticky Modal Action Footer */}
                <div className="flex items-center justify-end gap-3 p-4 sm:px-5 sm:py-3.5 border-t border-white/10 bg-slate-950/80 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setIsEditModalOpen(false)}
                    className="border-white/10 text-slate-300 hover:bg-white/5"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="bg-rail-red hover:bg-rail-red/90 text-white font-semibold gap-2 shadow-lg shadow-rail-red/20"
                  >
                    <Check className="h-4 w-4" /> Save Template
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Special Access Assign & Invite Link Modal for Nameboard Template */}
        {specialTemplate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
            <div className="w-full max-w-2xl max-h-[90vh] my-auto bg-[#0b0f17] border border-purple-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in-0 zoom-in-95">
              {/* Header */}
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/10 bg-gradient-to-r from-purple-900/30 via-slate-900 to-amber-900/20 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-purple-400/40 bg-purple-500/20 text-purple-300">
                    <Gift className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-base flex items-center gap-2">
                      <span>Nameboard Special Access</span>
                      <span className="rounded bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-black uppercase text-amber-300">
                        {specialTemplate.isPaid ? `₹${specialTemplate.price}` : "Free"}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      Template: <strong className="text-amber-300">{specialTemplate.name}</strong>{" "}
                      <span className="font-mono text-[11px] text-slate-500">({specialTemplate.id})</span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSpecialTemplate(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Body */}
              <div className="p-4 sm:p-5 space-y-5 overflow-y-auto flex-1">
                {specialModalFeedback && (
                  <div
                    className={`p-3 rounded-lg flex items-center gap-2 text-xs font-semibold border ${
                      specialModalFeedback.type === "success"
                        ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-300"
                        : "bg-red-950/50 border-red-500/40 text-red-300"
                    }`}
                  >
                    {specialModalFeedback.type === "success" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{specialModalFeedback.message}</span>
                  </div>
                )}

                {/* Section 1: Assign Directly to Specific Users */}
                <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
                      <Users className="h-4 w-4" />
                      <span>1. Assign Free Access to Users</span>
                    </h4>
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sendNotifyEmail}
                        onChange={(e) => setSendNotifyEmail(e.target.checked)}
                        className="rounded accent-purple-500"
                      />
                      <Mail className="h-3.5 w-3.5 text-purple-300" />
                      <span>Send VIP Email Notification on Grant</span>
                    </label>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search user by username or email..."
                      className="w-full pl-8 pr-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white focus:outline-none focus:border-purple-400"
                    />
                  </div>

                  {loadingUsers ? (
                    <p className="text-center py-6 text-xs text-slate-400">Loading users...</p>
                  ) : (
                    <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                      {adminUsers
                        .filter((u) => {
                          if (!userSearch.trim()) return true;
                          const q = userSearch.toLowerCase();
                          return (
                            u.username.toLowerCase().includes(q) ||
                            (u.email || "").toLowerCase().includes(q) ||
                            (u.first_name || "").toLowerCase().includes(q) ||
                            (u.last_name || "").toLowerCase().includes(q)
                          );
                        })
                        .sort((a, b) => {
                          const aHas =
                            Boolean(a.special_access?.is_all_access_free) ||
                            Boolean(a.special_access?.granted_board_templates?.includes(specialTemplate.id));
                          const bHas =
                            Boolean(b.special_access?.is_all_access_free) ||
                            Boolean(b.special_access?.granted_board_templates?.includes(specialTemplate.id));
                          return Number(bHas) - Number(aHas);
                        })
                        .map((u) => {
                          const isAllAccess = Boolean(u.special_access?.is_all_access_free);
                          const isDirectlyGranted = Boolean(
                            u.special_access?.granted_board_templates?.includes(specialTemplate.id)
                          );
                          const hasAccess = isAllAccess || isDirectlyGranted;
                          return (
                            <div
                              key={u.id}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                                hasAccess
                                  ? "border-purple-500/40 bg-purple-950/30"
                                  : "border-white/5 bg-black/40"
                              }`}
                            >
                              <div className="truncate">
                                <div className="flex items-center gap-2">
                                  <strong className="text-white">{u.username}</strong>
                                  <span className="text-slate-400 truncate">{u.email}</span>
                                </div>
                                {isAllAccess ? (
                                  <span className="inline-block mt-0.5 text-[10px] font-bold text-emerald-300">
                                    🌟 Has Storewide All-Access Pass
                                  </span>
                                ) : isDirectlyGranted ? (
                                  <span className="inline-block mt-0.5 text-[10px] font-bold text-purple-300">
                                    ✓ Unlocked via Nameboard Special Access
                                  </span>
                                ) : null}
                              </div>

                              <button
                                type="button"
                                disabled={togglingUserId === u.id || isAllAccess}
                                onClick={() => handleToggleUserBoardAccess(u, specialTemplate)}
                                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                                  isAllAccess
                                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default"
                                    : isDirectlyGranted
                                    ? "bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25"
                                    : "bg-purple-500 text-white hover:bg-purple-400"
                                }`}
                              >
                                {togglingUserId === u.id
                                  ? "Saving..."
                                  : isAllAccess
                                  ? "All-Access Active"
                                  : isDirectlyGranted
                                  ? "Revoke"
                                  : "+ Grant Free Access"}
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Section 2: Generate Shareable Invite Link for this Nameboard Template */}
                <div className="rounded-xl border border-amber-400/30 bg-amber-950/10 p-4 space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Link2 className="h-4 w-4" />
                    <span>2. Generate Shareable Invite Link for &ldquo;{specialTemplate.name}&rdquo;</span>
                  </h4>
                  <p className="text-[11px] text-slate-300">
                    Create a direct link you can send on WhatsApp or Discord so users can claim or request free access to this Nameboard Template.
                  </p>

                  <form onSubmit={handleCreateTemplateLink} className="grid gap-3 sm:grid-cols-3 items-end">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-300">Link Mode</span>
                      <select
                        value={newLinkMode}
                        onChange={(e) => setNewLinkMode(e.target.value as "APPROVAL" | "AUTO_GRANT")}
                        className="mt-1 w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                      >
                        <option value="AUTO_GRANT">⚡ Instant Claim (Auto Unlock)</option>
                        <option value="APPROVAL">🛡️ Request &amp; Admin Approve</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-300">Max Uses (0 = Unlimited)</span>
                      <input
                        type="number"
                        min={0}
                        value={newLinkMaxUses}
                        onChange={(e) => setNewLinkMaxUses(Number(e.target.value))}
                        className="mt-1 w-full rounded-lg border border-white/15 bg-black/60 px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </label>

                    <Button
                      type="submit"
                      disabled={creatingLink}
                      className="bg-amber-400 hover:bg-amber-300 text-black font-black text-xs h-9"
                    >
                      <Link2 className="h-3.5 w-3.5 mr-1.5" />
                      {creatingLink ? "Generating..." : "Generate & Copy Link"}
                    </Button>
                  </form>

                  {templateLinks.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/10">
                      <span className="text-[11px] font-semibold text-slate-400">
                        Active Shareable Links for this Template ({templateLinks.length}):
                      </span>
                      <div className="max-h-36 overflow-y-auto space-y-2 pr-1">
                        {templateLinks.map((link) => {
                          const isCopied = copiedToken === link.token;
                          return (
                            <div
                              key={link.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/50 p-2.5 text-xs"
                            >
                              <div className="truncate flex-1 min-w-[180px]">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-white truncate">{link.title}</span>
                                  <Badge variant={link.mode === "AUTO_GRANT" ? "warning" : "muted"}>
                                    {link.mode === "AUTO_GRANT" ? "⚡ Instant" : "🛡️ Approval"}
                                  </Badge>
                                  <span className="text-[11px] text-slate-400">
                                    Uses: {link.uses_count}/{link.max_uses === 0 ? "∞" : link.max_uses}
                                  </span>
                                </div>
                                <div className="font-mono text-[10px] text-amber-200 truncate mt-0.5">
                                  {buildShareableUrl(link.token)}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => copyShareableLink(link.token)}
                                  className="inline-flex items-center gap-1 rounded bg-amber-400/20 border border-amber-400/40 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-400/30"
                                >
                                  {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                  <span>{isCopied ? "Copied" : "Copy"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => shareLinkOnWhatsApp(link, specialTemplate)}
                                  className="inline-flex items-center gap-1 rounded bg-emerald-500/20 border border-emerald-400/40 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                                >
                                  <Share2 className="h-3 w-3" />
                                  <span>WhatsApp</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTemplateLink(link)}
                                  className="rounded border border-red-500/30 bg-red-500/10 p-1 text-red-300 hover:bg-red-500/20"
                                  title="Delete Link"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between p-4 border-t border-white/10 bg-slate-950/80 shrink-0">
                <Link
                  href="/admin-dashboard/users"
                  className="text-xs font-semibold text-purple-300 hover:underline"
                >
                  Open Full Users &amp; Special Access Manager →
                </Link>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setSpecialTemplate(null)}
                  className="border-white/10 text-slate-300 hover:bg-white/5"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
