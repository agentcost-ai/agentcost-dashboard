import type { Metadata } from "next";
import { Suspense } from "react";
import { AlertAction } from "@/components/alerts/AlertAction";

export const metadata: Metadata = { title: "Confirm model alerts" };

export default function ConfirmAlertsPage() {
  return (
    <Suspense>
      <AlertAction mode="confirm" />
    </Suspense>
  );
}
