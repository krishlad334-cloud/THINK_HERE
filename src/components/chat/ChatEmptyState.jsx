import React from 'react';
import { MessageSquare } from 'lucide-react';

/**
 * Empty state shown in ChatWorkspace when the user has no active conversations yet.
 */
export default function ChatEmptyState({ activeUser, onAction }) {
  const isConsultant = activeUser?.role === 'consultant';

  return (
    <div className="w-full h-full flex items-center justify-center bg-white p-6 sm:p-12">
      <div className="text-center max-w-md space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-[#ecfeff] text-[#020617] flex items-center justify-center mx-auto shadow-xs">
          <MessageSquare className="w-8 h-8 text-[#0891b2]" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            {isConsultant ? 'No Active Consultations Yet' : 'No Consultation Conversations'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
            {isConsultant
              ? `You are signed in as ${activeUser?.name || 'Consultant'}. Head to Available OverThinks to accept client submissions and start consultation rooms.`
              : 'Submit an OverThink to start. Once a verified consultant accepts your OverThink, your private 1-on-1 consultation chat will appear here.'}
          </p>
        </div>

        <div className="pt-2">
          <button
            type="button"
            onClick={onAction}
            className="px-5 py-2.5 rounded-xl bg-[#020617] hover:bg-[#091528] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            {isConsultant ? 'Browse Available OverThinks' : 'Go to Client Workspace'}
          </button>
        </div>
      </div>
    </div>
  );
}
