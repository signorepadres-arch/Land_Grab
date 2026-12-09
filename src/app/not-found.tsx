import Link from "next/link";

export default function NotFound() {
  return (
    <div className="pt-20 text-center">
      <p className="font-display text-[26px] font-semibold">Uncharted territory.</p>
      <p className="mt-2 text-ink-soft">There&apos;s nothing at this address.</p>
      <Link href="/" className="inline-block mt-5 rounded-full bg-ink text-paper h-11 leading-[44px] px-6 font-semibold">
        Back to the map
      </Link>
    </div>
  );
}
