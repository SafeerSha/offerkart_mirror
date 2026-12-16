"use client";

export const dynamic = "force-dynamic";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";

import {
    PremiumCard,
    PremiumButton,
    StatusToggleButton,
} from "@/components/shared";
import { Subheading } from "@/components/shared/Typography";
import Breadcrumbs from "@/components/shared/Breadcrumbs";
import { ProductModal } from "@/components/shop-manager/ProductModal";
import {
    ArrowLeft,
    Pencil,
    Search,
    ShoppingBag,
    Tag,
    Loader2,
    Layers,
    LayoutGrid,
    Grid3X3,
    ListChecks,
    ChevronDown,
    ChevronUp,
    Check,
    Play,
    Pause,
    X,
} from "@/lib/icons";

import { getOfferById } from "@/lib/api/offers";
import { getOfferProductById, toggleOfferProductStatus } from "@/lib/api/offerproduct";
import { useMyShops, useBranches, useUpdateProduct } from "@/hooks";
import { queryKeys } from "@/hooks/useApi";
import { cn } from "@/lib/utils";

interface OfferPosterItem {
    id: string;
    offerProductId: string;
    name: string;
    description: string;
    offerPrice: number;
    oldPrice: number;
    currency: string;
    productImage: string;
    mainCategory: string;
    subcategories: string[];
    isActive: boolean;
    status: "active" | "inactive";
}

interface OfferPosterSection {
    id: string;
    index: number;
    title?: string;
    posterSrc: string;
    items: OfferPosterItem[];
}

function extractPosterSections(offer: any): OfferPosterSection[] {
    let postersRaw = offer?.posters || offer?.poster_links || offer?.offer_posters;

    if (typeof postersRaw === "string") {
        try {
            postersRaw = JSON.parse(postersRaw);
        } catch {
            postersRaw = [];
        }
    }

    if (postersRaw && !Array.isArray(postersRaw) && Array.isArray(postersRaw.data)) {
        postersRaw = postersRaw.data;
    }

    if (!Array.isArray(postersRaw) || postersRaw.length === 0) {
        const singleOfferImage =
            offer?.posterSrc || offer?.poster_src || offer?.image || offer?.imageUrl || offer?.image_url || offer?.url;
        if (singleOfferImage && typeof singleOfferImage === "string") {
            postersRaw = [{ id: String(offer?.id || "1"), posterSrc: singleOfferImage, markedItems: [] }];
        } else {
            postersRaw = [];
        }
    }

    return postersRaw.map((p: any, idx: number) => {
        const posterSrc = p.posterSrc || p.poster_src || p.imageUrl || p.image_url || p.url || p.previewUrl || "";
        const rawItems: OfferPosterItem[] = [];

        if (Array.isArray(p.offerProducts) && p.offerProducts.length > 0) {
            for (const prod of p.offerProducts) {
                const isProdActive =
                    prod.isActive ??
                    (prod.status === "active" ||
                        prod.status === "ACTIVE" ||
                        (prod.is_active !== undefined ? Boolean(prod.is_active) : true));
                const prodId = String(prod.id || prod.offerProductId || "");
                rawItems.push({
                    id: prodId || `poster-${idx}-item-${rawItems.length}`,
                    offerProductId: prodId,
                    name: prod.displayName || prod.display_name || prod.title || prod.name || "Untitled Product",
                    description: prod.displayDescription || prod.display_description || prod.description || "",
                    offerPrice: Number(prod.offerPrice ?? prod.offer_price ?? 0),
                    oldPrice: Number(prod.originalPrice ?? prod.original_price ?? prod.oldPrice ?? 0),
                    currency: prod.currency || "₹",
                    productImage: prod.imageUrl || prod.image_url || prod.image || "",
                    mainCategory:
                        prod.mainCategory ||
                        prod.main_category ||
                        prod.category?.name ||
                        (typeof prod.category === "string" ? prod.category : "") ||
                        "",
                    subcategories: prod.subcategories || prod.sub_categories || [],
                    isActive: Boolean(isProdActive),
                    status: isProdActive ? "active" : "inactive",
                });
            }
        } else {
            const marked = p.markedItems || p.marked_items || [];
            const seen = new Set<string>();
            for (const item of marked) {
                const targetId = String(item.offerProductId || item.productId || item.id || "");
                if (targetId && seen.has(targetId)) continue;
                if (targetId) seen.add(targetId);

                const isProdActive =
                    item.isActive ?? (item.status ? item.status === "active" || item.status === "ACTIVE" : true);

                rawItems.push({
                    id: String(item.id || targetId || `poster-${idx}-item-${rawItems.length}`),
                    offerProductId: targetId,
                    name: item.name || "Untitled Product",
                    description: item.description || "",
                    offerPrice: Number(item.offerPrice ?? 0),
                    oldPrice: Number(item.oldPrice ?? 0),
                    currency: item.currency || "₹",
                    productImage: item.productImage || "",
                    mainCategory: item.mainCategory || "",
                    subcategories: item.subcategories || [],
                    isActive: Boolean(isProdActive),
                    status: isProdActive ? "active" : "inactive",
                });
            }
        }

        return {
            id: String(p.id || `poster-${idx}`),
            index: idx,
            title: p.title || undefined,
            posterSrc,
            items: rawItems,
        };
    });
}

