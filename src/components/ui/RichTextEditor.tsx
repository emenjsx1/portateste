import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import {
    Bold,
    Italic,
    Underline as UnderlineIcon,
    Link as LinkIcon,
    Image as ImageIcon,
    Code,
    List,
    ListOrdered,
    Quote,
    Undo,
    Redo,
    Type
} from 'lucide-react';
import { Button } from './button';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface RichTextEditorProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
}

const MenuBar = ({ editor }: { editor: any }) => {
    if (!editor) {
        return null;
    }

    const addImage = () => {
        const url = window.prompt('URL da Imagem:');
        if (url) {
            editor.chain().focus().setImage({ src: url }).run();
        }
    };

    const setLink = () => {
        const url = window.prompt('URL do Link:');
        if (url) {
            editor.chain().focus().setLink({ href: url }).run();
        }
    };

    return (
        <div className="flex flex-wrap gap-1 p-2 border-b bg-muted/50">
            <Button
                variant="ghost"
                size="sm"
                onClick={() => editor.chain().focus().toggleBold().run()}
                className={cn(editor.isActive('bold') && 'bg-muted-foreground/20')}
                title="Negrito"
            >
                <Bold className="h-4 w-4" />
            </Button>
            <Button
                variant="ghost"
                size="sm"
                onClick={() => editor.chain().focus().toggleItalic().run()}
                className={cn(editor.isActive('italic') && 'bg-muted-foreground/20')}
                title="Itálico"
            >
                <Italic className="h-4 w-4" />
            </Button>
            <Button
                variant="ghost"
                size="sm"
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                className={cn(editor.isActive('underline') && 'bg-muted-foreground/20')}
                title="Sublinhado"
            >
                <UnderlineIcon className="h-4 w-4" />
            </Button>
            <div className="w-px h-6 bg-border mx-1 my-auto" />
            <Button
                variant="ghost"
                size="sm"
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                className={cn(editor.isActive('bulletList') && 'bg-muted-foreground/20')}
                title="Lista"
            >
                <List className="h-4 w-4" />
            </Button>
            <Button
                variant="ghost"
                size="sm"
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
                className={cn(editor.isActive('orderedList') && 'bg-muted-foreground/20')}
                title="Lista Numerada"
            >
                <ListOrdered className="h-4 w-4" />
            </Button>
            <Button
                variant="ghost"
                size="sm"
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
                className={cn(editor.isActive('blockquote') && 'bg-muted-foreground/20')}
                title="Citação"
            >
                <Quote className="h-4 w-4" />
            </Button>
            <div className="w-px h-6 bg-border mx-1 my-auto" />
            <Button
                variant="ghost"
                size="sm"
                onClick={setLink}
                className={cn(editor.isActive('link') && 'bg-muted-foreground/20')}
                title="Inserir Link"
            >
                <LinkIcon className="h-4 w-4" />
            </Button>
            <Button
                variant="ghost"
                size="sm"
                onClick={addImage}
                title="Inserir Imagem"
            >
                <ImageIcon className="h-4 w-4" />
            </Button>
            <div className="w-px h-6 bg-border mx-1 my-auto" />
            <Button
                variant="ghost"
                size="sm"
                onClick={() => editor.chain().focus().undo().run()}
                title="Desfazer"
            >
                <Undo className="h-4 w-4" />
            </Button>
            <Button
                variant="ghost"
                size="sm"
                onClick={() => editor.chain().focus().redo().run()}
                title="Refazer"
            >
                <Redo className="h-4 w-4" />
            </Button>
        </div>
    );
};

export const RichTextEditor = ({ value, onChange, placeholder }: RichTextEditorProps) => {
    const [showHtml, setShowHtml] = useState(false);

    const editor = useEditor({
        extensions: [
            StarterKit,
            Underline,
            Link.configure({
                openOnClick: false,
            }),
            Image.configure({
                HTMLAttributes: {
                    class: 'max-w-full rounded-lg shadow-sm',
                },
            }),
        ],
        content: value,
        onUpdate: ({ editor }) => {
            onChange(editor.getHTML());
        },
        editorProps: {
            attributes: {
                class: 'prose prose-sm dark:prose-invert max-w-none p-4 min-h-[200px] focus:outline-none',
            },
        },
    });

    return (
        <div className="border rounded-md overflow-hidden bg-background ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
            <div className="flex justify-between items-center pr-2 bg-muted/20">
                <MenuBar editor={editor} />
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowHtml(!showHtml)}
                    className={cn(showHtml && 'bg-muted-foreground/20')}
                    title="Ver Código HTML"
                >
                    <Code className="h-4 w-4" />
                </Button>
            </div>

            {showHtml ? (
                <textarea
                    className="w-full min-h-[200px] p-4 font-mono text-sm bg-muted/30 focus:outline-none border-t"
                    value={value}
                    onChange={(e) => {
                        onChange(e.target.value);
                        editor?.commands.setContent(e.target.value);
                    }}
                />
            ) : (
                <EditorContent editor={editor} />
            )}
        </div>
    );
};
