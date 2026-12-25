import React from 'react';
import { Modal } from '../../components/ui';
import { Copy, Check } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  onOpenConnect: () => void;
}

const DOCKER_START_CMD =
  'docker run -d --name pg-local -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=mydb -p 5432:5432 postgres:16';

const DOCKER_CHECK_CMD = 'docker ps';

const DOCKER_ENV_CMD =
  "docker inspect postgres-db --format '{{range .Config.Env}}{{println .}}{{end}}' | grep POSTGRES_";

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose, onOpenConnect }) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Setup Guide"
      subtitle="Connect your PostgreSQL database and start working in a few minutes."
      widthClass="max-w-[620px]"
      footer={
        <div className="flex w-full items-center justify-between">
          <span className="text-[11.5px] text-[#6d727c]">
            Tip: Press <kbd className="font-mono text-[#a3a8b3]">⌘K</kbd> anytime to search.
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="h-8 rounded-[7px] px-3 text-[12px] text-[#9ea3ad] hover:bg-white/[0.06] hover:text-white cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenConnect();
              }}
              className="h-8 rounded-[7px] bg-[#f1f2f4] px-3.5 text-[12px] font-medium text-[#08090a] hover:bg-white cursor-pointer"
            >
              Connect database
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-6 text-[13px] leading-relaxed text-[#b9bec7]">
        {/* Step 1 */}
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-[#f1f2f4]">
            1. Make sure PostgreSQL is running
          </h3>
          <p className="text-[#8a8f98]">
            If you use Docker, check that your container is up and publishes port 5432 (or another host port).
          </p>
          <CommandLine code={DOCKER_CHECK_CMD} />
          <p className="text-[12px] text-[#757a84]">
            Need a fresh local database? Run this once:
          </p>
          <CommandLine code={DOCKER_START_CMD} />
        </section>

        {/* Step 2 */}
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-[#f1f2f4]">
            2. Find your database username, password, and name
          </h3>
          <p className="text-[#8a8f98]">
            Replace <span className="font-mono text-[#d4d7dd]">postgres-db</span> with your container name:
          </p>
          <CommandLine code={DOCKER_ENV_CMD} />
        </section>

        {/* Step 3 */}
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-[#f1f2f4]">
            3. Add your connection
          </h3>
          <p className="text-[#8a8f98]">
            Click <span className="text-[#f1f2f4] font-medium">Connect database</span>, enter these values, click <span className="text-[#f1f2f4] font-medium">Test Connection</span>, then <span className="text-[#f1f2f4] font-medium">Save & Connect</span>.
          </p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-[8px] border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-[12px]">
            <div><span className="text-[#6d727c]">Host:</span> <span className="font-mono text-[#e6e7ea]">localhost</span></div>
            <div><span className="text-[#6d727c]">Port:</span> <span className="font-mono text-[#e6e7ea]">5432</span></div>
            <div><span className="text-[#6d727c]">Database:</span> <span className="font-mono text-[#e6e7ea]">your POSTGRES_DB</span></div>
            <div><span className="text-[#6d727c]">Username:</span> <span className="font-mono text-[#e6e7ea]">your POSTGRES_USER</span></div>
            <div><span className="text-[#6d727c]">Password:</span> <span className="font-mono text-[#e6e7ea]">your POSTGRES_PASSWORD</span></div>
            <div><span className="text-[#6d727c]">SSL Mode:</span> <span className="font-mono text-[#e6e7ea]">disable</span></div>
          </div>
          <p className="text-[11.5px] text-[#6d727c]">
            Your password is encrypted locally using your OS keychain and is never logged.
          </p>
        </section>

        {/* Step 4 */}
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-[#f1f2f4]">
            4. Everyday basics
          </h3>
          <ul className="space-y-1.5 text-[12.5px] text-[#8a8f98] list-disc pl-4">
            <li><span className="text-[#e6e7ea]">Query:</span> Write SQL and press <span className="font-mono text-[#d4d7dd]">⌘/Ctrl + Enter</span> to run. Click <span className="text-[#e6e7ea]">Explain</span> to see how fast it runs and spot slow scans.</li>
            <li><span className="text-[#e6e7ea]">Tables:</span> Click any table in the left sidebar to browse, filter, sort, add, edit, or delete rows.</li>
            <li><span className="text-[#e6e7ea]">Schema:</span> Open the ER Diagram to see your tables and foreign-key links visually.</li>
            <li><span className="text-[#e6e7ea]">History:</span> Re-run past queries anytime with one click.</li>
            <li><span className="text-[#e6e7ea]">Refresh:</span> Tables refresh automatically after creating or changing them, or click the refresh icon next to Tables.</li>
          </ul>
        </section>

        {/* Shortcuts */}
        <section className="space-y-2">
          <h3 className="text-[13px] font-semibold text-[#f1f2f4]">
            Keyboard shortcuts
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[12px]">
            <Shortcut keys="⌘ + Enter" label="Run SQL" />
            <Shortcut keys="⌘ + K" label="Quick search" />
            <Shortcut keys="⌘ + T" label="New query" />
            <Shortcut keys="⌘ + W" label="Close tab" />
            <Shortcut keys="⌘ + B" label="Toggle sidebar" />
            <Shortcut keys="⌘ + I" label="Table details" />
          </div>
        </section>

        {/* Troubleshooting */}
        <section className="space-y-1.5 border-t border-white/[0.06] pt-4 text-[12px] text-[#8a8f98]">
          <div className="font-semibold text-[#d4d7dd]">Having trouble connecting?</div>
          <p>• <span className="text-[#c7cbd3]">Connection refused:</span> Check that your Docker container is running and exposes port 5432.</p>
          <p>• <span className="text-[#c7cbd3]">Authentication failed:</span> Double-check your username and password from Step 2.</p>
          <p>• <span className="text-[#c7cbd3]">Browser vs desktop:</span> Run the desktop app (not the browser tab) to connect directly to PostgreSQL.</p>
        </section>
      </div>
    </Modal>
  );
};

const CommandLine: React.FC<{ code: string }> = ({ code }) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    void navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex items-start justify-between gap-2 rounded-[7px] border border-white/[0.08] bg-[#0a0b0d] px-3 py-2">
      <code className="font-mono text-[11.5px] text-[#d4d7dd] overflow-x-auto whitespace-nowrap py-0.5">{code}</code>
      <button
        onClick={handleCopy}
        className="shrink-0 rounded p-1 text-[#6d727c] hover:bg-white/[0.07] hover:text-white cursor-pointer"
        title="Copy command"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-[#4ade80]" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
};

const Shortcut: React.FC<{ keys: string; label: string }> = ({ keys, label }) => (
  <div className="flex items-center justify-between gap-2 rounded-[6px] border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5">
    <span className="text-[#8a8f98]">{label}</span>
    <kbd className="font-mono text-[10.5px] text-[#d4d7dd] shrink-0">{keys}</kbd>
  </div>
);
