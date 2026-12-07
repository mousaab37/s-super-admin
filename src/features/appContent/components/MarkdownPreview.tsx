import { EditorContent, useEditor } from "@tiptap/react";
import { markdownExtensions } from "./markdownExtensions";
import { useEffect } from "react";

/** Read-only render of the stored Markdown (headings, bold, italic, lists, https links). */
export default function MarkdownPreview({ value }: { value: string }) {
  const editor = useEditor({
    extensions: markdownExtensions(),
    content: value,
    contentType: "markdown",
    editable: false,
    editorProps: {
      attributes: { dir: "rtl", class: "md-editor-content text-sm leading-relaxed text-foreground" },
    },
  });

  useEffect(() => {
    if (editor) editor.commands.setContent(value, { contentType: "markdown" });
  }, [editor, value]);

  if (!editor) return null;
  return <EditorContent editor={editor} />;
}
