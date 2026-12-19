import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

export default async function ReelsRedirect() {
  redirect(await localHref("/"));
}
