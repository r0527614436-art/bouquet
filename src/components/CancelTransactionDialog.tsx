import React, { useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { isAccessibilityWidgetEvent } from '@/lib/accessibilityWidget';

interface CancelTransactionDialogProps {
  /** Classes of the footer link that opens the dialog. */
  triggerClassName?: string;
}

// Radix Dialog primitives (not the shared DialogContent) so the original look stays:
// dark backdrop without blur, no open/close animation and no extra X button.
const CancelTransactionDialog: React.FC<CancelTransactionDialogProps> = ({ triggerClassName }) => {
  const [open, setOpen] = useState(false);

  // Using the accessibility widget must not dismiss the dialog underneath it.
  const keepOpenForWidget = (event: { detail: { originalEvent: Event } } & Event) => {
    if (isAccessibilityWidgetEvent(event.detail.originalEvent)) event.preventDefault();
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button type="button" className={triggerClassName}>
          ביטול עסקה
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-[9999]"
          style={{ background: 'rgba(0,0,0,0.5)' }}
        />
        <DialogPrimitive.Content
          onPointerDownOutside={keepOpenForWidget}
          onFocusOutside={keepOpenForWidget}
          onInteractOutside={keepOpenForWidget}
          className="fixed left-1/2 top-1/2 z-[9999] w-max -translate-x-1/2 -translate-y-1/2 outline-none"
          style={{
            background: '#F8FBF4',
            padding: 32,
            borderRadius: 16,
            maxWidth: 'min(400px, 100vw)',
            textAlign: 'center',
            direction: 'rtl',
          }}
        >
          <DialogPrimitive.Title asChild>
            <h3 style={{ fontSize: 24, fontWeight: 'bold', color: '#314020', marginBottom: 16 }}>ביטול עסקה</h3>
          </DialogPrimitive.Title>
          <DialogPrimitive.Description asChild>
            <p style={{ color: '#314020', marginBottom: 24 }}>לביטול עסקה ניתן לפנות אלינו:</p>
          </DialogPrimitive.Description>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <a
              href="tel:0527614436"
              style={{ background: '#314020', color: 'white', padding: '12px 24px', borderRadius: 999, textDecoration: 'none' }}
            >
              📞 טלפון: 052-7614436
            </a>
            <a
              href="https://wa.me/972527614436"
              target="_blank"
              rel="noopener noreferrer"
              style={{ background: '#25D366', color: 'white', padding: '12px 24px', borderRadius: 999, textDecoration: 'none' }}
            >
              💬 וואצאפ
            </a>
          </div>
          <DialogPrimitive.Close asChild>
            <button
              type="button"
              aria-label="סגור חלון ביטול עסקה"
              style={{ marginTop: 16, color: '#314020', background: 'transparent', border: 'none', cursor: 'pointer' }}
            >
              סגור
            </button>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};

export default CancelTransactionDialog;
