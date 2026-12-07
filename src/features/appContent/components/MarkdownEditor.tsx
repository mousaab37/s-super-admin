import { useEffect, useRef } from "react";
import type { Editor } from "@tiptap/react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { Bold, Heading1, Heading2, Heading3, Italic, Link as LinkIcon, List, ListOrdered, Redo2, Undo2 } from "lucide-react";
import { isSafeUrl, markdownExtensions } from "./markdownExtensions";
import { cn } from "../../../lib/utils";

interface Props {
  value: string;
  onChange: (markdown: string) => void;
  editable: boolean;
}

export default function MarkdownEditor({ value, onChange, editable }: Props) {
  const editorRef = useRef<Editor | null>(null);
  const editor = useEditor({
    extensions: markdownExtensions(),
    content: value,
    contentType: "markdown",
    editable,
    editorProps: {
      attributes: {
        dir: "rtl",
        class: "md-editor-content min-h-[320px] px-3 py-2 outline-none text-sm leading-relaxed text-foreground",
      },
      // Plain text only: pasted HTML formatting is dropped, and the text is parsed as Markdown.
      handlePaste: (_view, event) => {
        const text = event.clipboardData?.getData("text/plain") ?? "";
        event.preventDefault();
        if (text) editorRef.current?.commands.insertContent(text, { contentType: "markdown" });
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => onChange(ed.getMarkdown()),
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  const setLink = () => {
    if (!editor) return;
    const prev = (editor.getAttributes("link").href as string | undefined) ?? "https://";
    const url = window.prompt("الرابط (https:// فقط). اتركه فارغاً لإزالة الرابط", prev);
    if (url === null) return;
    if (url.trim() === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    if (!isSafeUrl(url)) {
      window.alert("الرابط يجب أن يبدأ بـ https://");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  // Re-render the toolbar on every transaction so active/disabled states stay fresh.
  useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      sel: ed?.state.selection.from,
      end: ed?.state.selection.to,
      doc: ed?.state.doc,
    }),
  });

  if (!editor) return null;

  const btn = (active: boolean, label: string, onClick: () => void, icon: React.ReactNode, disabled = false) => (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={!editable || disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted disabled:opacity-40",
        active && "bg-primary/10 text-primary"
      )}
    >
      {icon}
    </button>
  );

  const run = () => editor.chain().focus();
  return (
    <div className="rounded-md border border-input bg-background" dir="rtl">
      {editable && (
        <div className="flex flex-wrap items-center gap-0.5 border-b border-border p-1">
          {btn(editor.isActive("bold"), "غامق (Ctrl+B)", () => run().toggleBold().run(), <Bold className="w-4 h-4" />)}
          {btn(editor.isActive("italic"), "مائل (Ctrl+I)", () => run().toggleItalic().run(), <Italic className="w-4 h-4" />)}
          <span className="w-px h-5 bg-border mx-1" />
          {btn(editor.isActive("heading", { level: 1 }), "عنوان 1", () => run().toggleHeading({ level: 1 }).run(), <Heading1 className="w-4 h-4" />)}
          {btn(editor.isActive("heading", { level: 2 }), "عنوان 2", () => run().toggleHeading({ level: 2 }).run(), <Heading2 className="w-4 h-4" />)}
          {btn(editor.isActive("heading", { level: 3 }), "عنوان 3", () => run().toggleHeading({ level: 3 }).run(), <Heading3 className="w-4 h-4" />)}
          <span className="w-px h-5 bg-border mx-1" />
          {btn(editor.isActive("bulletList"), "قائمة نقطية", () => run().toggleBulletList().run(), <List className="w-4 h-4" />)}
          {btn(editor.isActive("orderedList"), "قائمة مرقّمة", () => run().toggleOrderedList().run(), <ListOrdered className="w-4 h-4" />)}
          {btn(editor.isActive("link"), "رابط", setLink, <LinkIcon className="w-4 h-4" />)}
          <span className="w-px h-5 bg-border mx-1" />
          {btn(false, "تراجع", () => run().undo().run(), <Undo2 className="w-4 h-4" />, !editor.can().undo())}
          {btn(false, "إعادة", () => run().redo().run(), <Redo2 className="w-4 h-4" />, !editor.can().redo())}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
