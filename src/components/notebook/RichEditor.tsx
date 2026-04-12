import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import UnderlineExt from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import { useEffect, useRef, useCallback } from "react";
import { EditorToolbar } from "./EditorToolbar";

interface RichEditorProps {
  content: string;
  onChange: (html: string) => void;
  userId: string;
  notebookId: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function RichEditor({ content, onChange, userId, notebookId, darkMode, onToggleDarkMode }: RichEditorProps) {
  const isExternalUpdate = useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Highlight.configure({ multicolor: true }),
      Image.configure({ inline: false, allowBase64: true }),
      Placeholder.configure({ placeholder: "Comece a escrever..." }),
      UnderlineExt,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      Color,
    ],
    content: content || "<p></p>",
    onUpdate: ({ editor }) => {
      if (!isExternalUpdate.current) {
        onChange(editor.getHTML());
      }
    },
    editorProps: {
      attributes: {
        class: "prose prose-sm sm:prose-base max-w-none focus:outline-none min-h-[60vh] px-3 sm:px-6 py-4",
      },
    },
  });

  // Sync external content changes (page switches)
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      isExternalUpdate.current = true;
      editor.commands.setContent(content || "<p></p>");
      isExternalUpdate.current = false;
    }
  }, [content, editor]);

  return (
    <div className={`flex flex-col h-full rounded-xl overflow-hidden border border-border ${
      darkMode ? "bg-gray-900 text-gray-100" : "bg-card"
    }`}>
      <EditorToolbar
        editor={editor}
        userId={userId}
        notebookId={notebookId}
        darkMode={darkMode}
        onToggleDarkMode={onToggleDarkMode}
      />
      <div className={`flex-1 overflow-auto ${darkMode ? "[&_.ProseMirror]:text-gray-100 [&_.ProseMirror_h1]:text-gray-50 [&_.ProseMirror_h2]:text-gray-50 [&_.ProseMirror_h3]:text-gray-50" : ""}`}>
        <EditorContent editor={editor} className="h-full" />
      </div>
    </div>
  );
}
