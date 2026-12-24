"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import Image, { StaticImageData } from "next/image";
import { ChevronLeft, ChevronRight, Store, Plus } from "lucide-react";
import { Subheading } from "@/components/shared/Typography";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/useTranslation";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useDistancePreference } from "@/hooks/useDistancePreference";
import { withinRadius, isAllLocation } from "@/lib/distance";

import { useLocationContext } from "@/context/LocationContext";
import { useFeaturedShops } from "@/hooks/useApi";

interface FeaturedShop {
  distanceKm?: number | null;
  id: number | string;
  name: string;
  logo: string | StaticImageData;
}

interface FeaturedShopsProps {
  shops: FeaturedShop[];
  variant?: "full" | "minimal";
  activeShopId?: string | number;
  isLoading?: boolean;
  disableDynamicFetch?: boolean;
  onShopClick?: (shopId: number | string) => void;
}

const FeaturedShops = ({ 
  shops, 
  variant = "full", 
  activeShopId, 
  isLoading: propsLoading,
  disableDynamicFetch = false,
  onShopClick
}: FeaturedShopsProps) => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { t } = useTranslation("home");

  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);
  const [showNav, setShowNav] = useState(false);

  const checkScroll = useCallback(() => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setShowNav(scrollWidth > clientWidth);
      setCanScrollLeft(scrollLeft > 0);
      setCanScrollRight(Math.ceil(scrollLeft + clientWidth) < scrollWidth);
    }
  }, []);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const container = scrollRef.current;
      const scrollAmount = container.clientWidth * 0.8;
      container.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  const handleShopClick = (shopId: number | string) => {
    if (onShopClick) {
      onShopClick(shopId);
    } else {
      router.push(`/shop/${shopId}`);
    }
  };

  const { location: userLocation, hydrated } = useLocationContext();
  const { radius, locationReady } = useDistancePreference();
  const industryId = searchParams.get("industryId") || undefined;

  const isAll = isAllLocation(userLocation.name);
  const hasLocation = isAll || (userLocation.latitude !== null && userLocation.longitude !== null);
  const { data: dynamicData, isLoading: queryLoading } = useFeaturedShops(
    isAll ? undefined : userLocation.latitude,
    isAll ? undefined : userLocation.longitude,
    industryId,
    radius,
    {
      enabled: hydrated && (hasLocation || !!industryId) && !disableDynamicFetch
    }
  );

  const isComponentLoading = propsLoading !== undefined 
    ? propsLoading 
    : (queryLoading && hydrated && (hasLocation || !!industryId) && (!shops || shops.length === 0));

  const filteredShops = useMemo(() => {
    if (disableDynamicFetch) {
      return shops || [];
    }
    if (hydrated && (hasLocation || !!industryId)) {
      if (dynamicData && dynamicData.success) {
        return dynamicData.data || [];
      }
      return shops || [];
    }
    return shops || [];
  }, [hydrated, hasLocation, industryId, dynamicData, shops, disableDynamicFetch]);

  const displayShops = useMemo(() => {
    const nearbyShops = filteredShops.filter((shop: FeaturedShop) => radius === null || (locationReady && withinRadius(shop.distanceKm, radius)));
    return nearbyShops.slice(0, variant === "minimal" && nearbyShops.length > 15 ? 15 : 16);
  }, [filteredShops, variant, radius, locationReady]);

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, [checkScroll, displayShops]);

  if (isComponentLoading) {
    return (
      <section className={cn(
        "relative animate-pulse",
        variant === "full" ? "py-4 md:py-6 rounded-2xl md:rounded-3xl bg-card border border-border overflow-hidden shadow-[0_2px_10px_-2px_rgba(34,28,23,0.06),0_1px_3px_rgba(34,28,23,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)]" : "pt-1 pb-3 bg-background"
      )}>
        <div className={cn("mx-auto", variant === "full" && "px-2.5 sm:px-4 md:px-6")}>
          {variant === "full" && (
            <div className="flex sm:flex-row items-center justify-between mb-4 gap-1">
              <div className="h-8 w-48 bg-slate-200 rounded-lg" />
            </div>
          )}
          <div className="flex gap-4 overflow-hidden py-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className={cn(
                  "rounded-2xl bg-slate-200 animate-pulse flex-shrink-0",
                  variant === "full"
                    ? "w-[12vw] h-[12vw] min-w-[40px] min-h-[40px] max-w-[80px] max-h-[80px] sm:w-16 sm:h-16 lg:w-20 lg:h-20"
                    : "w-[12vw] h-[12vw] min-w-[40px] min-h-[40px] max-w-[56px] max-h-[56px] sm:w-12 sm:h-12 lg:w-14 lg:h-14"
                )}
              />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (displayShops.length === 0) {
    return null;
  }

  return (
    <TooltipProvider>
      <section className={cn(
        "relative",
        variant === "full" ? "py-4 md:py-6 rounded-2xl md:rounded-3xl bg-card border border-border overflow-hidden shadow-[0_2px_10px_-2px_rgba(34,28,23,0.06),0_1px_3px_rgba(34,28,23,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)]" : "py-0 bg-background"
      )}>
        {/* Scrollbar Hide Utility */}
        <style jsx global>{`
          .scrollbar-hide::-webkit-scrollbar {
            display: none;
          }
          .scrollbar-hide {
            -ms-overflow-style: none;
            scrollbar-width: none;
          }
        `}</style>
        <div className={cn("mx-auto", variant === "full" && "px-2.5 sm:px-4 md:px-6")}>
          {variant === "full" && (
            <div className="flex sm:flex-row items-center justify-between mb-4 gap-1">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="p-2.5 sm:p-3 rounded-2xl bg-orange-500/10 border border-orange-500/20 shadow-sm shadow-orange-500/5">
                  <Store className="w-5 h-5 sm:w-6 sm:h-6 text-orange-500" />
                </div>
                <div>
                  <Subheading className="text-xl sm:text-3xl font-bold mb-0">
                    {(() => {
                      const title = t("featuredShops.title") || "Featured Shops";
                      const parts = title.split(" ");
                      if (parts.length <= 1) return <span className="text-orange-500">{title}</span>;
                      return (
                        <>
                          <span>{parts[0]}</span>{" "}
                          <span className="text-orange-500">{parts.slice(1).join(" ")}</span>
                        </>
                      );
                    })()}
                  </Subheading>
                </div>
              </div>

              {showNav && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => scroll('left')}
                    disabled={!canScrollLeft}
                    className="flex items-center justify-center h-8 w-8 lg:h-9 lg:w-9 rounded-full bg-white text-orange-500 shadow-sm shadow-orange-500/20 border border-orange-500 transition-all duration-300 hover:bg-orange-50 hover:scale-110 active:scale-95 disabled:opacity-0 disabled:pointer-events-none"
                  >
                    <ChevronLeft className="w-5 h-5 lg:w-4 lg:h-4 -ml-0.5" />
                  </button>
                  <button
                    onClick={() => scroll('right')}
                    disabled={!canScrollRight}
                    className="flex items-center justify-center h-8 w-8 lg:h-9 lg:w-9 rounded-full bg-white text-orange-500 shadow-sm shadow-orange-500/20 border border-orange-500 transition-all duration-300 hover:bg-orange-50 hover:scale-110 active:scale-95 disabled:opacity-0 disabled:pointer-events-none"
                  >
                    <ChevronRight className="w-5 h-5 lg:w-4 lg:h-4 -mr-0.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Mobile swipe hint (Top Right Above Section) */}
          {showNav && (
            <div className={cn("flex justify-end lg:hidden mb-1", variant === "minimal" ? "pr-2" : "hidden")}>
              <span className="text-[10px] text-gray-500 font-bold tracking-widest flex items-center gap-1">
                Swipe for more <ChevronRight className="w-3 h-3 -ml-0.5 text-primary/70" />
              </span>
            </div>
          )}

          <div className={cn(
            "relative z-20 border border-orange-500/25 bg-orange-500/[0.02] shadow-sm",
            variant === "minimal" ? "shadow-[0_2px_12px_rgba(249,115,22,0.04)] border-orange-500/30 rounded-xl" : "border-orange-500/20 rounded-2xl"
          )}>
            {/* Fading gradients */}
            <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-background via-background/80 to-transparent z-10 pointer-events-none rounded-l-3xl" />
            <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background via-background/80 to-transparent z-10 pointer-events-none rounded-r-3xl" />

            <div className="relative group/slider z-30">
              {/* Sliding buttons for minimal variant only (Desktop only) */}
              {showNav && (
                <>
                  <button
                    onClick={() => scroll('left')}
                    disabled={!canScrollLeft}
                    className={cn(
                      "hidden lg:flex absolute -left-4 top-1/2 -translate-y-1/2 z-40 p-2 rounded-full bg-white text-orange-500 shadow-sm shadow-orange-500/20 border border-orange-500 transition-all duration-300 hover:bg-orange-50 hover:scale-110 active:scale-95 disabled:opacity-0 disabled:pointer-events-none",
                      variant === "full" ? "hidden" : ""
                    )}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => scroll('right')}
                    disabled={!canScrollRight}
                    className={cn(
                      "hidden lg:flex absolute -right-4 top-1/2 -translate-y-1/2 z-40 p-2 rounded-full bg-white text-orange-500 shadow-sm shadow-orange-500/20 border border-orange-500 transition-all duration-300 hover:bg-orange-50 hover:scale-110 active:scale-95 disabled:opacity-0 disabled:pointer-events-none",
                      variant === "full" ? "hidden" : ""
                    )}
                  >
                    <ChevronRight className="w-5 h-5 lg:w-4 lg:h-4" />
                  </button>
                </>
              )}

              <div className={cn(
                "overflow-hidden relative z-0",
                variant === "full" ? "pt-0 pb-5 -mt-0 -mb-10" : "p-0"
              )}>
                <div
                  ref={scrollRef}
                  onScroll={checkScroll}
                  className={cn(
                    "flex gap-1.5 overflow-x-auto scrollbar-hide snap-x snap-mandatory scroll-smooth relative items-center",
                    variant === "full" ? "pt-2 pb-8 px-3" : "py-1.5 px-2"
                  )}
                >
                  {displayShops.map((shop) => {
                    const isActive = activeShopId !== undefined && String(shop.id) === String(activeShopId);
                    return (
                      <Tooltip key={shop.id} delayDuration={100}>
                        <TooltipTrigger asChild>
                          <button
                            aria-label={shop.name}
                            data-loader-text="Loading shop offers..."
                            className="relative flex flex-col items-center group cursor-pointer transition-all duration-300 flex-shrink-0 snap-start"
                            onClick={() => handleShopClick(shop.id)}
                          >
                            <div className={cn(
                              "rounded-2xl overflow-hidden border-2 transition-all duration-300 relative bg-muted/10",
                              isActive
                                ? "border-orange-500 scale-105 shadow-md shadow-orange-500/20"
                                : "border-primary/10 group-hover:border-primary group-hover:shadow-lg group-hover:scale-105",
                              variant === "full"
                                ? "w-[12.5vw] h-[12.5vw] min-w-[40px] min-h-[40px] max-w-[80px] max-h-[80px] sm:w-16 sm:h-16 lg:w-20 lg:h-20"
                                : "w-[12.5vw] h-[12.5vw] min-w-[40px] min-h-[40px] max-w-[56px] max-h-[56px] sm:w-12 sm:h-12 lg:w-14 lg:h-14"
                            )}>
                              {shop.logo ? (
                                <Image
                                  src={shop.logo}
                                  alt={shop.name}
                                  fill
                                  unoptimized
                                  className="object-cover transition-transform duration-300"
                                />
                              ) : (
                                <div className="absolute inset-0 flex items-center justify-center bg-orange-500/10 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
                                  <Store className="w-1/2 h-1/2" />
                                </div>
                              )}
                            </div>
                          </button>
                        </TooltipTrigger>
                        <TooltipContent
                          side="bottom"
                          sideOffset={8}
                          className="bg-slate-900 border-0 text-white text-[10px] font-bold rounded-lg shadow-md px-2.5 py-1 z-50 overflow-visible"
                        >
                          {shop.name}
                          {/* Pointing arrow */}
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-[4px] border-transparent border-b-slate-900" />
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}

                  {variant === "minimal" && shops.length > 15 && (
                    <Tooltip delayDuration={100}>
                      <TooltipTrigger asChild>
                        <button
                          className="relative flex flex-col items-center group cursor-pointer transition-all duration-300 flex-shrink-0 snap-start"
                          onClick={() => { }}
                        >
                          <div className={cn(
                            "rounded-2xl border-2 border-dashed border-primary/30 group-hover:border-primary bg-primary/5 flex items-center justify-center transition-all duration-300 group-hover:shadow-md",
                            "w-[12.5vw] h-[12.5vw] min-w-[40px] min-h-[40px] max-w-[56px] max-h-[56px] sm:w-12 sm:h-12 lg:w-14 lg:h-14"
                          )}>
                            <Plus className="w-5 h-5 text-primary group-hover:scale-110 transition-transform" />
                          </div>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="bottom"
                        sideOffset={8}
                        className="bg-slate-900 border-0 text-white text-[10px] font-bold rounded-lg shadow-md px-2.5 py-1 z-50 overflow-visible"
                      >
                        View All
                        {/* Pointing arrow */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-[4px] border-transparent border-b-slate-900" />
                      </TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </TooltipProvider>
  );
};

export default FeaturedShops;
