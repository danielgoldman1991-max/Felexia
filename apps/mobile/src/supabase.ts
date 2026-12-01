import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import { authSessionStore } from "../../../packages/shop-core/src/index";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const shopSupabaseUrl = url;
export const shopApiBaseUrl = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "https://www.felexia.pro").replace(/\/$/, "");

function secureKey(keyName: string): string {
  return keyName.replace(/[^A-Za-z0-9._-]/g, "_");
}

const sessionStorage = {
  async getItem(keyName: string): Promise<string | null> {
    const marker = await SecureStore.getItemAsync(secureKey(keyName));
    if (marker === "async") return AsyncStorage.getItem(keyName);
    if (marker) return marker;
    return AsyncStorage.getItem(keyName);
  },
  async setItem(keyName: string, value: string): Promise<void> {
    if (authSessionStore(value.length) === "async") {
      await AsyncStorage.setItem(keyName, value);
      await SecureStore.setItemAsync(secureKey(keyName), "async");
      return;
    }
    await AsyncStorage.removeItem(keyName);
    await SecureStore.setItemAsync(secureKey(keyName), value);
  },
  async removeItem(keyName: string): Promise<void> {
    await SecureStore.deleteItemAsync(secureKey(keyName));
    await AsyncStorage.removeItem(keyName);
  },
};

export const shopSupabase = url && key
  ? createClient(url, key, {
    auth: {
      storage: sessionStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  })
  : null;

export const shopSupabaseConfigured = Boolean(shopSupabase);
