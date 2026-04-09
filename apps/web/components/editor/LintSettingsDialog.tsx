"use client";

import type { LintConfig, LintRule } from "./linting/types";
import { Settings01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * Input component for comma-separated string arrays.
 * Uses local state to allow typing commas, only commits on blur.
 */
function StringArrayInput({
  id,
  label,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [localValue, setLocalValue] = useState(value);

  // Sync local value when external value changes
  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  return (
    <div className="flex flex-col gap-1.5 pl-2">
      <Label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type="text"
        placeholder="Enter comma-separated values"
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={() => onChange(localValue)}
        disabled={disabled}
      />
    </div>
  );
}

interface LintSettingsDialogProps {
  /** All available lint rules */
  rules: LintRule[];
  /** Current lint configuration */
  config: LintConfig;
  /** Callback when configuration changes */
  onConfigChange: (config: LintConfig) => void;
}

export function LintSettingsDialog({
  rules,
  config,
  onConfigChange,
}: LintSettingsDialogProps) {
  const handleRuleToggle = (ruleId: string, enabled: boolean) => {
    onConfigChange({
      ...config,
      enabledRules: {
        ...config.enabledRules,
        [ruleId]: enabled,
      },
    });
  };

  const handleOptionChange = (
    ruleId: string,
    optionKey: string,
    value: number,
  ) => {
    onConfigChange({
      ...config,
      ruleOptions: {
        ...config.ruleOptions,
        [ruleId]: {
          ...config.ruleOptions[ruleId],
          [optionKey]: value,
        },
      },
    });
  };

  const handleStringArrayOptionChange = (
    ruleId: string,
    optionKey: string,
    value: string,
  ) => {
    // Parse comma-separated string into array, trimming whitespace
    const arrayValue = value
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    onConfigChange({
      ...config,
      ruleOptions: {
        ...config.ruleOptions,
        [ruleId]: {
          ...config.ruleOptions[ruleId],
          [optionKey]: arrayValue,
        },
      },
    });
  };

  const isRuleEnabled = (rule: LintRule) => {
    return config.enabledRules[rule.id] ?? rule.defaultEnabled;
  };

  const getOptionValue = (
    ruleId: string,
    optionKey: string,
    defaultValue: number,
  ) => {
    return (config.ruleOptions[ruleId]?.[optionKey] as number) ?? defaultValue;
  };

  const getStringArrayOptionValue = (ruleId: string, optionKey: string) => {
    const value = config.ruleOptions[ruleId]?.[optionKey];
    if (Array.isArray(value)) {
      return value.join(", ");
    }
    return "";
  };

  return (
    <Dialog>
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Lint Settings"
                  className="ml-auto"
                >
                  <HugeiconsIcon icon={Settings01Icon} size={16} />
                </Button>
              }
            />
          }
        />
        <TooltipContent>Lint Settings</TooltipContent>
      </Tooltip>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Lint Settings</DialogTitle>
          <DialogDescription>
            Configure which linting rules are enabled and their options.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-col gap-3 rounded-lg border border-border p-3"
            >
              {/* Rule toggle */}
              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-0.5">
                  <Label htmlFor={`rule-${rule.id}`} className="font-medium">
                    {rule.name}
                  </Label>
                  <span className="text-xs text-muted-foreground">
                    {rule.description}
                  </span>
                </div>
                <Switch
                  id={`rule-${rule.id}`}
                  checked={isRuleEnabled(rule)}
                  onCheckedChange={(checked) =>
                    handleRuleToggle(rule.id, checked)
                  }
                />
              </div>

              {/* Rule options (if any numeric options exist) */}
              {rule.options &&
                Object.entries(rule.options).map(([key, defaultValue]) => {
                  if (typeof defaultValue !== "number") return null;

                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-4 pl-2"
                    >
                      <Label
                        htmlFor={`option-${rule.id}-${key}`}
                        className="text-sm text-muted-foreground"
                      >
                        {formatOptionName(key)}
                      </Label>
                      <Input
                        id={`option-${rule.id}-${key}`}
                        type="number"
                        className="w-24"
                        value={getOptionValue(rule.id, key, defaultValue)}
                        onChange={(e) =>
                          handleOptionChange(
                            rule.id,
                            key,
                            Number.parseInt(e.target.value, 10) || defaultValue,
                          )
                        }
                        disabled={!isRuleEnabled(rule)}
                      />
                    </div>
                  );
                })}

              {/* String array options (like additionalKeywords) */}
              {rule.options &&
                Object.entries(rule.options).map(([key, defaultValue]) => {
                  // Handle array options (empty array default indicates string array)
                  if (!Array.isArray(defaultValue)) return null;

                  return (
                    <StringArrayInput
                      key={key}
                      id={`option-${rule.id}-${key}`}
                      label={formatOptionName(key)}
                      value={getStringArrayOptionValue(rule.id, key)}
                      onChange={(value) =>
                        handleStringArrayOptionChange(rule.id, key, value)
                      }
                      disabled={!isRuleEnabled(rule)}
                    />
                  );
                })}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Convert camelCase option names to readable format */
function formatOptionName(name: string): string {
  return name
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}
