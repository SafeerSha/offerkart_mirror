"use client";
import { useState, useEffect, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
    Store,
    Mail,
    Phone,
    MapPin,
    Globe,
    AlertCircle,
    Loader2,
    Save,
    GitBranch,
    CheckCircle2,
    FileText,
    X,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import dynamic from "next/dynamic";
import { addBranch, updateBranch, getBranchDetails } from "@/lib/api/branch";
import { getShopDetails } from "@/lib/api/shop";
import { useLocation } from "@/hooks/useLocation";
import { getStates, getDistrictsByState, getPlacesByDistrict } from "indian_places";
import { SearchableSelect } from "@/components/shared/SearchableSelect";
import { forwardGeocode, reverseGeocode } from "@/lib/api/geocoding";

const MapPicker = dynamic(() => import("@/components/shared/MapPicker"), {
    ssr: false,
    loading: () => <div className="h-48 w-full bg-gray-100 animate-pulse rounded-xl flex items-center justify-center text-gray-400">Loading Map...</div>
});

const PigeonMapPicker = dynamic(() => import("@/components/shared/PigeonMapPicker"), {
    ssr: false,
    loading: () => <div className="h-48 w-full bg-gray-100 animate-pulse rounded-xl flex items-center justify-center text-gray-400">Loading Map...</div>
});

import Breadcrumbs from "@/components/shared/Breadcrumbs";
import { PremiumCard } from "@/components/shared/PremiumCard";
import { PremiumInput } from "@/components/shared/PremiumInput";
import { PremiumButton } from "@/components/shared/PremiumButton";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
    FormDescription
} from "@/components/ui/form";

const branchSchema = z.object({
    branch_name: z.string().min(2, "Branch name must be at least 2 characters"),
    email: z.string().email("Invalid email address").or(z.literal("")),
    phone: z.string().min(10, "Invalid phone number").or(z.literal("")),
    address: z.string().min(5, "Address must be at least 5 characters"),
    city: z.string().min(2, "City is required"),
    district: z.string().min(2, "District is required"),
    state: z.string().min(2, "State is required"),
    pincode: z.string().length(6, "Pincode must be 6 digits"),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    licence_no: z.string().optional(),
    isActive: z.boolean(),
});

type BranchFormValues = z.infer<typeof branchSchema>;

interface AddBranchFormProps {
    shopId: string;
}

