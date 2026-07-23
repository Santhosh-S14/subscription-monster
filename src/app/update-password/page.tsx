import type { Metadata } from "next";
import { PasswordForm } from "@/app/update-password/password-form";

export const metadata: Metadata = { title: "Choose password" };

export default function UpdatePasswordPage() {
  return <PasswordForm />;
}
