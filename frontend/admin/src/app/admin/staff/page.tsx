"use client";

import React, { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [empCode, setEmpCode] = useState("");
  const [roleId, setRoleId] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const load = () => {
    apiFetch<any[]>("/admin/staff/").then(setStaff).catch(() => {});
    apiFetch<any[]>("/admin/roles/")
      .then((r) => {
        const staffRoles = r.filter((x) => x.slug !== "delivery_worker");
        setRoles(staffRoles);
        if (staffRoles[0] && !roleId) setRoleId(String(staffRoles[0].id));
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    try {
      await apiFetch("/admin/staff/", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          username,
          phone_number: phone,
          email,
          employee_code: empCode,
          role_id: Number(roleId),
          password,
        }),
      });
      setShowAdd(false);
      setFullName("");
      setUsername("");
      setPhone("");
      setEmail("");
      setEmpCode("");
      setPassword("");
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const toggleActive = async (s: any) => {
    await apiFetch(`/admin/staff/${s.id}/`, {
      method: "PATCH",
      body: JSON.stringify({ role_id: s.role_detail.id, is_active: !s.user.is_active }),
    });
    load();
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#8d7b67] font-semibold">Team Accounts</p>
            <h1 className="text-2xl font-bold">Staff Management</h1>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#231e19] px-4 py-2.5 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" /> Add Staff Member
          </button>
        </div>

        {showAdd && (
          <form onSubmit={handleCreate} className="rounded-2xl border border-[#dfd3c5] bg-white p-6 space-y-4">
            <h2 className="text-sm font-bold">Create Staff Account</h2>
            {err && <div className="text-xs text-red-700">{err}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="rounded-xl border px-3 py-2 text-xs" />
              <input required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" className="rounded-xl border px-3 py-2 text-xs" />
              <input required value={empCode} onChange={(e) => setEmpCode(e.target.value)} placeholder="Employee Code (EMP-009)" className="rounded-xl border px-3 py-2 text-xs" />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+2519...)" className="rounded-xl border px-3 py-2 text-xs" />
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="rounded-xl border px-3 py-2 text-xs" />
              <select value={roleId} onChange={(e) => setRoleId(e.target.value)} className="rounded-xl border px-3 py-2 text-xs">
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Initial Password" className="rounded-xl border px-3 py-2 text-xs" />
              <button type="submit" className="rounded-xl bg-[#231e19] text-white text-xs font-semibold py-2">Create Account</button>
            </div>
          </form>
        )}

        <div className="rounded-2xl border border-[#dfd3c5] bg-white overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#faf5ef] border-b text-[11px] uppercase text-[#706256]">
              <tr>
                <th className="px-4 py-3">Staff Member</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2efe8]">
              {staff.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{s.user.full_name}</p>
                    <p className="text-[11px] text-[#706256]">@{s.user.username}</p>
                  </td>
                  <td className="px-4 py-3 font-mono">{s.employee_code}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-[#faf5ef] border px-2.5 py-0.5 font-semibold">{s.role_detail.name}</span>
                  </td>
                  <td className="px-4 py-3">{s.phone_number || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${s.user.is_active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"}`}>
                      {s.user.is_active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => toggleActive(s)} className="rounded-lg border px-3 py-1 font-semibold">
                      {s.user.is_active ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
