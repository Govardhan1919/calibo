import { useState, type FormEvent } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useSuspenseQueries } from "@tanstack/react-query";
import { ArrowDownToLine, ArrowUpFromLine, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Confirm, Empty, Field, FormError, NativeSelect, PageHeader, StatCard, StatusBadge, TableWrap } from "@/components/academy/bits";
import { useAct } from "@/hooks/use-act";
import { supabase } from "@/integrations/supabase/client";
import { firstIssue } from "@/lib/account-schemas";
import { downloadCsv } from "@/lib/csv";
import { niceDateTime, todayISO } from "@/lib/format";
import { pageHead } from "@/lib/page-head";
import { ok, stockItemsQ, stockTxnsQ, type StockItem } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/stock")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "admin") throw redirect({ to: "/dashboard" });
  },
  head: () => pageHead("Stock register", "Academy equipment: received, issued and available stock."),
  component: StockPage,
});

const wholeNumber = (label: string, min: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, `${label} must be a whole number`)
    .transform(Number)
    .refine((n) => n >= min && n <= 100000, `${label} must be between ${min} and 100000`);

const itemSchema = z.object({
  name: z.string().trim().min(1, "Enter the item name").max(100, "Name must be under 100 characters"),
  category: z.string().trim().max(60, "Category must be under 60 characters"),
  threshold: wholeNumber("Low stock level", 0),
  opening: wholeNumber("Opening quantity", 0),
  notes: z.string().trim().max(500, "Notes must be under 500 characters"),
});
interface ItemForm { id: string | null; name: string; category: string; threshold: string; opening: string; notes: string }

const txnSchema = z.object({
  quantity: wholeNumber("Quantity", 1),
  party: z.string().trim().max(120, "Name must be under 120 characters"),
  note: z.string().trim().max(500, "Note must be under 500 characters"),
});
interface TxnForm { item: StockItem; type: "received" | "issued"; quantity: string; party: string; note: string }

