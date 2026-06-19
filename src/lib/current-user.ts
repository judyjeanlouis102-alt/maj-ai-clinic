import { createSupabaseServerClient } from "@/lib/supabase-server";

export type CurrentUserProfile = {
id: string;
email: string;
full_name: string | null;
clinic_name: string | null;
role: string | null;
created_at?: string | null;
};

export async function getCurrentUserProfile() {
const supabase = await createSupabaseServerClient();

const {
data: { user },
error: userError,
} = await supabase.auth.getUser();

if (userError || !user) {
return { user: null, profile: null };
}

const { data: profile } = await supabase
.from("profiles")
.select("id, email, full_name, clinic_name, role, created_at")
.eq("id", user.id)
.single();

return {
user,
profile: (profile as CurrentUserProfile | null) ?? null,
};
}
