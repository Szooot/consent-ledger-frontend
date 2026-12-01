import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-32 text-center">
      <p className="text-6xl font-semibold tracking-tight text-accent-1">404</p>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-neutral-2">The page you&apos;re looking for doesn&apos;t exist.</p>
      <ButtonLink href="/">Back home</ButtonLink>
    </div>
  );
}
