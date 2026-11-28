import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { Paperclip, Send, Smile } from 'lucide-react';
import { checkImageFile } from '../../lib/createPost';
import { useToast } from '../ui/Toast';

const QUICK_EMOJIS = [
  '😊', '😂', '❤️', '🙏', '🔥', '👏',
  '😍', '🥳', '😎', '🤔', '😅', '😢',
  '👍', '🙌', '✨', '🎉', '💯', '☕',
  '🌅', '📸', '💬', '🚀', '🌟', '🤝',
];

type Props = {
  peerFirstName: string;
  onSendText: (text: string) => void;
  onSendImage: (file: File) => void;
};

export default function Composer({ peerFirstName, onSendText, onSendImage }: Props) {
  const { showToast } = useToast();
  const [text, setText] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasText = text.trim().length > 0;

  function submit() {
    if (!hasText) return;
    onSendText(text);
    setText('');
    setEmojiOpen(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  function insertEmoji(emoji: string) {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => prev + emoji);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + emoji + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
    });
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const error = await checkImageFile(file);
    if (error) {
      showToast(error);
      return;
    }
    onSendImage(file);
  }

  return (
    <div className="relative shrink-0 border-t border-outline-variant bg-surface">
      {emojiOpen && (
        <div
          role="dialog"
          aria-label="انتخاب ایموجی"
          className="absolute right-[16px] bottom-[66px] z-20 grid w-[240px] grid-cols-6 gap-[4px] rounded-[16px] border border-outline-variant bg-surface p-[8px] shadow-lg"
        >
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => insertEmoji(emoji)}
              className="flex size-[32px] cursor-pointer items-center justify-center rounded-[8px] text-[18px] hover:bg-surface-low"
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      <div className="flex min-h-[58px] items-center gap-[8px] px-[14px] py-[9px]">
        <button
          type="button"
          onClick={() => setEmojiOpen((v) => !v)}
          aria-label="ایموجی"
          className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-low"
        >
          <Smile size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <div
          className={`flex min-h-[40px] flex-1 items-center rounded-full border bg-surface-low px-[16px] transition-colors ${
            hasText ? 'border-primary' : 'border-outline-variant focus-within:border-primary'
          }`}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`;
            }}
            onKeyDown={handleKeyDown}
            placeholder={`پیام به ${peerFirstName}…`}
            aria-label={`پیام به ${peerFirstName}`}
            className="max-h-[110px] w-full resize-none bg-transparent py-[8px] text-[14px] leading-[22px] text-ink placeholder:text-muted focus:outline-none"
          />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="پیوست عکس"
          className="flex size-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-low"
        >
          <Paperclip size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={submit}
          disabled={!hasText}
          aria-label="ارسال"
          className={`flex size-[38px] shrink-0 items-center justify-center rounded-full transition-colors ${
            hasText
              ? 'cursor-pointer bg-primary text-on-primary hover:opacity-90'
              : 'cursor-not-allowed bg-surface-low text-muted/60'
          }`}
        >
          <Send size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
