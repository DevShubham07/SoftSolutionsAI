"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function ClientSignupRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/client");
  }, [router]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center text-sm text-[#71717A]">
      Redirecting to sign in…
    </div>
  );
}
