import type { Metadata } from "next";
import { CommitmentLoomPrototype } from "@/components/commitment-loom/commitment-loom-prototype";

export const metadata: Metadata = {
  title: "Decision Gates prototype",
  description: "A focused renewal decision workflow for recurring commitments.",
};

export default function LoomRenewalsPrototypePage() {
  return <CommitmentLoomPrototype view="renewals" />;
}
