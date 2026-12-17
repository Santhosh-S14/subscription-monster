import type { Metadata } from "next";
import { CommitmentLoomPrototype } from "@/components/commitment-loom/commitment-loom-prototype";

export const metadata: Metadata = {
  title: "Commitment Loom prototype",
  description: "A timeline-first prototype for tracking recurring commitments.",
};

export default function LoomPrototypePage() {
  return <CommitmentLoomPrototype view="timeline" />;
}
