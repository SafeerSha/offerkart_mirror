"use client";

export const dynamic = "force-dynamic";

import { Suspense } from "react";
import { PageLoader } from "@/components/shared";
import AddShopForm from "@/components/shop-manager/AddShopForm";

export default function AddShopPage() {
    return (
        <div className="min-h-screen bg-background">
            {/* Spacer for Fixed Header */}
            <div className="h-20 lg:h-24" />

            <main className="container mx-auto px-4 py-4 md:py-12">
                <div className="max-w-7xl mx-auto">
                    <Suspense fallback={<PageLoader label="Loading form" fullScreen={false} />}>
                        <AddShopForm />
                    </Suspense>
                </div>
            </main>

            {/* Bottom Spacer */}
            <div className="py-12" />
        </div>
    );
}
