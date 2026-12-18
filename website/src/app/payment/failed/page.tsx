"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, RefreshCw, XCircle } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

function PaymentFailedInner() {
  const params = useSearchParams();
  const reason = params.get("reason") || "Payment was cancelled or could not be completed.";

  return (
    <div className="min-h-screen bg-[#F8F7FC] text-[#2A1650] flex flex-col">
      <SiteHeader />
      <main className="flex-1 flex items-center justify-center p-6">
        <Card className="w-full max-w-lg rounded-[20px] border-[#2A1650]/10 bg-white shadow-[0_8px_30px_rgba(42,22,80,0.06)] overflow-hidden">
          <CardContent className="p-8 text-center space-y-5">
            <img
              src="/images/payment-failed-sad.svg"
              alt="Payment unsuccessful"
              className="mx-auto h-44 w-auto object-contain"
            />

            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-semibold text-rose-700">
                <XCircle className="h-3.5 w-3.5" /> Payment Unsuccessful
              </div>
              <h1 className="text-2xl font-extrabold text-[#2A1650] tracking-tight pt-1">
                No charges were made
              </h1>
              <p className="text-xs text-[#54486B] leading-relaxed max-w-sm mx-auto">
                {reason} You can try checking out again anytime or return to your dashboard.
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <Link href="/dashboard?tab=billing" className="flex-1">
                <Button className="w-full h-11 bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold text-xs cursor-pointer">
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Try Payment Again
                </Button>
              </Link>
              <Link href="/dashboard" className="flex-1">
                <Button
                  variant="outline"
                  className="w-full h-11 border-[#2A1650]/15 bg-[#F6F3FC] text-[#2A1650] hover:bg-[#EDE6FA] font-semibold text-xs cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Go to Dashboard
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function PaymentFailedPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F7FC] flex items-center justify-center text-xs text-[#54486B]">
          Loading…
        </div>
      }
    >
      <PaymentFailedInner />
    </Suspense>
  );
}
