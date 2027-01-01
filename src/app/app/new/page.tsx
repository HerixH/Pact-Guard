"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { decodeEventLog, erc20Abi, getAddress, isAddress, type TransactionReceipt } from "viem";
import { baseSepolia } from "viem/chains";
import { useAccount, usePublicClient, useReadContract, useSignMessage, useSwitchChain, useWriteContract } from "wagmi";
import { CardClose, CardOpen } from "@/components/card-close";
import { MaterialCard } from "@/components/material-card";
import { WalletButton } from "@/components/wallet-button";
import { Button, Field, TextArea } from "@/components/ui";
import { WalletLabel } from "@/components/wallet-label";
import { pactEscrowAbi } from "@/lib/abi";
import { BASE_DATA_SUFFIX } from "@/lib/attribution";
import { postJson } from "@/lib/client-api";
import { escrowAddress, FAUCETS, pactHref, usdcAddress } from "@/lib/config";
import { errorText } from "@/lib/errors";
import { isEmail, sameAddress, partyLine } from "@/lib/format";
import { signedBody } from "@/lib/sign";
import { termsHashOf } from "@/lib/terms";
import { formatUsdc, parseUsdc } from "@/lib/usdc";

type Draft = { title: string; description: string; criteria: string; amount: string };
type KnownFreelancer = { wallet: string; name: string; email: string };

const emptyDraft = (): Draft => ({ title: "", description: "", criteria: "", amount: "" });
const draftKey = "pactguard-draft-v1";

type SavedDraft = {
  description: string;
  budget: string;
  freelancer: string;
  freelancerName: string;
  freelancerEmail: string;
  clientName: string;
  clientEmail: string;
  title: string;
  summary: string;
  milestones: Draft[];
};

