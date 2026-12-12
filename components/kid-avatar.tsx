import Image from "next/image";

import { avatarSrc } from "@/lib/avatars/config";

/** A kid's avatar picture in a circle. `avatar` is the id saved with the kid ("fox", "panda", ...). */
export function KidAvatar({ avatar, size = 48, className = "" }: { avatar: string; size?: number; className?: string }) {
  return <Image src={avatarSrc(avatar)} alt="" width={size} height={size} className={`shrink-0 rounded-full bg-[#f2f2f2] object-cover ${className}`} style={{ width: size, height: size }} />;
}