function StockPage() {
  const [items, txns] = useSuspenseQueries({ queries: [stockItemsQ, stockTxnsQ] });
  const [itemForm, setItemForm] = useState<ItemForm | null>(null);
  const [txnForm, setTxnForm] = useState<TxnForm | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyItem, setHistoryItem] = useState("all");

  const saveItem = useAct(
    async (f: ItemForm) => {
      const parsed = itemSchema.safeParse(f);
      if (!parsed.success) throw new Error(firstIssue(parsed.error));
      const row = { name: parsed.data.name, category: parsed.data.category || null, low_stock_threshold: parsed.data.threshold, notes: parsed.data.notes || null };
      if (f.id) {
        ok(await supabase.from("stock_items").update(row).eq("id", f.id).select());
      } else {
        const { data: created, error: createError } = await supabase.from("stock_items").insert(row).select("id").single();
        if (createError) throw new Error(createError.message);
        if (parsed.data.opening > 0) {
          ok(await supabase.from("stock_transactions").insert({ item_id: created.id, txn_type: "received", quantity: parsed.data.opening, note: "Opening stock" }).select());
        }
      }
    },
    { success: "The item was saved.", onDone: () => setItemForm(null) },
  );
  const saveTxn = useAct(
    async (f: TxnForm) => {
      const parsed = txnSchema.safeParse(f);
      if (!parsed.success) throw new Error(firstIssue(parsed.error));
      if (f.type === "issued" && parsed.data.quantity > f.item.quantity) {
        throw new Error(`Only ${f.item.quantity} in stock, so ${parsed.data.quantity} cannot be issued.`);
      }
      ok(
        await supabase
          .from("stock_transactions")
          .insert({ item_id: f.item.id, txn_type: f.type, quantity: parsed.data.quantity, party: parsed.data.party || null, note: parsed.data.note || null })
          .select(),
      );
    },
    { success: "Stock updated.", onDone: () => setTxnForm(null) },
  );
  const del = useAct(async (id: string) => ok(await supabase.from("stock_items").delete().eq("id", id).select()), {
    success: "The item was deleted.",
  });

  const units = items.data.reduce((n, i) => n + i.quantity, 0);
  const low = items.data.filter((i) => i.quantity <= i.low_stock_threshold);
  const itemName = (id: string) => items.data.find((i) => i.id === id)?.name ?? "Item";
  const history = txns.data.filter((t) => historyItem === "all" || t.item_id === historyItem);

  function submitItem(e: FormEvent) {
    e.preventDefault();
    if (!itemForm) return;
    setError(null);
    saveItem.mutate(itemForm, { onError: (err) => setError(err.message) });
  }
  function submitTxn(e: FormEvent) {
    e.preventDefault();
    if (!txnForm) return;
    setError(null);
    saveTxn.mutate(txnForm, { onError: (err) => setError(err.message) });
  }

  return (
    <>
      <PageHeader
        title="Stock register"
        description="Academy equipment received, issued and available."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv(
                  `stock-report-${todayISO()}.csv`,
                  ["Item", "Category", "Available", "Low stock level", "Status", "Notes"],
                  items.data.map((i) => [i.name, i.category, i.quantity, i.low_stock_threshold, i.quantity <= i.low_stock_threshold ? "Low" : "OK", i.notes]),
                )
              }
            >
              <Download className="size-4" /> Stock report
            </Button>
            <Button onClick={() => { setError(null); setItemForm({ id: null, name: "", category: "", threshold: "2", opening: "0", notes: "" }); }}>
              <Plus className="size-4" /> Add item
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Stock items" value={items.data.length} tone="primary" />
        <StatCard label="Units available" value={units} />
        <StatCard label="Low stock items" value={low.length} {...(low.length > 0 ? { tone: "warning" as const } : {})} />
        <StatCard label="Transactions" value={txns.data.length} />
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Items</h2>
      {items.data.length === 0 ? (
        <Empty>No stock items yet.</Empty>
      ) : (
        <TableWrap>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Available</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.data.map((i) => (
                <TableRow key={i.id} data-testid="stock-row">
                  <TableCell className="font-medium">
                    {i.name}
                    {i.quantity <= i.low_stock_threshold ? <span className="ml-2"><StatusBadge status="absent" label="Low" /></span> : null}
                  </TableCell>
                  <TableCell>{i.category || "—"}</TableCell>
                  <TableCell className="text-right font-display text-lg font-semibold">{i.quantity}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button size="sm" variant="outline" aria-label={`Receive ${i.name}`} onClick={() => { setError(null); setTxnForm({ item: i, type: "received", quantity: "", party: "", note: "" }); }}>
                      <ArrowDownToLine className="size-4" /> Receive
                    </Button>
                    <Button size="sm" variant="outline" className="ml-1" aria-label={`Issue ${i.name}`} disabled={i.quantity === 0} onClick={() => { setError(null); setTxnForm({ item: i, type: "issued", quantity: "", party: "", note: "" }); }}>
                      <ArrowUpFromLine className="size-4" /> Issue
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Edit ${i.name}`} onClick={() => { setError(null); setItemForm({ id: i.id, name: i.name, category: i.category ?? "", threshold: String(i.low_stock_threshold), opening: "0", notes: i.notes ?? "" }); }}>
                      <Pencil className="size-4" />
                    </Button>
                    <Confirm
                      title={`Delete ${i.name}?`}
                      description="The item and its transaction history will be removed."
                      onConfirm={() => del.mutate(i.id)}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label={`Delete ${i.name}`}>
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrap>
      )}

      <div className="mt-8 mb-3 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">Transaction history</h2>
        <div className="flex items-end gap-2">
          <NativeSelect aria-label="Filter history by item" value={historyItem} onChange={(e) => setHistoryItem(e.target.value)} className="w-44">
            <option value="all">All items</option>
            {items.data.map((i) => (
              <option key={i.id} value={i.id}>{i.name}</option>
            ))}
          </NativeSelect>
          <Button
            variant="outline"
            disabled={history.length === 0}
            onClick={() =>
              downloadCsv(
                `stock-history-${todayISO()}.csv`,
                ["Date", "Item", "Type", "Quantity", "From / to", "Note"],
                history.map((t) => [niceDateTime(t.created_at), itemName(t.item_id), t.txn_type, t.quantity, t.party, t.note]),
              )
            }
          >
            <Download className="size-4" /> History
          </Button>
        </div>
      </div>
      {history.length === 0 ? (
        <Empty>No stock has been received or issued yet.</Empty>
      ) : (
        <TableWrap>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Item</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead>From / to</TableHead>
                <TableHead>Note</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="whitespace-nowrap">{niceDateTime(t.created_at)}</TableCell>
                  <TableCell className="font-medium">{itemName(t.item_id)}</TableCell>
                  <TableCell><StatusBadge status={t.txn_type} /></TableCell>
                  <TableCell className="text-right">{t.quantity}</TableCell>
                  <TableCell>{t.party || "—"}</TableCell>
                  <TableCell>{t.note || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableWrap>
      )}

      <Dialog open={itemForm !== null} onOpenChange={(o) => { if (!o) setItemForm(null); }}>
        <DialogContent>
          {itemForm ? (
            <form onSubmit={submitItem} className="space-y-4" noValidate>
              <DialogHeader>
                <DialogTitle>{itemForm.id ? "Edit stock item" : "Add stock item"}</DialogTitle>
                <DialogDescription>Quantities change only through received and issued entries.</DialogDescription>
              </DialogHeader>
              <Field label="Item name" htmlFor="st-name">
                <Input id="st-name" value={itemForm.name} maxLength={100} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} />
              </Field>
              <Field label="Category (optional)" htmlFor="st-cat">
                <Input id="st-cat" value={itemForm.category} maxLength={60} onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                {!itemForm.id ? (
                  <Field label="Opening quantity" htmlFor="st-open">
                    <Input id="st-open" inputMode="numeric" value={itemForm.opening} onChange={(e) => setItemForm({ ...itemForm, opening: e.target.value })} />
                  </Field>
                ) : null}
                <Field label="Low stock level" htmlFor="st-low" hint="Flag the item at or below this quantity.">
                  <Input id="st-low" inputMode="numeric" value={itemForm.threshold} onChange={(e) => setItemForm({ ...itemForm, threshold: e.target.value })} />
                </Field>
              </div>
              <Field label="Notes (optional)" htmlFor="st-notes">
                <Input id="st-notes" value={itemForm.notes} maxLength={500} onChange={(e) => setItemForm({ ...itemForm, notes: e.target.value })} />
              </Field>
              <FormError message={error} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setItemForm(null)}>Cancel</Button>
                <Button type="submit" disabled={saveItem.isPending}>{saveItem.isPending ? "Saving…" : "Save"}</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={txnForm !== null} onOpenChange={(o) => { if (!o) setTxnForm(null); }}>
        <DialogContent>
          {txnForm ? (
            <form onSubmit={submitTxn} className="space-y-4" noValidate>
              <DialogHeader>
                <DialogTitle>
                  {txnForm.type === "received" ? "Record stock received" : "Record stock issued"}: {txnForm.item.name}
                </DialogTitle>
                <DialogDescription>{txnForm.item.quantity} currently available.</DialogDescription>
              </DialogHeader>
              <Field label="Quantity" htmlFor="tx-qty">
                <Input id="tx-qty" inputMode="numeric" value={txnForm.quantity} onChange={(e) => setTxnForm({ ...txnForm, quantity: e.target.value })} />
              </Field>
              <Field label={txnForm.type === "received" ? "Received from (optional)" : "Issued to (optional)"} htmlFor="tx-party">
                <Input id="tx-party" value={txnForm.party} maxLength={120} onChange={(e) => setTxnForm({ ...txnForm, party: e.target.value })} />
              </Field>
              <Field label="Note (optional)" htmlFor="tx-note">
                <Input id="tx-note" value={txnForm.note} maxLength={500} onChange={(e) => setTxnForm({ ...txnForm, note: e.target.value })} />
              </Field>
              <FormError message={error} />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setTxnForm(null)}>Cancel</Button>
                <Button type="submit" disabled={saveTxn.isPending}>{saveTxn.isPending ? "Saving…" : "Save"}</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
