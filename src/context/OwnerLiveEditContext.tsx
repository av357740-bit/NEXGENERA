import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertTriangle, Check, Edit3, Eye, ShieldCheck, Trash2, X } from 'lucide-react';
import { fetchOwnerJson } from '../lib/api';
import { useApp } from './AppContext';

export interface ConfirmDeleteRequest {
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void> | void;
}

export interface QuickEditField {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  multiline?: boolean;
  type?: 'text' | 'number';
}

export interface QuickEditModalRequest {
  title: string;
  subtitle?: string;
  submitLabel?: string;
  fields: QuickEditField[];
  initialValues: Record<string, string>;
  onSubmit: (values: Record<string, string>) => Promise<void> | void;
}

interface OwnerLiveEditContextValue {
  /** Owner session token stored STRICTLY in React memory (never localStorage). */
  ownerToken: string | null;
  setOwnerToken: (token: string | null) => void;
  isOwnerAuthenticated: boolean;
  liveEditMode: boolean;
  setLiveEditMode: (enabled: boolean) => void;
  toggleLiveEditMode: () => void;
  /** Increments whenever an inline edit/delete succeeds so pages re-fetch live data. */
  refreshNonce: number;
  triggerPortalRefresh: () => void;
  ownerRequest: <T>(path: string, init?: RequestInit) => Promise<T>;
  requestSafeDelete: (req: ConfirmDeleteRequest) => void;
  requestQuickEdit: (req: QuickEditModalRequest) => void;
}

const OwnerLiveEditContext = createContext<OwnerLiveEditContextValue | null>(null);

