import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://pdobccdekfxtwfohfjcu.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBkb2JjY2Rla2Z4dHdmb2hmamN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQwNjAwMDYsImV4cCI6MjA4OTYzNjAwNn0.-BZDrWSukejm_09dJ-QdVdFvx5nPKCE2yF7-j-8Z36I";

export const supabase = createClient(supabaseUrl, supabaseKey);