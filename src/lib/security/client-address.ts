import { headers } from "next/headers";

export async function clientAddress(): Promise<{ ip: string; userAgent: string }> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || headerList.get("x-real-ip")?.trim() || "unknown";
    return { ip, userAgent: headerList.get("user-agent") ?? "" };
  } catch {
    return { ip: "unknown", userAgent: "" };
  }
}
