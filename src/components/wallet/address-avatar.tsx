import { useMemo } from "react";
import { cn } from "@/lib/cn";

/** Deterministic gradient orb derived from the address, similar to DEX "unicons". */
export function AddressAvatar({
  address,
  size = 32,
  className,
}: {
  address: string;
  size?: number;
  className?: string;
}) {
  const style = useMemo(() => {
    const hex = address.toLowerCase().replace(/^0x/, "").padEnd(40, "0");
    const byte = (index: number) => parseInt(hex.slice(index * 2, index * 2 + 2), 16);

    const hueA = Math.round((byte(0) / 255) * 360);
    const hueB = (hueA + 40 + Math.round((byte(1) / 255) * 140)) % 360;
    const hueC = (hueB + 60 + Math.round((byte(2) / 255) * 100)) % 360;
    const angle = Math.round((byte(3) / 255) * 360);
    const x = 20 + Math.round((byte(4) / 255) * 60);
    const y = 20 + Math.round((byte(5) / 255) * 60);

    return {
      width: size,
      height: size,
      background: [
        `radial-gradient(circle at ${x}% ${y}%, hsl(${hueC} 95% 72%) 0%, transparent 55%)`,
        `linear-gradient(${angle}deg, hsl(${hueA} 85% 58%), hsl(${hueB} 85% 52%))`,
      ].join(", "),
    };
  }, [address, size]);

  return (
    <span
      aria-hidden
      className={cn("inline-block shrink-0 rounded-full ring-1 ring-black/5", className)}
      style={style}
    />
  );
}