interface ItemCardProps {
    item: OfferPosterItem;
    itemIdx: number;
    posterIndex: number;
    viewMode: "grid" | "list";
    isToggling: boolean;
    isBulkMode: boolean;
    isSelected: boolean;
    onSelect: (targetId: string) => void;
    onToggleStatus: (posterIndex: number, item: OfferPosterItem) => void;
    onEdit: (item: OfferPosterItem) => void;
}

const OfferProductCard = React.memo(function OfferProductCard({
    item,
    itemIdx,
    posterIndex,
    viewMode,
    isToggling,
    isBulkMode,
    isSelected,
    onSelect,
    onToggleStatus,
    onEdit,
}: ItemCardProps) {
    const targetId = item.offerProductId || item.id;
    const hasDiscount = item.oldPrice > 0 && item.oldPrice > item.offerPrice;
    const discountPercent = hasDiscount
        ? Math.round(((item.oldPrice - item.offerPrice) / item.oldPrice) * 100)
        : 0;

    if (viewMode === "list") {
        return (
            <div
                onClick={isBulkMode ? () => onSelect(targetId) : undefined}
                className={cn(
                    "px-3 py-2 rounded-xl border transition-colors flex items-center gap-3 bg-white [content-visibility:auto] [contain-intrinsic-size:56px]",
                    isBulkMode && "cursor-pointer",
                    isSelected
                        ? "border-orange-400 bg-orange-50/40"
                        : item.isActive
                          ? "border-gray-200/80 hover:border-orange-300"
                          : "border-rose-200/80 bg-rose-50/20 hover:border-rose-300"
                )}
            >
                {isBulkMode && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onSelect(targetId);
                        }}
                        className={cn(
                            "w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer",
                            isSelected
                                ? "bg-orange-500 border-orange-500 text-white"
                                : "border-gray-300 bg-white"
                        )}
                        aria-label={`Select ${item.name}`}
                    >
                        {isSelected && <Check className="w-3 h-3" />}
                    </button>
                )}

                <span className="text-[11px] font-bold text-zinc-400 w-6 text-right shrink-0">
                    {itemIdx + 1}
                </span>

                <div className="w-9 h-9 rounded-lg overflow-hidden bg-gray-50 border border-gray-200/70 shrink-0 relative flex items-center justify-center">
                    {item.productImage ? (
                        <Image
                            src={item.productImage}
                            alt={item.name}
                            fill
                            className={cn("object-contain p-0.5", !item.isActive && "grayscale-[40%]")}
                            unoptimized
                        />
                    ) : (
                        <ShoppingBag className="w-4 h-4 text-gray-400" />
                    )}
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                        <h3
                            dir="auto"
                            className={cn(
                                "font-semibold text-xs sm:text-sm text-zinc-900 truncate",
                                !item.isActive && "text-zinc-600 line-through"
                            )}
                            title={item.name}
                        >
                            {item.name}
                        </h3>
                        {item.mainCategory && (
                            <span className="hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gray-50 border border-gray-200/60 text-[10px] font-semibold text-zinc-500 shrink-0">
                                {item.mainCategory}
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex items-baseline gap-1.5 shrink-0">
                    <span
                        className={cn(
                            "text-xs sm:text-sm font-black",
                            item.isActive ? "text-emerald-600" : "text-zinc-500"
                        )}
                    >
                        {item.currency}
                        {item.offerPrice.toLocaleString()}
                    </span>
                    {hasDiscount && (
                        <span className="hidden sm:inline text-[11px] text-zinc-400 line-through">
                            {item.currency}
                            {item.oldPrice.toLocaleString()}
                        </span>
                    )}
                    {discountPercent > 0 && (
                        <span className="hidden lg:inline px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-600">
                            -{discountPercent}%
                        </span>
                    )}
                </div>

                <div
                    className={cn("flex items-center gap-2 shrink-0", isToggling && "opacity-50 pointer-events-none")}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="scale-75 origin-right">
                        <StatusToggleButton
                            status={item.isActive ? "active" : "paused"}
                            onChange={() => onToggleStatus(posterIndex, item)}
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="p-1.5 rounded-lg border border-gray-200 bg-white text-zinc-600 hover:text-orange-600 hover:border-orange-300 hover:bg-orange-50 transition-colors cursor-pointer"
                        title="Edit product"
                        aria-label={`Edit ${item.name}`}
                    >
                        <Pencil className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            onClick={isBulkMode ? () => onSelect(targetId) : undefined}
            className={cn(
                "p-2.5 rounded-xl border transition-all flex items-start gap-2.5 bg-white [content-visibility:auto] [contain-intrinsic-size:112px]",
                isBulkMode && "cursor-pointer",
                isSelected
                    ? "border-orange-400 bg-orange-50/30 ring-1 ring-orange-400/30"
                    : item.isActive
                      ? "border-gray-200/80 shadow-2xs hover:border-orange-300 hover:shadow-sm"
                      : "border-rose-200/80 bg-rose-50/20 shadow-2xs hover:border-rose-300"
            )}
        >
            {/* Thumbnail */}
            <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-50 border border-gray-200/70 shrink-0 relative flex items-center justify-center">
                {item.productImage ? (
                    <Image
                        src={item.productImage}
                        alt={item.name}
                        fill
                        className={cn("object-contain p-0.5", !item.isActive && "grayscale-[40%]")}
                        unoptimized
                    />
                ) : (
                    <ShoppingBag className="w-4 h-4 text-gray-400" />
                )}
                {isBulkMode ? (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onSelect(targetId);
                        }}
                        className={cn(
                            "absolute top-0.5 left-0.5 w-4 h-4 rounded border flex items-center justify-center cursor-pointer",
                            isSelected
                                ? "bg-orange-500 border-orange-500 text-white"
                                : "bg-white/95 border-gray-300"
                        )}
                        aria-label={`Select ${item.name}`}
                    >
                        {isSelected && <Check className="w-2.5 h-2.5" />}
                    </button>
                ) : (
                    <span className="absolute top-0.5 left-0.5 px-1 py-0.5 rounded bg-black/60 text-[8px] font-black text-white leading-none">
                        #{itemIdx + 1}
                    </span>
                )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                <div className="flex items-start justify-between gap-1.5">
                    <h3
                        dir="auto"
                        className={cn(
                            "font-bold text-xs sm:text-[13px] text-zinc-900 truncate leading-tight",
                            !item.isActive && "text-zinc-600 line-through"
                        )}
                        title={item.name}
                    >
                        {item.name}
                    </h3>
                    {discountPercent > 0 && (
                        <span className="shrink-0 px-1 py-0.5 rounded text-[9px] font-black bg-rose-50 text-rose-600 leading-none">
                            -{discountPercent}%
                        </span>
                    )}
                </div>

                <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span
                        className={cn(
                            "text-sm font-black tracking-tight",
                            item.isActive ? "text-emerald-600" : "text-zinc-500"
                        )}
                    >
                        {item.currency}
                        {item.offerPrice.toLocaleString()}
                    </span>
                    {hasDiscount && (
                        <span className="text-[11px] text-zinc-400 line-through">
                            {item.currency}
                            {item.oldPrice.toLocaleString()}
                        </span>
                    )}
                    {item.mainCategory && (
                        <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-gray-50 border border-gray-200/60 text-[9px] font-semibold text-zinc-500 truncate max-w-[90px]">
                            <Tag className="w-2 h-2 text-orange-500 shrink-0" />
                            <span className="truncate">{item.mainCategory}</span>
                        </span>
                    )}
                </div>

                {/* Compact Footer */}
                <div
                    className="flex items-center justify-between gap-1.5 pt-1 border-t border-gray-100"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center gap-1">
                        <div className={cn("scale-75 origin-left", isToggling && "opacity-50 pointer-events-none")}>
                            <StatusToggleButton
                                status={item.isActive ? "active" : "paused"}
                                onChange={() => onToggleStatus(posterIndex, item)}
                            />
                        </div>
                        <span
                            className={cn(
                                "text-[10px] font-bold",
                                item.isActive ? "text-emerald-600" : "text-rose-500"
                            )}
                        >
                            {item.isActive ? "Available" : "Sold Out"}
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={() => onEdit(item)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-gray-200 text-[11px] font-bold text-zinc-700 hover:text-orange-600 hover:border-orange-300 hover:bg-orange-50 transition-colors cursor-pointer"
                        title="Edit product details"
                    >
                        <Pencil className="w-2.5 h-2.5" />
                        <span>Edit</span>
                    </button>
                </div>
            </div>
        </div>
    );
});

