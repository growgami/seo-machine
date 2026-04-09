"use client";

import type { RangeSelection } from "lexical";
import { $isLinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import {
  $getSelection,
  $isRangeSelection,
  COMMAND_PRIORITY_LOW,
  SELECTION_CHANGE_COMMAND,
} from "lexical";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export interface LinkEditorState {
  isOpen: boolean;
  url: string;
  isEdit: boolean;
}

function getSelectedLinkNode(selection: RangeSelection) {
  const nodes = selection.getNodes();
  const linkNode = nodes.find((node) => {
    const parent = node.getParent();
    return $isLinkNode(parent) ? parent : $isLinkNode(node) ? node : null;
  });
  if (linkNode) {
    const parent = linkNode.getParent();
    return $isLinkNode(parent)
      ? parent
      : $isLinkNode(linkNode)
        ? linkNode
        : null;
  }
  return null;
}

export function useLink() {
  const [editor] = useLexicalComposerContext();
  const [linkState, setLinkState] = useState<LinkEditorState>({
    isOpen: false,
    url: "",
    isEdit: false,
  });
  const [hasSelection, setHasSelection] = useState(false);
  const [isLink, setIsLink] = useState(false);

  useEffect(() => {
    return mergeRegister(
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        () => {
          const selection = $getSelection();
          if ($isRangeSelection(selection)) {
            setHasSelection(!selection.isCollapsed());
            const linkNode = getSelectedLinkNode(selection);
            setIsLink(linkNode !== null);
          } else {
            setHasSelection(false);
            setIsLink(false);
          }
          return false;
        },
        COMMAND_PRIORITY_LOW,
      ),
    );
  }, [editor]);

  const openLinkEditor = useCallback(() => {
    editor.getEditorState().read(() => {
      const selection = $getSelection();
      if ($isRangeSelection(selection)) {
        const linkNode = getSelectedLinkNode(selection);
        if (linkNode && $isLinkNode(linkNode)) {
          setLinkState({
            isOpen: true,
            url: linkNode.getURL(),
            isEdit: true,
          });
        } else {
          setLinkState({
            isOpen: true,
            url: "",
            isEdit: false,
          });
        }
      }
    });
  }, [editor]);

  const closeDialog = useCallback(() => {
    setLinkState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const insertLink = useCallback(
    (url: string) => {
      if (url.trim()) {
        // Add protocol if missing
        let finalUrl = url.trim();
        if (!/^https?:\/\//i.test(finalUrl)) {
          finalUrl = `https://${finalUrl}`;
        }
        editor.dispatchCommand(TOGGLE_LINK_COMMAND, finalUrl);
      }
      closeDialog();
    },
    [editor, closeDialog],
  );

  const removeLink = useCallback(() => {
    editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
    closeDialog();
  }, [editor, closeDialog]);

  return {
    linkState,
    hasSelection,
    isLink,
    openLinkEditor,
    closeDialog,
    insertLink,
    removeLink,
  };
}

interface LinkDialogProps {
  isOpen: boolean;
  url: string;
  isEdit: boolean;
  onClose: () => void;
  onInsert: (url: string) => void;
  onRemove: () => void;
}

export function LinkDialog({
  isOpen,
  url: initialUrl,
  isEdit,
  onClose,
  onInsert,
  onRemove,
}: LinkDialogProps) {
  const [url, setUrl] = useState(initialUrl);

  useEffect(() => {
    setUrl(initialUrl);
  }, [initialUrl]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onInsert(url);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Link" : "Insert Link"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update the URL for this link or remove it."
              : "Enter the URL for the selected text."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Field>
            <FieldLabel>URL</FieldLabel>
            <Input
              type="url"
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              autoFocus
            />
          </Field>
          <DialogFooter className="mt-4">
            {isEdit && (
              <Button type="button" variant="destructive" onClick={onRemove}>
                Remove Link
              </Button>
            )}
            <DialogClose render={<Button variant="outline">Cancel</Button>} />
            <Button type="submit">{isEdit ? "Update" : "Insert"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
