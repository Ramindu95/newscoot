import { revalidatePath, revalidateTag } from "next/cache";

export function revalidatePublishedContent() {
  revalidateTag("stories");
  revalidateTag("sections");
  revalidatePath("/", "layout");
}
