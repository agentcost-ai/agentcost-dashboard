import type { Metadata } from "next";
import { Suspense } from "react";
import { AlertAction } from "@/components/alerts/AlertAction";

export const metadata: Metadata = { title: "Unsubscribe from model alerts" };

export default function UnsubscribeAlertsPage() {
  return (
    <Suspense>
      <AlertAction mode="unsubscribe" />
    </Suspense>
  );
}
