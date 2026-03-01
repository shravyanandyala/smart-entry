"use client";

import { Suspense } from "react";
import { Card } from "@/components/Card";
import { NamePinLoginForm } from "@/components/NamePinLoginForm";

function OwnerLoginForm() {
  return (
    <NamePinLoginForm
      providerId="owner"
      callbackPath="/owner"
      title="Owner login"
      subtitle="Sign in with your name and PIN"
      errorPath="/owner/login"
    />
  );
}

function OwnerLoginFormFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#09090b] px-4">
      <Card className="w-full max-w-sm rounded-xl p-8">
        <div className="mb-8 text-center">
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Owner login
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            Sign in with your name and PIN
          </p>
        </div>
        <div className="animate-pulse space-y-5">
          <div className="h-12 rounded-lg bg-zinc-800" />
          <div className="h-12 rounded-lg bg-zinc-800" />
          <div className="h-12 rounded-lg bg-zinc-800" />
          <div className="h-12 rounded-lg bg-zinc-800" />
        </div>
      </Card>
    </div>
  );
}

export default function OwnerLoginPage() {
  return (
    <Suspense fallback={<OwnerLoginFormFallback />}>
      <OwnerLoginForm />
    </Suspense>
  );
}
