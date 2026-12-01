import Link from "next/link";
import { env, explorerUrl } from "@/config/env";

export function Footer() {
  const registryUrl = explorerUrl(`/address/${env.contracts.datasetRegistry}`);

  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 py-8 text-sm text-neutral-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>Consent Ledger · consent for AI training data, on {env.chain.name}</p>
        <div className="flex gap-5">
          <Link href="/explore" className="hover:text-neutral-1">
            Explore
          </Link>
          <a href={`${env.apiUrl}/docs`} target="_blank" rel="noreferrer" className="hover:text-neutral-1">
            API
          </a>
          {registryUrl && (
            <a href={registryUrl} target="_blank" rel="noreferrer" className="hover:text-neutral-1">
              Contracts
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
