import type { Metadata } from "next";
import { AdminMisses } from "@/components/AdminMisses";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function Page() {
  return <AdminMisses />;
}
