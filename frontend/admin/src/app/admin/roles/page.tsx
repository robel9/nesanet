"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { apiFetch } from "@/lib/api";

export default function AdminRolesPage() {
  const [roles, setRoles] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [selectedRole, setSelectedRole] = useState<any>(null);
  const [checkedIds, setCheckedIds] = useState<number[]>([]);
  const [savedMsg, setSavedMsg] = useState("");

  const load = () => {
    Promise.all([apiFetch<any[]>("/admin/roles/"), apiFetch<any[]>("/admin/permissions/")])
      .then(([rList, pList]) => {
        setRoles(rList);
        setPermissions(pList);
        if (rList[0] && !selectedRole) {
          setSelectedRole(rList[0]);
          setCheckedIds(rList[0].permissions.map((p: any) => p.id));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const chooseRole = (r: any) => {
    setSelectedRole(r);
    setCheckedIds(r.permissions.map((p: any) => p.id));
    setSavedMsg("");
  };

  const togglePerm = (id: number) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const savePermissions = async () => {
    if (!selectedRole) return;
    const updated = await apiFetch(`/admin/roles/${selectedRole.id}/`, {
      method: "PATCH",
      body: JSON.stringify({ permission_ids: checkedIds }),
    });
    setSelectedRole(updated);
    setRoles((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setSavedMsg("Role permissions updated in PostgreSQL.");
  };

  const modules = Array.from(new Set(permissions.map((p) => p.module)));

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#b87d4b] font-semibold">Super Admin Security</p>
          <h1 className="text-2xl font-bold">Roles & Permission Matrix</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => chooseRole(r)}
                className={`w-full text-left rounded-2xl border p-4 transition-colors ${
                  selectedRole?.id === r.id ? "border-[#161514] bg-[#161514] text-white" : "border-[#e5e1d8] bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{r.name}</span>
                  <span className="text-[11px] opacity-80">{r.staff_count} users</span>
                </div>
                <p className={`text-xs mt-1 ${selectedRole?.id === r.id ? "text-neutral-300" : "text-[#68645c]"}`}>{r.description}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-2xl border border-[#e5e1d8] bg-white p-6 space-y-5">
            {selectedRole && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0ebe2] pb-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-[#b87d4b]" />
                    <h2 className="text-lg font-bold">{selectedRole.name} Permissions</h2>
                  </div>
                  <button
                    type="button"
                    onClick={savePermissions}
                    className="rounded-xl bg-[#161514] px-5 py-2 text-xs font-semibold text-white"
                  >
                    Save Permissions
                  </button>
                </div>

                {savedMsg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">{savedMsg}</div>}

                <div className="space-y-5">
                  {modules.map((mod) => (
                    <div key={mod} className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#b87d4b]">{mod}</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {permissions
                          .filter((p) => p.module === mod)
                          .map((p) => (
                            <label
                              key={p.id}
                              className="flex items-start gap-2.5 rounded-xl border border-[#e5e1d8] bg-[#faf8f4] p-3 text-xs cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={checkedIds.includes(p.id)}
                                onChange={() => togglePerm(p.id)}
                                className="mt-0.5"
                              />
                              <div>
                                <p className="font-semibold">{p.name}</p>
                                <p className="text-[11px] text-[#68645c]">{p.codename}</p>
                              </div>
                            </label>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
