"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Icon } from "./icons";
import { Sheet, SheetClose, SheetDescription, SheetTitle } from "./sheet";

type Sum = { a: number; b: number };
const newSum = (): Sum => ({ a: 6 + Math.floor(Math.random() * 4), b: 3 + Math.floor(Math.random() * 7) });

/**
 * A times table before anything that leaves the coloring page (sharing), so a small child does not send things by
 * accident. `onPass` runs inside the last tap: the system's share sheet only opens straight from one.
 */
export function GrownUpCheck({ open, onClose, onPass }: { open: boolean; onClose: () => void; onPass: () => void }) {
  const t = useTranslations("coloring");
  const [sum, setSum] = useState(newSum);
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(false);
  const answer = String(sum.a * sum.b);

  const close = () => { setTyped(""); setWrong(false); setSum(newSum()); onClose(); };
  const press = (digit: number) => {
    const next = `${typed}${digit}`;
    if (next.length < answer.length) { setTyped(next); return; }
    if (next === answer) { close(); onPass(); return; }
    setTyped("");
    setWrong(true);
    setSum(newSum());
  };

  return (
    <Sheet open={open} onClose={close} className="coloring-gate">
      <SheetTitle>{t("gate.title")}</SheetTitle>
      <SheetDescription aria-live="polite">{t(wrong ? "gate.wrong" : "gate.body")}</SheetDescription>
      <div className="coloring-sum">{sum.a} × {sum.b} = <output aria-label={t("gate.answer")}>{typed || "?"}</output></div>
      <div className="coloring-pad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((digit) => <button key={digit} type="button" onClick={() => press(digit)} className={`coloring-key ${digit === 0 ? "coloring-zero" : ""}`}>{digit}</button>)}
        <button type="button" aria-label={t("gate.erase")} onClick={() => setTyped(typed.slice(0, -1))} className="coloring-key"><Icon name="erase" size={36} /></button>
      </div>
      <SheetClose label={t("close")} />
    </Sheet>
  );
}
