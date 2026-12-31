import { LinkButton } from "@/components/ui";

export function PageNotFound() {
  return (
    <>
      <h1 className="font-display text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 text-muted">There&apos;s nothing at this address.</p>
      <LinkButton href="/" className="mt-5">Go home</LinkButton>
    </>
  );
}
