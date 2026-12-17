import { categoryName, type CategorySlug } from "@/lib/data";
import { sectionAccent } from "@/lib/sections";

export default function CategoryLabel({
  category,
  name,
  developing,
}: {
  category: CategorySlug;
  name?: string;
  developing?: boolean;
}) {
  return (
    <span className={`cat c-${category}`} style={sectionAccent(category)}>
      <i />
      {name || categoryName(category)}
      {developing && <span className="flag">Developing</span>}
    </span>
  );
}
