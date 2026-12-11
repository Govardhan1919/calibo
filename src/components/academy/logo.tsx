import mark from "@/assets/calibo-mark.png.asset.json";
import name from "@/assets/calibo-name.png.asset.json";
import { cn } from "@/lib/utils";

/** The Calibo mark and name are white artwork on brand blue, so light pages show them on a blue chip. */
export function Logo({ className, onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2",
        !onDark && "rounded-xl bg-sidebar py-1.5 pr-3.5 pl-1.5 text-sidebar-foreground",
        className,
      )}
    >
      <img src={mark.url} alt="" width={256} height={256} className="size-9 shrink-0 rounded-lg" />
      <span className="flex flex-col gap-1">
        <img src={name.url} alt="Calibo" width={375} height={97} className="h-4 w-auto self-start" />
        <span className="text-[0.65rem] leading-none font-semibold tracking-[0.2em] text-highlight uppercase">
          AI Academy
        </span>
      </span>
    </span>
  );
}
