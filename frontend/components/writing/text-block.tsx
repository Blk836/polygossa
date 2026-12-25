export function TextBlock({ title, text, language }: { title: string; text: string; language: string }) {
  return (
    <section className="rounded-xl border border-line bg-card p-5">
      <h2 className="text-sm font-medium text-muted">{title}</h2>
      <p className="mt-2 font-reading whitespace-pre-wrap" lang={language}>{text}</p>
    </section>
  );
}
