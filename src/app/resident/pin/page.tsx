"use client";

import { ChangePinForm } from "@/components/ChangePinForm";

export default function ResidentPinPage() {
  return (
    <ChangePinForm
      apiUrl="/api/resident/pin"
      backHref="/resident/settings"
      backLabel="Return to Settings"
    />
  );
}
