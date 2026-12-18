"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function WindowsAppRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/apps/desktop");
  }, [router]);
  return null;
}
