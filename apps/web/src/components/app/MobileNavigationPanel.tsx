import { useRef, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

/** A bounded window: only the body scrolls, so the title, close and Done controls remain reachable. */
export function MobileNavigationPanel({ title, description, children, hi, testId, suppressRestore = false }: {
  title: string; description: string; children: ReactNode; hi: boolean; testId: string; suppressRestore?: boolean;
}) {
  const close = useRef<HTMLButtonElement>(null);
  return <Dialog.Portal>
    <Dialog.Overlay className="mobile-panel-backdrop" />
    <Dialog.Content className="mobile-navigation-panel" aria-modal="true" data-testid={testId}
      onOpenAutoFocus={event => { event.preventDefault(); close.current?.focus({ preventScroll: true }); }}
      onCloseAutoFocus={event => { if (suppressRestore) event.preventDefault(); }}>
      <header className="mobile-panel-header">
        <div><Dialog.Title>{title}</Dialog.Title><Dialog.Description>{description}</Dialog.Description></div>
        <Dialog.Close ref={close} aria-label={hi ? "बंद करें" : "Close"}><X aria-hidden="true" /></Dialog.Close>
      </header>
      <div className="mobile-panel-body" data-testid="mobile-panel-scroll">{children}</div>
      <footer className="mobile-panel-footer"><Dialog.Close>{hi ? "वापस जाएँ" : "Done"}</Dialog.Close></footer>
    </Dialog.Content>
  </Dialog.Portal>;
}
