"use client";

import { useTranslations } from "next-intl";

import { setPreferences, usePreferences } from "@/lib/coloring/preferences";
import { playTap, setSound } from "@/lib/coloring/sound";

import { Icon, type IconName } from "./icons";
import { Sheet, SheetTitle } from "./sheet";

const Switch = ({ on, label, icon, children, onClick }: { on: boolean; label: string; icon: IconName; children: string; onClick: () => void }) => (
  <button type="button" aria-pressed={on} aria-label={label} onClick={() => { playTap(); onClick(); }} className="coloring-key coloring-switch"><Icon name={icon} size={46} /><span>{children}</span></button>
);

export function Settings({ open, onClose, onHide, onStartAgain }: { open: boolean; onClose: () => void; onHide: () => void; /** Missing while the page is empty. */ onStartAgain?: () => void }) {
  const t = useTranslations("coloring");
  const { sound, hideBrush, inside } = usePreferences();
  return (
    <Sheet open={open} onClose={onClose} className="coloring-settings">
      <div className="coloring-settings-head">
        <SheetTitle>{t("options.title")}</SheetTitle>
        {/* Turned on before it is heard, so that the tap answers. */}
        <button type="button" aria-pressed={sound} aria-label={t("options.sound")} onClick={() => { setPreferences({ sound: !sound }); setSound(!sound); playTap(); }} className="coloring-key coloring-square"><Icon name={sound ? "sound" : "mute"} size={38} /></button>
        <button type="button" aria-label={t("options.close")} onClick={onClose} className="coloring-key coloring-square"><Icon name="close" size={34} /></button>
      </div>
      <h3>{t("options.controls")}</h3>
      <div className="coloring-switches">
        <Switch on={false} label={t("options.hideLong")} icon="hide" onClick={onHide}>{t("options.hide")}</Switch>
        <Switch on={hideBrush} label={t("options.hideBrushLong")} icon="nobrush" onClick={() => setPreferences({ hideBrush: !hideBrush })}>{t("options.hideBrush")}</Switch>
      </div>
      <h3>{t("options.lines")}</h3>
      <div className="coloring-switches">
        <Switch on={inside} label={t("options.automaticLong")} icon="inside" onClick={() => setPreferences({ inside: true })}>{t("options.automatic")}</Switch>
        <Switch on={!inside} label={t("options.freehandLong")} icon="freehand" onClick={() => setPreferences({ inside: false })}>{t("options.freehand")}</Switch>
      </div>
      <button type="button" disabled={!onStartAgain} onClick={onStartAgain} className="coloring-key coloring-again"><Icon name="again" size={38} /><span>{t("options.startAgain")}</span></button>
    </Sheet>
  );
}
