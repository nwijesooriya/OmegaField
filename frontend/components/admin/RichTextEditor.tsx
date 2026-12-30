"use client";

import { useEffect, useRef } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { Table } from "@tiptap/extension-table";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { TableRow } from "@tiptap/extension-table-row";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading2,
  Heading3,
  Heading4,
  Italic,
  Link as LinkIcon,
  List,
  ListIndentDecrease,
  ListIndentIncrease,
  ListOrdered,
  Minus,
  Pilcrow,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table2,
  Underline,
  Undo2,
  Unlink,
  type LucideIcon,
} from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  editable?: boolean;
}

export function RichTextEditor({ value, onChange, editable = true }: RichTextEditorProps) {
  const onChangeRef = useRef(onChange);
  const lastValueRef = useRef(value);
  onChangeRef.current = onChange;

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      StarterKit.configure({
        code: false,
        codeBlock: false,
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, HTMLAttributes: { rel: "noopener noreferrer" } },
      }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value || "<p></p>",
    onUpdate: ({ editor: currentEditor }) => {
      const html = currentEditor.getHTML();
      lastValueRef.current = html;
      onChangeRef.current(html);
    },
  });

  useEffect(() => {
    if (editor && value !== lastValueRef.current) {
      lastValueRef.current = value;
      editor.commands.setContent(value || "<p></p>", { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editable, editor]);

  if (!editor) return <div className="min-h-48 animate-pulse rounded-md bg-slate-100" />;

  const button = (label: string, Icon: LucideIcon, action: () => void, active = false, disabled = false) => (
    <button
      key={label}
      type="button"
      title={label}
      aria-label={label}
      disabled={!editable || disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
      className={`rounded border px-2 py-1 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${active ? "border-red-300 bg-red-50 text-red-700" : "border-slate-300 text-slate-700 hover:bg-slate-100"}`}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );

  const addLink = () => {
    const current = editor.getAttributes("link").href as string | undefined;
    const href = window.prompt("Enter an http, https or mailto link", current ?? "https://");
    if (href === null) return;
    try {
      const url = new URL(href);
      if (!["http:", "https:", "mailto:"].includes(url.protocol)) return;
      editor.chain().focus().extendMarkRange("link").setLink({ href: url.href }).run();
    } catch {
      return;
    }
  };

  const tools = [
    button("Bold", Bold, () => editor.chain().focus().toggleBold().run(), editor.isActive("bold")),
    button("Italic", Italic, () => editor.chain().focus().toggleItalic().run(), editor.isActive("italic")),
    button("Underline", Underline, () => editor.chain().focus().toggleUnderline().run(), editor.isActive("underline")),
    button("Strikethrough", Strikethrough, () => editor.chain().focus().toggleStrike().run(), editor.isActive("strike")),
    button("Paragraph", Pilcrow, () => editor.chain().focus().setParagraph().run(), editor.isActive("paragraph")),
    ...([2, 3, 4] as const).map((level) =>
      button(`Heading ${level}`, ({ 2: Heading2, 3: Heading3, 4: Heading4 })[level], () => editor.chain().focus().toggleHeading({ level }).run(), editor.isActive("heading", { level })),
    ),
    button("Bulleted list", List, () => editor.chain().focus().toggleBulletList().run(), editor.isActive("bulletList")),
    button("Numbered list", ListOrdered, () => editor.chain().focus().toggleOrderedList().run(), editor.isActive("orderedList")),
    button("Indent list", ListIndentIncrease, () => editor.chain().focus().sinkListItem("listItem").run()),
    button("Outdent list", ListIndentDecrease, () => editor.chain().focus().liftListItem("listItem").run()),
    button("Block quote", Quote, () => editor.chain().focus().toggleBlockquote().run(), editor.isActive("blockquote")),
    button("Link", LinkIcon, addLink, editor.isActive("link")),
    button("Remove link", Unlink, () => editor.chain().focus().unsetLink().run(), false, !editor.isActive("link")),
    button("Align left", AlignLeft, () => editor.chain().focus().setTextAlign("left").run(), editor.isActive({ textAlign: "left" })),
    button("Align center", AlignCenter, () => editor.chain().focus().setTextAlign("center").run(), editor.isActive({ textAlign: "center" })),
    button("Align right", AlignRight, () => editor.chain().focus().setTextAlign("right").run(), editor.isActive({ textAlign: "right" })),
    button("Divider", Minus, () => editor.chain().focus().setHorizontalRule().run()),
    button("Insert table", Table2, () => editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run()),
    button("Undo", Undo2, () => editor.chain().focus().undo().run(), false, !editor.can().undo()),
    button("Redo", Redo2, () => editor.chain().focus().redo().run(), false, !editor.can().redo()),
    button("Clear formatting", RemoveFormatting, () => editor.chain().focus().clearNodes().unsetAllMarks().run()),
  ];

  return (
    <div className="overflow-hidden rounded-md border border-slate-300 bg-white">
      {editable && <div role="toolbar" aria-label="Article formatting" className="flex flex-wrap gap-1 border-b border-slate-200 p-2">{tools}</div>}
      <EditorContent editor={editor} className="article-editor-content min-h-56 px-4 py-3" />
    </div>
  );
}
