"use client";

import {
  Bold, Heading1, Heading2, Italic, List, ListOrdered, Quote,
  Redo2, Strikethrough, Undo2,
} from "lucide-react";
import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

type NoteEditorProps = {
  content: string;
  onChange: (html: string, text: string) => void;
};

export default function NoteEditor({ content, onChange }: NoteEditorProps) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: content || "<p></p>",
    immediatelyRender: false,
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML(), currentEditor.getText());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const nextContent = content || "<p></p>";
    if (editor.getHTML() !== nextContent) editor.commands.setContent(nextContent, false);
  }, [content, editor]);

  if (!editor) return <div className="note-editor-loading" />;

  return (
    <div className="note-editor">
      <div className="note-tools" role="toolbar" aria-label="Note formatting">
        <button className={editor.isActive("bold") ? "tool-active" : ""} title="Bold" aria-label="Bold" onClick={() => editor.chain().focus().toggleBold().run()}><Bold size={15} /></button>
        <button className={editor.isActive("italic") ? "tool-active" : ""} title="Italic" aria-label="Italic" onClick={() => editor.chain().focus().toggleItalic().run()}><Italic size={15} /></button>
        <button className={editor.isActive("strike") ? "tool-active" : ""} title="Strikethrough" aria-label="Strikethrough" onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough size={15} /></button>
        <span className="note-tool-divider" />
        <button className={editor.isActive("heading", { level: 1 }) ? "tool-active" : ""} title="Heading 1" aria-label="Heading 1" onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}><Heading1 size={16} /></button>
        <button className={editor.isActive("heading", { level: 2 }) ? "tool-active" : ""} title="Heading 2" aria-label="Heading 2" onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 size={16} /></button>
        <button className={editor.isActive("blockquote") ? "tool-active" : ""} title="Quote" aria-label="Quote" onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote size={15} /></button>
        <span className="note-tool-divider" />
        <button className={editor.isActive("bulletList") ? "tool-active" : ""} title="Bulleted list" aria-label="Bulleted list" onClick={() => editor.chain().focus().toggleBulletList().run()}><List size={15} /></button>
        <button className={editor.isActive("orderedList") ? "tool-active" : ""} title="Numbered list" aria-label="Numbered list" onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered size={15} /></button>
        <span className="note-tool-spacer" />
        <button title="Undo" aria-label="Undo" onClick={() => editor.chain().focus().undo().run()}><Undo2 size={15} /></button>
        <button title="Redo" aria-label="Redo" onClick={() => editor.chain().focus().redo().run()}><Redo2 size={15} /></button>
      </div>
      <EditorContent editor={editor} className="note-editor-content" />
    </div>
  );
}