export default function NewPactPage() {
  const router = useRouter();
  const { address, chainId } = useAccount();
  const publicClient = usePublicClient();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync } = useWriteContract();
  const { signMessageAsync } = useSignMessage();
  const escrow = escrowAddress();
  const token = usdcAddress();
  const balance = useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });

  const [description, setDescription] = useState("");
  const [budget, setBudget] = useState("");
  const [freelancer, setFreelancer] = useState("");
  const [freelancerName, setFreelancerName] = useState("");
  const [freelancerEmail, setFreelancerEmail] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [milestones, setMilestones] = useState<Draft[]>([emptyDraft()]);
  const [notice, setNotice] = useState("");
  const [structureNote, setStructureNote] = useState("");
  const [structuring, setStructuring] = useState(false);
  const [busy, setBusy] = useState(false);
  const shapeRef = useRef<HTMLDivElement>(null);
  const [reviewing, setReviewing] = useState(false);
  const [draftReady, setDraftReady] = useState(false);
  const [known, setKnown] = useState<KnownFreelancer[]>([]);
  const [enteringNew, setEnteringNew] = useState(false);
  const [formOpen, setFormOpen] = useState(true);

  useEffect(() => {
    const raw = window.localStorage.getItem(draftKey);
    if (raw) {
      try {
        const saved = JSON.parse(raw) as SavedDraft;
        if (Array.isArray(saved.milestones) && saved.milestones.length > 0) {
          setDescription(saved.description ?? "");
          setBudget(saved.budget ?? "");
          setFreelancer(saved.freelancer ?? "");
          setFreelancerName(saved.freelancerName ?? "");
          setFreelancerEmail(saved.freelancerEmail ?? "");
          setClientName(saved.clientName ?? "");
          setClientEmail(saved.clientEmail ?? "");
          setTitle(saved.title ?? "");
          setSummary(saved.summary ?? "");
          setMilestones(saved.milestones);
        }
      } catch {
        window.localStorage.removeItem(draftKey);
      }
    }
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    const saved: SavedDraft = { description, budget, freelancer, freelancerName, freelancerEmail, clientName, clientEmail, title, summary, milestones };
    window.localStorage.setItem(draftKey, JSON.stringify(saved));
  }, [draftReady, description, budget, freelancer, freelancerName, freelancerEmail, clientName, clientEmail, title, summary, milestones]);

  useEffect(() => {
    if (!draftReady || !address) return;
    let cancelled = false;
    fetch(`/api/profile?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: { name: string; email: string } | null } | null) => {
        if (cancelled || !data?.profile) return;
        setClientName((current) => current || data.profile?.name || "");
        setClientEmail((current) => current || data.profile?.email || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [draftReady, address]);

  useEffect(() => {
    if (!draftReady || !isAddress(freelancer)) return;
    let cancelled = false;
    fetch(`/api/profile?wallet=${freelancer}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: { name: string; email: string } | null } | null) => {
        if (cancelled || !data?.profile) return;
        setFreelancerName((current) => current || data.profile?.name || "");
        setFreelancerEmail((current) => current || data.profile?.email || "");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [draftReady, freelancer]);

  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    fetch(`/api/pacts?wallet=${address}`)
      .then((response) => (response.ok ? response.json() : { pacts: [] }))
      .then((data: { pacts?: { client: string; freelancer: string; freelancerName: string; freelancerEmail: string }[] }) => {
        if (cancelled) return;
        const seen = new Map<string, KnownFreelancer>();
        for (const pact of data.pacts ?? []) {
          if (!sameAddress(pact.client, address) || !isAddress(pact.freelancer)) continue;
          const wallet = pact.freelancer.toLowerCase();
          const current = seen.get(wallet);
          seen.set(wallet, {
            wallet,
            name: pact.freelancerName || current?.name || "",
            email: pact.freelancerEmail || current?.email || "",
          });
        }
        setKnown([...seen.values()]);
      })
      .catch(() => {
        if (!cancelled) setKnown([]);
      });
    return () => {
      cancelled = true;
    };
  }, [address]);

  const total = useMemo(() => {
    try {
      return milestones.reduce((sum, milestone) => sum + (milestone.amount.trim() ? parseUsdc(milestone.amount) : 0n), 0n);
    } catch {
      return null;
    }
  }, [milestones]);

  const budgetTotal = useMemo(() => {
    try {
      return budget.trim() ? parseUsdc(budget) : null;
    } catch {
      return null;
    }
  }, [budget]);

  function updateMilestone(index: number, patch: Partial<Draft>) {
    setMilestones((current) => current.map((milestone, itemIndex) => (itemIndex === index ? { ...milestone, ...patch } : milestone)));
  }

  function problems(): string | null {
    if (!address) return "Connect a wallet on Base Sepolia.";
    if (!escrow) return "Set NEXT_PUBLIC_ESCROW_ADDRESS after deploying PactEscrow.";
    if (!isAddress(freelancer)) return "The freelancer seat is still open. Choose someone you have worked with, or enter a different freelancer.";
    if (freelancer.toLowerCase() === address.toLowerCase()) return "The client and freelancer must be different wallets.";
    if (!isEmail(clientEmail.trim().toLowerCase()) || !isEmail(freelancerEmail.trim().toLowerCase())) return "Enter a valid email, or leave it blank.";
    if (!title.trim()) return "Give the agreement a title.";
    try {
      milestones.forEach((milestone) => parseUsdc(milestone.amount));
    } catch (error) {
      return errorText(error);
    }
    if (milestones.some((milestone) => !milestone.title.trim() || !milestone.criteria.trim())) {
      return "Every milestone needs a title and acceptance criteria.";
    }
    return null;
  }

  function openReview() {
    const problem = problems();
    if (problem) {
      setNotice(problem);
      setReviewing(false);
      return;
    }
    setNotice("");
    setReviewing(true);
  }

  async function structure() {
    if (!address) {
      setStructureNote("Connect a wallet before asking PactGuard to structure the deal.");
      return;
    }
    const brief = description.trim();
    const amount = budget.trim();
    if (brief.length < 10) {
      setStructureNote("Describe the deal in at least a sentence.");
      return;
    }
    try {
      parseUsdc(amount);
    } catch (error) {
      setStructureNote(errorText(error));
      return;
    }
    setBusy(true);
    setStructuring(true);
    setStructureNote("Sign the request in your wallet.");
    setNotice("");
    try {
      const payload = { description: brief, budget: amount };
      const signed = await signedBody(signMessageAsync, "structure", address, payload);
      setStructureNote("Drafting milestones from the description and budget.");
      const result = await postJson<{
        available: boolean;
        message?: string;
        title?: string;
        summary?: string;
        milestones?: Draft[];
      }>("/api/ai/structure", { ...payload, ...signed });
      if (!result.available || !result.milestones) {
        setStructureNote(result.message || "Automated structuring is unavailable. Add the milestones yourself.");
        if (!milestones.some((milestone) => milestone.amount || milestone.title)) {
          setMilestones([{ ...emptyDraft(), amount: budget }]);
        }
        return;
      }
      setTitle(result.title ?? "");
      setSummary(result.summary ?? "");
      setMilestones(result.milestones);
      setStructureNote("Milestones are filled in below. Review them before anything is locked.");
      shapeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      setStructureNote(errorText(error));
    } finally {
      setBusy(false);
      setStructuring(false);
    }
  }

  async function createPact() {
    const problem = problems();
    if (problem || !address || !publicClient || !escrow) {
      setNotice(problem || "Connect a wallet on Base Sepolia.");
      return;
    }

    let amounts: bigint[];
    try {
      amounts = milestones.map((milestone) => parseUsdc(milestone.amount));
    } catch (error) {
      setNotice(errorText(error));
      return;
    }
    if (milestones.some((milestone) => !milestone.title.trim() || !milestone.criteria.trim())) {
      setNotice("Every milestone needs a title and acceptance criteria.");
      return;
    }

    const normalized = milestones.map((milestone, index) => ({
      index,
      title: milestone.title.trim(),
      description: milestone.description.trim(),
      criteria: milestone.criteria.trim(),
      amount: amounts[index].toString(),
    }));
    const terms = { title: title.trim(), summary: summary.trim(), milestones: normalized };
    const termsHash = termsHashOf(terms);
    const totalAmount = amounts.reduce((sum, amount) => sum + amount, 0n);
    const people = {
      clientName: clientName.trim(),
      clientEmail: clientEmail.trim().toLowerCase(),
      freelancerName: freelancerName.trim(),
      freelancerEmail: freelancerEmail.trim().toLowerCase(),
    };

    setBusy(true);
    setNotice("");
    try {
      if (chainId !== baseSepolia.id) {
        setNotice("Switch to Base Sepolia.");
        await switchChainAsync({ chainId: baseSepolia.id });
      }

      const balance = await publicClient.readContract({
        address: token,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [address],
      });
      if (balance < totalAmount) {
        throw new Error("This wallet does not have enough testnet USDC. Use the faucet links below.");
      }

      const allowance = await publicClient.readContract({
        address: token,
        abi: erc20Abi,
        functionName: "allowance",
        args: [address, escrow],
      });
      if (allowance < totalAmount) {
        setNotice("Approve USDC in your wallet.");
        const approval = await writeContractAsync({
          address: token,
          abi: erc20Abi,
          functionName: "approve",
          args: [escrow, totalAmount],
          dataSuffix: BASE_DATA_SUFFIX,
        });
        await publicClient.waitForTransactionReceipt({ hash: approval });
      }

      setNotice("Lock the milestone total in escrow.");
      const created = await writeContractAsync({
        address: escrow,
        abi: pactEscrowAbi,
        functionName: "createAndFund",
        args: [getAddress(freelancer), amounts, termsHash],
        dataSuffix: BASE_DATA_SUFFIX,
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash: created });
      const pactId = pactIdFromReceipt(receipt);
      const payload = { pactId: Number(pactId), escrow, title: terms.title, summary: terms.summary, ...people, milestones: normalized };
      const signed = await signedBody(signMessageAsync, "save-pact", address, payload);
      await postJson("/api/pacts", { ...payload, ...signed });
      window.localStorage.removeItem(draftKey);
      router.push(pactHref(pactId.toString(), escrow));
    } catch (error) {
      setNotice(errorText(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-5 md:pb-24">
      <h1 className="font-display text-[clamp(2.75rem,12vw,4.5rem)] uppercase leading-none text-white">New pact</h1>
      <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-400">
        Describe the work, shape the milestones, then lock testnet USDC. Nothing is funded until you confirm the transaction.
      </p>
      <ol className="mt-6 grid gap-2 sm:grid-cols-3">
        {["Describe", "Shape", "Lock"].map((step, index) => {
          const active =
            index ===
            (!description.trim() || !budget.trim() ? 0 : !title.trim() || milestones.some((item) => !item.title.trim() || !item.criteria.trim() || !item.amount.trim()) ? 1 : 2);
          return (
            <li key={step} className={`rounded-xl border px-4 py-3 ${active ? "border-[#c6f000] bg-[#141816]" : "border-white/10 bg-[#141816]"}`}>
              <p className="text-xs font-semibold text-[#c6f000]">{String(index + 1).padStart(2, "0")}</p>
              <p className="mt-1 text-sm font-semibold text-white">{step}</p>
            </li>
          );
        })}
      </ol>

      {!address ? (
        <MaterialCard className="mt-4">
          <p className="text-lg font-semibold text-white">Connect before funding</p>
          <p className="mt-2 text-sm leading-6 text-zinc-400">The wallet you connect becomes the client. It signs the agreement and locks the USDC.</p>
          <WalletButton className="mt-4 w-full" />
        </MaterialCard>
      ) : (
        <p className="mt-4 text-sm text-zinc-400">
          Wallet balance: {balance.data !== undefined ? `${formatUsdc(balance.data)} USDC` : "Reading USDC…"} · Base Sepolia
        </p>
      )}

      {formOpen ? (
        <>
      <MaterialCard className="mt-8">
        <div className="mb-4 flex justify-end">
          <CardClose onClose={() => setFormOpen(false)} />
        </div>
        <div className="grid gap-4">
          <TextArea
            label="What was agreed"
            value={description}
            placeholder="Design and ship a marketing site with two revision rounds."
            onChange={(event) => setDescription(event.target.value)}
          />
          <Field label="Budget in USDC" value={budget} inputMode="decimal" placeholder="1500" onChange={(event) => setBudget(event.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Client name" value={clientName} placeholder="Alex Rivera" onChange={(event) => setClientName(event.target.value)} />
            <Field
              label="Client email"
              value={clientEmail}
              type="email"
              placeholder="alex@example.com"
              hint="Told when the freelancer submits evidence."
              onChange={(event) => setClientEmail(event.target.value)}
            />
          </div>
          <FreelancerSeat
            known={known}
            freelancer={freelancer}
            freelancerName={freelancerName}
            freelancerEmail={freelancerEmail}
            enteringNew={enteringNew}
            onChoose={(person) => {
              setFreelancer(person.wallet);
              setFreelancerName(person.name);
              setFreelancerEmail(person.email);
              setEnteringNew(false);
            }}
            onNew={() => {
              setFreelancer("");
              setFreelancerName("");
              setFreelancerEmail("");
              setEnteringNew(true);
            }}
            onName={setFreelancerName}
            onEmail={setFreelancerEmail}
            onWallet={(value) => setFreelancer(value.trim())}
          />
          <Button variant="ghost" disabled={busy} onClick={structure}>
            {structuring ? "Structuring…" : "Structure with AI"}
          </Button>
          {structureNote ? <p className="text-sm leading-6 text-zinc-200">{structureNote}</p> : null}
        </div>
      </MaterialCard>

      <div ref={shapeRef}>
      <MaterialCard highlight className="mt-4">
        <div className="grid gap-4">
          <Field label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
          <TextArea label="Summary" value={summary} onChange={(event) => setSummary(event.target.value)} />
          {milestones.map((milestone, index) => (
            <div key={index} className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Milestone {index + 1}</p>
                {milestones.length > 1 ? (
                  <button className="text-xs text-zinc-400 hover:text-white" type="button" onClick={() => setMilestones((current) => current.filter((_, item) => item !== index))}>
                    Remove
                  </button>
                ) : null}
              </div>
              <div className="grid gap-3">
                <Field label="Title" value={milestone.title} onChange={(event) => updateMilestone(index, { title: event.target.value })} />
                <TextArea label="Description" value={milestone.description} onChange={(event) => updateMilestone(index, { description: event.target.value })} />
                <TextArea label="Acceptance criteria" value={milestone.criteria} onChange={(event) => updateMilestone(index, { criteria: event.target.value })} />
                <Field label="Amount in USDC" value={milestone.amount} inputMode="decimal" onChange={(event) => updateMilestone(index, { amount: event.target.value })} />
              </div>
            </div>
          ))}
          <Button
            variant="ghost"
            disabled={milestones.length >= 10 || busy}
            onClick={() => setMilestones((current) => [...current, emptyDraft()])}
          >
            Add milestone
          </Button>
          <p className="text-sm text-zinc-300">
            Locked total: <span className="font-semibold text-[#c6f000]">{total === null ? "Check the amounts" : `${formatUsdc(total)} USDC`}</span>
            {budgetTotal !== null && total !== null ? (
              <span className={budgetTotal === total ? "text-zinc-400" : "text-orange-200"}>
                {" "}
                · Budget {formatUsdc(budgetTotal)} USDC{budgetTotal === total ? "" : budgetTotal > total ? `, ${formatUsdc(budgetTotal - total)} still unassigned` : `, ${formatUsdc(total - budgetTotal)} over budget`}
              </span>
            ) : null}
          </p>
          <Button disabled={busy} onClick={openReview}>
            Review lock
          </Button>
          {reviewing && total !== null ? (
            <div className="rounded-2xl border border-[#c6f000]/50 bg-black/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#c6f000]">Ready to lock</p>
              <p className="mt-2 text-lg font-semibold text-white">{title.trim()}</p>
              {summary.trim() ? <p className="mt-1 text-sm leading-6 text-zinc-400">{summary.trim()}</p> : null}
              <p className="mt-3 text-sm text-zinc-300">
                Client {clientName.trim() || "the connected wallet"}
                {clientEmail.trim() ? ` · ${clientEmail.trim()}` : ""}
              </p>
              <p className="mt-1 text-sm text-zinc-300">
                Freelancer {freelancerName.trim() ? freelancerName.trim() : <WalletLabel address={freelancer} />}
                {freelancerEmail.trim() ? ` · ${freelancerEmail.trim()}` : ""}
              </p>
              <ul className="mt-3 grid gap-2">
                {milestones.map((milestone, index) => (
                  <li key={index} className="flex items-start justify-between gap-3 text-sm">
                    <span className="text-white">
                      {index + 1}. {milestone.title.trim()}
                    </span>
                    <span className="shrink-0 text-[#c6f000]">{milestone.amount} USDC</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-zinc-300">
                The wallet will approve USDC, then lock {formatUsdc(total)} USDC. The AI review never releases it.
              </p>
              {balance.data !== undefined ? (
                <p className={`mt-2 text-sm ${balance.data >= total ? "text-zinc-400" : "text-orange-200"}`}>
                  {balance.data >= total
                    ? `Balance covers this lock (${formatUsdc(balance.data)} USDC).`
                    : `Short by ${formatUsdc(total - balance.data)} USDC. Use the faucet, then confirm.`}
                </p>
              ) : null}
              <div className="mt-4 grid gap-2">
                <Button disabled={busy || (balance.data !== undefined && balance.data < total)} onClick={createPact}>
                  {busy ? "Waiting for wallet…" : "Confirm and lock"}
                </Button>
                <button type="button" className="text-sm text-zinc-400 hover:text-white" onClick={() => setReviewing(false)}>
                  Back to edit
                </button>
              </div>
            </div>
          ) : null}
          <button
            type="button"
            className="text-left text-xs text-zinc-500 hover:text-white"
            onClick={() => {
              setDescription("");
              setBudget("");
              setFreelancer("");
              setFreelancerName("");
              setFreelancerEmail("");
              setClientName("");
              setClientEmail("");
              setEnteringNew(false);
              setTitle("");
              setSummary("");
              setMilestones([emptyDraft()]);
              setNotice("");
              setStructureNote("");
              setReviewing(false);
              window.localStorage.removeItem(draftKey);
            }}
          >
            Clear this draft
          </button>
        </div>
      </MaterialCard>
      </div>
        </>
      ) : (
        <CardOpen label="Open new pact" onOpen={() => setFormOpen(true)} />
      )}

      {notice ? <p className="mt-4 text-sm leading-6 text-zinc-200">{notice}</p> : null}

      <MaterialCard className="mt-4">
        <p className="text-sm font-semibold">Need testnet funds?</p>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Base Sepolia ETH pays gas. Circle&apos;s faucet provides test USDC at {token}.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <a className="text-[#c6f000] underline-offset-4 hover:underline" href={FAUCETS.eth} target="_blank" rel="noreferrer">
            Base Sepolia faucet
          </a>
          <a className="text-[#c6f000] underline-offset-4 hover:underline" href={FAUCETS.usdc} target="_blank" rel="noreferrer">
            Circle USDC faucet
          </a>
        </div>
      </MaterialCard>
    </main>
  );
}

function FreelancerSeat({
  known,
  freelancer,
  freelancerName,
  freelancerEmail,
  enteringNew,
  onChoose,
  onNew,
  onName,
  onEmail,
  onWallet,
}: {
  known: KnownFreelancer[];
  freelancer: string;
  freelancerName: string;
  freelancerEmail: string;
  enteringNew: boolean;
  onChoose: (person: KnownFreelancer) => void;
  onNew: () => void;
  onName: (value: string) => void;
  onEmail: (value: string) => void;
  onWallet: (value: string) => void;
}) {
  const chosen = known.find((person) => sameAddress(person.wallet, freelancer));
  const open = !isAddress(freelancer);
  const showFields = enteringNew || known.length === 0 || (isAddress(freelancer) && !chosen);

  return (
    <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">Freelancer</p>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${open ? "bg-[#c6f000]/15 text-[#c6f000]" : "bg-white/10 text-zinc-300"}`}>
          {open ? "Open" : "Chosen"}
        </span>
      </div>
      <p className="mt-2 text-sm leading-6 text-zinc-400">
        {open
          ? "This seat is open. Use a freelancer from an earlier pact, or enter a different one."
          : freelancerName.trim()
            ? partyLine(freelancerName, freelancer)
            : <WalletLabel address={freelancer} />}
        {!open && freelancerEmail.trim() ? ` · ${freelancerEmail.trim()}` : ""}
      </p>
      {known.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {known.map((person) => {
            const selected = sameAddress(person.wallet, freelancer) && !enteringNew;
            return (
              <button
                key={person.wallet}
                type="button"
                className={`rounded-full px-3 py-1.5 text-sm ${selected ? "bg-[#c6f000] text-black" : "bg-white/10 text-white hover:bg-white/15"}`}
                onClick={() => onChoose(person)}
              >
                {person.name || <WalletLabel address={person.wallet} />}
              </button>
            );
          })}
          <button type="button" className="rounded-full bg-white/5 px-3 py-1.5 text-sm text-zinc-300 hover:text-white" onClick={onNew}>
            Different freelancer
          </button>
        </div>
      ) : null}
      {showFields ? (
        <div className="mt-4 grid gap-4">
          <Field label="Freelancer name" value={freelancerName} placeholder="Jordan Lee" onChange={(event) => onName(event.target.value)} />
          <Field
            label="Freelancer email"
            value={freelancerEmail}
            type="email"
            placeholder="jordan@example.com"
            hint="Told when this pact is created, and when you agree or decline."
            onChange={(event) => onEmail(event.target.value)}
          />
          <Field label="Freelancer wallet" value={freelancer} placeholder="0x…" onChange={(event) => onWallet(event.target.value)} />
        </div>
      ) : null}
    </div>
  );
}

function pactIdFromReceipt(receipt: TransactionReceipt) {
  for (const log of receipt.logs) {
    try {
      const decoded = decodeEventLog({ abi: pactEscrowAbi, data: log.data, topics: log.topics });
      if (decoded.eventName === "PactCreated") return decoded.args.pactId;
    } catch {
      continue;
    }
  }
  throw new Error("Pact was created, but the receipt did not include the pact id");
}
