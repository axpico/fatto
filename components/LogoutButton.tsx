"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";

export function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <Button type="button" variant="ghost" size="sm" onClick={handleLogout} className="px-2">
      <Icon icon={LogOut} size="sm" /> Esci
    </Button>
  );
}
