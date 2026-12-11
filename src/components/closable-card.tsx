"use client";

import { useState } from "react";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";

export function ClosableCard({ children, openLabel }: { children: React.ReactNode; openLabel: string }) {
  const [open, setOpen] = useState(true);
  if (!open) return <CardOpen label={openLabel} onOpen={() => setOpen(true)} />;
  return (
    <MaterialCard highlight className="receipt-sheet mt-8">
      <div className="no-print mb-2 flex justify-end">
        <CardClose onClose={() => setOpen(false)} />
      </div>
      {children}
    </MaterialCard>
  );
}
