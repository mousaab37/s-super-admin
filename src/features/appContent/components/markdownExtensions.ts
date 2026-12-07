import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { Markdown } from "@tiptap/markdown";

/** Only https:// links are allowed. */
export const isSafeUrl = (url: string) => /^https:\/\/[^\s]+$/i.test(url.trim());

/** Single allowlist shared by the editor and the preview (bold, italic, h1-3, lists, https links). */
export function markdownExtensions() {
  return [
    StarterKit.configure({
      code: false,
      codeBlock: false,
      blockquote: false,
      horizontalRule: false,
      strike: false,
      underline: false,
      link: false,
      heading: { levels: [1, 2, 3] },
    }),
    Link.configure({
      openOnClick: false,
      autolink: false,
      linkOnPaste: false,
      protocols: ["https"],
      isAllowedUri: (url) => isSafeUrl(url),
      HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
    }),
    Markdown,
  ];
}
