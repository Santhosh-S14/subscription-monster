import { notFound } from "next/navigation";
import {
  isPrototypeId,
  PrototypeExperience,
  prototypeIds,
} from "@/components/design-prototypes/prototype-experience";

export function generateStaticParams() {
  return prototypeIds.map((concept) => ({ concept }));
}

export default async function RenewalDesignPrototypePage({
  params,
}: {
  params: Promise<{ concept: string }>;
}) {
  const { concept } = await params;
  if (!isPrototypeId(concept)) notFound();

  return <PrototypeExperience concept={concept} view="renewals" />;
}
