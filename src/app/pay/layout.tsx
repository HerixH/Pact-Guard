import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pay · PactGuard",
  description: "Send testnet USDC, or share a request link the payer opens from their own wallet.",
};

export default function PayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
