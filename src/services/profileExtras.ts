import { supabase } from "../lib/supabaseClient";

// الدولة مش موجودة في community_author_profiles، فبنقراها من profiles
// ولو الصلاحية مانعانا بنرجع null بدل ما نكسر الشاشة.
export async function fetchProfileCountry(userId: string): Promise<string | null> {
  if (!userId) return null;
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("country")
      .eq("id", userId)
      .maybeSingle();
    if (error) return null;
    return (data as { country?: string | null } | null)?.country ?? null;
  } catch {
    return null;
  }
}

export async function updateProfileCountry(userId: string, country: string | null): Promise<void> {
  const { error } = await supabase.from("profiles").update({ country }).eq("id", userId);
  if (error) throw error;
}