function OfferProductsContent() {
    const params = useParams();
    const router = useRouter();
    const offerId = String(params.id);
    const { data: session } = useSession();
    const queryClient = useQueryClient();

    const { data: shopsResponse, isLoading: isLoadingShops } = useMyShops();
    const shops = useMemo(() => {
        if (!shopsResponse?.success || !shopsResponse?.data) return [];
        const result = shopsResponse.data as any;
        return Array.isArray(result) ? result : result.data || [];
    }, [shopsResponse]);

    const activeShopId = useMemo(() => {
        const sid = (session as any)?.shopId ?? (session?.user as any)?.shopId;
        if (sid) return String(sid);
        if (shops.length > 0) return String(shops[0].id);
        return null;
    }, [session, shops]);

    const { data: branchesRes } = useBranches(activeShopId || "");
    const availableBranches = useMemo(() => {
        if (!branchesRes?.success || !branchesRes?.data) return [];
        const list = Array.isArray(branchesRes.data) ? branchesRes.data : (branchesRes.data as any).data || [];
        return Array.isArray(list) ? list : [];
    }, [branchesRes]);

    const [isLoading, setIsLoading] = useState(true);
    const [offerTitle, setOfferTitle] = useState("Offer Products");
    const [offerMeta, setOfferMeta] = useState<{ validFrom?: string; validTo?: string; branchIds?: string[] }>({});
    const [posterSections, setPosterSections] = useState<OfferPosterSection[]>([]);

    // View, filter & bulk states
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
    const [selectedPosterFilter, setSelectedPosterFilter] = useState<number | "all">("all");
    const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
    const [collapsedPosters, setCollapsedPosters] = useState<Set<number>>(new Set());
    const [togglingIds, setTogglingIds] = useState<Set<string>>(new Set());

    // Bulk selection state
    const [isBulkMode, setIsBulkMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isBulkUpdating, setIsBulkUpdating] = useState(false);

    // Edit modal state
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState<any | null>(null);

    const { mutateAsync: updateProductMutation } = useUpdateProduct();

    const loadOffer = useCallback(async () => {
        if (!offerId || (!activeShopId && isLoadingShops)) return;
        setIsLoading(true);
        try {
            const res = await getOfferById(offerId, activeShopId || undefined);
            if (res.success && res.data) {
                const raw = (res.data as any)?.data ?? res.data;
                setOfferTitle(raw.title || raw.offerName || "Untitled Offer");

                const bIdsRaw = raw.branchIds || raw.branch_ids || raw.branches || raw.offerBranches || [];
                const branchIds = (Array.isArray(bIdsRaw) ? bIdsRaw : [])
                    .map((b: any) => (typeof b === "object" ? b.branchId || b.branch_id || b.id : b))
                    .filter(Boolean)
                    .map(String);

                setOfferMeta({
                    validFrom: raw.validFrom || raw.valid_from || undefined,
                    validTo: raw.validTo || raw.valid_to || undefined,
                    branchIds,
                });

                const sections = extractPosterSections(raw);
                setPosterSections(sections);
            } else {
                toast.error("Failed to load offer products");
                router.push("/shop-manager");
            }
        } catch (err: any) {
            console.error("Failed to load offer:", err);
            toast.error("Error loading offer products");
        } finally {
            setIsLoading(false);
        }
    }, [offerId, activeShopId, isLoadingShops, router]);

    useEffect(() => {
        loadOffer();
    }, [loadOffer]);

    const handleToggleItemStatus = useCallback(
        async (posterIdx: number, item: OfferPosterItem) => {
            const targetId = item.offerProductId || item.id;
            if (!targetId || togglingIds.has(targetId)) return;

            const nextActive = !item.isActive;
            const nextStatus: "active" | "inactive" = nextActive ? "active" : "inactive";

            setPosterSections((prev) =>
                prev.map((sec) =>
                    sec.index !== posterIdx
                        ? sec
                        : {
                              ...sec,
                              items: sec.items.map((it) =>
                                  (it.offerProductId || it.id) === targetId
                                      ? { ...it, isActive: nextActive, status: nextStatus }
                                      : it
                              ),
                          }
                )
            );
            setTogglingIds((prev) => new Set(prev).add(targetId));

            try {
                const res = await toggleOfferProductStatus(targetId);
                if (res && (res.success || !res.error)) {
                    toast.success(`Product marked as ${nextActive ? "available" : "sold out"}`);
                    if (activeShopId) {
                        queryClient.invalidateQueries({ queryKey: queryKeys.allOffers(activeShopId) });
                        queryClient.invalidateQueries({ queryKey: queryKeys.allProducts(activeShopId) });
                    }
                    queryClient.invalidateQueries({ queryKey: queryKeys.offerDetails(offerId) });
                } else {
                    throw new Error(res?.error || "Failed to update status");
                }
            } catch (err: any) {
                console.error("Toggle status failed:", err);
                setPosterSections((prev) =>
                    prev.map((sec) =>
                        sec.index !== posterIdx
                            ? sec
                            : {
                                  ...sec,
                                  items: sec.items.map((it) =>
                                      (it.offerProductId || it.id) === targetId
                                          ? { ...it, isActive: item.isActive, status: item.status }
                                          : it
                                  ),
                              }
                    )
                );
                toast.error(`Failed to update status: ${err?.message || "Server error"}`);
            } finally {
                setTogglingIds((prev) => {
                    const next = new Set(prev);
                    next.delete(targetId);
                    return next;
                });
            }
        },
        [togglingIds, activeShopId, offerId, queryClient]
    );

    const handleSelectItem = useCallback((targetId: string) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(targetId)) next.delete(targetId);
            else next.add(targetId);
            return next;
        });
    }, []);

    const handleBulkSetStatus = async (targetActive: boolean) => {
        if (selectedIds.size === 0 || isBulkUpdating) return;
        setIsBulkUpdating(true);

        const itemsToToggle: OfferPosterItem[] = [];
        for (const sec of posterSections) {
            for (const it of sec.items) {
                const tid = it.offerProductId || it.id;
                if (selectedIds.has(tid) && it.isActive !== targetActive) {
                    itemsToToggle.push(it);
                }
            }
        }

        if (itemsToToggle.length === 0) {
            toast.info(`Selected items are already ${targetActive ? "available" : "sold out"}`);
            setIsBulkUpdating(false);
            return;
        }

        try {
            const results = await Promise.allSettled(
                itemsToToggle.map((it) => toggleOfferProductStatus(it.offerProductId || it.id))
            );

            const succeededIds = new Set<string>();
            results.forEach((r, idx) => {
                if (r.status === "fulfilled" && r.value && (r.value.success || !r.value.error)) {
                    succeededIds.add(itemsToToggle[idx].offerProductId || itemsToToggle[idx].id);
                }
            });

            if (succeededIds.size > 0) {
                setPosterSections((prev) =>
                    prev.map((sec) => ({
                        ...sec,
                        items: sec.items.map((it) => {
                            const tid = it.offerProductId || it.id;
                            if (!succeededIds.has(tid)) return it;
                            return {
                                ...it,
                                isActive: targetActive,
                                status: targetActive ? "active" : "inactive",
                            };
                        }),
                    }))
                );
                if (activeShopId) {
                    queryClient.invalidateQueries({ queryKey: queryKeys.allOffers(activeShopId) });
                    queryClient.invalidateQueries({ queryKey: queryKeys.allProducts(activeShopId) });
                }
                queryClient.invalidateQueries({ queryKey: queryKeys.offerDetails(offerId) });
                toast.success(
                    `${succeededIds.size} ${succeededIds.size === 1 ? "product" : "products"} marked as ${targetActive ? "available" : "sold out"}`
                );
            }

            const failedCount = itemsToToggle.length - succeededIds.size;
            if (failedCount > 0) {
                toast.error(`Failed to update ${failedCount} ${failedCount === 1 ? "product" : "products"}`);
            }

            setSelectedIds(new Set());
            setIsBulkMode(false);
        } finally {
            setIsBulkUpdating(false);
        }
    };

    const handleOpenEditModal = useCallback(
        async (item: OfferPosterItem) => {
            const targetId = item.offerProductId || item.id;
            if (!targetId) return;

            const fallbackProduct = {
                id: targetId,
                name: item.name,
                description: item.description,
                price: item.offerPrice,
                originalPrice: item.oldPrice || item.offerPrice,
                image: item.productImage || null,
                validFrom: offerMeta.validFrom || null,
                validTo: offerMeta.validTo || null,
                branchIds: offerMeta.branchIds || [],
                status: item.status,
                isActive: item.isActive,
            };

            setEditingProduct(fallbackProduct);
            setIsEditModalOpen(true);

            try {
                const res = await getOfferProductById(targetId);
                if (res?.success && res.data) {
                    const raw = (res.data as any)?.data ?? res.data;
                    const bIdsRaw = raw.branchIds || raw.branches || raw.offerBranches || offerMeta.branchIds || [];
                    const branchIds = (Array.isArray(bIdsRaw) ? bIdsRaw : [])
                        .map((b: any) => (typeof b === "object" ? b.branchId || b.branch_id || b.id : b))
                        .filter(Boolean)
                        .map(String);

                    setEditingProduct({
                        id: String(raw.id || targetId),
                        name: raw.displayName || raw.name || item.name,
                        description: raw.displayDescription || raw.description || item.description,
                        price: raw.offerPrice ?? raw.price ?? item.offerPrice,
                        originalPrice: raw.originalPrice ?? raw.oldPrice ?? item.oldPrice ?? item.offerPrice,
                        image: raw.imageUrl || raw.image || item.productImage || null,
                        categoryId: raw.categoryId ?? raw.category?.id ?? null,
                        parentCategoryId: raw.parentCategoryId ?? raw.category?.parentId ?? null,
                        subcategoryId: raw.subcategoryId ?? null,
                        categoryObject: raw.categoryObject ?? raw.category ?? null,
                        validFrom: raw.validFrom || offerMeta.validFrom || null,
                        validTo: raw.validTo || offerMeta.validTo || null,
                        branchIds: branchIds.length > 0 ? branchIds : offerMeta.branchIds || [],
                        status: raw.status || (raw.isActive === false ? "inactive" : item.status),
                        isActive: raw.isActive ?? item.isActive,
                    });
                }
            } catch (err) {
                console.warn("Could not hydrate full offer product details, using card data:", err);
            }
        },
        [offerMeta]
    );

    const handleSaveProduct = async (payload: any) => {
        if (!editingProduct?.id) return;
        const targetId = String(editingProduct.id);

        const res = await updateProductMutation({
            id: targetId,
            payload,
            shopId: activeShopId || undefined,
        });

        if (!res?.success) {
            throw new Error(res?.message || res?.error || "Failed to update product");
        }

        const desiredActive = payload.isActive ?? true;
        const currentActive = editingProduct.isActive ?? editingProduct.status === "active";
        if (desiredActive !== currentActive) {
            await toggleOfferProductStatus(targetId).catch((err) => {
                console.warn("Status toggle after product update failed:", err);
            });
        }

        setPosterSections((prev) =>
            prev.map((sec) => ({
                ...sec,
                items: sec.items.map((it) => {
                    if ((it.offerProductId || it.id) !== targetId) return it;
                    return {
                        ...it,
                        name: payload.displayName || it.name,
                        description: payload.displayDescription ?? it.description,
                        offerPrice: Number(payload.offerPrice ?? it.offerPrice),
                        oldPrice: Number(payload.originalPrice ?? it.oldPrice),
                        productImage: payload.imageUrl || it.productImage,
                        isActive: desiredActive,
                        status: desiredActive ? "active" : "inactive",
                    };
                }),
            }))
        );

        if (activeShopId) {
            queryClient.invalidateQueries({ queryKey: queryKeys.allOffers(activeShopId) });
        }
        queryClient.invalidateQueries({ queryKey: queryKeys.offerDetails(offerId) });

        toast.success("Product updated successfully");
        setIsEditModalOpen(false);
        setEditingProduct(null);
    };

    const toggleCollapsePoster = (posterIndex: number) => {
        setCollapsedPosters((prev) => {
            const next = new Set(prev);
            if (next.has(posterIndex)) next.delete(posterIndex);
            else next.add(posterIndex);
            return next;
        });
    };

    const totalItemsCount = useMemo(
        () => posterSections.reduce((sum, sec) => sum + sec.items.length, 0),
        [posterSections]
    );

    const totalPausedCount = useMemo(
        () => posterSections.reduce((sum, sec) => sum + sec.items.filter((it) => !it.isActive).length, 0),
        [posterSections]
    );

    const filteredSections = useMemo(() => {
        const q = searchQuery.toLowerCase().trim();
        return posterSections
            .filter((sec) => selectedPosterFilter === "all" || sec.index === selectedPosterFilter)
            .map((sec) => {
                const filteredItems = sec.items.filter((it) => {
                    const matchesStatus =
                        statusFilter === "all" ||
                        (statusFilter === "active" && it.isActive) ||
                        (statusFilter === "inactive" && !it.isActive);
                    const matchesQuery =
                        !q ||
                        it.name.toLowerCase().includes(q) ||
                        it.description.toLowerCase().includes(q) ||
                        it.mainCategory.toLowerCase().includes(q);
                    return matchesStatus && matchesQuery;
                });
                return { ...sec, items: filteredItems };
            });
    }, [posterSections, selectedPosterFilter, searchQuery, statusFilter]);

    const visibleItemIds = useMemo(
        () => filteredSections.flatMap((sec) => sec.items.map((it) => it.offerProductId || it.id)),
        [filteredSections]
    );

    const handleSelectAllVisible = () => {
        const allSelected = visibleItemIds.length > 0 && visibleItemIds.every((id) => selectedIds.has(id));
        if (allSelected) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(visibleItemIds));
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-primary animate-spin" />
                </div>
                <span className="text-xs font-bold uppercase tracking-widest text-zinc-400">
                    Loading offer products...
                </span>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background">
            <div className="h-20 lg:h-24" />

            <main className="max-w-7xl mx-auto px-4 lg:px-8 pt-4 pb-16 space-y-5">
                <Breadcrumbs
                    items={[
                        { label: "Dashboard", href: "/shop-manager" },
                        { label: "Offers", href: "/shop-manager/offers" },
                        { label: "Offer Products" },
                    ]}
                />

                {/* Compact Header */}
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                        <Subheading className="text-xl sm:text-2xl font-bold tracking-tight truncate">
                            {offerTitle}
                        </Subheading>
                        {totalItemsCount > 0 && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-orange-600 border border-orange-200/60">
                                {totalItemsCount} {totalItemsCount === 1 ? "Product" : "Products"}
                            </span>
                        )}
                        {totalPausedCount > 0 && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-600 border border-rose-200/70">
                                {totalPausedCount} Sold Out
                            </span>
                        )}
                    </div>

                    <PremiumButton
                        variant="outline"
                        leftIcon={ArrowLeft}
                        onClick={() => router.back()}
                        className="rounded-xl h-9 px-3.5 text-xs shrink-0"
                    >
                        Back
                    </PremiumButton>
                </div>

                {/* Sticky Compact Control Bar */}
                {totalItemsCount > 0 && (
                    <div className="sticky top-16 sm:top-20 z-20 bg-white/95 backdrop-blur-md border border-gray-200/80 rounded-2xl p-2.5 sm:p-3 shadow-sm space-y-2.5">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                            {/* Search + Poster Select */}
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
                                <div className="relative flex-1 max-w-sm">
                                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="text"
                                        placeholder="Search products..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-8 pr-7 py-1.5 rounded-xl text-xs bg-gray-50 border border-gray-200 focus:bg-white focus:border-orange-500 focus:outline-none transition-all placeholder:text-gray-400"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery("")}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                                            aria-label="Clear search"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>

                                {posterSections.length > 1 && (
                                    <select
                                        value={String(selectedPosterFilter)}
                                        onChange={(e) =>
                                            setSelectedPosterFilter(
                                                e.target.value === "all" ? "all" : Number(e.target.value)
                                            )
                                        }
                                        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-gray-50 border border-gray-200 text-zinc-700 focus:bg-white focus:border-orange-500 focus:outline-none cursor-pointer"
                                        aria-label="Filter by poster"
                                    >
                                        <option value="all">All Posters ({posterSections.length})</option>
                                        {posterSections.map((sec) => (
                                            <option key={sec.id} value={sec.index}>
                                                Poster {sec.index + 1} ({sec.items.length})
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            {/* Status Filter + View Switcher + Bulk Mode */}
                            <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
                                <div className="flex items-center gap-1 bg-gray-100/80 p-0.5 rounded-xl">
                                    {(["all", "active", "inactive"] as const).map((tab) => (
                                        <button
                                            key={tab}
                                            type="button"
                                            onClick={() => setStatusFilter(tab)}
                                            className={cn(
                                                "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer",
                                                statusFilter === tab
                                                    ? "bg-white text-orange-600 shadow-2xs"
                                                    : "text-zinc-600 hover:text-zinc-900"
                                            )}
                                        >
                                            {tab === "all" ? "All" : tab === "active" ? "Available" : "Sold Out"}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex items-center gap-1 bg-gray-100/80 p-0.5 rounded-xl">
                                    <button
                                        type="button"
                                        onClick={() => setViewMode("grid")}
                                        className={cn(
                                            "p-1.5 rounded-lg transition-all cursor-pointer",
                                            viewMode === "grid"
                                                ? "bg-white text-orange-600 shadow-2xs"
                                                : "text-zinc-500 hover:text-zinc-800"
                                        )}
                                        title="Grid view"
                                        aria-label="Grid view"
                                    >
                                        <LayoutGrid className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewMode("list")}
                                        className={cn(
                                            "p-1.5 rounded-lg transition-all cursor-pointer",
                                            viewMode === "list"
                                                ? "bg-white text-orange-600 shadow-2xs"
                                                : "text-zinc-500 hover:text-zinc-800"
                                        )}
                                        title="Compact list view"
                                        aria-label="Compact list view"
                                    >
                                        <Grid3X3 className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsBulkMode((prev) => !prev);
                                        setSelectedIds(new Set());
                                    }}
                                    className={cn(
                                        "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer",
                                        isBulkMode
                                            ? "bg-orange-500 text-white border-orange-500"
                                            : "bg-white text-zinc-700 border-gray-200 hover:border-orange-300"
                                    )}
                                >
                                    <ListChecks className="w-3.5 h-3.5" />
                                    <span>{isBulkMode ? "Done" : "Bulk"}</span>
                                </button>
                            </div>
                        </div>

                        {/* Bulk Action Bar */}
                        {isBulkMode && (
                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100 flex-wrap">
                                <div className="flex items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={handleSelectAllVisible}
                                        className="text-xs font-bold text-orange-600 hover:underline cursor-pointer"
                                    >
                                        {visibleItemIds.length > 0 &&
                                        visibleItemIds.every((id) => selectedIds.has(id))
                                            ? "Deselect All"
                                            : `Select All (${visibleItemIds.length})`}
                                    </button>
                                    <span className="text-xs text-zinc-500 font-medium">
                                        {selectedIds.size} selected
                                    </span>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={selectedIds.size === 0 || isBulkUpdating}
                                        onClick={() => handleBulkSetStatus(true)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
                                    >
                                        <Play className="w-3 h-3" />
                                        Available
                                    </button>
                                    <button
                                        type="button"
                                        disabled={selectedIds.size === 0 || isBulkUpdating}
                                        onClick={() => handleBulkSetStatus(false)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 disabled:opacity-40 cursor-pointer"
                                    >
                                        <Pause className="w-3 h-3" />
                                        Sold Out
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Poster-wise Sections */}
                {posterSections.length === 0 || totalItemsCount === 0 ? (
                    <PremiumCard className="bg-white border border-gray-100 shadow-sm">
                        <div className="flex flex-col items-center justify-center text-center py-8 px-4">
                            <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500 mb-3">
                                <ShoppingBag className="w-6 h-6" />
                            </div>
                            <h3 className="text-sm font-bold text-zinc-900 mb-1">No Products Tagged</h3>
                            <p className="text-xs text-zinc-500 max-w-xs mb-4">
                                Tag products on this offer&apos;s posters to manage their availability and details here.
                            </p>
                            <Link href={`/shop-manager/edit-offer/${offerId}`}>
                                <PremiumButton className="rounded-xl h-9 px-4 text-xs">
                                    Edit Offer
                                </PremiumButton>
                            </Link>
                        </div>
                    </PremiumCard>
                ) : (
                    <div className="space-y-6">
                        {filteredSections.map((section) => {
                            const originalCount = posterSections[section.index]?.items.length ?? 0;
                            const pausedInPoster =
                                posterSections[section.index]?.items.filter((it) => !it.isActive).length ?? 0;
                            const isCollapsed = collapsedPosters.has(section.index);

                            return (
                                <section key={section.id} className="space-y-3">
                                    {/* Poster Section Header */}
                                    <button
                                        type="button"
                                        onClick={() => toggleCollapsePoster(section.index)}
                                        className="w-full flex items-center justify-between gap-3 pb-2 border-b border-gray-200/80 text-left cursor-pointer group"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-8 h-10 rounded-lg overflow-hidden bg-gray-100 border border-gray-200 shrink-0 relative flex items-center justify-center">
                                                {section.posterSrc ? (
                                                    <Image
                                                        src={section.posterSrc}
                                                        alt={`Poster ${section.index + 1}`}
                                                        fill
                                                        className="object-cover"
                                                        unoptimized
                                                    />
                                                ) : (
                                                    <Layers className="w-3.5 h-3.5 text-gray-400" />
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 flex-wrap min-w-0">
                                                <h2 className="text-sm sm:text-base font-extrabold text-zinc-900 group-hover:text-orange-600 transition-colors">
                                                    Poster {section.index + 1}
                                                </h2>
                                                {section.title && (
                                                    <span className="text-xs text-zinc-400 font-medium truncate">
                                                        · {section.title}
                                                    </span>
                                                )}
                                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-orange-600 border border-orange-200/60">
                                                    {section.items.length === originalCount
                                                        ? `${originalCount} ${originalCount === 1 ? "item" : "items"}`
                                                        : `${section.items.length} / ${originalCount}`}
                                                </span>
                                                {pausedInPoster > 0 && (
                                                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-600 border border-rose-200/70">
                                                        {pausedInPoster} sold out
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <span className="p-1 rounded-lg text-zinc-400 group-hover:text-zinc-700 group-hover:bg-gray-100 transition-colors shrink-0">
                                            {isCollapsed ? (
                                                <ChevronDown className="w-4 h-4" />
                                            ) : (
                                                <ChevronUp className="w-4 h-4" />
                                            )}
                                        </span>
                                    </button>

                                    {/* Poster Items */}
                                    {!isCollapsed &&
                                        (section.items.length === 0 ? (
                                            <div className="p-4 rounded-xl border border-dashed border-gray-200 bg-gray-50/50 text-center text-xs text-zinc-500">
                                                {originalCount === 0
                                                    ? `No products tagged in Poster ${section.index + 1}.`
                                                    : "No products match your current search or filter."}
                                            </div>
                                        ) : viewMode === "list" ? (
                                            <div className="space-y-1.5">
                                                {section.items.map((item, itemIdx) => {
                                                    const targetId = item.offerProductId || item.id;
                                                    return (
                                                        <OfferProductCard
                                                            key={`${section.id}-${targetId}-${itemIdx}`}
                                                            item={item}
                                                            itemIdx={itemIdx}
                                                            posterIndex={section.index}
                                                            viewMode="list"
                                                            isToggling={togglingIds.has(targetId)}
                                                            isBulkMode={isBulkMode}
                                                            isSelected={selectedIds.has(targetId)}
                                                            onSelect={handleSelectItem}
                                                            onToggleStatus={handleToggleItemStatus}
                                                            onEdit={handleOpenEditModal}
                                                        />
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                                                {section.items.map((item, itemIdx) => {
                                                    const targetId = item.offerProductId || item.id;
                                                    return (
                                                        <OfferProductCard
                                                            key={`${section.id}-${targetId}-${itemIdx}`}
                                                            item={item}
                                                            itemIdx={itemIdx}
                                                            posterIndex={section.index}
                                                            viewMode="grid"
                                                            isToggling={togglingIds.has(targetId)}
                                                            isBulkMode={isBulkMode}
                                                            isSelected={selectedIds.has(targetId)}
                                                            onSelect={handleSelectItem}
                                                            onToggleStatus={handleToggleItemStatus}
                                                            onEdit={handleOpenEditModal}
                                                        />
                                                    );
                                                })}
                                            </div>
                                        ))}
                                </section>
                            );
                        })}
                    </div>
                )}
            </main>

            {/* Editable Product Details Popup */}
            <ProductModal
                open={isEditModalOpen}
                onOpenChange={(open) => {
                    setIsEditModalOpen(open);
                    if (!open) {
                        setEditingProduct(null);
                    }
                }}
                product={editingProduct}
                onSubmit={handleSaveProduct}
                availableBranches={availableBranches}
            />
        </div>
    );
}

export default function OfferProductsPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
            }
        >
            <OfferProductsContent />
        </Suspense>
    );
}
