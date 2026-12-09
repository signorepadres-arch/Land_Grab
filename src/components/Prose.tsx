export function Prose({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="pt-2 pb-6">
      <h1 className="font-display font-bold text-[30px] leading-tight tracking-tight">{title}</h1>
      <div className="mt-4 grid gap-4 text-[15.5px] leading-relaxed [&_h2]:font-display [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:grid [&_ul]:gap-1.5 [&_strong]:font-semibold">
        {children}
      </div>
    </article>
  );
}
