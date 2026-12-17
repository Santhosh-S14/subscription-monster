import { notFound, redirect } from "next/navigation";
import {
  isPrototypeId,
  prototypeIds,
} from "@/components/design-prototypes/prototype-experience";

export function generateStaticParams() {
  return prototypeIds.map((concept) => ({ concept }));
}

export default async function SubscriptionRenewalPrototypeAlias({
  params,
}: {
  params: Promise<{ concept: string }>;
}) {
  const { concept } = await params;
  if (!isPrototypeId(concept)) notFound();

  redirect(`/${concept}/renewals`);
}
