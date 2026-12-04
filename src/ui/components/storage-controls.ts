// Export, import and delete-all (Requirement 9.4 to 9.10).
import { t } from "../../i18n/index.ts";
import { emptyState } from "../../services/app-state.ts";
import type { StateProblem } from "../../services/app-state.ts";
import { EXPORT_FILE_NAME, exportState, importState } from "../../services/export-import.ts";
import { clearAll } from "../../services/persistence.ts";
import type { StorageLike } from "../../services/persistence.ts";
import type { ScreenContext } from "../context.ts";
import { h } from "../dom.ts";
import { focusError } from "../focus.ts";
import { announce } from "../live-region.ts";
import { toast } from "./hud-toast.ts";

export function problemText(problem: StateProblem): string {
  return t(`storage.problem.${problem.code}`, { path: problem.path });
}

export function storageControls(ctx: ScreenContext, storage: StorageLike, onReset: () => void, reveal: () => void = () => undefined): { element: HTMLElement; showStatus(): void } {
  const { store } = ctx;
  const message = h("p", { id: "storage-message", class: "gate", role: "status" });
  let confirming = false;

  const say = (text: string, isError: boolean): void => {
    message.textContent = text;
    message.classList.toggle("field-error", isError);
    announce(text);
    toast(text);
    if (isError) {
      // The message lives in the settings panel: open it so the focus lands on something visible.
      reveal();
      focusError(message);
    }
  };

  const exportButton = h("button", {
    type: "button",
    id: "export-plan",
    text: t("storage.export"),
    onclick: () => {
      const blob = new Blob([exportState(store.getState())], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = h("a", { href: url, download: EXPORT_FILE_NAME, hidden: true });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });

  const fileInput = h("input", { type: "file", id: "import-plan", class: "visually-hidden file-input", accept: "application/json,.json" });
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (file === undefined) return;
    const result = importState(await file.text(), file.size);
    if (!result.ok) return say(t("storage.importFailed", { problem: problemText(result.problem) }), true);
    ctx.session.run = null;
    store.setState(result.state);
    ctx.refresh();
    say(t("storage.imported"), false);
  });

  const deleteButton = h("button", { type: "button", id: "delete-all", text: t("storage.deleteAll") });
  deleteButton.addEventListener("click", () => {
    if (!confirming) {
      confirming = true;
      deleteButton.textContent = t("storage.deleteConfirm");
      return;
    }
    confirming = false;
    deleteButton.textContent = t("storage.deleteAll");
    ctx.session.run = null;
    store.setState(emptyState());
    store.flush();
    clearAll(storage);
    onReset();
    say(t("storage.deleted"), false);
  });

  const element = h(
    "section",
    { class: "footer no-print", "aria-labelledby": "storage-title" },
    h("h2", { id: "storage-title", text: t("storage.heading") }),
    h("p", { text: t("storage.intro") }),
    h(
      "div",
      { class: "actions" },
      exportButton,
      fileInput,
      h("label", { for: "import-plan", class: "button", text: t("storage.import") }),
      deleteButton,
    ),
    message,
  );

  return {
    element,
    showStatus() {
      const status = store.getStatus();
      if (status.restoreProblem !== null) say(t("storage.unreadable"), true);
      else if (status.saveFailed) say(t("storage.saveFailed"), true);
    },
  };
}