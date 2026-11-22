import Constants from "expo-constants";

const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string>;

export const supabaseUrl: string = extra["SUPABASE_URL"] ?? "";
export const supabaseAnonKey: string = extra["SUPABASE_ANON_KEY"] ?? "";

if (__DEV__ && (!supabaseUrl || !supabaseAnonKey)) {
  console.warn(
    "[supabase] SUPABASE_URL or SUPABASE_ANON_KEY not set in app.config extras."
  );
}
