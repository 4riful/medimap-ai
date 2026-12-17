/* eslint-disable react/prop-types -- prop-types is not a declared dependency of this site */
// Botpress web chat. Only rendered when config.botpressClientId is set (see Home.jsx);
// the floating button and the hero's "Chat with our assistant" button share the same `open` state.
import { getClient, Webchat, WebchatProvider } from '@botpress/webchat';
import { MessageCircle, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import tailwindConfig from '../../../tailwind.config.js';
import config from '../../config';
import { focusRing } from './ui';

// Same colours as the Tailwind `medical-*` tokens, so the chat matches the site
const colors = tailwindConfig.theme.extend.colors.medical;

const webchatConfig = {
  color: colors.blue,
  botMessageBubble: { backgroundColor: colors.blue },
  userMessageBubble: { backgroundColor: colors.navy },
  botName: config.appName,
  botConvoTitle: `${config.appName} Assistant`,
  styleSheet: {
    '--bpw-primary-color': colors.blue,
    '--bpw-font-family': 'Outfit, sans-serif',
    '--bpw-message-border-radius': '12px',
    '--bpw-bot-message-text-color': colors.text,
    '--bpw-user-message-text-color': colors.text,
  },
};

export default function ChatWidget({ open, onOpenChange }) {
  const client = useMemo(() => getClient({ clientId: config.botpressClientId }), []);

  // Escape closes the chat
  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => e.key === 'Escape' && onOpenChange(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onOpenChange]);

  return (
    <WebchatProvider client={client} configuration={webchatConfig} closeWindow={() => onOpenChange(false)}>
      {/* Real <button> instead of the library's <div> Fab, so it is keyboard and screen-reader friendly */}
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        aria-label={open ? 'Close chat' : `Chat with the ${config.appName} assistant`}
        aria-expanded={open}
        aria-controls="assistant-chat"
        className={`fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-medical-blue-hover text-white shadow-lg shadow-black/30 transition-colors hover:bg-medical-blue ${focusRing}`}
      >
        {open ? <X className="h-6 w-6" aria-hidden="true" /> : <MessageCircle className="h-6 w-6" aria-hidden="true" />}
      </button>

      {open && (
        <div
          id="assistant-chat"
          role="dialog"
          aria-label={`${config.appName} assistant`}
          className="fixed inset-x-4 bottom-24 z-50 h-[70vh] max-h-[520px] overflow-hidden rounded-2xl border border-medical-line shadow-2xl sm:inset-x-auto sm:right-6 sm:w-96"
        >
          <Webchat />
        </div>
      )}
    </WebchatProvider>
  );
}
