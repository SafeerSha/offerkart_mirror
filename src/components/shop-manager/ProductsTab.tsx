"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";
import { ShoppingBag, Eye, Pencil, Trash2, GitBranch, Calendar, Plus, ArrowRight } from "@/lib/icons";
import { PremiumButton, StatusToggleButton } from "@/components/shared";
import { SwipeableCard } from "./SwipeableCard";

interface ProductsTabProps {
    isLoadingProducts: boolean;
    products: any[];
    totalProductsCount?: number;
    branchNameMap: Record<string, string>;
    handleEditProduct: (product: any) => void;
    setProductToDelete: (product: any) => void;
    handleToggleProductStatus: (product: any) => void;
    setPreviewLogo: (preview: { src: string; name: string } | null) => void;
    onAddProduct?: () => void;
}

export function ProductsTab({
    isLoadingProducts,
    products,
    totalProductsCount,
    branchNameMap,
    handleEditProduct,
    setProductToDelete,
    handleToggleProductStatus,
    setPreviewLogo,
    onAddProduct,
}: ProductsTabProps) {
    const router = useRouter();
    return (
        <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar p-1">
                {isLoadingProducts ? (
                    <>
                        {[1, 2, 3, 4].map((i) => (
                            <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-background/50 border border-border animate-pulse">
                                <Skeleton className="w-16 h-16 rounded-lg shrink-0" />
                                <div className="min-w-0 flex-1 space-y-2">
                                    <Skeleton className="h-2 w-16" />
                                    <Skeleton className="h-4 w-3/4" />
                                    <Skeleton className="h-5 w-20" />
                                </div>
                            </div>
                        ))}
                    </>
                ) : products && products.length > 0 ? (
                    products.slice(0, 8).map((product) => (
                        <SwipeableCard
                            key={product.id}
                            onEdit={() => handleEditProduct(product)}
                            onDelete={() => setProductToDelete(product)}
                            editTitle="Edit product"
                            deleteTitle="Delete product"
                        >
                            <div className="group relative flex items-start gap-2 p-2 rounded-xl bg-card shadow-xs border border-border hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 overflow-hidden">

                                <div
                                    className={`group/img relative w-16 h-16 rounded-lg bg-background overflow-hidden shrink-0 border border-border shadow-sm z-10 transition-all duration-300 ${product.image ? 'cursor-pointer active:scale-95' : ''}`}
                                    onClick={(e) => {
                                        if (product.image) {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setPreviewLogo({ src: product.image, name: product.name });
                                        }
                                    }}
                                    title={product.image ? "View large image" : undefined}
                                >
                                    {product.image ? (
                                        <>
                                            <Image src={product.image} alt={product.name} fill unoptimized className="object-cover group-hover:scale-110 transition-transform duration-500" />
                                            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/img:opacity-100 transition-all duration-300 flex items-center justify-center backdrop-blur-[1px]">
                                                <div className="bg-white/90 p-1.5 rounded-full shadow-lg scale-75 group-hover/img:scale-100 transition-transform duration-300">
                                                    <Eye className="w-4 h-4 text-primary" />
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-orange-500/10 via-amber-500/5 to-primary/5 group-hover/img:from-orange-500/15 group-hover/img:via-amber-500/10 transition-all duration-300">
                                            <div className="relative flex items-center justify-center w-10 h-10 rounded-full bg-card/90 shadow-[0_4px_12px_rgba(249,115,22,0.08)] border border-orange-500/20 group-hover/img:scale-110 group-hover/img:shadow-[0_6px_16px_rgba(249,115,22,0.12)] transition-all duration-300">
                                                <ShoppingBag className="w-4.5 h-4.5 text-orange-500/85 group-hover:text-primary transition-colors group-hover/img:scale-110 transition-transform duration-300" />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="min-w-0 flex-1 z-10 flex flex-col justify-center self-stretch py-0.5">
                                    <h4 className="font-bold text-xs text-foreground truncate group-hover:text-primary transition-colors leading-tight">
                                        {product.name}
                                    </h4>

                                    <div className="flex items-center gap-1.5 mt-0.5 min-w-0 pr-2">
                                        <div className="text-[9px] font-bold text-orange-500 uppercase tracking-widest leading-none truncate">
                                            {product.category}
                                        </div>
                                        {(() => {
                                            if (!product.validTo) return null;
                                            const expiryDate = new Date(product.validTo);
                                            const today = new Date();
                                            today.setHours(0, 0, 0, 0);
                                            if (expiryDate < today) {
                                                return (
                                                    <span className="bg-rose-50 text-rose-600 border border-rose-200 px-0.5 py-0.5 rounded font-bold text-[7px] tracking-wider shrink-0">
                                                        Expired
                                                    </span>
                                                );
                                            }
                                            return null;
                                        })()}
                                    </div>

                                    {(product.validFrom || (product.branchIds && product.branchIds.length > 0)) && (
                                        <div className="flex flex-wrap items-center gap-1 text-[8px] text-gray-500 mt-1">
                                            {product.validFrom && (
                                                <span className="bg-secondary/70 border border-border text-muted-foreground px-1.5 py-0.5 rounded flex items-center gap-1 font-medium">
                                                    <Calendar className="w-2.5 h-2.5 text-muted-foreground shrink-0" />
                                                    <span>
                                                        {new Date(product.validFrom).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}{product.validTo ? ` - ${new Date(product.validTo).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })}` : " onwards"}
                                                    </span>
                                                </span>
                                            )}
                                            {product.branchIds && product.branchIds.length > 0 && (
                                                product.branchIds.length === 1 ? (
                                                    <span className="bg-primary/5 text-primary border border-primary/10 px-1.5 py-0.5 rounded font-medium flex items-center gap-1">
                                                        <GitBranch className="w-2.5 h-2.5 shrink-0" />
                                                        <span className="truncate max-w-[90px]">
                                                            {branchNameMap[String(product.branchIds[0])] || `Branch ${product.branchIds[0]}`}
                                                        </span>
                                                    </span>
                                                ) : (
                                                    <TooltipProvider delayDuration={100}>
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <span className="bg-primary/5 text-primary border border-primary/10 px-1.5 py-0.5 rounded font-medium flex items-center gap-1 cursor-pointer">
                                                                    <GitBranch className="w-2.5 h-2.5 shrink-0" />
                                                                    <span>{product.branchIds.length} branches</span>
                                                                </span>
                                                            </TooltipTrigger>
                                                            <TooltipContent side="top" className="bg-popover p-2 rounded-xl shadow-xl border border-border z-[100] max-w-[200px]">
                                                                <div className="space-y-1">
                                                                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider border-b pb-1 mb-1 border-border">Active Branches</p>
                                                                    {product.branchIds.map((bid: any, idx: number) => (
                                                                        <p key={idx} className="text-[11px] font-semibold text-foreground truncate">
                                                                            • {branchNameMap[String(bid)] || `Branch ${bid}`}
                                                                        </p>
                                                                    ))}
                                                                </div>
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    </TooltipProvider>
                                                )
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="relative z-20 flex flex-col items-end justify-between self-stretch shrink-0 py-0.5">
                                    <div className="flex items-center gap-1">
                                        <div className="scale-75 origin-right">
                                            <StatusToggleButton
                                                status={product.status || 'active'}
                                                onChange={() => handleToggleProductStatus(product)}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex items-baseline gap-1 my-1">
                                        <span className="text-xs font-black text-foreground tracking-tighter leading-none">
                                            ₹{product.price}
                                        </span>
                                        {!!product.originalPrice && (
                                            <span className="text-[9px] text-red-500 line-through font-medium">
                                                ₹{product.originalPrice}
                                            </span>
                                        )}
                                    </div>

                                    <div className="hidden sm:flex flex-row gap-1 items-center">
                                        <button onClick={() => handleEditProduct(product)} className="flex items-center justify-center p-1.5 rounded-lg bg-background border border-border text-muted-foreground hover:text-primary hover:border-primary/40 hover:bg-primary/10 transition-all shadow-sm" title="Edit product"><Pencil className="w-3 h-3" /></button>
                                        <button onClick={() => setProductToDelete(product)} className="flex items-center justify-center p-1.5 rounded-lg bg-background border border-border text-muted-foreground hover:text-rose-500 hover:border-rose-500/40 hover:bg-rose-500/10 transition-all shadow-sm" title="Delete product"><Trash2 className="w-3 h-3" /></button>
                                    </div>
                                </div>
                            </div>
                        </SwipeableCard>
                    ))
                ) : (
                    <div className="col-span-full p-6 flex flex-col items-center justify-center bg-background/50 rounded-2xl border-2 border-dashed border-border text-center"><div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4"><ShoppingBag className="w-8 h-8 text-primary/40" /></div><p className="text-base font-bold text-foreground">Your Catalog is Empty</p><p className="text-sm text-muted-foreground max-w-xs mt-1 mb-4">Start adding products to showcase them to your customers.</p><PremiumButton onClick={onAddProduct} className="rounded-xl shadow-lg shadow-primary/20">Add Product<Plus className="w-4 h-4" /></PremiumButton></div>
                )}
            </div>

            {products && products.length > 0 && (
                <div className="flex justify-center pt-2 pb-2 border-t border-gray-50">
                    <Link href="/shop-manager/products" className="w-full sm:w-auto">
                        <PremiumButton
                            variant="outline"
                            glow={false}
                            className="w-full sm:w-auto rounded-xl py-1 px-6 border-primary/10 hover:border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary gap-1 shadow-none cursor-pointer text-xs font-bold capitalize tracking-wider"
                        >
                            <span>View All ({typeof totalProductsCount === "number" ? totalProductsCount : products.length})</span>
                            <ArrowRight className="w-2.5 h-2.5" />
                        </PremiumButton>
                    </Link>
                </div>
            )}
        </>
    );
}
