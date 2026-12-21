import SkillChip from "@/components/ui/SkillChip";
import { stack } from "@/data/stack";

export default function StackList() {
  return (
    <dl className="m-0 mt-5 grid gap-3">
      {stack.map((group) => (
        <div key={group.label} className="grid min-w-0 gap-2.5">
          <dt className="meta">{group.label}</dt>
          <dd className="m-0">
            <ul role="list" className="stack-items m-0 flex list-none flex-wrap gap-y-2 gap-x-1.5 p-0">
              {group.items.map((item) => (
                <li key={item.name}>
                  <SkillChip {...item} />
                </li>
              ))}
            </ul>
          </dd>
        </div>
      ))}
    </dl>
  );
}
