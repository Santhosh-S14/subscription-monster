import { cn } from "@/lib/utils";

export function BrandMark({
  compact = false,
  inverse = false,
}: {
  compact?: boolean;
  inverse?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid size-10 rotate-[-5deg] place-items-center rounded-[14px] bg-[#b9e86f] text-lg font-black text-[#18392c] shadow-[0_5px_0_#18392c]">
        M
      </div>
      <div className={cn(compact && "hidden sm:block")}>
        <p
          className={cn(
            "text-[15px] font-extrabold tracking-[-0.03em]",
            inverse ? "text-white" : "text-[#18221d]",
          )}
        >
          Subscription
        </p>
        <p
          className={cn(
            "-mt-1 text-[15px] font-extrabold tracking-[-0.03em]",
            inverse ? "text-white" : "text-[#18221d]",
          )}
        >
          Monster
        </p>
      </div>
    </div>
  );
}
