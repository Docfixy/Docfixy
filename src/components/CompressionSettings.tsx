import * as RadioGroup from "@radix-ui/react-radio-group";
import { cn } from "@/lib/utils";

export const PDF_TARGETS = [1, 2, 5, 10] as const;

export function CompressionChoices<Value extends string>({
  label,
  value,
  choices,
  disabled,
  onChange,
  className,
}: {
  label: string;
  value: Value;
  choices: ReadonlyArray<readonly [Value, string]>;
  disabled: boolean;
  onChange: (value: Value) => void;
  className?: string;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        const choice = choices.find(([key]) => key === next);
        if (choice) onChange(choice[0]);
      }}
      className={cn("flex flex-wrap gap-1 rounded-lg border bg-muted p-1", className)}
    >
      {choices.map(([key, text]) => (
        <RadioGroup.Item
          key={key}
          value={key}
          className="tactile rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring data-[state=checked]:bg-card data-[state=checked]:text-primary data-[state=checked]:shadow-[var(--shadow-card)]"
        >
          {text}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}

export function RasterizationOption({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 accent-primary"
      />
      <span>
        Allow converting pages to images for extra compression
        <span className="block text-xs text-muted-foreground">
          This can remove searchable text, accessibility tags, bookmarks, and other PDF features.
          Leave it off for résumés and important forms.
        </span>
      </span>
    </label>
  );
}
