"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import {
    ArrowRight,
    Store,
    PlayCircle,
    Phone,
    Mail,
    Send,
    MessageSquare,
    Headphones,
    CheckCircle2,
    Clock
} from "lucide-react";
import { PremiumButton } from "@/components/shared/PremiumButton";
import { OFFICIAL_PLATFORM_CONTACT } from "@/lib/tutorialData";

export default function ShopRegistrationSection() {
    const { data: session, status } = useSession();
    const isShopOwner = !!(session?.user as { business_name?: string } | undefined)?.business_name;
    const isLoading = status === "loading";

    if (isLoading) return null;

    return (
        <section
            id="business-growth-section"
            data-testid="business-growth-section"
            className="relative py-10 md:py-16 bg-background border-t border-border overflow-hidden"
        >
            {/* Subtle ambient background accent (replaces missing image asset) */}
            <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-primary/[0.07] blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-amber-500/[0.06] blur-3xl pointer-events-none" />

            <div className="container mx-auto px-4 max-w-7xl relative z-10">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
                        {/* Left Column: Heading, Value Prop, CTAs & Metrics */}
                        <div className="lg:col-span-6 flex flex-col">
                            <div className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-primary/10 border border-primary/15 text-primary text-[11px] font-bold uppercase tracking-wider mb-4">
                                <Store className="w-3.5 h-3.5" />
                                <span>Business Growth</span>
                            </div>

                            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-foreground leading-[1.15] mb-3.5">
                                Ready to Put Your{" "}
                                <span className="text-gradient">Business in the Spotlight</span>?
                            </h2>

                            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mb-6 max-w-xl">
                                Join hundreds of elite local shops already connecting with a massive audience.
                                Amplify your reach, drive high-intent footfall, and build a powerful brand presence through our premier discovery network.
                            </p>

                            {/* CTAs */}
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 mb-6">
                                <PremiumButton
                                    asChild
                                    size="lg"
                                    className="h-11 px-5 rounded-xl shadow-md shadow-primary/20 justify-center"
                                >
                                    <Link
                                        href={isShopOwner ? "/shop-manager" : "/shop-registration"}
                                        data-testid="shop-onboarding-cta"
                                        className="flex items-center justify-center gap-2"
                                    >
                                        <Store className="w-4 h-4 shrink-0" />
                                        <span className="font-semibold">
                                            {isShopOwner ? "Manage your shop" : "Add your shop"}
                                        </span>
                                        <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                                    </Link>
                                </PremiumButton>

                                <PremiumButton
                                    asChild
                                    variant="outline"
                                    size="lg"
                                    className="h-11 px-5 rounded-xl border border-border bg-background/80 hover:bg-secondary/60 text-foreground justify-center shadow-none"
                                >
                                    <Link
                                        href="/contact"
                                        id="showcase-tutorial-cta"
                                        data-testid="showcase-tutorial-cta"
                                        className="flex items-center justify-center gap-2"
                                    >
                                        <PlayCircle className="w-4 h-4 text-primary shrink-0" />
                                        <span className="font-semibold">Platform Tutorial & Showcase</span>
                                    </Link>
                                </PremiumButton>
                            </div>

                            {/* Structured Metrics Strip */}
                            <div className="grid grid-cols-3 divide-x divide-border/80 rounded-xl bg-background/80 dark:bg-white/[0.03] border border-border/80 py-3 sm:py-3.5 max-w-lg">
                                <div className="px-3 text-center sm:text-left">
                                    <div className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                                        500<span className="text-primary">+</span>
                                    </div>
                                    <div className="text-[11px] font-medium text-muted-foreground mt-0.5">
                                        Active Shops
                                    </div>
                                </div>
                                <div className="px-3 text-center sm:text-left">
                                    <div className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                                        10k<span className="text-primary">+</span>
                                    </div>
                                    <div className="text-[11px] font-medium text-muted-foreground mt-0.5">
                                        Daily Users
                                    </div>
                                </div>
                                <div className="px-3 text-center sm:text-left">
                                    <div className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                                        25<span className="text-primary">%</span>
                                    </div>
                                    <div className="text-[11px] font-medium text-muted-foreground mt-0.5">
                                        Avg. Growth
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Right Column: Official Platform Support Panel */}
                        <div className="lg:col-span-6 w-full">
                            <div
                                id="business-growth-contact"
                                data-testid="business-growth-contact-channels"
                                className="rounded-2xl bg-card border border-border shadow-[0_2px_10px_-2px_rgba(34,28,23,0.06),0_1px_3px_rgba(34,28,23,0.04)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.3)] p-4 sm:p-5"
                            >
                                {/* Clean Non-Cramped Header */}
                                <div className="pb-3.5 mb-3.5 border-b border-border/80">
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-semibold whitespace-nowrap">
                                            <Headphones className="w-3 h-3 shrink-0" />
                                            Official Platform Support
                                        </span>
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold whitespace-nowrap">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                                            {OFFICIAL_PLATFORM_CONTACT.responseTime}
                                        </span>
                                    </div>
                                    <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
                                        Need Assistance Launching?
                                    </h3>
                                </div>

                                {/* Compact Horizontal Channel Rows (Full width on mobile, 2x2 on sm+) */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {/* 1. Phone Support */}
                                    <a
                                        href={OFFICIAL_PLATFORM_CONTACT.channels[0].href}
                                        data-testid="contact-channel-phone"
                                        className="group flex items-center gap-3 p-3 rounded-xl bg-card border border-border/80 hover:border-orange-500/40 hover:bg-orange-500/[0.03] transition-all duration-200"
                                        title="Call official merchant hotline"
                                    >
                                        <span className="w-9 h-9 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 group-hover:bg-orange-500 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                                            <Phone className="w-4 h-4" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                                Phone Hotline
                                            </div>
                                            <div className="text-xs sm:text-[13px] font-semibold text-foreground truncate">
                                                {OFFICIAL_PLATFORM_CONTACT.formattedPhone}
                                            </div>
                                        </div>
                                        <ArrowRight className="w-4 h-4 text-muted-foreground/70 group-hover:text-orange-600 group-hover:translate-x-0.5 shrink-0 transition-all" />
                                    </a>

                                    {/* 2. Email Support */}
                                    <a
                                        href={OFFICIAL_PLATFORM_CONTACT.channels[1].href}
                                        data-testid="contact-channel-email"
                                        className="group flex items-center gap-3 p-3 rounded-xl bg-card border border-border/80 hover:border-blue-500/40 hover:bg-blue-500/[0.03] transition-all duration-200"
                                        title="Email merchant support desk"
                                    >
                                        <span className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 group-hover:bg-blue-500 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                                            <Mail className="w-4 h-4" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                                Official Email
                                            </div>
                                            <div className="text-xs sm:text-[13px] font-semibold text-foreground truncate">
                                                {OFFICIAL_PLATFORM_CONTACT.supportEmail}
                                            </div>
                                        </div>
                                        <ArrowRight className="w-4 h-4 text-muted-foreground/70 group-hover:text-blue-600 group-hover:translate-x-0.5 shrink-0 transition-all" />
                                    </a>

                                    {/* 3. WhatsApp Support */}
                                    <a
                                        href={OFFICIAL_PLATFORM_CONTACT.channels[3].href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        data-testid="contact-channel-whatsapp"
                                        className="group flex items-center gap-3 p-3 rounded-xl bg-card border border-border/80 hover:border-emerald-500/40 hover:bg-emerald-500/[0.03] transition-all duration-200"
                                        title="Chat with support on WhatsApp"
                                    >
                                        <span className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                                            <MessageSquare className="w-4 h-4" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                                                WhatsApp Chat
                                            </div>
                                            <div className="text-xs sm:text-[13px] font-semibold text-foreground truncate">
                                                Instant Messaging
                                            </div>
                                        </div>
                                        <ArrowRight className="w-4 h-4 text-muted-foreground/70 group-hover:text-emerald-600 group-hover:translate-x-0.5 shrink-0 transition-all" />
                                    </a>

                                    {/* 4. Dedicated Contact Desk */}
                                    <Link
                                        href="/contact#contact-form"
                                        data-testid="contact-channel-desk"
                                        className="group flex items-center gap-3 p-3 rounded-xl bg-primary/[0.07] border border-primary/25 hover:bg-primary/[0.12] hover:border-primary/40 transition-all duration-200"
                                        title="Open merchant contact view"
                                    >
                                        <span className="w-9 h-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-sm shadow-primary/25">
                                            <Send className="w-4 h-4" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="text-[10px] font-semibold text-primary uppercase tracking-wider">
                                                Support Desk
                                            </div>
                                            <div className="text-xs sm:text-[13px] font-semibold text-foreground truncate">
                                                Inquiry Form
                                            </div>
                                        </div>
                                        <ArrowRight className="w-4 h-4 text-primary group-hover:translate-x-0.5 shrink-0 transition-all" />
                                    </Link>
                                </div>

                                {/* Footer Meta */}
                                <div className="mt-3.5 pt-3 border-t border-border/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                                        <span className="truncate">{OFFICIAL_PLATFORM_CONTACT.hours}</span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0 font-medium text-foreground/80">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                        <span>Verified Desk</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
            </div>
        </section>
    );
}
