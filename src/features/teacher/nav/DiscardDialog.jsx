import { Button, Dialog } from "@cloudstrytech/ui-components";

/** Asked before leaving a form with changes that aren't saved. */
export function DiscardDialog({ onStay, onDiscard }) {
  return (
    <div className="over-topbar">
      <Dialog
        open
        size="sm"
        onClose={onStay}
        headline="Discard changes?"
        actions={
          <>
            <Button type="button" variant="text" onClick={onStay}>
              Keep editing
            </Button>
            <Button type="button" variant="filled" onClick={onDiscard}>
              Discard
            </Button>
          </>
        }
      >
        <p>What you changed here isn&apos;t saved yet. If you leave now, it will be lost.</p>
      </Dialog>
    </div>
  );
}
