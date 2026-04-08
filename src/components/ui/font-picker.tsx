import { useState, useRef, useCallback, useEffect } from 'react';
import { Command as CommandPrimitive } from 'cmdk';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { googleFonts, FONT_CATEGORIES } from '@/data/google-fonts';
import type { FontCategory } from '@/data/google-fonts';
import { loadFont } from '@/lib/fonts/font-loader';
import { HugeiconsIcon } from '@hugeicons/react';
import { UnfoldMoreIcon, SearchIcon } from '@hugeicons/core-free-icons';
import { InputGroup, InputGroupAddon } from '@/components/ui/input-group';

interface FontPickerProps {
  value: string;
  onValueChange: (value: string) => void;
}

function FontItem({
  family,
  isSelected,
  onSelect,
}: {
  family: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadFont(family);
          observer.disconnect();
        }
      },
      { threshold: 0 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [family]);

  return (
    <CommandPrimitive.Item
      ref={ref}
      value={family}
      onSelect={onSelect}
      className={cn(
        'relative flex cursor-default items-center rounded-2xl px-3 py-2 text-sm outline-hidden select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 data-selected:bg-muted data-selected:text-foreground',
        isSelected && 'bg-accent'
      )}
    >
      <span style={{ fontFamily: `"${family}", sans-serif` }}>{family}</span>
    </CommandPrimitive.Item>
  );
}

export function FontPicker({ value, onValueChange }: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<FontCategory | 'all'>('all');

  const filteredFonts =
    category === 'all'
      ? googleFonts
      : googleFonts.filter((f) => f.category === category);

  const handleSelect = useCallback(
    (family: string) => {
      loadFont(family);
      onValueChange(family);
      setOpen(false);
    },
    [onValueChange]
  );

  // Load the currently selected font on mount
  useEffect(() => {
    if (value) loadFont(value);
  }, [value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          'flex h-8 w-full items-center justify-between rounded-xl border border-input bg-transparent px-3 py-1 text-sm shadow-xs',
          'focus:outline-none focus:ring-1 focus:ring-ring'
        )}
      >
        <span style={{ fontFamily: `"${value}", sans-serif` }} className="truncate">
          {value}
        </span>
        <HugeiconsIcon icon={UnfoldMoreIcon} className="ml-2 size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <CommandPrimitive
          className="flex size-full flex-col overflow-hidden bg-popover text-popover-foreground"
          shouldFilter={true}
        >
          <div className="p-1 pb-0">
            <InputGroup className="h-9 bg-input/50">
              <CommandPrimitive.Input
                placeholder="Search fonts..."
                value={search}
                onValueChange={setSearch}
                className="w-full text-sm outline-hidden"
              />
              <InputGroupAddon>
                <HugeiconsIcon icon={SearchIcon} strokeWidth={2} className="size-4 shrink-0 opacity-50" />
              </InputGroupAddon>
            </InputGroup>
          </div>

          <div className="flex gap-1 overflow-x-auto p-1.5 pb-0">
            {FONT_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={cn(
                  'shrink-0 rounded-lg px-2 py-1 text-xs font-medium transition-colors',
                  category === cat.value
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <CommandPrimitive.List className="no-scrollbar max-h-64 scroll-py-1 overflow-x-hidden overflow-y-auto p-1.5">
            <CommandPrimitive.Empty className="py-6 text-center text-sm text-muted-foreground">
              No fonts found.
            </CommandPrimitive.Empty>
            {filteredFonts.map((font) => (
              <FontItem
                key={font.family}
                family={font.family}
                isSelected={value === font.family}
                onSelect={() => handleSelect(font.family)}
              />
            ))}
          </CommandPrimitive.List>
        </CommandPrimitive>
      </PopoverContent>
    </Popover>
  );
}
