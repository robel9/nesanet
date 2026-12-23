"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, ExternalLink, MapPin, Navigation, Package, Phone, Play, XCircle } from "lucide-react";
import { DeliveryShell } from "@/components/DeliveryShell";
import { apiFetch } from "@/lib/api";
import { formatETB } from "@/lib/utils";

export default function DeliveryAssignmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [assignment, setAssignment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [mode, setMode] = useState<"none" | "deliver" | "fail" | "issue">("none");
  const [recipientName, setRecipientName] = useState("");
  const [confirmNote, setConfirmNote] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [failureReason, setFailureReason] = useState("customer_unavailable");
  const [notes, setNotes] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    apiFetch(`/delivery/assignments/${id}/`)
      .then((d) => {
        setAssignment(d);
        setRecipientName(d.customer_name || "");
      })
      .catch((e) => setError(e.message || "Assignment not found."))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const runAction = async (actionName: string, extra?: Record<string, string>) => {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      let body: any;
      if (actionName === "mark_delivered" && proofFile) {
        const fd = new FormData();
        fd.append("action", actionName);
        fd.append("recipient_name", recipientName);
        fd.append("customer_confirmation_note", confirmNote);
        fd.append("proof_of_delivery_image", proofFile);
        body = fd;
      } else {
        body = JSON.stringify({ action: actionName, ...extra });
      }
      const updated = await apiFetch(`/delivery/assignments/${id}/action/`, {
        method: "POST",
        body,
      });
      setAssignment(updated);
      setMode("none");
      setNotes("");
      setFeedback(`Status updated to ${updated.status.replace(/_/g, " ")}.`);
    } catch (err: any) {
      setError(err.message || "Failed to update delivery status.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <DeliveryShell><div className="py-16 text-center text-sm">Loading assignment...</div></DeliveryShell>;
  if (!assignment) return <DeliveryShell><div className="py-16 text-center text-sm text-red-700">{error || "Not found"}</div></DeliveryShell>;

  const mapsQuery = encodeURIComponent(`${assignment.specific_address}, ${assignment.sub_city}, ${assignment.city}`);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;
  const isFinal = assignment.status === "delivered" || assignment.status === "failed";

  return (
    <DeliveryShell>
      <div className="space-y-5">
        <Link href="/delivery/assignments" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#706256]">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Assignments
        </Link>

        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">{error}</div>}
        {feedback && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">{feedback}</div>}

        {/* Primary Info Card */}
        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs font-bold text-[#8d7b67]">{assignment.order_number}</p>
              <h1 className="text-xl font-bold mt-0.5">{assignment.customer_name}</h1>
            </div>
            <span className="rounded-full bg-[#1e1915] px-3.5 py-1 text-xs font-semibold text-white uppercase">
              {assignment.status.replace(/_/g, " ")}
            </span>
          </div>

          <div className="space-y-2 text-sm text-[#3a3834]">
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-[#8d7b67] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{assignment.sub_city}, {assignment.city}</p>
                <p>{assignment.specific_address}</p>
                {assignment.location_instructions && (
                  <p className="text-xs text-[#706256] mt-1">Instructions: {assignment.location_instructions}</p>
                )}
              </div>
            </div>
            {assignment.order_notes && (
              <p className="text-xs bg-[#faf5ef] border border-[#dfd3c5] rounded-xl p-3">
                <strong>Order Note:</strong> {assignment.order_notes}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <a
              href={`tel:${assignment.customer_phone}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-xs font-bold text-white"
            >
              <Phone className="h-4 w-4" /> Call Customer
            </a>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1e1915] py-3 text-xs font-bold text-[#1e1915]"
            >
              <Navigation className="h-4 w-4" /> Google Maps <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {/* Amount & Items */}
        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#f0ebe2] pb-3">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706256] inline-flex items-center gap-1.5">
              <Package className="h-4 w-4 text-[#8d7b67]" /> Package Items
            </span>
            <span className="text-sm font-bold">
              {assignment.payment_method === "cod" ? `Collect Cash: ${formatETB(assignment.total_etb)}` : `Paid / Verify (${formatETB(assignment.total_etb)})`}
            </span>
          </div>
          <div className="space-y-2 text-sm">
            {assignment.items?.map((item: any) => (
              <div key={item.id} className="flex justify-between">
                <span>{item.quantity}x {item.product_name} ({item.size}, {item.color})</span>
                <span className="font-semibold">{formatETB(item.subtotal_etb)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        {!isFinal && (
          <div className="rounded-2xl border border-[#dfd3c5] bg-white p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#706256]">Update Delivery Status</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {assignment.status === "assigned" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("accept")}
                  className="w-full rounded-xl bg-[#1e1915] py-3.5 text-xs font-bold uppercase tracking-wider text-white"
                >
                  Accept Delivery
                </button>
              )}

              {(assignment.status === "assigned" || assignment.status === "accepted") && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("start_delivery")}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#8d7b67] py-3.5 text-xs font-bold uppercase tracking-wider text-white"
                >
                  <Play className="h-4 w-4" /> Start Delivery
                </button>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => setMode(mode === "deliver" ? "none" : "deliver")}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3.5 text-xs font-bold uppercase tracking-wider text-white"
              >
                <CheckCircle2 className="h-4 w-4" /> Mark as Delivered
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => setMode(mode === "fail" ? "none" : "fail")}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 py-3.5 text-xs font-bold uppercase tracking-wider text-white"
              >
                <XCircle className="h-4 w-4" /> Mark as Failed
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMode(mode === "issue" ? "none" : "issue")}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#c8b7a7] py-2.5 text-xs font-semibold text-[#706256]"
            >
              <AlertTriangle className="h-3.5 w-3.5" /> Report an Issue
            </button>

            {mode === "deliver" && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
                <p className="text-xs font-bold text-emerald-950">Delivery Confirmation</p>
                <input
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Recipient Full Name"
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                />
                <input
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  placeholder="Customer confirmation note (optional)"
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                />
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-900 mb-1">Proof of Delivery Photo (Optional)</label>
                  <input type="file" accept="image/*" onChange={(e) => setProofFile(e.target.files?.[0] || null)} className="text-xs" />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("mark_delivered", { recipient_name: recipientName, customer_confirmation_note: confirmNote })}
                  className="w-full rounded-xl bg-emerald-800 py-3 text-xs font-bold uppercase text-white"
                >
                  Confirm Delivered
                </button>
              </div>
            )}

            {mode === "fail" && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-4 space-y-3">
                <p className="text-xs font-bold text-red-950">Failure Reason (Required)</p>
                <select
                  value={failureReason}
                  onChange={(e) => setFailureReason(e.target.value)}
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                >
                  <option value="customer_unavailable">Customer unavailable</option>
                  <option value="phone_unreachable">Customer phone unreachable</option>
                  <option value="incorrect_address">Incorrect address</option>
                  <option value="customer_rejected">Customer rejected order</option>
                  <option value="other">Other</option>
                </select>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Additional details..."
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runAction("mark_failed", { failure_reason: failureReason, notes })}
                  className="w-full rounded-xl bg-red-800 py-3 text-xs font-bold uppercase text-white"
                >
                  Submit Failed Delivery
                </button>
              </div>
            )}

            {mode === "issue" && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-3">
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Describe the issue for store managers..."
                  className="w-full rounded-lg border bg-white px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={busy || !notes.trim()}
                  onClick={() => runAction("report_issue", { notes })}
                  className="w-full rounded-xl bg-amber-700 py-3 text-xs font-bold uppercase text-white"
                >
                  Send Issue Report
                </button>
              </div>
            )}
          </div>
        )}

        {/* History */}
        <div className="rounded-2xl border border-[#dfd3c5] bg-white p-5 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#706256]">Delivery Activity Log</h2>
          {assignment.status_history?.map((h: any) => (
            <div key={h.id} className="flex justify-between text-xs border-b border-[#f5f2ec] pb-2">
              <span>
                <strong className="uppercase">{h.to_status.replace(/_/g, " ")}</strong>
                {h.notes ? ` — ${h.notes}` : ""}
              </span>
              <span className="text-[#8a857c]">{new Date(h.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </DeliveryShell>
  );
}
