"use client";

import { ChangePinForm } from "@/components/ChangePinForm";

export default function OwnerPinPage() {
  return (
    <ChangePinForm
      apiUrl="/api/owner/pin"
      backHref="/owner/settings"
      backLabel="Return to Settings"
      credentials="include"
    />
  );
}
