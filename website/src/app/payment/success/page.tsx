"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, CheckCircle2, Copy, Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { API_BASE } from "@/lib/utils";

function maskKey(key: string): string {
  if (!key) return "****";
  const visible = key.slice(0, Math.min(10, Math.max(4, Math.floor(key.length / 4))));
  return `${visible}****************`;
}

function PaymentSuccessInner() {
  const router = useRouter();
  const params = useSearchParams();
  const reference = params.get("reference") || params.get("trxref") || "";

  const [verifying, setVerifying] = useState(true);
  const [creditsAdded, setCreditsAdded] = useState<number>(0);
  const [balance, setBalance] = useState<number | null>(null);
  const [signedKey, setSignedKey] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      if (!reference) {
        setVerifying(false);
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/api/payments/paystack/verify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ reference }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          router.replace(`/payment/failed?reason=${encodeURIComponent(data.error || "Payment was not completed.")}`);
          return;
        }
        setCreditsAdded(Number(data.creditsAdded || 0));
        if (typeof data.balance === "number") setBalance(data.balance);
        if (data.signedKey) setSignedKey(data.signedKey);
      } catch {
        router.replace("/payment/failed?reason=Could+not+verify+payment.");
        return;
      } finally {
        setVerifying(false);
      }
    })();
  }, [reference, router]);

  function handleCopy() {
    if (!signedKey) return;
    navigator.clipboard.writeText(signedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="min-h-screen bg-[#F8F7FC] text-[#2A1650] flex flex-col">
      <SiteHeader />
      <main className="flex-1 flex items-center justify-center p-6">
        <Card className="w-full max-w-lg rounded-[20px] border-[#2A1650]/10 bg-white shadow-[0_8px_30px_rgba(42,22,80,0.06)] overflow-hidden">
          <CardContent className="p-8 text-center space-y-5">
            {verifying ? (
              <div className="py-12 space-y-3">
                <Loader2 className="h-9 w-9 animate-spin text-[#7B57E0] mx-auto" />
                <h1 className="text-lg font-bold text-[#2A1650]">Confirming your payment…</h1>
                <p className="text-xs text-[#7B718F]">
                  Verifying your Paystack transaction and issuing your credits.
                </p>
              </div>
            ) : (
              <>
                <img
                  src="/images/payment-success-happy.svg"
                  alt="Payment successful"
                  className="mx-auto h-44 w-auto object-contain"
                />

                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Payment Successful
                  </div>
                  <h1 className="text-2xl font-extrabold text-[#2A1650] tracking-tight pt-1">
                    {creditsAdded > 0
                      ? `+${Math.round(creditsAdded).toLocaleString()} Credits Added!`
                      : "Your Credits Are Ready!"}
                  </h1>
                  <p className="text-xs text-[#54486B] leading-relaxed">
                    Your unified wallet has been credited and your plan never expires.
                    {balance !== null && (
                      <>
                        {" "}
                        New balance:{" "}
                        <strong className="text-[#2A1650]">
                          {Math.round(balance).toLocaleString()} cr
                        </strong>
                        .
                      </>
                    )}
                  </p>
                </div>

                {signedKey && (
                  <div className="rounded-[12px] bg-[#F6F3FC] border border-[#2A1650]/10 p-3.5 text-left space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#54486B]">
                        Your New License Key
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7B57E0] hover:text-[#2A1650] cursor-pointer"
                      >
                        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copied ? "Copied!" : "Copy Key"}
                      </button>
                    </div>
                    <div className="font-mono text-xs text-[#2A1650] tracking-wider">
                      {maskKey(signedKey)}
                    </div>
                  </div>
                )}

                {reference && (
                  <div className="text-[11px] text-[#7B718F] font-mono">
                    Ref: {reference}
                  </div>
                )}

                <div className="pt-2">
                  <Link href="/dashboard" className="block">
                    <Button className="w-full h-11 bg-[#2A1650] text-white hover:bg-[#3a206b] font-semibold text-sm cursor-pointer">
                      Go to Dashboard <ArrowRight className="h-4 w-4 ml-1.5" />
                    </Button>
                  </Link>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F7FC] flex items-center justify-center text-xs text-[#54486B]">
          Loading payment confirmation…
        </div>
      }
    >
      <PaymentSuccessInner />
    </Suspense>
  );
}
