import React, { useState } from 'react';
import { Save, Download, Upload, RotateCcw, ShieldCheck, Check } from 'lucide-react';
import { useBookVerseStore } from '../store/useBookVerseStore';
import { ROLES } from '../utils/rules';
import { downloadJSON } from '../utils/export';
import { formatDateTime } from '../utils/format';
import { useToast } from '../components/ui/Toast';
import { Modal } from '../components/ui/Modal';

export const SettingsPage: React.FC = () => {
  const { notify } = useToast();
  const state = useBookVerseStore();
  const { settings, updateSettings, activeRole, setActiveRole, importBackupJSON, resetDemoData, activities } = state;

  const [tab, setTab] = useState<'profile' | 'rules' | 'roles' | 'data' | 'audit'>('profile');
  const [profile, setProfile] = useState(settings.businessProfile);
  const [rules, setRules] = useState(settings.rules);
  const [numbering, setNumbering] = useState(settings.numbering);
  const [resetConfirm, setResetConfirm] = useState(false);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ businessProfile: profile });
    notify('Business profile saved', 'success', 'Printable receipts and booklists updated.');
  };

  const handleSaveRules = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({ rules, numbering });
    notify('Rules & numbering saved', 'success');
  };

  const handleBackup = () => {
    const payload = {
      schemaVersion: state.schemaVersion,
      activeRole: state.activeRole,
      branches: state.branches,
      publishers: state.publishers,
      schools: state.schools,
      catalogue: state.catalogue,
      booklists: state.booklists,
      stock: state.stock,
      reservations: state.reservations,
      stockMovements: state.stockMovements,
      purchaseOrders: state.purchaseOrders,
      orders: state.orders,
      returns: state.returns,
      seasonalPlans: state.seasonalPlans,
      activities: state.activities,
      settings: state.settings,
    };
    downloadJSON(payload, `leo-bookverse-backup-${new Date().toISOString().slice(0, 10)}.json`);
    notify('JSON backup downloaded', 'success');
  };

  const handleRestore = async (file?: File) => {
    if (!file) return;
    const text = await file.text();
    const res = importBackupJSON(text);
    if (!res.ok) {
      notify('Restore rejected (no data overwritten)', 'error', res.error);
      return;
    }
    notify('Backup restored successfully', 'success');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-serif font-bold text-ink-800 dark:text-ivory-50">
          Settings &amp; Local Data Administration
        </h1>
        <p className="text-sm text-ink-500 dark:text-ivory-300 mt-0.5">
          All settings, roles, and operational records persist locally in browser storage.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 rounded-lg border border-ivory-300 dark:border-[#2F3A4D] bg-white dark:bg-[#171C26] p-1 w-fit">
        {[
          { id: 'profile', label: 'Business Profile' },
          { id: 'rules', label: 'Rules & Numbering' },
          { id: 'roles', label: 'Roles & Permissions' },
          { id: 'data', label: 'Backup & Reset' },
          { id: 'audit', label: `Activity Log (${activities.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${tab === t.id ? 'bg-plum-600 text-white' : 'text-ink-600 dark:text-ivory-200'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="card-surface p-6 max-w-3xl space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label-text">Company / Brand Name</label><input value={profile.companyName} onChange={(e) => setProfile({ ...profile, companyName: e.target.value })} className="input-field" /></div>
            <div><label className="label-text">Tagline</label><input value={profile.tagline} onChange={(e) => setProfile({ ...profile, tagline: e.target.value })} className="input-field" /></div>
            <div><label className="label-text">Address</label><input value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className="input-field" /></div>
            <div><label className="label-text">City &amp; State</label><input value={profile.cityState} onChange={(e) => setProfile({ ...profile, cityState: e.target.value })} className="input-field" /></div>
            <div><label className="label-text">Phone</label><input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="input-field" /></div>
            <div><label className="label-text">Email</label><input value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} className="input-field" /></div>
            <div className="sm:col-span-2"><label className="label-text">GSTIN (Demo Label)</label><input value={profile.gstinDemo} onChange={(e) => setProfile({ ...profile, gstinDemo: e.target.value })} className="input-field font-mono" /></div>
            <div className="sm:col-span-2"><label className="label-text">Printable Receipt Footer</label><textarea rows={2} value={profile.receiptFooter} onChange={(e) => setProfile({ ...profile, receiptFooter: e.target.value })} className="input-field" /></div>
          </div>
          <button type="submit" className="btn-primary text-xs"><Save className="h-3.5 w-3.5" /> Save Business Profile</button>
        </form>
      )}

      {tab === 'rules' && (
        <form onSubmit={handleSaveRules} className="card-surface p-6 max-w-3xl space-y-5">
          <div>
            <h2 className="text-sm font-serif font-semibold mb-3">Operational Rules</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div><label className="label-text">Return Window (Days)</label><input type="number" min="1" value={rules.returnWindowDays} onChange={(e) => setRules({ ...rules, returnWindowDays: Number(e.target.value) || 14 })} className="input-field" /></div>
              <div><label className="label-text">Default Book GST (%)</label><input type="number" min="0" value={rules.defaultBookTaxRate} onChange={(e) => setRules({ ...rules, defaultBookTaxRate: Number(e.target.value) || 0 })} className="input-field" /></div>
              <div><label className="label-text">Stationery GST (%)</label><input type="number" min="0" value={rules.defaultStationeryTaxRate} onChange={(e) => setRules({ ...rules, defaultStationeryTaxRate: Number(e.target.value) || 12 })} className="input-field" /></div>
              <div><label className="label-text">Reservation Expiry (Days)</label><input type="number" min="1" value={rules.reservationExpiryDays} onChange={(e) => setRules({ ...rules, reservationExpiryDays: Number(e.target.value) || 7 })} className="input-field" /></div>
              <div><label className="label-text">Seasonal Growth (%)</label><input type="number" value={rules.defaultSeasonalGrowthPercent} onChange={(e) => setRules({ ...rules, defaultSeasonalGrowthPercent: Number(e.target.value) || 0 })} className="input-field" /></div>
              <div><label className="label-text">Safety Buffer Qty</label><input type="number" min="0" value={rules.defaultSafetyBufferQty} onChange={(e) => setRules({ ...rules, defaultSafetyBufferQty: Number(e.target.value) || 0 })} className="input-field" /></div>
            </div>
          </div>
          <div className="pt-4 border-t border-ivory-200 dark:border-[#242D3E]">
            <h2 className="text-sm font-serif font-semibold mb-3">Document Numbering Prefixes</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div><label className="label-text">Books</label><input value={numbering.bookPrefix} onChange={(e) => setNumbering({ ...numbering, bookPrefix: e.target.value })} className="input-field font-mono" /></div>
              <div><label className="label-text">Stationery</label><input value={numbering.stationeryPrefix} onChange={(e) => setNumbering({ ...numbering, stationeryPrefix: e.target.value })} className="input-field font-mono" /></div>
              <div><label className="label-text">Booklists</label><input value={numbering.booklistPrefix} onChange={(e) => setNumbering({ ...numbering, booklistPrefix: e.target.value })} className="input-field font-mono" /></div>
              <div><label className="label-text">Purchase Orders</label><input value={numbering.poPrefix} onChange={(e) => setNumbering({ ...numbering, poPrefix: e.target.value })} className="input-field font-mono" /></div>
              <div><label className="label-text">Orders</label><input value={numbering.orderPrefix} onChange={(e) => setNumbering({ ...numbering, orderPrefix: e.target.value })} className="input-field font-mono" /></div>
              <div><label className="label-text">Invoices</label><input value={numbering.invoicePrefix} onChange={(e) => setNumbering({ ...numbering, invoicePrefix: e.target.value })} className="input-field font-mono" /></div>
              <div><label className="label-text">Returns</label><input value={numbering.returnPrefix} onChange={(e) => setNumbering({ ...numbering, returnPrefix: e.target.value })} className="input-field font-mono" /></div>
              <div><label className="label-text">Reservations</label><input value={numbering.reservationPrefix} onChange={(e) => setNumbering({ ...numbering, reservationPrefix: e.target.value })} className="input-field font-mono" /></div>
            </div>
          </div>
          <button type="submit" className="btn-primary text-xs"><Save className="h-3.5 w-3.5" /> Save Configuration</button>
        </form>
      )}

      {tab === 'roles' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              <strong>Simulated Frontend Controls:</strong> Switching roles changes available actions and buttons immediately for demonstration. This is not production security or authentication.
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ROLES.map((r) => {
              const active = activeRole === r.id;
              return (
                <div key={r.id} className={`card-surface p-4 space-y-2.5 ${active ? 'ring-2 ring-plum-500' : ''}`}>
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-serif font-bold">{r.label}</div>
                    {active && <span className="text-[10px] font-semibold text-plum-700 bg-plum-50 px-2 py-0.5 rounded-full flex items-center gap-1"><Check className="h-3 w-3" /> Active</span>}
                  </div>
                  <p className="text-xs text-ink-500">{r.description}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {r.permissions.slice(0, 8).map((p) => (
                      <span key={p} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-ivory-200 dark:bg-[#242E40] text-ink-600 dark:text-ivory-200">{p}</span>
                    ))}
                    {r.permissions.length > 8 && (
                      <span className="text-[10px] text-ink-400">+{r.permissions.length - 8} more</span>
                    )}
                  </div>
                  {!active && (
                    <button onClick={() => { setActiveRole(r.id); notify(`Switched role to ${r.label}`, 'info'); }} className="btn-secondary w-full text-xs py-1.5 mt-1">
                      Switch to {r.label}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-w-4xl">
          <div className="card-surface p-5 space-y-3">
            <h2 className="text-sm font-serif font-semibold">Validated JSON Backup &amp; Restore</h2>
            <p className="text-xs text-ink-500">
              Export your complete local workspace to JSON, or restore a previous backup. Invalid files are rejected cleanly without overwriting current data.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <button onClick={handleBackup} className="btn-primary text-xs"><Download className="h-3.5 w-3.5" /> Export JSON Backup</button>
              <label className="btn-secondary text-xs cursor-pointer">
                <Upload className="h-3.5 w-3.5" /> Restore JSON
                <input type="file" accept=".json" className="hidden" onChange={(e) => handleRestore(e.target.files?.[0])} />
              </label>
            </div>
          </div>

          <div className="card-surface p-5 space-y-3 border-rose-200 dark:border-rose-900/60">
            <h2 className="text-sm font-serif font-semibold text-rose-700 dark:text-rose-400">Reset Demonstration Data</h2>
            <p className="text-xs text-ink-500">
              Restores all catalogue items, school booklists, stock counts, orders, POs, and settings back to the initial Tamil Nadu bookstore seed dataset.
            </p>
            <button onClick={() => setResetConfirm(true)} className="btn-danger text-xs">
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </button>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="card-surface overflow-hidden max-w-4xl">
          <div className="divide-y divide-ivory-200 dark:divide-[#232C3C]">
            {activities.map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-start justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-ink-800 dark:text-ivory-100">
                    {a.action} {a.entityRef && <span className="font-mono text-plum-600">({a.entityRef})</span>}
                  </div>
                  <div className="text-ink-500 mt-0.5">{a.summary}</div>
                </div>
                <div className="text-right text-[10px] text-ink-400 whitespace-nowrap">
                  <div>{formatDateTime(a.timestamp)}</div>
                  <div className="capitalize">{a.actorRole.replace('_', ' ')}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal
        open={resetConfirm}
        onClose={() => setResetConfirm(false)}
        title="Confirm Demo Data Reset"
        subtitle="All locally edited records in this browser will be replaced with the original seed dataset."
        size="sm"
        footer={
          <>
            <button onClick={() => setResetConfirm(false)} className="btn-secondary">Cancel</button>
            <button
              onClick={() => {
                resetDemoData();
                setResetConfirm(false);
                notify('Demo data reset to initial seed', 'info');
              }}
              className="btn-danger"
            >
              Yes, Reset Everything
            </button>
          </>
        }
      >
        <p className="text-xs text-ink-600 dark:text-ivory-200">
          Consider exporting a JSON backup first if you want to keep your custom edits.
        </p>
      </Modal>
    </div>
  );
};
