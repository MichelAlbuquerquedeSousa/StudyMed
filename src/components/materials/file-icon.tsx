import { File, FileImage, FileSpreadsheet, FileText, FileVideo, Folder, Presentation } from "lucide-react";
import { FOLDER_MIME } from "@/lib/materials";

export function FileIcon({ mime, className = "size-5" }: { mime?: string; className?: string }) {
  const Icon =
    mime === FOLDER_MIME
      ? Folder
      : mime?.includes("presentation")
        ? Presentation
        : mime?.includes("spreadsheet")
          ? FileSpreadsheet
          : mime?.startsWith("image/")
            ? FileImage
            : mime?.startsWith("video/")
              ? FileVideo
              : mime === "application/pdf" || mime?.includes("document")
                ? FileText
                : File;
  return <Icon className={className} strokeWidth={1.8} aria-hidden />;
}