export const OwnerLiveEditProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname, navigate, showToast } = useApp();
  const [ownerToken, setOwnerTokenState] = useState<string | null>(null);
  const [liveEditMode, setLiveEditModeState] = useState<boolean>(false);
  const [refreshNonce, setRefreshNonce] = useState<number>(0);

  const [deleteDialog, setDeleteDialog] = useState<ConfirmDeleteRequest | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [editDialog, setEditDialog] = useState<QuickEditModalRequest | null>(null);
  const [editValues, setEditValues] = useState<Record<string, string>>({});
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const setOwnerToken = useCallback((token: string | null) => {
    setOwnerTokenState(token);
    if (!token) {
      setLiveEditModeState(false);
    }
  }, []);

  const setLiveEditMode = useCallback(
    (enabled: boolean) => {
      if (enabled && !ownerToken) {
        showToast('Owner PIN login required before activating Live Edit Mode.', 'error');
        return;
      }
      setLiveEditModeState(enabled);
    },
    [ownerToken, showToast]
  );

  const toggleLiveEditMode = useCallback(() => {
    setLiveEditMode(!liveEditMode);
  }, [liveEditMode, setLiveEditMode]);

  const triggerPortalRefresh = useCallback(() => {
    setRefreshNonce((n) => n + 1);
  }, []);

  const ownerRequest = useCallback(
    async <T,>(path: string, init?: RequestInit): Promise<T> => {
      if (!ownerToken) {
        throw new Error('Owner session expired. Please unlock /owner again.');
      }
      return fetchOwnerJson<T>(path, ownerToken, init);
    },
    [ownerToken]
  );

  const requestSafeDelete = useCallback((req: ConfirmDeleteRequest) => {
    setDeleteDialog(req);
  }, []);

  const requestQuickEdit = useCallback((req: QuickEditModalRequest) => {
    setEditValues({ ...req.initialValues });
    setEditError(null);
    setEditDialog(req);
  }, []);

  const handleConfirmDelete = async () => {
    if (!deleteDialog || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await deleteDialog.onConfirm();
      setDeleteDialog(null);
      triggerPortalRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleSubmitQuickEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDialog || editBusy) return;
    for (const f of editDialog.fields) {
      if (f.required && !(editValues[f.key] || '').trim()) {
        setEditError(`${f.label} is required.`);
        return;
      }
    }
    setEditBusy(true);
    setEditError(null);
    try {
      await editDialog.onSubmit(editValues);
      setEditDialog(null);
      triggerPortalRefresh();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setEditBusy(false);
    }
  };

  const isOwnerAuthenticated = Boolean(ownerToken);
  const showLiveBanner = isOwnerAuthenticated && liveEditMode && !pathname.startsWith('/owner');

  const value = useMemo<OwnerLiveEditContextValue>(
    () => ({
      ownerToken,
      setOwnerToken,
      isOwnerAuthenticated,
      liveEditMode: isOwnerAuthenticated && liveEditMode,
      setLiveEditMode,
      toggleLiveEditMode,
      refreshNonce,
      triggerPortalRefresh,
      ownerRequest,
      requestSafeDelete,
      requestQuickEdit,
    }),
    [
      ownerToken,
      setOwnerToken,
      isOwnerAuthenticated,
      liveEditMode,
      setLiveEditMode,
      toggleLiveEditMode,
      refreshNonce,
      triggerPortalRefresh,
      ownerRequest,
      requestSafeDelete,
      requestQuickEdit,
    ]
  );

  return (
    <OwnerLiveEditContext.Provider value={value}>
      {/* Owner-Only Slim Live Edit Mode Control Strip (completely absent for public visitors) */}
      {showLiveBanner && (
        <div
          data-testid="owner-live-edit-banner"
          className="sticky top-0 z-[70] border-b border-amber-400/50 bg-[#1B1206] text-amber-100 shadow-md"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs sm:px-6">
            <div className="flex items-center gap-2">
              <Edit3 className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="font-bold text-amber-200">Owner Live Edit Mode Active</span>
              <span className="hidden text-amber-200/80 md:inline">
                — Public visitors cannot see edit/delete buttons. Click Edit or Delete on any item directly.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/owner')}
                className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Developer Console
              </button>
              <button
                type="button"
                onClick={() => setLiveEditModeState(false)}
                className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                Exit Live Edit
              </button>
            </div>
          </div>
        </div>
      )}

      {children}

      {/* Custom Safe Delete Confirmation Modal (never uses window.confirm) */}
      {deleteDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="owner-safe-delete-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => !deleteBusy && setDeleteDialog(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="owner-safe-delete-title"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  {deleteDialog.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {deleteDialog.description}
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setDeleteDialog(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deleteBusy ? 'Deleting...' : deleteDialog.confirmLabel || 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Quick Edit / Add Folder Modal */}
      {editDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="owner-quick-edit-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
          onClick={() => !editBusy && setEditDialog(null)}
        >
          <form
            onSubmit={handleSubmitQuickEdit}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="owner-quick-edit-title" className="text-base font-bold text-slate-900 dark:text-white">
                  {editDialog.title}
                </h3>
                {editDialog.subtitle && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{editDialog.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditDialog(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 max-h-[60vh] space-y-3 overflow-y-auto pr-1">
              {editDialog.fields.map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {field.label} {field.required && <span className="text-rose-500">*</span>}
                  </label>
                  {field.multiline ? (
                    <textarea
                      rows={3}
                      value={editValues[field.key] ?? ''}
                      onChange={(e) => setEditValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#007DA8] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  ) : (
                    <input
                      type={field.type || 'text'}
                      value={editValues[field.key] ?? ''}
                      onChange={(e) => setEditValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#007DA8] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  )}
                </div>
              ))}
            </div>

            {editError && (
              <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                {editError}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditDialog(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={editBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#007DA8] px-4 py-2 text-xs font-bold text-white hover:bg-[#006589] disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                {editBusy ? 'Saving...' : editDialog.submitLabel || 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </OwnerLiveEditContext.Provider>
  );
};

export function useOwnerLiveEdit(): OwnerLiveEditContextValue {
  const ctx = useContext(OwnerLiveEditContext);
  if (!ctx) {
    throw new Error('useOwnerLiveEdit must be used inside OwnerLiveEditProvider');
  }
  return ctx;
}
