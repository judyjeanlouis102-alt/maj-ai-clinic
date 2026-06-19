"use client";

import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";

export default function SignOutButton() {
const router = useRouter();

async function handleSignOut() {
await supabaseBrowser.auth.signOut();
router.push("/login");
router.refresh();
}

return (
<button
onClick={handleSignOut}
style={{
border: "1px solid #d1d5db",
background: "#fff",
color: "#111827",
borderRadius: 12,
padding: "10px 14px",
fontWeight: 800,
cursor: "pointer",
}}
>
Sign out
</button>
);
}
