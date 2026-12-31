"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Search, User, LogIn, LogOut, Menu, X, PlusCircle, MapPin, ChevronDown, LayoutDashboard, Plus, Loader2, Home, Percent, ShoppingBag, Locate, Package, Tag, ArrowRight, Heart, Clapperboard } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useSession, signIn, signOut } from "next-auth/react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { PremiumButton } from "@/components/shared/PremiumButton";
import { cn } from "@/lib/utils";
import { config } from "@/lib/config";
import { getPlacesByPin, getStates } from "indian_places";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { useTranslation } from "@/hooks/useTranslation";
import { DistanceControl, DistanceEmptyState } from "@/components/shared/DistanceControl";
import { useDistancePreference, consumeRadiusFocusRequest } from "@/hooks/useDistancePreference";
import { withinRadius, DEFAULT_RADIUS, isAllLocation } from "@/lib/distance";
import { ShopSearchResults } from "./ShopSearchResults";
import { SearchResultData, SearchProductItem } from "@/lib/types/search";
import { useCategoryHierarchy } from "@/hooks/useCategoryHierarchy";
import { useMyShops } from "@/hooks/useApi";
import { getGlobalSearch } from "@/lib/api/userOffersService";
import { useLocationContext } from "@/context/LocationContext";
import { useSearchSync } from "@/hooks/useSearchSync";
import { Arrow } from "@radix-ui/react-popover";

const locations = [
    "All",
    "Kochi",
    "Thiruvananthapuram",
    "Kozhikode",
    "Thrissur",
    "Palakkad",
    "Kollam",
    "Kannur",
    "Alappuzha",
    "Kottayam",
    "Malappuram",
    "Pathanamthitta",
    "Idukki",
    "Wayanad",
    "Kasaragod",
];

// Flat place search cache for fast, non-blocking local search
let placesCache: { name: string; district: string; state: string }[] | null = null;
let isCachingInProgress = false;


interface LocationModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    loading: boolean;
    locationSearch: string;
    setLocationSearch: (val: string) => void;
    dropdownLocations: string[];
    locationCoordsMap: Record<string, { lat: number; lon: number }>;
    handleSearch: (val: string) => void;
}

const isLocationSelected = (loc: string, selectedLocation: string) => {
    if (!loc || !selectedLocation) return false;
    const l1 = loc.trim().toLowerCase();
    const l2 = selectedLocation.trim().toLowerCase();
    if (l1 === l2) return true;

    const parts1 = l1.split(',').map(p => p.trim()).filter(Boolean);
    const parts2 = l2.split(',').map(p => p.trim()).filter(Boolean);

    if (parts1[0] === parts2[0]) {
        if (parts1.length === 1 || parts2.length === 1) return true;
        if (parts1.length > 1 && parts2.length > 1 && parts1[1] === parts2[1]) return true;
        if (l1.includes(l2) || l2.includes(l1)) return true;
    }

    return false;
};

