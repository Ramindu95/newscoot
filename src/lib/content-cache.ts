import { revalidatePath, revalidateTag } from "next/cache";

export function revalidatePublishedContent() {
  try {
    revalidateTag("stories");
    revalidateTag("sections");
    revalidatePath("/", "layout");
  } catch (error) {
    console.error("Published content revalidation failed", error instanceof Error ? error.message : "unknown error");
  }
}
