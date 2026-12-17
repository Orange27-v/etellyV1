import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const API_BASE =
  typeof window !== "undefined" && window.location.port === "5000"
    ? ""
    : process.env.NEXT_PUBLIC_API_BASE || "http://127.0.0.1:5000";