const LocationModal = ({
    open,
    onOpenChange,
    loading,
    locationSearch,
    setLocationSearch,
    dropdownLocations,
    locationCoordsMap,
    handleSearch
}: LocationModalProps) => {
    const { location: globalLocation, isLocationSet, setLocation } = useLocationContext();
    const { radius, setRadius, locationReady } = useDistancePreference();
    const selectedLocation = globalLocation.name;
    const isAllSelected = isAllLocation(selectedLocation);
    const [detectingLocation, setDetectingLocation] = useState(false);
    const sliderRef = useRef<HTMLInputElement>(null);

    const formatDisplayCity = (loc: string) => {
        const primary = loc.split(",")[0]?.trim() || loc;
        if (primary.toLowerCase() === "all") return "All Kerala";
        if (primary.toLowerCase() === "thiruvananthapuram") return "Trivandrum";
        return primary;
    };

    const subtitleCity = isLocationSet ? formatDisplayCity(selectedLocation) : "Select city";
    const radiusSummary = isAllSelected
        ? "All Kerala"
        : radius === null
            ? "No limit"
            : `Within ${radius} km`;

    useEffect(() => {
        if (open) {
            setLocationSearch("");
            handleSearch("");
        }
    }, [open]);

    useEffect(() => {
        if (open && consumeRadiusFocusRequest() && sliderRef.current) {
            const timer = setTimeout(() => {
                sliderRef.current?.focus();
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [open]);

    useEffect(() => {
        const handleFocusRadius = () => {
            if (open && sliderRef.current) {
                setTimeout(() => {
                    sliderRef.current?.focus();
                }, 50);
            }
        };
        window.addEventListener("offernearu-focus-radius", handleFocusRadius);
        return () => window.removeEventListener("offernearu-focus-radius", handleFocusRadius);
    }, [open]);

    const handleDetectLocation = () => {
        if (typeof navigator === "undefined" || !navigator.geolocation) {
            toast.error("Geolocation is not supported by your browser.");
            return;
        }

        setDetectingLocation(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                try {
                    const response = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`
                    );
                    if (response.ok) {
                        const data = await response.json();
                        const address = data.address || {};
                        const locationName = data.display_name || address.city || address.town || address.village || address.suburb;
                        if (locationName) {
                            setLocation(locationName, latitude, longitude);
                            setLocationSearch("");
                            handleSearch("");

                        } else {
                            toast.error("Could not determine location name from coordinates.");
                        }
                    } else {
                        toast.error("Failed to retrieve location details.");
                    }
                } catch (error) {
                    console.error("Error auto-detecting location:", error);
                    toast.error("Error retrieving location details.");
                } finally {
                    setDetectingLocation(false);
                }
            },
            (error) => {
                console.warn("Geolocation query failed:", error);
                let msg = "Failed to detect location.";
                if (error.code === error.PERMISSION_DENIED) {
                    msg = "Location access denied. Please enable location permissions in your browser settings.";
                } else if (error.code === error.POSITION_UNAVAILABLE) {
                    msg = "Location information is unavailable.";
                } else if (error.code === error.TIMEOUT) {
                    msg = "Location request timed out.";
                }
                toast.error(msg);
                setDetectingLocation(false);
            },
            { timeout: 8000, enableHighAccuracy: true }
        );
    };

    const isSearchingLocations = locationSearch.trim().length > 0;
    const visibleLocations = isSearchingLocations ? dropdownLocations : dropdownLocations.slice(0, 7);

    return (
        <Dialog open={open} modal={true} onOpenChange={onOpenChange}>
            <DialogContent
                className="p-0 max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl sm:rounded-2xl shadow-2xl max-w-[390px] w-[calc(100vw-2rem)] gap-0 overflow-x-hidden [&>button]:top-3.5 [&>button]:right-3.5 [&>button]:w-8 [&>button]:h-8 [&>button]:rounded-full [&>button]:bg-white/85 [&>button]:dark:bg-slate-800/85 [&>button]:flex [&>button]:items-center [&>button]:justify-center [&>button]:shadow-sm [&>button]:opacity-100 [&>button]:text-slate-500 [&>button:hover]:bg-white [&>button:hover]:text-slate-800"
            >
                {/* Map-accent top banner */}
                <DialogHeader
                    className="relative px-5 pt-5 pb-4 border-b border-orange-100 dark:border-slate-800 text-left shrink-0 space-y-0 bg-[#fff7ed] dark:bg-slate-900"
                    style={{
                        backgroundImage:
                            "linear-gradient(to right, rgba(249, 115, 22, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(249, 115, 22, 0.12) 1px, transparent 1px)",
                        backgroundSize: "20px 20px",
                    }}
                >
                    <div className="flex items-center gap-3 pr-9">
                        <div className="w-11 h-11 rounded-2xl bg-orange-500 text-white flex items-center justify-center shadow-md shadow-orange-500/25 shrink-0">
                            <MapPin className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                            <DialogTitle className="font-sans font-bold text-base text-slate-900 dark:text-slate-100 leading-tight">
                                Select Location
                            </DialogTitle>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                                {subtitleCity} · {radiusSummary}
                            </p>
                        </div>
                    </div>
                </DialogHeader>

                <div className="px-5 py-4 space-y-4">
                    {/* Search Input */}
                    <div className="relative">
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                            {loading ? (
                                <div className="w-4 h-4 border-2 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
                            ) : (
                                <Search className="w-4 h-4 text-orange-500" />
                            )}
                        </div>
                        <input
                            type="text"
                            placeholder="Search location, city, or district..."
                            value={locationSearch}
                            onChange={(e) => {
                                const value = e.target.value;
                                setLocationSearch(value);
                                handleSearch(value);
                            }}
                            className="w-full h-11 pl-10 pr-9 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/25 focus:border-orange-500 transition-all"
                        />
                        {locationSearch && (
                            <button
                                type="button"
                                onClick={() => { setLocationSearch(""); handleSearch(""); }}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
                                aria-label="Clear location search"
                            >
                                <X className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                        )}
                    </div>

                    {/* Section Header + Quick GPS Link */}
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                            {isSearchingLocations ? "Search Results" : "Suggested"}
                        </span>
                        <button
                            type="button"
                            onClick={handleDetectLocation}
                            disabled={detectingLocation}
                            aria-label="Use current location"
                            className="text-xs font-semibold text-orange-600 hover:text-orange-700 disabled:opacity-60 flex items-center gap-1 transition-colors cursor-pointer"
                        >
                            {detectingLocation ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Locate className="w-3.5 h-3.5" />
                            )}
                            <span>{detectingLocation ? "Detecting..." : "Use GPS"}</span>
                        </button>
                    </div>

                    {/* Suggested City Pills / Search Results */}
                    {loading ? (
                        <div className="px-4 py-6 text-center animate-pulse">
                            <div className="w-6 h-6 border-2 border-orange-500/30 border-t-orange-500 rounded-full animate-spin mx-auto mb-2" />
                            <p className="text-xs text-slate-400 font-medium">Searching...</p>
                        </div>
                    ) : dropdownLocations.length === 0 ? (
                        <div className="px-4 py-6 text-center">
                            <MapPin className="w-6 h-6 text-slate-300 mx-auto mb-1.5" />
                            <p className="text-xs text-slate-400">No locations found</p>
                        </div>
                    ) : isSearchingLocations ? (
                        <div className="max-h-48 overflow-y-auto -mx-1 px-1 space-y-0.5 scrollbar-thin">
                            {dropdownLocations.map((loc) => {
                                const parts = loc.split(',');
                                const mainName = parts[0].trim();
                                const subtitle = parts.length > 1
                                    ? parts.slice(1).map(p => p.trim()).filter(p => p !== "India" && !/^\d+$/.test(p)).slice(0, 2).join(", ")
                                    : "Kerala";
                                const isSelected = isLocationSelected(loc, selectedLocation);

                                return (
                                    <button
                                        key={loc}
                                        type="button"
                                        onClick={() => {
                                            const coords = locationCoordsMap[loc] || { lat: null, lon: null };
                                            setLocation(loc, coords.lat, coords.lon);
                                            setLocationSearch("");
                                            handleSearch("");
                                        }}
                                        className={cn(
                                            "w-full rounded-xl cursor-pointer py-2 px-2.5 transition-all duration-150 flex items-center gap-2 text-left border",
                                            isSelected
                                                ? "bg-slate-900 border-slate-900 text-white font-semibold"
                                                : "bg-white dark:bg-slate-900 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200"
                                        )}
                                    >
                                        <MapPin className={cn("w-3.5 h-3.5 shrink-0", isSelected ? "text-orange-400" : "text-slate-400")} />
                                        <span className="text-xs font-semibold truncate">{mainName}</span>
                                        {subtitle && (
                                            <span className={cn("text-xs truncate flex-1", isSelected ? "text-slate-300" : "text-slate-400")}>
                                                {subtitle}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2">
                            {visibleLocations.map((loc) => {
                                const isSelected = isLocationSelected(loc, selectedLocation);
                                const label = formatDisplayCity(loc);
                                return (
                                    <button
                                        key={loc}
                                        type="button"
                                        onClick={() => {
                                            const coords = locationCoordsMap[loc] || { lat: null, lon: null };
                                            setLocation(loc, coords.lat, coords.lon);
                                            setLocationSearch("");
                                            handleSearch("");
                                        }}
                                        className={cn(
                                            "px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-150 cursor-pointer",
                                            isSelected
                                                ? "bg-slate-900 border-slate-900 text-white shadow-sm dark:bg-orange-500 dark:border-orange-500"
                                                : "bg-white border-slate-200 text-slate-700 hover:border-orange-300 hover:bg-orange-50/40 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-200"
                                        )}
                                    >
                                        {label}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Distance Radius Slider */}
                    <div
                        className={cn(
                            "rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3 space-y-2 transition-opacity",
                            !locationReady && "opacity-55"
                        )}
                    >
                        <div className="flex items-center justify-between gap-2">
                            <label htmlFor="location-radius-slider" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                Distance radius
                            </label>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    disabled={!locationReady || isAllSelected}
                                    onClick={() => setRadius(radius === null ? DEFAULT_RADIUS : null)}
                                    className={cn(
                                        "text-xs font-semibold px-2 py-0.5 rounded-full border transition-colors cursor-pointer disabled:cursor-not-allowed",
                                        radius === null
                                            ? "bg-slate-900 border-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                                            : "bg-white border-slate-200 text-slate-500 hover:border-orange-300 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300"
                                    )}
                                >
                                    All
                                </button>
                                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300 tabular-nums">
                                    {radius === null ? "No limit" : `${radius} km`}
                                </span>
                            </div>
                        </div>
                        <input
                            ref={sliderRef}
                            id="location-radius-slider"
                            type="range"
                            aria-label="Search radius"
                            min={1}
                            max={100}
                            step={1}
                            disabled={!locationReady}
                            value={radius ?? 100}
                            onChange={(e) => setRadius(Number(e.target.value))}
                            className="w-full accent-orange-500 cursor-pointer disabled:cursor-not-allowed"
                        />
                        <div className="flex justify-between text-xs text-slate-400">
                            <span>1 km</span>
                            <span>50 km</span>
                            <span>100 km</span>
                        </div>
                    </div>

                    {/* Primary CTA */}
                    <button
                        type="button"
                        disabled={!isLocationSet}
                        onClick={() => onOpenChange(false)}
                        className="w-full h-11 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white hover:bg-orange-600 shadow-md shadow-orange-500/20 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 transition-all cursor-pointer"
                    >
                        {isLocationSet ? `Explore deals in ${subtitleCity}` : "Explore deals"}
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
};

const Header = () => {
    const { radius, locationReady } = useDistancePreference();
    const [scrolled, setScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const { location: globalLocation, isLocationSet, isModalOpen: locationOpen, setLocation, setModalOpen: setLocationOpen, hydrated } = useLocationContext();
    const selectedLocation = globalLocation.name;
    const islandLocationOpen = locationOpen;
    const [islandExpanded, setIslandExpanded] = useState(false);
    const [locationSearch, setLocationSearch] = useState("");
    const [locationSearchTimer, setLocationSearchTimer] = useState<NodeJS.Timeout | null>(null);
    const [locationCoordsMap, setLocationCoordsMap] = useState<Record<string, { lat: number; lon: number }>>({});

    useEffect(() => {
        // Wait until the location context has hydrated from localStorage.
        if (!hydrated) return;

        // If location is already set, do nothing.
        if (selectedLocation !== "Location") return;

        // Helper to perform the background detection using browser Geolocation and Nominatim reverse-geocoding
        const detectBackgroundLocation = () => {
            if (typeof navigator === "undefined" || !navigator.geolocation) return;

            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    try {
                        const response = await fetch(
                            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`
                        );
                        if (response.ok) {
                            const data = await response.json();
                            const address = data.address || {};
                            const locationName = data.display_name || address.city || address.town || address.village || address.suburb;
                            if (locationName) {
                                setLocation(locationName, latitude, longitude);
                            }
                        }
                    } catch (error) {
                        console.error("Error silently auto-detecting location:", error);
                    }
                },
                (error) => {
                    console.warn("Silent background geolocation query failed:", error);
                },
                { timeout: 8000 }
            );
        };

        if (navigator.permissions && navigator.permissions.query) {
            navigator.permissions
                .query({ name: "geolocation" as any })
                .then((permissionStatus) => {
                    if (permissionStatus.state === "granted") {
                        // Silent background detect since permission is already granted
                        detectBackgroundLocation();
                    } else {
                        // Prompt or Denied: open location modal to let user choose manually
                        setLocationOpen(true);
                    }
                })
                .catch(() => {
                    // Fallback to opening modal if query fails
                    setLocationOpen(true);
                });
        } else {
            // Browser doesn't support permissions query (like Safari): open location modal
            setLocationOpen(true);
        }
    }, [hydrated, selectedLocation, setLocation, setLocationOpen]);

    useEffect(() => {
        return () => {
            if (locationSearchTimer) clearTimeout(locationSearchTimer);
        };
    }, [locationSearchTimer]);
    const [dropdownLocations, setDropdownLocations] = useState(locations);
    const [loading, setLoading] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const {
        searchQuery,
        setSearchQuery,
        searchResults,
        setSearchResults,
        isInitiatorRef,
        lastResolvedQueryRef,
    } = useSearchSync("header");
    const [isSearching, setIsSearching] = useState(false);
    const [searchError, setSearchError] = useState(false);
    const [searchRetry, setSearchRetry] = useState(0);

    const groupedProducts = useMemo(() => {
        if (!searchResults || !searchResults.products) return {};
        const groups: Record<string, SearchProductItem[]> = {};
        searchResults.products.forEach((p: SearchProductItem) => {
            const cat = p.category || "General";
            if (!groups[cat]) {
                groups[cat] = [];
            }
            groups[cat].push(p);
        });
        return groups;
    }, [searchResults]);

    const { resolveHierarchyById } = useCategoryHierarchy(searchOpen || searchQuery.trim().length > 0);
    const getProductHref = (p: SearchProductItem) => {
        const resolvedCategory = resolveHierarchyById(p.category);
        const categoryParam = resolvedCategory.main ? resolvedCategory.main : (p.category || "All");
        const subcategoryParam = resolvedCategory.sub ? `&subcategory=${encodeURIComponent(resolvedCategory.sub)}` : "";
        return `/products?search=${encodeURIComponent(p.name)}&category=${encodeURIComponent(categoryParam)}${subcategoryParam}`;
    };

    useEffect(() => {
        let active = true;
        setSearchError(false);
        const trimmed = searchQuery.trim();
        if (trimmed.length < 3) {
            setSearchResults(null);
            setIsSearching(false);
            return;
        }

        if (!isInitiatorRef.current && searchResults && lastResolvedQueryRef.current === trimmed) {
            setIsSearching(false);
            return;
        }

        setIsSearching(true);
        const delayDebounceFn = setTimeout(async () => {
            if (!isInitiatorRef.current && searchResults && lastResolvedQueryRef.current === trimmed) {
                if (active) setIsSearching(false);
                return;
            }

            try {
                const result = await getGlobalSearch(trimmed, globalLocation.latitude, globalLocation.longitude, radius);
                if (!active) return;
                if (result.success && result.data) {
                    setSearchResults({ ...result.data, shops: radius === null || !locationReady ? result.data.shops : result.data.shops.filter(shop => withinRadius(shop.distance, radius)) });
                } else {
                    if (active) setSearchError(true);
                }
            } catch (error) {
                console.error("Search fetch failed:", error);
                if (active) setSearchError(true);
            } finally {
                if (active) setIsSearching(false);
            }
        }, 300); // 300ms debounce

        return () => { active = false; clearTimeout(delayDebounceFn); };
    }, [searchQuery, globalLocation.latitude, globalLocation.longitude, searchRetry, radius, locationReady]);

    const { data: session, status } = useSession();
    const isRegistered = status === "authenticated";
    type SessionUser = {
        business_name?: string | null;
        full_name?: string | null;
        shopId?: string | number | null;
    } & Record<string, unknown>;
    const user = session?.user as SessionUser | undefined;

    const isBusinessUser = isRegistered && Boolean(user?.business_name || (user as any)?.role === 2);
    const { data: shopsResponse } = useMyShops({
        enabled: isRegistered,
    });

    const myShops = useMemo(() => {
        if (!shopsResponse?.success || !shopsResponse?.data) return [];
        const result = shopsResponse.data as any;
        return Array.isArray(result) ? result : (result.data || []);
    }, [shopsResponse]);

    const hasShop = Boolean(
        (session as any)?.shopId ??
        user?.shopId ??
        myShops.length > 0
    );
    const pathname = usePathname();
    const router = useRouter();

    const handleFavoritesClick = () => {
        if (isRegistered) {
            router.push("/favorites");
        } else {
            toast.warning("Authentication required", {
                description: "Please log in to view your favorites.",
            });
            router.push("/login");
        }
    };

    const handleLogout = async () => {
        try {
            setIsLoggingOut(true);
            await signOut({ callbackUrl: "/" });
        } catch (error) {
            console.error("Logout error:", error);
            setIsLoggingOut(false);
        }
    };
    const headerRef = useRef<HTMLElement | null>(null);
    const { locale } = useTranslation();
    const localeNames: Record<string, string> = {
        en: "English",
        ml: "മലയാളം",
        hi: "हिन्दी"
    };
    const currentLanguageName = localeNames[locale] || "Language";

    useEffect(() => {
        const handleScroll = () => {
            const nextScrolled = window.scrollY > 20;
            setScrolled(nextScrolled);
            if (nextScrolled) {
                setIslandExpanded(false);
            } else {
                setLocationOpen(false);
                setIslandExpanded(false);
            }
        };
        handleScroll();
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    useEffect(() => {
        if (!scrolled) return;
        setSearchOpen(false);
    }, [scrolled]);

    useEffect(() => {
        if (!scrolled || !islandExpanded) return;

        const handlePointerDown = (e: PointerEvent) => {
            const target = e.target as Node | null;
            if (!target) return;
            if (headerRef.current && headerRef.current.contains(target)) return;
            if (target instanceof Element && target.closest('[data-radix-dropdown-menu-content]')) return;
            if (islandLocationOpen) return;
            setIslandExpanded(false);
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            if (islandLocationOpen) return;
            setIslandExpanded(false);
        };

        window.addEventListener("pointerdown", handlePointerDown);
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            window.removeEventListener("pointerdown", handlePointerDown);
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [scrolled, islandExpanded, islandLocationOpen]);

    const handleLocationSearch = (query: string) => {
        const cleanQuery = query.trim();
        if (locationSearchTimer) clearTimeout(locationSearchTimer);

        if (!cleanQuery) {
            setDropdownLocations(locations);
            setLoading(false);
            return;
        }

        setLoading(true);
        const timer = setTimeout(async () => {
            try {
                const lowerQuery = cleanQuery.toLowerCase();
                const results: string[] = [];

                // 1. Search in suggested locations first
                const matchedSuggestions = locations.filter(loc =>
                    loc !== "All" && loc.toLowerCase().includes(lowerQuery)
                );
                results.push(...matchedSuggestions);

                if (cleanQuery.length >= 3) {
                    try {
                        const controller = new AbortController();
                        const timeoutId = setTimeout(() => controller.abort(), 4000);

                        const response = await fetch(
                            `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(cleanQuery)}&format=json&countrycodes=in&limit=15`,
                            { signal: controller.signal }
                        );
                        clearTimeout(timeoutId);

                        if (response.ok) {
                            const data = await response.json();
                            if (Array.isArray(data) && data.length > 0) {
                                data.forEach((item: any) => {
                                    if (item.display_name && !results.includes(item.display_name)) {
                                        results.push(item.display_name);
                                        setLocationCoordsMap(prev => ({
                                            ...prev,
                                            [item.display_name]: {
                                                lat: parseFloat(item.lat),
                                                lon: parseFloat(item.lon)
                                            }
                                        }));
                                    }
                                });
                            }
                        }
                    } catch (apiError) {
                        console.warn("Nominatim API lookup failed, falling back to local database:", apiError);
                    }

                }
                setDropdownLocations(results);
            } catch (error) {
                console.error("Error searching locations:", error);
            } finally {
                setLoading(false);
            }
        }, 300);

        setLocationSearchTimer(timer);
    };

    const islandTitle =
        pathname === "/"
            ? "Home"
            : pathname.startsWith("/offers") || pathname.startsWith("/offer/")
                ? "Offers"
                : pathname.startsWith("/products")
                    ? "Products"
                    : pathname.startsWith("/shop-manager/add-shop")
                        ? "Create Shop"
                        : pathname.startsWith("/shop-manager")
                            ? "Shop Manager"
                            : pathname.startsWith("/profile")
                                ? "Profile"
                                : "OfferNearU";

    const mobileMenu = (
        <div className={cn(
            "lg:hidden grid transition-all duration-300 ease-in-out origin-top transform-gpu",
            mobileMenuOpen
                ? "grid-rows-[1fr] opacity-100 scale-100 translate-y-0 mt-4 pointer-events-auto"
                : "grid-rows-[0fr] opacity-0 scale-95 -translate-y-4 mt-0 pointer-events-none"
        )}>
            <div className="overflow-hidden min-h-0 w-[calc(100%+2rem)] -mx-4 px-4 pt-2 pb-8 -mt-2 -mb-8">
                <div className="p-3 glass-card rounded-2xl border border-primary/15 shadow-[0_22px_45px_-10px_rgba(34,28,23,0.28),0_10px_20px_-6px_rgba(34,28,23,0.18),0_3px_6px_rgba(34,28,23,0.10),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_24px_48px_-10px_rgba(0,0,0,0.65),0_10px_20px_-6px_rgba(0,0,0,0.45),0_3px_6px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <nav className="flex flex-col gap-3">
                        <div className="flex items-center justify-between px-2 py-1 mb-1 border-b border-primary/5 pb-2.5">
                            <span className="text-sm font-bold uppercase tracking-wider text-orange-500">{currentLanguageName}</span>
                            <LanguageSwitcher className="[&>button]:py-1.5 [&>button]:px-3.5 [&>button]:rounded-xl" />
                        </div>
                        <div className="flex items-center justify-between px-2 py-1 mb-1 border-b border-primary/5 pb-2.5">
                            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Appearance</span>
                            <ThemeToggle variant="segmented" />
                        </div>

                        <div className="w-full flex flex-col gap-2.5">
                            {!isRegistered ? (
                                <button
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        signIn();
                                    }}
                                    className="px-4 py-3 rounded-xl bg-primary/10 border border-primary/20 text-primary font-bold shadow-sm flex items-center justify-center transition-all duration-300 hover:bg-primary/20 w-full text-center"
                                >
                                    <LogIn className="w-4 h-4 mr-3" />
                                    Log In
                                </button>
                            ) : (
                                <div className="flex flex-col gap-2.5 w-full">
                                    <div className="grid grid-cols-2 gap-2.5 w-full">
                                        <Link
                                            href="/profile"
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="group flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-background/80 dark:bg-white/[0.04] border border-border/80 shadow-[0_1px_2px_rgba(34,28,23,0.05)] hover:border-orange-500/35 hover:bg-orange-500/[0.04] transition-all duration-200 active:scale-[0.98]"
                                        >
                                            <span className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center transition-colors group-hover:bg-orange-500/15">
                                                <User className="w-4 h-4" />
                                            </span>
                                            <span className="text-xs font-semibold text-foreground leading-tight">Profile</span>
                                        </Link>

                                        <Link
                                            href="/shop-manager"
                                            onClick={() => setMobileMenuOpen(false)}
                                            className="group flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl bg-background/80 dark:bg-white/[0.04] border border-border/80 shadow-[0_1px_2px_rgba(34,28,23,0.05)] hover:border-orange-500/35 hover:bg-orange-500/[0.04] transition-all duration-200 active:scale-[0.98]"
                                        >
                                            {hasShop ? (
                                                <>
                                                    <span className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center transition-colors group-hover:bg-orange-500/15">
                                                        <LayoutDashboard className="w-4 h-4" />
                                                    </span>
                                                    <span className="text-xs font-semibold text-foreground text-center leading-tight">Shop</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center transition-colors group-hover:bg-orange-500/15">
                                                        <PlusCircle className="w-4 h-4" />
                                                    </span>
                                                    <span className="text-xs font-semibold text-foreground text-center leading-tight">Add Shop</span>
                                                </>
                                            )}
                                        </Link>
                                    </div>

                                    <button
                                        onClick={handleLogout}
                                        disabled={isLoggingOut}
                                        className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-red-500/[0.08] dark:bg-red-500/10 border border-red-500/20 dark:border-red-500/25 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/15 dark:hover:bg-red-500/20 hover:border-red-500/35 transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {isLoggingOut ? (
                                            <>
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                <span>Signing out...</span>
                                            </>
                                        ) : (
                                            <>
                                                <LogOut className="w-3.5 h-3.5" />
                                                <span>Log Out</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            )}

                            {!isRegistered && (
                                <PremiumButton
                                    asChild
                                    size="sm"
                                    className="rounded-2xl px-3 sm:px-4 lg:px-6 w-full justify-center group h-auto"
                                >
                                    <Link
                                        href="/shop-registration"
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex items-center justify-center py-3.5 px-4 w-full"
                                    >
                                        <PlusCircle className="w-4 h-4 mr-2" />
                                        <span className="font-bold">Add your shop</span>
                                    </Link>
                                </PremiumButton>
                            )}
                        </div>

                        {/* Close Button at bottom right */}
                        <div className="flex justify-end mt-0.5">
                            <button
                                onClick={() => setMobileMenuOpen(false)}
                                className="flex items-center justify-center p-1.5 rounded-lg border border-primary/10 hover:border-primary/20 bg-secondary/30 text-muted-foreground hover:text-foreground transition-all duration-200 transform active:scale-95 shadow-sm"
                                aria-label="Close menu"
                            >
                                <X className="w-3.5 h-3.5 text-orange-500" />
                            </button>
                        </div>
                    </nav>
                </div>
            </div>
        </div>
    );


    return (
        <header ref={headerRef} className="fixed top-0 left-0 right-0 z-50 pointer-events-none">
            {/* Background Blobs (fade out on scroll) */}
            <div className={cn(
                "absolute inset-0 overflow-hidden pointer-events-none transition-opacity duration-500",
                scrolled ? "opacity-0" : "opacity-100"
            )}>
                <div className="absolute top-0 left-1/4 w-32 h-32 bg-primary/5 rounded-full blur-3xl animate-pulse" />
                <div className="absolute top-0 right-1/4 w-24 h-24 bg-secondary/5 rounded-full blur-2xl animate-pulse delay-1000" />
                <div className="absolute -top-10 left-1/2 w-40 h-40 bg-accent/3 rounded-full blur-3xl animate-pulse delay-500" />
            </div>

            {/* Header Outer Wrapper (Always full width, handles mouse events) */}
            <div
                className="pointer-events-auto absolute left-0 right-0 top-0 w-full"
                onMouseEnter={() => scrolled && setIslandExpanded(true)}
                onMouseLeave={() => {
                    if (scrolled && !islandLocationOpen) {
                        setIslandExpanded(false);
                    }
                }}
            >
                {/* Visual Background Layer */}
                <div
                    className={cn(
                        "absolute top-0 w-full transition-all duration-300 ease-out transform-gpu origin-top pointer-events-none",
                        pathname === "/"
                            ? scrolled
                                ? "left-0 right-0 h-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-sm border-b border-slate-200/80 dark:border-slate-800"
                                : "left-0 right-0 h-full bg-transparent border-b border-transparent shadow-none"
                            : scrolled
                                ? (scrolled && !islandExpanded)
                                    ? "left-1/2 -translate-x-1/2 top-4 w-[min(520px,calc(100vw-1.5rem))] h-12 rounded-full border shadow-xl bg-background/55 backdrop-blur-xl backdrop-saturate-150 border-border/50"
                                    : "left-0 right-0 h-full rounded-none border-transparent glass-header shadow-md"
                                : "left-0 right-0 h-full rounded-none border-transparent bg-transparent shadow-none"
                    )}
                />

                {/* Contents Container */}
                <div className="relative w-full z-10">
                    {/* Full Header Content */}
                    <div className={cn(
                        "transition-all duration-150 ease-out origin-top py-2.5 lg:py-4",
                        pathname === "/"
                            ? "opacity-100 scale-100 relative translate-y-0"
                            : (scrolled && !islandExpanded)
                                ? "opacity-0 pointer-events-none absolute inset-x-0 top-0 scale-[0.95] translate-y-2"
                                : "opacity-100 scale-100 relative translate-y-0"
                    )}>
                        <div className="container mx-auto px-4 relative">
                            <div className="flex items-center justify-between gap-4">
                                {/* Logo */}
                                <Link href="/" className="flex items-center flex-shrink-0 group cursor-pointer border-0 outline-none focus:ring-0">
                                    <div className="flex items-center gap-1.5">
                                        <div className="relative">
                                            <div className="w-6 h-6 sm:w-8 sm:h-8 flex items-center justify-center transform transition-all duration-500 group-hover:scale-110 group-hover:rotate-3 group-hover:shadow-lg group-hover:shadow-primary/20">
                                                <Image src="/logo_only.png" alt="Logo" width={32} height={32} className="object-contain drop-shadow-sm" priority />
                                            </div>
                                        </div>
                                        <div className="flex items-center">
                                            <Image src="/text_only.png" alt="OfferNearU" width={150} height={45} className="h-6 sm:h-8 w-auto object-contain transition-transform group-hover:scale-105 duration-300 origin-left" priority />
                                        </div>
                                    </div>
                                </Link>

                                {/* Middle: Desktop Nav or Mobile Location */}
                                <div className="flex-1 flex justify-center">
                                    {/* Desktop Nav */}
                                    <nav className="hidden lg:flex items-center gap-2 xl:gap-3">
                                        <Link href="/" className={cn(
                                            "relative transition-all font-medium group text-sm flex items-center gap-1.5 px-3.5 py-1.5 rounded-full",
                                            pathname === "/" ? "bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 font-bold shadow-sm" : "text-slate-700 dark:text-slate-300 hover:text-orange-500 hover:bg-slate-50 dark:hover:bg-slate-900/50"
                                        )}>
                                            <Home className="w-3.5 h-3.5 shrink-0" />
                                            <span className="relative z-10">Home</span>
                                        </Link>
                                        <Link href="/offers" className={cn(
                                            "relative transition-all font-medium group text-sm flex items-center gap-1.5 px-3.5 py-1.5 rounded-full",
                                            (pathname === "/offers" || pathname.startsWith('/offer/')) ? "bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 font-bold shadow-sm" : "text-slate-700 dark:text-slate-300 hover:text-orange-500 hover:bg-slate-50 dark:hover:bg-slate-900/50"
                                        )}>
                                            <Tag className="w-3.5 h-3.5 shrink-0" />
                                            <span className="relative z-10">Offers</span>
                                        </Link>
                                        <Link href="/products" className={cn(
                                            "relative transition-all font-medium group text-sm flex items-center gap-1.5 px-3.5 py-1.5 rounded-full",
                                            pathname.startsWith("/products") ? "bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 font-bold shadow-sm" : "text-slate-700 dark:text-slate-300 hover:text-orange-500 hover:bg-slate-50 dark:hover:bg-slate-900/50"
                                        )}>
                                            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                                            <span className="relative z-10">Products</span>
                                        </Link>
                                        <Link href="/promotions" className={cn(
                                            "relative transition-all font-medium group text-sm flex items-center gap-1.5 px-3.5 py-1.5 rounded-full",
                                            pathname.startsWith("/promotions") ? "bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 font-bold shadow-sm" : "text-slate-700 dark:text-slate-300 hover:text-orange-500 hover:bg-slate-50 dark:hover:bg-slate-900/50"
                                        )}>
                                            <Clapperboard className="w-3.5 h-3.5 shrink-0" />
                                            <span className="relative z-10">Promo</span>
                                        </Link>

                                        <button
                                            onClick={() => setLocationOpen(true)}
                                            className="relative text-foreground hover:text-primary transition-all font-medium flex items-center gap-1.5 px-3 py-1.5 rounded-full hover:bg-slate-50 dark:hover:bg-slate-900/50 group border-0 outline-none select-none max-w-[220px] xl:max-w-[320px] min-w-0 ml-1"
                                            title={selectedLocation}
                                        >
                                            <MapPin className="w-4 h-4 text-orange-500 group-hover:scale-110 transition-transform shrink-0" />
                                            <span className="relative z-10 truncate text-sm font-semibold">{selectedLocation.split(',')[0]}</span>
                                            <ChevronDown className="w-3.5 h-3.5 transition-transform group-hover:scale-110 shrink-0 text-slate-400" />
                                        </button>
                                    </nav>

                                    {/* Mobile Location */}
                                    <div className="lg:hidden">
                                        <button
                                            onClick={() => setLocationOpen(true)}
                                            className="relative text-foreground hover:text-primary transition-all font-medium flex items-center gap-1.5 group border-0 outline-none focus:ring-0 focus:ring-offset-0 focus:outline-none select-none max-w-[150px] sm:max-w-[220px] min-w-0"
                                            title={selectedLocation}
                                        >
                                            <MapPin className="w-4 h-4 text-orange-500 group-hover:scale-110 transition-transform shrink-0" />
                                            <span className="relative z-10 truncate text-xs sm:text-sm font-semibold">{selectedLocation.split(',')[0]}</span>
                                            <ChevronDown className="w-3.5 h-3.5 transition-transform group-hover:scale-110 shrink-0" />
                                            <div className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gradient-to-r from-primary to-secondary group-hover:w-full transition-all duration-300" />
                                        </button>
                                    </div>
                                </div>

                                {/* Right: Desktop Buttons or Mobile Toggle */}
                                <div className="flex items-center gap-2 sm:gap-3">
                                    {isRegistered && (
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <button
                                                    type="button"
                                                    className={cn(
                                                        "hidden lg:flex px-3 py-1.5 rounded-full transition-all duration-200 items-center justify-center group cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-orange-500",
                                                        pathname.startsWith("/profile")
                                                            ? "text-orange-600 bg-orange-300/25 dark:bg-orange-300/25"
                                                            : "text-orange-500 dark:text-orange-400 bg-orange-300/20 dark:bg-orange-300/20 hover:text-orange-600 hover:bg-orange-300/30"
                                                    )}
                                                    aria-label="User account menu"
                                                >
                                                    <User className="w-5 h-5 transition-transform group-hover:scale-110 duration-200" />
                                                </button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent
                                                align="end"
                                                sideOffset={8}
                                                className="w-56 p-2 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 shadow-xl shadow-slate-900/10 dark:shadow-black/40 z-50 animate-in fade-in-0 zoom-in-95 duration-150"
                                            >
                                                <DropdownMenuLabel className="p-2 font-normal">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center text-xs font-bold uppercase shadow-sm shrink-0">
                                                            {(user?.full_name || session?.user?.name || "U").charAt(0)}
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                                                {user?.full_name || session?.user?.name || user?.business_name || "User"}
                                                            </p>
                                                            {session?.user?.email && (
                                                                <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-medium">
                                                                    {session.user.email}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </DropdownMenuLabel>

                                                <DropdownMenuSeparator className="my-1.5 bg-slate-100 dark:bg-slate-800" />

                                                <DropdownMenuItem asChild>
                                                    <Link
                                                        href="/profile"
                                                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30 transition-colors cursor-pointer w-full"
                                                    >
                                                        <User className="w-4 h-4 text-orange-500" />
                                                        <span>View Profile</span>
                                                    </Link>
                                                </DropdownMenuItem>

                                                <DropdownMenuSeparator className="my-1.5 bg-slate-100 dark:bg-slate-800" />

                                                <DropdownMenuItem
                                                    onClick={handleLogout}
                                                    disabled={isLoggingOut}
                                                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer w-full focus:bg-red-50 focus:text-red-700"
                                                >
                                                    {isLoggingOut ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <LogOut className="w-4 h-4" />
                                                    )}
                                                    <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    )}
                                    <TooltipProvider delayDuration={300}>
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <button
                                                    onClick={handleFavoritesClick}
                                                    className={cn(
                                                        "px-4 py-1.5 rounded-full transition-colors flex items-center justify-center group",
                                                        pathname.startsWith("/favorites")
                                                            ? "text-orange-600 bg-orange-300/20 dark:bg-orange-300/20"
                                                            : "text-orange-500 dark:text-orange-400 bg-orange-300/20 dark:bg-orange-300/20 hover:text-orange-600 hover:bg-orange-300/20 dark:hover:bg-orange-300/20"
                                                    )}
                                                    aria-label="Favorites"
                                                >
                                                    <Heart className={cn("w-5 h-5 transition-transform group-hover:scale-110 duration-200", isRegistered ? "fill-current" : "")} />
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent side="bottom" sideOffset={5}>
                                                {isRegistered ? "My Favorites" : "Login to view Favorites"}
                                            </TooltipContent>
                                        </Tooltip>
                                    </TooltipProvider>
                                    <div className="hidden lg:flex items-center gap-2 sm:gap-3">
                                        {!isRegistered ? (
                                            <>
                                                <PremiumButton
                                                    variant="outline"
                                                    size="sm"
                                                    className="rounded-2xl px-3 sm:px-4 lg:px-6 border-primary/20 hover:bg-primary/5 transition-all duration-300 text-orange-500"
                                                    onClick={() => signIn()}
                                                >
                                                    <div className="flex items-center">
                                                        <LogIn className="w-4 h-4 mr-2" />
                                                        <span className="inline">Login</span>
                                                    </div>
                                                </PremiumButton>

                                                <PremiumButton
                                                    asChild
                                                    size="sm"
                                                    className={cn(
                                                        "rounded-2xl px-3 sm:px-4 lg:px-6 shadow-lg shadow-primary/20 transition-all duration-300",
                                                        pathname.startsWith("/shop-registration") && "ring-2 ring-primary ring-offset-2 scale-105"
                                                    )}
                                                >
                                                    <Link href="/shop-registration" className="flex items-center">
                                                        <PlusCircle className="w-4 h-4 mr-2" />
                                                        <span className="inline">Add your shop</span>
                                                    </Link>
                                                </PremiumButton>
                                            </>
                                        ) : (
                                            <PremiumButton
                                                asChild
                                                size="sm"
                                                className={cn(
                                                    "rounded-2xl px-3 sm:px-4 lg:px-6 shadow-lg shadow-primary/20 transition-all duration-300",
                                                    pathname.startsWith("/shop-manager") && "ring-2 ring-primary ring-offset-2 scale-95"
                                                )}
                                            >
                                                <Link href="/shop-manager" className="flex items-center">
                                                    {hasShop ? (
                                                        <>
                                                            <LayoutDashboard className="w-4 h-4 mr-2" />
                                                            <span className="inline">Manage Shop</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <PlusCircle className="w-4 h-4 mr-2" />
                                                            <span className="inline">Add your shop</span>
                                                        </>
                                                    )}
                                                </Link>
                                            </PremiumButton>
                                        )}

                                        <LanguageSwitcher className="[&>button]:h-9 [&>button]:rounded-2xl" />
                                        <ThemeToggle />
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                                        className="lg:hidden p-2 hover:bg-secondary rounded-lg transition-colors ml-1"
                                        aria-label={mobileMenuOpen ? "Close mobile menu" : "Open mobile menu"}
                                    >
                                        {mobileMenuOpen ? <X className="w-5 h-5 text-orange-500" /> : <Menu className="w-5 h-5 text-orange-500" />}
                                    </button>
                                </div>
                            </div>

                            {/* Desktop Search Bar (Hidden on pages with dedicated search toolbar like Favorites) */}
                            {!pathname.startsWith("/favorites") && (
                                <div className={cn(
                                    "mt-4 flex justify-end hidden lg:flex transition-all duration-300",
                                    pathname === "/" && !scrolled && "lg:opacity-0 lg:pointer-events-none lg:h-0 lg:mt-0 lg:overflow-hidden"
                                )}
                                    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setSearchOpen(false); }}
                                    onKeyDown={(event) => { if (event.key === "Escape") { setSearchQuery(""); setSearchOpen(false); } }}
                                >
                                <div
                                    className={cn(
                                        "relative h-11 flex items-center transition-all duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] w-full",
                                        searchOpen || searchQuery ? "max-w-2xl" : "max-w-[280px]"
                                    )}
                                >
                                    <div
                                        onClick={() => !searchOpen && setSearchOpen(true)}
                                        className={cn(
                                            "absolute inset-0 rounded-2xl border transition-all duration-[600ms] overflow-hidden",
                                            searchOpen || searchQuery
                                                ? "bg-card border-primary shadow-xl shadow-primary/10 cursor-default"
                                                : "bg-card/85 backdrop-blur-sm border-primary/20 shadow-md hover:border-primary/40 hover:bg-card cursor-pointer"
                                        )}
                                    >
                                        <div className={cn(
                                            "absolute inset-0 bg-primary/[0.03] opacity-0 transition-opacity duration-[600ms]",
                                            (searchOpen || searchQuery) && "opacity-100"
                                        )} />
                                    </div>

                                    <Search className={cn(
                                        "absolute left-4 w-4 h-4 z-20 transition-colors duration-300 pointer-events-none",
                                        searchOpen || searchQuery ? "text-primary" : "text-muted-foreground"
                                    )} />

                                    <input
                                        type="text"
                                        placeholder={searchOpen ? "Search for shops, offers, products..." : ""}
                                        value={searchQuery}
                                        aria-label="Search shops, offers, products"
                                        onKeyDown={(e) => {
                                            if (e.key === "Escape") { setSearchQuery(""); setSearchOpen(false); }
                                            if (e.key === "Enter" && searchQuery.trim()) {
                                                setSearchOpen(false);
                                                router.push(`/offers?search=${encodeURIComponent(searchQuery.trim().slice(0, 100))}`);
                                            }
                                        }}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        onFocus={() => setSearchOpen(true)}
                                        className={cn(
                                            "relative z-10 w-full h-full pl-11 pr-11 bg-transparent border-none focus:ring-0 outline-none transition-all duration-[600ms] text-sm font-medium",
                                            !searchOpen && !searchQuery && "cursor-pointer"
                                        )}
                                    />

                                    {!searchOpen && !searchQuery && (
                                        <span className="absolute left-11 text-sm font-medium text-muted-foreground opacity-70 pointer-events-none transition-opacity duration-300">
                                            Search shops, offers, products...
                                        </span>
                                    )}

                                    <button
                                        data-clear="true"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setSearchQuery("");
                                            setSearchResults(null);
                                            setSearchOpen(false);
                                        }}
                                        className={cn(
                                            "absolute right-3 z-20 p-1 rounded-full hover:bg-secondary transition-all duration-300",
                                            searchOpen || searchQuery ? "opacity-100 scale-100" : "opacity-0 scale-75 pointer-events-none"
                                        )}
                                    >
                                        <X className="w-3.5 h-3.5 text-muted-foreground" />
                                    </button>

                                    {/* Desktop Search Results Dropdown */}
                                    {searchOpen && searchQuery && (
                                        <div
                                            aria-label="Search results"
                                            className="absolute top-full left-0 right-0 mt-3 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-[0_16px_48px_-12px_rgba(0,0,0,0.12)] dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.5)] z-50 overflow-hidden max-h-[420px] overflow-y-auto animate-in fade-in slide-in-from-top-3 duration-300"
                                        >
                                            {searchQuery.trim().length < 3 ? (
                                                <p role="status" className="p-4 text-sm text-muted-foreground">Enter at least 3 characters to search</p>
                                            ) : searchError ? (
                                                <div role="alert" className="p-4 text-sm text-muted-foreground">Search failed. Please try again. <button type="button" onClick={() => setSearchRetry(value => value + 1)} className="ml-2 rounded text-primary underline focus-visible:ring-2 focus-visible:ring-primary">Retry search</button></div>
                                            ) : isSearching || !searchResults ? (
                                                <div className="flex flex-col items-center justify-center py-12 gap-3">
                                                    <div className="relative">
                                                        <div className="w-8 h-8 rounded-full border-2 border-orange-200 dark:border-orange-900/40" />
                                                        <div className="absolute inset-0 w-8 h-8 rounded-full border-2 border-transparent border-t-orange-500 animate-spin" />
                                                    </div>
                                                    <span role="status" className="text-xs text-slate-400 font-medium">Finding results...</span>
                                                </div>
                                            ) : (searchResults.products.length === 0 && searchResults.offers.length === 0 && searchResults.shops.length === 0) ? (
                                                <div className="flex flex-col items-center justify-center py-12 gap-2">
                                                    <Search className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                                                    <span className="text-sm text-slate-400 dark:text-slate-500">No results found</span>{radius !== null && locationReady ? <DistanceEmptyState compact /> : <p role="status" className="text-xs text-muted-foreground">No matching shops found</p>}
                                                </div>
                                            ) : (
                                                <div className="pb-2">
                                                    {radius !== null && locationReady && searchResults.shops.length === 0 && <DistanceEmptyState compact />}
                                                    <ShopSearchResults shops={searchResults.shops} onSelect={() => { setSearchQuery(""); setSearchOpen(false); }} />
                                                    {/* Products Section */}
                                                    {searchResults.products && searchResults.products.length > 0 && (
                                                        <div className="mb-3 last:mb-0">
                                                            <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-orange-500 dark:text-orange-400 bg-slate-50/50 dark:bg-slate-900/30 border-y border-slate-100 dark:border-slate-800/40 mb-2">
                                                                Products
                                                            </div>
                                                            <div className="max-h-[240px] overflow-y-auto pr-1 px-2 space-y-2">
                                                                {Object.entries(groupedProducts).map(([categoryName, products]) => (
                                                                    <div key={categoryName} className="space-y-0.5">
                                                                        <div className="text-[10.5px] text-slate-400 font-semibold tracking-wide px-3.5 mb-1">
                                                                            in <span className="text-orange-500 dark:text-orange-400 font-bold">{categoryName}</span>
                                                                        </div>
                                                                        {products.map((p, idx) => (
                                                                            <Link
                                                                                key={idx}
                                                                                href={getProductHref(p)}
                                                                                onClick={() => {
                                                                                    setSearchOpen(false);
                                                                                    setSearchQuery("");
                                                                                }}
                                                                                className="group/item flex items-center justify-between mx-1 pl-6 pr-3 py-1.5 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-900 transition-all duration-200 text-left gap-4"
                                                                            >
                                                                                <div className="flex flex-col min-w-0 flex-1">
                                                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                                                        <span className="font-semibold text-[11.5px] text-slate-800 dark:text-slate-200 truncate leading-tight tracking-wide" title={p.name}>
                                                                                            {p.name}
                                                                                        </span>
                                                                                    </div>
                                                                                </div>
                                                                                <div className="flex items-center gap-2.5 shrink-0">
                                                                                    <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-700 dark:text-slate-400 tracking-wide bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-lg select-none">
                                                                                        <span>{(p.totalOfferProducts ?? 0)} {(p.totalOfferProducts ?? 0) === 1 ? 'Product' : 'Products'}</span>
                                                                                        <span className="text-slate-300 dark:text-slate-600 font-normal">•</span>
                                                                                        <span>{(p.shopCount ?? 0)} {(p.shopCount ?? 0) === 1 ? 'Shop' : 'Shops'}</span>
                                                                                    </div>
                                                                                    <ChevronDown className="w-4 h-4 -rotate-90 text-slate-300 dark:text-slate-600 group-hover/item:text-slate-400 transition-colors shrink-0" />
                                                                                </div>
                                                                            </Link>
                                                                        ))}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                    {/* Offers Section */}
                                                    {searchResults.offers && searchResults.offers.length > 0 && (
                                                        <div className="mb-1 last:mb-0">
                                                            <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-orange-500 dark:text-orange-400 bg-slate-50/50 dark:bg-slate-900/30 border-y border-slate-100 dark:border-slate-800/40 mb-2 flex items-center gap-1.5">
                                                                <Tag className="w-3 h-3 shrink-0" />
                                                                Offers
                                                            </div>
                                                            <div className="max-h-[240px] overflow-y-auto pr-1 px-2 space-y-0.5">
                                                                {searchResults.offers.map((o) => (
                                                                    <Link
                                                                        key={o.offerId}
                                                                        href={`/offer/${o.offerId}`}
                                                                        onClick={() => {
                                                                            setSearchOpen(false);
                                                                            setSearchQuery("");
                                                                        }}
                                                                        className="group/item flex items-center justify-between mx-1 px-3 py-2 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-900 transition-all duration-200 text-left gap-4"
                                                                    >
                                                                        <div className="flex flex-col min-w-0 flex-1 py-0.5">
                                                                            <div className="flex items-center gap-1.5 min-w-0">
                                                                                <Tag className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                                                                                <span className="font-semibold text-[13px] text-slate-800 dark:text-slate-200 truncate leading-tight tracking-wide" title={o.offerName}>
                                                                                    {o.offerName}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-2.5 shrink-0">
                                                                            {o.shopName && (
                                                                                <span className="text-[10px] font-bold text-slate-700 dark:text-slate-400 tracking-wide bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-lg select-none">
                                                                                    {o.shopName}
                                                                                </span>
                                                                            )}
                                                                            <ChevronDown className="w-4 h-4 -rotate-90 text-slate-300 dark:text-slate-600 group-hover/item:text-slate-400 transition-colors shrink-0" />
                                                                        </div>
                                                                    </Link>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                            )}

                            {/* Mobile Navigation and Search */}
                            <div className="lg:hidden mt-2.5 flex flex-col gap-2 px-0.5 animate-in slide-in-from-top-3 duration-300">
                                {/* Premium Button Links */}
                                <div className="grid grid-cols-4 gap-2">
                                    <Link
                                        href="/"
                                        className={cn(
                                            "flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-[10px] sm:text-xs font-bold transition-all duration-300 transform active:scale-95 shadow-sm",
                                            pathname === "/"
                                                ? "bg-gradient-to-r from-orange-500/10 to-amber-500/10 border-orange-500/30 text-orange-600 shadow-orange-500/5"
                                                : "bg-white/40 dark:bg-black/20 border-primary/5 text-muted-foreground hover:bg-white/70 hover:text-foreground"
                                        )}
                                    >
                                        <Home className="w-3.5 h-3.5 shrink-0" />
                                        <span>Home</span>
                                    </Link>
                                    <Link
                                        href="/offers"
                                        className={cn(
                                            "flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-[10px] sm:text-xs font-bold transition-all duration-300 transform active:scale-95 shadow-sm",
                                            (pathname === "/offers" || pathname.startsWith('/offer/'))
                                                ? "bg-gradient-to-r from-orange-500/10 to-amber-500/10 border-orange-500/30 text-orange-600 shadow-orange-500/5"
                                                : "bg-white/40 dark:bg-black/20 border-primary/5 text-muted-foreground hover:bg-white/70 hover:text-foreground"
                                        )}
                                    >
                                        <Tag className="w-3.5 h-3.5 shrink-0" />
                                        <span>Offers</span>
                                    </Link>
                                    <Link
                                        href="/products"
                                        className={cn(
                                            "flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-[10px] sm:text-xs font-bold transition-all duration-300 transform active:scale-95 shadow-sm",
                                            pathname.startsWith("/products")
                                                ? "bg-gradient-to-r from-orange-500/10 to-amber-500/10 border-orange-500/30 text-orange-600 shadow-orange-500/5"
                                                : "bg-white/40 dark:bg-black/20 border-primary/5 text-muted-foreground hover:bg-white/70 hover:text-foreground"
                                        )}
                                    >
                                        <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                                        <span>Products</span>
                                    </Link>
                                    <Link
                                        href="/promotions"
                                        className={cn(
                                            "flex items-center justify-center gap-1 py-2.5 px-2 rounded-xl border text-[10px] sm:text-xs font-bold transition-all duration-300 transform active:scale-95 shadow-sm",
                                            pathname.startsWith("/promotions")
                                                ? "bg-gradient-to-r from-orange-500/10 to-amber-500/10 border-orange-500/30 text-orange-600 shadow-orange-500/5"
                                                : "bg-white/40 dark:bg-black/20 border-primary/5 text-muted-foreground hover:bg-white/70 hover:text-foreground"
                                        )}
                                    >
                                        <Clapperboard className="w-3.5 h-3.5 shrink-0" />
                                        <span>Promo</span>
                                    </Link>
                                </div>

                                {/* Classic Search Bar */}
                                <div className={cn(
                                    "relative w-full group transition-all duration-300",
                                    pathname === "/" && !scrolled && "opacity-0 pointer-events-none h-0 -mt-2 overflow-hidden"
                                )}>
                                    <div className="absolute inset-0 bg-gradient-to-r from-orange-500/5 to-amber-500/5 rounded-xl blur-md opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 pointer-events-none" />
                                    <div className="relative flex items-center bg-white/50 dark:bg-black/20 border border-primary/10 group-focus-within:border-orange-500/30 group-focus-within:bg-white rounded-xl shadow-sm transition-all duration-300 overflow-hidden">
                                        <div className="pl-3 pr-2 py-2.5 flex items-center pointer-events-none">
                                            <Search className="w-4 h-4 text-muted-foreground/80 group-focus-within:text-orange-500 transition-colors" />
                                        </div>
                                        <input
                                            type="text"
                                            placeholder="Search shops, offers, products..."
                                            value={searchQuery}
                                            aria-label="Search shops, offers, products"
                                            onKeyDown={(e) => {
                                                if (e.key === "Escape") { setSearchQuery(""); setSearchOpen(false); }
                                                if (e.key === "Enter" && searchQuery.trim()) {
                                                    setSearchOpen(false);
                                                    router.push(`/offers?search=${encodeURIComponent(searchQuery.trim().slice(0, 100))}`);
                                                }
                                            }}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="w-full py-2.5 pr-8 bg-transparent border-none focus:ring-0 focus:outline-none outline-none text-xs font-medium placeholder:text-muted-foreground/50 text-foreground"
                                        />
                                        {searchQuery && (
                                            <button
                                                aria-label="Clear search"
                                                onClick={() => {
                                                    setSearchQuery("");
                                                    setSearchResults(null);
                                                }}
                                                className="absolute right-3 p-1 rounded-full hover:bg-secondary transition-all duration-300"
                                            >
                                                <X className="w-3.5 h-3.5 text-muted-foreground" />
                                            </button>
                                        )}
                                    </div>

                                    {/* Mobile Search Results Dropdown */}
                                    {searchQuery && (
                                        <div
                                            aria-label="Search results"
                                            className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-[0_12px_36px_-8px_rgba(0,0,0,0.12)] dark:shadow-[0_12px_36px_-8px_rgba(0,0,0,0.5)] z-50 overflow-hidden max-h-80 overflow-y-auto animate-in fade-in slide-in-from-top-3 duration-300"
                                        >
                                            {searchQuery.trim().length < 3 ? (
                                                <p role="status" className="p-4 text-sm text-muted-foreground">Enter at least 3 characters to search</p>
                                            ) : searchError ? (
                                                <div role="alert" className="p-4 text-sm text-muted-foreground">Search failed. Please try again. <button type="button" onClick={() => setSearchRetry(value => value + 1)} className="ml-2 rounded text-primary underline focus-visible:ring-2 focus-visible:ring-primary">Retry search</button></div>
                                            ) : isSearching || !searchResults ? (
                                                <div className="flex flex-col items-center justify-center py-10 gap-2.5">
                                                    <div className="relative">
                                                        <div className="w-7 h-7 rounded-full border-2 border-orange-200 dark:border-orange-900/40" />
                                                        <div className="absolute inset-0 w-7 h-7 rounded-full border-2 border-transparent border-t-orange-500 animate-spin" />
                                                    </div>
                                                    <span role="status" className="text-[11px] text-slate-400 font-medium">Finding results...</span>
                                                </div>
                                            ) : (searchResults.products.length === 0 && searchResults.offers.length === 0 && searchResults.shops.length === 0) ? (
                                                <div className="flex flex-col items-center justify-center py-10 gap-2">
                                                    <Search className="w-4.5 h-4.5 text-slate-300 dark:text-slate-600" />
                                                    <span className="text-xs text-slate-400 dark:text-slate-500">No results found</span>{radius !== null && locationReady ? <DistanceEmptyState compact /> : <p role="status" className="text-xs text-muted-foreground">No matching shops found</p>}
                                                </div>
                                            ) : (
                                                <div className="pb-1.5">
                                                    {radius !== null && locationReady && searchResults.shops.length === 0 && <DistanceEmptyState compact />}
                                                    <ShopSearchResults shops={searchResults.shops} onSelect={() => { setSearchQuery(""); setSearchOpen(false); }} />
                                                    {/* Products */}
                                                    {searchResults.products && searchResults.products.length > 0 && (
                                                        <div className="mb-1 last:mb-0">
                                                            <div className="px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-orange-500 dark:text-orange-400 bg-slate-50/50 dark:bg-slate-900/30 border-y border-slate-100 dark:border-slate-800/40 mb-1">
                                                                Products
                                                            </div>
                                                            <div className="max-h-[200px] overflow-y-auto pr-1 px-1.5 space-y-2">
                                                                {Object.entries(groupedProducts).map(([categoryName, products]) => (
                                                                    <div key={categoryName} className="space-y-0.5">
                                                                        <div className="text-[10px] text-slate-400 font-semibold tracking-wide px-2.5 mb-1">
                                                                            in <span className="text-orange-500 dark:text-orange-400 font-bold">{categoryName}</span>
                                                                        </div>
                                                                        {products.map((p, idx) => (
                                                                            <Link
                                                                                key={idx}
                                                                                href={getProductHref(p)}
                                                                                onClick={() => {
                                                                                    setSearchQuery("");
                                                                                }}
                                                                                className="group/item flex items-center justify-between mx-0.5 pl-5 pr-2 py-1 rounded-2xl hover:bg-slate-50 dark:hover:bg-slate-900 transition-all duration-200 text-left gap-3"
                                                                            >
                                                                                <div className="flex flex-col min-w-0 flex-1">
                                                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                                                        <Package className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                                                                                        <span className="font-semibold text-[12.5px] text-slate-800 dark:text-slate-200 truncate leading-tight tracking-wide" title={p.name}>
                                                                                            {p.name}
                                                                                        </span>
                                                                                    </div>
                                                                                </div>
                                                                                <div className="flex items-center gap-1.5 shrink-0">
                                                                                    <div className="flex items-center gap-1 text-[9px] font-bold text-slate-500 dark:text-slate-400 tracking-wide bg-slate-100 dark:bg-slate-800/80 px-1.5 py-0.5 rounded-md select-none">
                                                                                        <span>{(p.totalOfferProducts ?? 0)} {(p.totalOfferProducts ?? 0) === 1 ? 'Product' : 'Products'}</span>
                                                                                        <span className="text-slate-300 dark:text-slate-600 font-normal">•</span>
                                                                                        <span>{(p.shopCount ?? 0)} {(p.shopCount ?? 0) === 1 ? 'Shop' : 'Shops'}</span>
                                                                                    </div>
                                                                                    <ChevronDown className="w-3.5 h-3.5 -rotate-90 text-slate-300 dark:text-slate-600 group-hover/item:text-slate-400 transition-colors shrink-0" />
                                                                                </div>
                                                                            </Link>
                                                                        ))}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                    {/* Offers */}
                                                    {searchResults.offers && searchResults.offers.length > 0 && (
                                                        <div className="mb-1 last:mb-0">
                                                            <div className="px-3 py-1 text-[9px] font-bold uppercase tracking-wider text-orange-500 dark:text-orange-400 bg-slate-50/50 dark:bg-slate-900/30 border-y border-slate-100 dark:border-slate-800/40 mb-1.5 flex items-center gap-1">
                                                                <Tag className="w-2.5 h-2.5 shrink-0" />
                                                                Offers
                                                            </div>
                                                            <div className="max-h-[200px] overflow-y-auto pr-1 px-1.5 space-y-0.5">
                                                                {searchResults.offers.map((o) => (
                                                                    <Link
                                                                        key={o.offerId}
                                                                        href={`/offer/${o.offerId}`}
                                                                        onClick={() => {
                                                                            setSearchQuery("");
                                                                        }}
                                                                        className="group/item flex items-center justify-between mx-0.5 px-2.5 py-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-900 transition-all duration-200 text-left gap-3"
                                                                    >
                                                                        <div className="flex flex-col min-w-0 flex-1 py-0.5">
                                                                            <div className="flex items-center gap-1.5 min-w-0">
                                                                                <Tag className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                                                                                <span className="font-semibold text-[13px] text-slate-800 dark:text-slate-200 truncate leading-tight tracking-wide" title={o.offerName}>
                                                                                    {o.offerName}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-2.5 shrink-0">
                                                                            {o.shopName && (
                                                                                <span className="text-[9px] font-bold text-slate-500 dark:text-slate-400 tracking-wide bg-slate-100 dark:bg-slate-800/80 px-1.5 py-0.5 rounded-md select-none">
                                                                                    {o.shopName}
                                                                                </span>
                                                                            )}
                                                                            <ChevronDown className="w-3.5 h-3.5 -rotate-90 text-slate-300 dark:text-slate-600 group-hover/item:text-slate-400 transition-colors shrink-0" />
                                                                        </div>
                                                                    </Link>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {mobileMenu}
                        </div>
                    </div>

                    {/* Compact Dynamic Island Content */}
                    {pathname !== "/" && (
                        <div className={cn(
                            "transition-all duration-150 ease-out origin-top max-w-[min(520px,calc(100vw-1.5rem))] mx-auto pt-4",
                            (scrolled && !islandExpanded)
                                ? "opacity-100 scale-100 relative translate-y-0"
                                : "opacity-0 pointer-events-none absolute inset-x-0 top-0 scale-[0.95] -translate-y-2"
                        )}>
                        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 text-foreground h-12">
                            <div className="flex items-center justify-start min-w-0">
                                <Image src="/logo_only.png" alt="Logo" width={28} height={28} className="h-6 sm:h-7 w-auto object-contain" />
                            </div>
                            <div
                                className="flex justify-center min-w-0 cursor-pointer"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setIslandExpanded(true);
                                    setLocationOpen(true);
                                }}
                            >
                                <div className="flex items-center gap-2 rounded-full px-3 py-1.5 bg-white/40 dark:bg-white/10 border border-white/30 dark:border-white/10 max-w-[240px]">
                                    <MapPin className="w-4 h-4 text-orange-500 shrink-0" />
                                    <span className="text-xs font-semibold truncate">
                                        {selectedLocation.split(',')[0]}
                                    </span>
                                </div>
                            </div>
                            <div className="text-right min-w-0">
                                <span className="text-xs font-semibold opacity-80 truncate block max-w-[160px]">
                                    {islandTitle}
                                </span>
                            </div>
                        </div>
                    </div>
                )}
                </div>
            </div>

            <LocationModal
                open={locationOpen}
                onOpenChange={setLocationOpen}
                loading={loading}
                locationSearch={locationSearch}
                setLocationSearch={setLocationSearch}
                dropdownLocations={dropdownLocations}
                locationCoordsMap={locationCoordsMap}
                handleSearch={handleLocationSearch}
            />
        </header>
    );
};

export default Header;
