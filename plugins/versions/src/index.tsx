// A page's history: who worked on it (people and agents, at its top right), and the versions the
// workspace keeps, what one said, and putting it back. Everything goes through the contract's
// activity.list, doc.listVersions, doc.getVersion and doc.restoreVersion; which backend keeps
// the versions (snapshots, git, the hosted server) is not this plugin's business.
import { definePlugin, docIdOf } from "@lydie/plugin-api";
import type { TabInfo } from "@lydie/plugin-api";
import {
  EmptyState,
  HistoryAnticlockwiseRegular,
  NoDocumentIllustration,
} from "@lydie/plugin-api/ui";

import { CreatedLine, EditedButton } from "./Edited.tsx";
import { VersionList } from "./VersionList.tsx";
import { WhoWorkedButton } from "./WhoWorked.tsx";

function VersionsPanel({ activeTab }: { activeTab: TabInfo | null }) {
  const id = docIdOf(activeTab?.path);
  if (!id) {
    return (
      <EmptyState
        title="No document open"
        illustration={<NoDocumentIllustration size="sm" />}
        description="Earlier versions of the open document show here."
      />
    );
  }
  return (
    <>
      <VersionList id={id} />
      <CreatedLine docId={id} />
    </>
  );
}

export const versionsPlugin = definePlugin({
  id: "versions",
  name: "History",
  description: "Who worked on a page, people and agents, and its earlier versions.",
  // account: a synced window reads who worked on a page from the hosted API.
  permissions: ["account"],
  activate(ctx) {
    // "Edited 5 Nov" at the left of the page's top-right controls, opening its history.
    ctx.documents.register({
      id: "versions.edited",
      slot: "actions",
      order: 0,
      component: EditedButton,
    });
    ctx.documents.register({
      id: "versions.who",
      slot: "actions",
      order: 1,
      component: WhoWorkedButton,
    });
    // Every kind of workspace answers the version operations; a backend that cannot says why in
    // the panel.
    ctx.panels.register({ id: "versions", title: "History", order: 30, component: VersionsPanel });
    ctx.commands.register({
      id: "versions.show",
      title: "Show version history",
      icon: <HistoryAnticlockwiseRegular />,
      group: "View",
      run: ({ app }) => app.panels.show("versions"),
    });
  },
});

export default versionsPlugin;
