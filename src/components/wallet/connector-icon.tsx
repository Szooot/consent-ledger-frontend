import { Wallet } from "lucide-react";
import { cn } from "@/lib/cn";

function WalletConnectLogo() {
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden>
      <rect width="40" height="40" rx="10" fill="#3B99FC" />
      <path
        fill="#fff"
        d="M12.3 15.6c4.3-4.2 11.2-4.2 15.4 0l.5.5c.2.2.2.6 0 .8l-1.8 1.7c-.1.1-.3.1-.4 0l-.7-.7c-3-2.9-7.8-2.9-10.8 0l-.8.7c-.1.1-.3.1-.4 0l-1.8-1.7c-.2-.2-.2-.6 0-.8l.8-.5zm19.1 3.5 1.6 1.6c.2.2.2.6 0 .8l-7.2 7c-.2.2-.6.2-.8 0l-5.1-5c-.1-.1-.1-.1-.2 0l-5.1 5c-.2.2-.6.2-.8 0l-7.2-7c-.2-.2-.2-.6 0-.8l1.6-1.6c.2-.2.6-.2.8 0l5.1 5c.1.1.1.1.2 0l5.1-5c.2-.2.6-.2.8 0l5.1 5c.1.1.1.1.2 0l5.1-5c.3-.2.6-.2.8 0z"
      />
    </svg>
  );
}

function CoinbaseLogo() {
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden>
      <rect width="40" height="40" rx="10" fill="#0052FF" />
      <circle cx="20" cy="20" r="11" fill="#fff" />
      <rect x="16" y="16" width="8" height="8" rx="1.5" fill="#0052FF" />
    </svg>
  );
}

function MetaMaskLogo() {
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden>
      <rect width="40" height="40" rx="10" fill="#FFF3E6" />
      <path fill="#E2761B" d="m31 9-9 6.7 1.7-4L31 9zM9 9l8.9 6.8-1.6-4.1L9 9z" />
      <path
        fill="#E4761B"
        d="m27.8 25.6-2.4 3.7 5.1 1.4 1.5-5-4.2-.1zM8 25.7l1.5 5 5.1-1.4-2.4-3.7L8 25.7zm6.3-6.1-1.4 2.2 5 .2-.2-5.4-3.4 3zm11.4 0-3.5-3.1-.1 5.5 5-.2-1.4-2.2zM14.6 29.3l3.1-1.5-2.6-2-.5 3.5zm7.7-1.5 3 1.5-.4-3.5-2.6 2z"
      />
      <path fill="#F6851B" d="m17.8 23.5-2.7-.8 1.9-.9.8 1.7zm4.4 0 .8-1.7 1.9.9-2.7.8z" />
    </svg>
  );
}

export function ConnectorIcon({
  id,
  icon,
  name,
  className,
}: {
  id: string;
  icon?: string;
  name: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl",
        className,
      )}
    >
      {icon ? (
        // EIP-6963 wallets announce their icon as a data URI.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={icon} alt="" className="size-full object-contain" />
      ) : id === "walletConnect" ? (
        <WalletConnectLogo />
      ) : id === "coinbaseWalletSDK" ? (
        <CoinbaseLogo />
      ) : id === "install-metamask" ? (
        <MetaMaskLogo />
      ) : (
        <span
          className="flex size-full items-center justify-center rounded-xl bg-surface-3 text-neutral-2"
          title={name}
        >
          <Wallet className="size-5" />
        </span>
      )}
    </span>
  );
}