export default function AddBranchForm({ shopId }: AddBranchFormProps) {
    const router = useRouter();
    const { data: session } = useSession();
    const searchParams = useSearchParams();
    const branchId = searchParams.get("branchId");
    const returnTo = searchParams.get("returnTo");
    const isEditMode = !!branchId;

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoading, setIsLoading] = useState(isEditMode);
    const [shopName, setShopName] = useState<string>("");
    const [isSuccess, setIsSuccess] = useState(false);

    const form = useForm<BranchFormValues>({
        resolver: zodResolver(branchSchema),
        defaultValues: {
            branch_name: "",
            email: "",
            phone: "",
            address: "",
            city: "",
            district: "",
            state: "",
            pincode: "",
            latitude: undefined,
            longitude: undefined,
            licence_no: "",
            isActive: true,
        },
    });

    const locations = useLocation();

    // Forward Geocode to update map coordinates when user changes location values manually
    const handleForwardGeocode = useCallback(async (customQuery?: string) => {
        const address = form.getValues("address") || "";
        const city = form.getValues("city") || "";
        const district = form.getValues("district") || "";
        const state = form.getValues("state") || "";

        let query = "";
        if (customQuery) {
            query = customQuery;
        } else {
            const parts = [];
            if (address) parts.push(address.split(",")[0].trim());
            if (city) parts.push(city);
            if (district) parts.push(district);
            if (state) parts.push(state);
            parts.push("India");
            query = parts.join(", ");
        }

        if (!query || query === "India") return;

        const result = await forwardGeocode(query);
        if (result) {
            form.setValue("latitude", result.lat);
            form.setValue("longitude", result.lng);
        }
    }, [form]);

    // When state changes, load districts instantly (offline)
    const handleStateChange = useCallback((stateName: string) => {
        form.setValue("state", stateName);
        form.setValue("district", "");
        form.setValue("city", "");
        form.setValue("pincode", "");
        locations.selectState(stateName);
        if (stateName) {
            handleForwardGeocode(stateName + ", India");
        }
    }, [form, locations, handleForwardGeocode]);

    // When district changes, load cities (offline)
    const handleDistrictChange = useCallback((districtName: string) => {
        form.setValue("district", districtName);
        form.setValue("city", "");
        form.setValue("pincode", "");
        locations.selectDistrict(districtName);
        const currentState = form.getValues("state");
        if (districtName) {
            handleForwardGeocode(`${districtName}, ${currentState || ""}, India`);
        }
    }, [form, locations, handleForwardGeocode]);

    // When city changes, auto-fill pincode
    const handleCityChange = useCallback((cityName: string) => {
        form.setValue("city", cityName);
        if (cityName) {
            const pincode = locations.lookupPincode(cityName);
            if (pincode) {
                form.setValue("pincode", pincode);
            }
            const currentState = form.getValues("state");
            const currentDistrict = form.getValues("district");
            handleForwardGeocode(`${cityName}, ${currentDistrict || ""}, ${currentState || ""}, India`);
        }
    }, [form, locations, handleForwardGeocode]);

    // Reverse Geocode using Nominatim API to fill out location details
    const handleReverseGeocode = useCallback(async (lat: number, lng: number) => {
        // Only allow coordinates inside India bounds
        if (lat < 6.5 || lat > 35.5 || lng < 68.0 || lng > 97.5) {
            return;
        }
        const result = await reverseGeocode(lat, lng);
        if (result && result.address) {
            const addr = result.address;

            // Check if country is India
            const isCountryIndia =
                (addr.country_code && addr.country_code.toLowerCase() === "in") ||
                (addr.country && addr.country.toLowerCase() === "india");

            if (!isCountryIndia) {
                toast.error("Please select a location inside India.");
                form.setValue("latitude", undefined);
                form.setValue("longitude", undefined);
                return;
            }

            // 1. Resolve State
            const rawState = addr.state || "";
            const stateMatch = locations.states.find(
                (s) => s.toLowerCase() === rawState.toLowerCase()
            );

            if (stateMatch) {
                form.setValue("state", stateMatch);
                locations.selectState(stateMatch);
                form.setValue("district", "");
                form.setValue("city", "");
                form.setValue("pincode", "");

                // 2. Resolve District & City
                const rawDistrict = (addr.state_district || addr.district || addr.county || "").replace(/\s*district\s*/i, "").trim();
                const stateObj = getStates().find(s => s.name.toLowerCase() === stateMatch.toLowerCase());
                let resolvedCity = "";
                const rawCity = addr.city || addr.town || addr.village || addr.suburb || "";

                if (stateObj) {
                    const districtList = getDistrictsByState(stateObj).map(d => d.name);
                    const districtMatch = districtList.find(
                        (d) => d.toLowerCase() === rawDistrict.toLowerCase() ||
                            d.toLowerCase().includes(rawDistrict.toLowerCase()) ||
                            rawDistrict.toLowerCase().includes(d.toLowerCase())
                    );

                    if (districtMatch) {
                        form.setValue("district", districtMatch);
                        locations.selectDistrict(districtMatch, stateMatch);

                        const districtObj = getDistrictsByState(stateObj).find(d => d.name.toLowerCase() === districtMatch.toLowerCase());
                        if (districtObj) {
                            const cityList = getPlacesByDistrict(districtObj).map(p => p.name);
                            const cityMatch = cityList.find(
                                (c) => c.toLowerCase() === rawCity.toLowerCase() ||
                                    c.toLowerCase().includes(rawCity.toLowerCase()) ||
                                    rawCity.toLowerCase().includes(c.toLowerCase())
                            );

                            if (cityMatch) {
                                resolvedCity = cityMatch;
                            }
                        }
                    } else if (rawDistrict) {
                        form.setValue("district", rawDistrict);
                    }
                }

                if (!resolvedCity && rawCity) {
                    resolvedCity = rawCity;
                }

                if (resolvedCity) {
                    form.setValue("city", resolvedCity);
                }
            }

            // 3. Resolve Pincode
            if (addr.postcode) {
                const cleanPincode = addr.postcode.replace(/\s+/g, "").slice(0, 6);
                if (/^\d{6}$/.test(cleanPincode)) {
                    form.setValue("pincode", cleanPincode);
                }
            }

            // 4. Resolve Address
            const addressParts = [];
            if (addr.road) addressParts.push(addr.road);
            if (addr.suburb || addr.neighbourhood) addressParts.push(addr.suburb || addr.neighbourhood);
            if (addr.village || addr.city_district) addressParts.push(addr.village || addr.city_district);

            const constructedAddress = addressParts.join(", ");
            if (constructedAddress) {
                form.setValue("address", constructedAddress);
            } else if (result.display_name) {
                form.setValue("address", result.display_name.split(",").slice(0, 3).join(",").trim());
            }

            toast.success("Location details auto-filled from map!");
        }
    }, [form, locations]);

    // Fetch shop name for breadcrumbs
    useEffect(() => {
        const fetchShopName = async () => {
            try {
                const response = await getShopDetails(shopId);
                if (response.success && response.data) {
                    const shop = response.data as any;
                    setShopName(shop.shop_name || shop.data?.shop_name || `Shop #${shopId}`);
                }
            } catch {
                setShopName(`Shop #${shopId}`);
            }
        };
        fetchShopName();
    }, [shopId]);

    // Fetch branch details if in edit mode
    useEffect(() => {
        const fetchBranch = async () => {
            if (!branchId) return;
            setIsLoading(true);
            try {
                const response = await getBranchDetails(shopId, branchId);
                if (response.success && response.data) {
                    const branch = response.data as any;
                    const branchData = branch.data || branch;
                    form.reset({
                        branch_name: branchData.branch_name || "",
                        email: branchData.email || "",
                        phone: branchData.phone || "",
                        address: branchData.address || "",
                        city: branchData.city || "",
                        district: branchData.district || "",
                        state: branchData.state || "",
                        pincode: branchData.pincode || "",
                        latitude: branchData.latitude || undefined,
                        longitude: branchData.longitude || undefined,
                        licence_no: branchData.licence_no || "",
                        isActive: branchData.is_active ?? true,
                    });
                } else {
                    toast.error("Failed to load branch details");
                    router.push(`/shop-manager/${shopId}/branches`);
                }
            } catch (error) {
                console.error("Error fetching branch:", error);
                toast.error("Failed to load branch details");
                router.push(`/shop-manager/${shopId}/branches`);
            } finally {
                setIsLoading(false);
            }
        };
        fetchBranch();
    }, [branchId, shopId, form, router]);

    const onSubmit = async (values: BranchFormValues) => {
        setIsSubmitting(true);
        try {
            const payload = {
                branch_name: values.branch_name,
                email: values.email || "",
                phone: values.phone,
                address: values.address,
                city: values.city,
                district: values.district,
                state: values.state,
                pincode: values.pincode,
                latitude: values.latitude,
                longitude: values.longitude,
                licence_no: values.licence_no,
                is_active: values.isActive,
            };

            let response;
            if (isEditMode && branchId) {
                response = await updateBranch(shopId, branchId, payload);
            } else {
                response = await addBranch(shopId, payload);
            }

            if (response.success || (response as any).status === "success") {
                toast.success(isEditMode ? "Branch updated!" : "Branch added!");

                const isFromOfferPublish = returnTo?.includes("create-offer");

                if (!isEditMode && isFromOfferPublish) {
                    setIsSuccess(true);
                } else {
                    router.push(returnTo || `/shop-manager/${shopId}/branches`);
                    router.refresh();
                }
            } else {
                const errorMessage = response.error || (response as any).message || "Failed to save branch.";
                toast.error(errorMessage);
            }
        } catch (error) {
            console.error("Branch submit error:", error);
            toast.error("An unexpected error occurred.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isSuccess) {
        return (
            <div className="max-w-2xl mx-auto py-12 px-4">
                <PremiumCard className="text-center p-12 overflow-hidden relative shadow-2xl shadow-green-100/50">
                    {/* Background decorative elements */}
                    <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-green-400 to-emerald-500" />
                    <div className="absolute -top-24 -right-24 w-48 h-48 bg-green-50 rounded-full opacity-50 blur-3xl" />
                    <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-emerald-50 rounded-full opacity-50 blur-3xl" />

                    <div className="relative z-10 space-y-8">
                        <div className="flex justify-center">
                            <div className="w-24 h-24 rounded-3xl bg-green-50 flex items-center justify-center animate-bounce-subtle shadow-inner">
                                <CheckCircle2 className="w-12 h-12 text-green-500" />
                            </div>
                        </div>

                        <div className="space-y-3">
                            <h2 className="text-3xl font-bold text-gray-900 tracking-tight">Branch Added Successfully!</h2>
                            <p className="text-gray-600 max-w-md mx-auto leading-relaxed text-lg font-medium">
                                Your brand new branch is ready. Close this tab and continue publishing your offer.
                            </p>
                        </div>

                        <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
                            <PremiumButton
                                onClick={() => window.close()}
                                className="rounded-2xl px-10 h-14 text-lg bg-green-600 hover:bg-green-700 shadow-xl shadow-green-200 w-full sm:w-auto"
                                leftIcon={X}
                            >
                                Close This Tab
                            </PremiumButton>

                            <PremiumButton
                                variant="outline"
                                onClick={() => {
                                    setIsSuccess(false);
                                    form.reset();
                                    router.push(`/shop-manager/${shopId}/branches`);
                                }}
                                className="rounded-2xl px-8 h-14 text-gray-600 w-full sm:w-auto hover:bg-gray-50 border-gray-200"
                            >
                                Go to Branches
                            </PremiumButton>
                        </div>

                        <div className="p-5 rounded-2xl bg-gray-50/80 border border-gray-100 backdrop-blur-sm">
                            <p className="text-sm text-gray-500 leading-relaxed">
                                <span className="font-bold text-gray-700">Next Step:</span> Head back to the other tab. Your new branch will automatically appear in the selection list.
                            </p>
                        </div>
                    </div>
                </PremiumCard>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="space-y-8 animate-pulse">
                <div className="mb-8">
                    <div className="h-4 w-48 bg-gray-200 rounded mb-6" />
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-gray-200" />
                        <div>
                            <div className="h-8 w-48 bg-gray-200 rounded mb-2" />
                            <div className="h-4 w-64 bg-gray-200 rounded" />
                        </div>
                    </div>
                </div>
                <div className="space-y-6">
                    {[1, 2].map((i) => (
                        <div key={i} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                            <div className="px-8 py-6 border-b border-gray-100">
                                <div className="h-5 w-32 bg-gray-200 rounded" />
                            </div>
                            <div className="p-8 space-y-6">
                                <div className="h-20 bg-gray-100 rounded-xl" />
                                <div className="h-20 bg-gray-100 rounded-xl" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                {/* Header */}
                <div className="mb-8">
                    <Breadcrumbs
                        items={[
                            { label: "Manage Shop", href: "/shop-manager" },
                            { label: shopName || "Shop", href: `/shop-manager/${shopId}/branches` },
                            { label: isEditMode ? "Edit Branch" : "Add Branch" }
                        ]}
                    />

                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mt-4">
                        <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-card border border-border flex items-center justify-center shadow-sm">
                                <GitBranch className="w-6 h-6 text-foreground" />
                            </div>
                            <div>
                                <h1 className="text-3xl md:text-4xl font-bold text-foreground">
                                    {isEditMode ? "Edit Branch" : "Add New Branch"}
                                </h1>
                                <p className="text-muted-foreground mt-1">
                                    {isEditMode ? "Update branch information" : `Create a new branch for ${shopName || "your shop"}`}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Branch Info */}
                    <PremiumCard padding="none" className="lg:col-span-12 overflow-hidden">
                        <div className="px-4 md:px-8 py-6 border-b border-border bg-card">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-orange-500/15 flex items-center justify-center">
                                    <Store className="w-5 h-5 text-orange-500" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-semibold text-foreground">Branch Information</h2>
                                    <p className="text-sm text-muted-foreground">Basic details about this branch</p>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 md:p-8 space-y-6 bg-card">
                            <FormField
                                control={form.control}
                                name="branch_name"
                                render={({ field }) => (
                                    <FormItem className="space-y-2">
                                        <FormLabel className="text-sm font-medium text-foreground">Branch Name</FormLabel>
                                        <FormControl>
                                            <PremiumInput
                                                placeholder="e.g. Downtown Branch, Mall Outlet"
                                                icon={GitBranch}
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <FormField
                                    control={form.control}
                                    name="email"
                                    render={({ field }) => (
                                        <FormItem className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <FormLabel className="text-sm font-medium text-foreground">Branch Email <span className="text-gray-400 font-normal">(optional)</span></FormLabel>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (session?.user?.email) {
                                                            form.setValue("email", session.user.email);
                                                            toast.success("Email filled from account");
                                                        } else {
                                                            toast.error("No registered email found");
                                                        }
                                                    }}
                                                    className="text-[11px] font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1 hover:underline transition-colors"
                                                >
                                                    <CheckCircle2 className="w-3 h-3" />
                                                    Fill from profile
                                                </button>
                                            </div>
                                            <FormControl>
                                                <PremiumInput
                                                    placeholder="branch@example.com"
                                                    icon={Mail}
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="phone"
                                    render={({ field }) => (
                                        <FormItem className="space-y-2">
                                            <div className="flex items-center justify-between">
                                                <FormLabel className="text-sm font-medium text-foreground">Phone Number <span className="text-gray-400 font-normal">(optional)</span></FormLabel>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (session?.user?.phone) {
                                                            form.setValue("phone", session.user.phone);
                                                            toast.success("Phone filled from account");
                                                        } else {
                                                            toast.error("No registered phone found");
                                                        }
                                                    }}
                                                    className="text-[11px] font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1 hover:underline transition-colors"
                                                >
                                                    <CheckCircle2 className="w-3 h-3" />
                                                    Fill from profile
                                                </button>
                                            </div>
                                            <FormControl>
                                                <PremiumInput
                                                    placeholder="+91 00000 00000"
                                                    icon={Phone}
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <FormField
                                control={form.control}
                                name="licence_no"
                                render={({ field }) => (
                                    <FormItem className="space-y-2">
                                        <FormLabel className="text-sm font-medium text-gray-700 flex items-center gap-2">
                                            <FileText className="w-4 h-4 text-gray-400" />
                                            Branch License Number <span className="text-gray-400 font-normal">(optional)</span>
                                        </FormLabel>
                                        <FormControl>
                                            <PremiumInput
                                                placeholder="e.g. KER123456"
                                                icon={FileText}
                                                {...field}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-gray-150/50">
                                <FormField
                                    control={form.control}
                                    name="isActive"
                                    render={({ field }) => (
                                        <FormItem className="flex flex-row items-center space-x-3 space-y-0 p-4 rounded-xl border border-orange-500/20 bg-orange-500/10">
                                            <FormControl>
                                                <input
                                                    type="checkbox"
                                                    className="w-4 h-4 rounded border-border text-orange-600 focus:ring-orange-500"
                                                    checked={field.value}
                                                    onChange={field.onChange}
                                                />
                                            </FormControl>
                                            <div className="space-y-1 leading-none">
                                                <FormLabel className="text-sm font-semibold text-foreground">
                                                    Active Branch
                                                </FormLabel>
                                                <FormDescription className="text-[10px] text-muted-foreground">
                                                    Make this branch visible to customers.
                                                </FormDescription>
                                            </div>
                                        </FormItem>
                                    )}
                                />

                                <div className="p-4 rounded-xl bg-background/60 border border-border flex items-center">
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        <span className="font-semibold text-foreground">Tip:</span> Each branch operates independently. You can activate or deactivate branches without affecting the parent shop.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </PremiumCard>

                    {/* Location Details */}
                    <PremiumCard padding="none" className="lg:col-span-12 overflow-hidden">
                        <div className="px-4 md:px-8 py-6 border-b border-border bg-card">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                                    <MapPin className="w-5 h-5 text-emerald-500" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-semibold text-foreground">Branch Location</h2>
                                    <p className="text-sm text-muted-foreground">Where is this branch located?</p>
                                </div>
                            </div>
                        </div>

                        <div className="p-4 md:p-8 space-y-6 bg-card">
                            <FormField
                                control={form.control}
                                name="address"
                                render={({ field }) => (
                                    <FormItem className="space-y-2">
                                        <FormLabel className="text-sm font-medium text-foreground">Full Address</FormLabel>
                                        <FormControl>
                                            <textarea
                                                placeholder="Shop no, Building, Street..."
                                                className="w-full min-h-[100px] px-4 py-3 bg-background border border-border rounded-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all resize-none text-foreground placeholder:text-muted-foreground"
                                                {...field}
                                                onBlur={(e) => {
                                                    field.onBlur();
                                                    handleForwardGeocode();
                                                }}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            {/* State → District → City → Pincode */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <FormField
                                    control={form.control}
                                    name="state"
                                    render={({ field }) => (
                                        <FormItem className="space-y-2">
                                            <FormLabel className="text-sm font-medium text-foreground">State</FormLabel>
                                            <FormControl>
                                                <SearchableSelect
                                                    options={locations.states}
                                                    value={field.value}
                                                    onChange={(val) => handleStateChange(val)}
                                                    placeholder="Select state"
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="district"
                                    render={({ field }) => (
                                        <FormItem className="space-y-2">
                                            <FormLabel className="text-sm font-medium text-foreground">District</FormLabel>
                                            <FormControl>
                                                <SearchableSelect
                                                    options={locations.districts}
                                                    value={field.value}
                                                    onChange={(val) => handleDistrictChange(val)}
                                                    placeholder={form.getValues("state") ? "Select district" : "Select state first"}
                                                    disabled={!form.getValues("state")}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <FormField
                                    control={form.control}
                                    name="city"
                                    render={({ field }) => (
                                        <FormItem className="space-y-2">
                                            <FormLabel className="text-sm font-medium text-foreground">City</FormLabel>
                                            <FormControl>
                                                <SearchableSelect
                                                    options={locations.cities.map(c => c.name)}
                                                    value={field.value}
                                                    onChange={(val) => handleCityChange(val)}
                                                    placeholder={form.getValues("district") ? "Select city" : "Select district first"}
                                                    disabled={!form.getValues("district")}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                <FormField
                                    control={form.control}
                                    name="pincode"
                                    render={({ field }) => (
                                        <FormItem className="space-y-2">
                                            <FormLabel className="text-sm font-medium text-foreground">Pincode</FormLabel>
                                            <FormControl>
                                                <PremiumInput
                                                    placeholder="Auto-filled or enter manually"
                                                    maxLength={6}
                                                    {...field}
                                                />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>

                            <div className="p-4 rounded-xl bg-background/60 border border-border">

                                {/* Leaflet Map */}
                                {/* <div className="space-y-2">
                                        <label className="text-xs font-bold text-gray-400 uppercase tracking-widest block">Leaflet Map (Voyager tiles)</label>
                                        <div className="h-[350px] sm:h-[400px] bg-card rounded-lg overflow-hidden border border-border shadow-inner">
                                            <FormField
                                                control={form.control}
                                                name="latitude"
                                                render={() => (
                                                    <FormControl>
                                                        <MapPicker
                                                            value={form.watch("latitude") && form.watch("longitude") ? {
                                                                lat: form.watch("latitude") as number,
                                                                lng: form.watch("longitude") as number
                                                            } : undefined}
                                                            onChange={(coords) => {
                                                                form.setValue("latitude", coords.lat);
                                                                form.setValue("longitude", coords.lng);
                                                            }}
                                                        />
                                                    </FormControl>
                                                )}
                                            />
                                        </div>
                                    </div> */}

                                {/* Pigeon Maps */}
                                <div className="space-y-2">
                                    <div className="h-[350px] sm:h-[400px] bg-card rounded-lg overflow-hidden border border-border shadow-inner">
                                        <FormField
                                            control={form.control}
                                            name="latitude"
                                            render={() => (
                                                <FormControl>
                                                    <PigeonMapPicker
                                                        value={form.watch("latitude") && form.watch("longitude") ? {
                                                            lat: form.watch("latitude") as number,
                                                            lng: form.watch("longitude") as number
                                                        } : undefined}
                                                        onChange={(coords) => {
                                                            form.setValue("latitude", coords.lat);
                                                            form.setValue("longitude", coords.lng);
                                                            handleReverseGeocode(coords.lat, coords.lng);
                                                        }}
                                                    />
                                                </FormControl>
                                            )}
                                        />
                                    </div>
                                </div>

                                <p className="text-[10px] text-gray-500 mt-3 flex items-center gap-1">
                                    Active Coordinates: {form.watch("latitude")?.toFixed(6) || "0.000000"}, {form.watch("longitude")?.toFixed(6) || "0.000000"}
                                </p>
                            </div>
                        </div>
                    </PremiumCard>

                </div>

                {/* Actions */}
                <div className="flex justify-end gap-4">
                    <PremiumButton variant="outline" asChild className="rounded-xl">
                        <Link href={`/shop-manager/${shopId}/branches`}>Cancel</Link>
                    </PremiumButton>
                    <PremiumButton
                        type="submit"
                        disabled={isSubmitting || isLoading}
                        className="rounded-xl px-10 bg-orange-500 hover:bg-orange-600 shadow-lg shadow-orange-500/20"
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                {isEditMode ? "Updating..." : "Creating..."}
                            </>
                        ) : (
                            <>
                                <Save className="w-4 h-4 mr-2" />
                                {isEditMode ? "Save Changes" : "Create Branch"}
                            </>
                        )}
                    </PremiumButton>
                </div>
            </form>
        </Form>
    );
}
