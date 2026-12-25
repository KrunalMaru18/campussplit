import React, { useState } from 'react';
import { X, KeyRound, AlertCircle } from 'lucide-react';
import { groupsApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function JoinGroupModal({ isOpen, onClose, onSuccess }) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!code.trim()) {
      setError('Please enter an invite code.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await groupsApi.joinByCode(code.trim());
      toast.success(res.message || 'Successfully joined group!');
      setCode('');
      onSuccess(res.group);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to join group. Please check the code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-sm max-h-[90dvh] flex flex-col bg-white dark:bg-[#242424] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E5DEC9] dark:border-[#39352D] overflow-hidden transition-all">
        <div className="gradient-brand px-4 py-4 sm:p-5 text-[#141414] flex items-center justify-between shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="text-base sm:text-lg font-black flex items-center gap-2">
              <KeyRound className="w-5 h-5 stroke-[2.5] shrink-0" />
              <span>Join with Invite Code</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-[#E6CB91] mt-0.5 font-medium">
              Enter the invite code shared by your friend
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 flex items-center justify-center hover:bg-white/20 rounded-full transition-colors shrink-0"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 overflow-y-auto flex-1 overscroll-contain">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-black text-[#1B1B1B] dark:text-[#FAF7F0] uppercase tracking-wider mb-1.5">
              Invite Code
            </label>
            <input
              type="text"
              placeholder="e.g. CAMPUS-HD6S"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
              className="w-full px-3.5 py-3 bg-white dark:bg-[#141414] border border-[#E6CB91] dark:border-[#39352D] rounded-xl text-base font-mono font-black tracking-widest text-[#1B1B1B] dark:text-[#FAF7F0] placeholder-[#A9A49A] focus:outline-none focus:ring-2 focus:ring-[#C6A15B] text-center uppercase"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#E5DEC9] dark:border-[#39352D]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#E6CB91] dark:border-[rgba(198,161,91,0.35)] text-[#A9A49A] dark:text-[#A9A49A] font-bold text-xs hover:bg-[#EFEAE0] dark:hover:bg-[#2B2B2B] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-xl gradient-brand text-[#141414] font-black text-xs shadow-md shadow-[#C6A15B]/30 hover:brightness-105 active:scale-95 disabled:opacity-50 transition-all flex items-center gap-1.5"
            >
              {loading ? <span>Joining...</span> : <span>Join Group</span>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
