"use client";

import type { TableCellNode, TableObserver } from "@lexical/table";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
  $deleteTableColumnAtSelection,
  $deleteTableRowAtSelection,
  $getTableCellNodeFromLexicalNode,
  $getTableNodeFromLexicalNodeOrThrow,
  $insertTableColumnAtSelection,
  $insertTableRowAtSelection,
  $isTableCellNode,
  $isTableSelection,
  getTableElement,
  getTableObserverFromTableElement,
} from "@lexical/table";
import { mergeRegister } from "@lexical/utils";
import {
  $getSelection,
  $isRangeSelection,
  $setSelection,
  COMMAND_PRIORITY_CRITICAL,
  SELECTION_CHANGE_COMMAND,
} from "lexical";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Icons
function IconChevronDown() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function IconRowInsertTop() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="14" width="18" height="7" rx="1" />
      <path d="M12 3v7" />
      <path d="M9 6l3-3 3 3" />
    </svg>
  );
}

function IconRowInsertBottom() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="7" rx="1" />
      <path d="M12 14v7" />
      <path d="M9 18l3 3 3-3" />
    </svg>
  );
}

function IconColumnInsertLeft() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="14" y="3" width="7" height="18" rx="1" />
      <path d="M3 12h7" />
      <path d="M6 9l-3 3 3 3" />
    </svg>
  );
}

function IconColumnInsertRight() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="7" height="18" rx="1" />
      <path d="M14 12h7" />
      <path d="M18 9l3 3-3 3" />
    </svg>
  );
}

function IconRowDelete() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="8" width="18" height="8" rx="1" />
      <path d="M8 12h8" />
    </svg>
  );
}

function IconColumnDelete() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="8" y="3" width="8" height="18" rx="1" />
      <path d="M12 8v8" />
    </svg>
  );
}

function IconTableDelete() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18" />
      <path d="M3 15h18" />
      <path d="M9 3v18" />
      <path d="M15 3v18" />
      <path d="M5 5l14 14" />
    </svg>
  );
}

interface TableActionMenuProps {
  anchorElem: HTMLElement;
}

function TableActionMenuContainer({ anchorElem }: TableActionMenuProps) {
  const [editor] = useLexicalComposerContext();
  const menuButtonRef = useRef<HTMLDivElement | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [tableCellNode, setTableCellNode] = useState<TableCellNode | null>(
    null,
  );

  const clearTableSelection = useCallback(() => {
    editor.update(() => {
      if (tableCellNode?.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        const tableElement = getTableElement(
          tableNode,
          editor.getElementByKey(tableNode.getKey()),
        );

        if (tableElement) {
          const tableObserver = getTableObserverFromTableElement(tableElement);
          if (tableObserver) {
            tableObserver.$clearHighlight();
          }
        }

        tableNode.markDirty();
      }
      $setSelection(null);
    });
  }, [editor, tableCellNode]);

  const insertTableRowAtSelection = useCallback(
    (shouldInsertAfter: boolean) => {
      editor.update(() => {
        $insertTableRowAtSelection(shouldInsertAfter);
      });
      setIsMenuOpen(false);
    },
    [editor],
  );

  const insertTableColumnAtSelection = useCallback(
    (shouldInsertAfter: boolean) => {
      editor.update(() => {
        $insertTableColumnAtSelection(shouldInsertAfter);
      });
      setIsMenuOpen(false);
    },
    [editor],
  );

  const deleteTableRowAtSelection = useCallback(() => {
    editor.update(() => {
      $deleteTableRowAtSelection();
    });
    setIsMenuOpen(false);
  }, [editor]);

  const deleteTableColumnAtSelection = useCallback(() => {
    editor.update(() => {
      $deleteTableColumnAtSelection();
    });
    setIsMenuOpen(false);
  }, [editor]);

  const deleteTableAtSelection = useCallback(() => {
    editor.update(() => {
      if (tableCellNode?.isAttached()) {
        const tableNode = $getTableNodeFromLexicalNodeOrThrow(tableCellNode);
        tableNode.remove();
        clearTableSelection();
      }
    });
    setIsMenuOpen(false);
  }, [editor, tableCellNode, clearTableSelection]);

  const $moveMenu = useCallback(() => {
    const menu = menuButtonRef.current;
    const selection = $getSelection();

    function disable() {
      if (menu) {
        menu.style.opacity = "0";
        menu.style.pointerEvents = "none";
      }
      setTableCellNode(null);
    }

    if (selection == null || menu == null) {
      return disable();
    }

    let tableCellParentNodeDOM: HTMLElement | null = null;
    let tableObserver: TableObserver | null = null;

    if ($isRangeSelection(selection)) {
      const tableCellNodeFromSelection = $getTableCellNodeFromLexicalNode(
        selection.anchor.getNode(),
      );

      if (tableCellNodeFromSelection == null) {
        return disable();
      }

      tableCellParentNodeDOM = editor.getElementByKey(
        tableCellNodeFromSelection.getKey(),
      );

      if (
        tableCellParentNodeDOM == null ||
        !tableCellNodeFromSelection.isAttached()
      ) {
        return disable();
      }

      const tableNode = $getTableNodeFromLexicalNodeOrThrow(
        tableCellNodeFromSelection,
      );
      const tableElement = getTableElement(
        tableNode,
        editor.getElementByKey(tableNode.getKey()),
      );

      if (tableElement === null) {
        return disable();
      }

      tableObserver = getTableObserverFromTableElement(tableElement);
      setTableCellNode(tableCellNodeFromSelection);
    } else if ($isTableSelection(selection)) {
      const anchorNode = $getTableCellNodeFromLexicalNode(
        selection.anchor.getNode(),
      );
      if (!$isTableCellNode(anchorNode)) {
        return disable();
      }
      const tableNode = $getTableNodeFromLexicalNodeOrThrow(anchorNode);
      const tableElement = getTableElement(
        tableNode,
        editor.getElementByKey(tableNode.getKey()),
      );
      if (tableElement === null) {
        return disable();
      }
      tableObserver = getTableObserverFromTableElement(tableElement);
      tableCellParentNodeDOM = editor.getElementByKey(anchorNode.getKey());

      if (tableCellParentNodeDOM === null) {
        return disable();
      }
      setTableCellNode(anchorNode);
    } else {
      return disable();
    }

    if (tableObserver === null || tableCellParentNodeDOM === null) {
      return disable();
    }

    const enabled = !tableObserver.isSelecting;
    menu.style.opacity = enabled ? "1" : "0";
    menu.style.pointerEvents = enabled ? "auto" : "none";

    if (enabled) {
      const tableCellRect = tableCellParentNodeDOM.getBoundingClientRect();
      const anchorRect = anchorElem.getBoundingClientRect();
      const top = tableCellRect.top - anchorRect.top + 4;
      const left = tableCellRect.right - anchorRect.left - 24;
      menu.style.transform = `translate(${left}px, ${top}px)`;
    }
  }, [editor, anchorElem]);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    const callback = () => {
      timeoutId = undefined;
      editor.getEditorState().read($moveMenu);
    };

    const delayedCallback = () => {
      if (timeoutId === undefined) {
        timeoutId = setTimeout(callback, 0);
      }
      return false;
    };

    return mergeRegister(
      editor.registerUpdateListener(delayedCallback),
      editor.registerCommand(
        SELECTION_CHANGE_COMMAND,
        delayedCallback,
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerRootListener((rootElement, prevRootElement) => {
        if (prevRootElement) {
          prevRootElement.removeEventListener("pointerup", delayedCallback);
        }
        if (rootElement) {
          rootElement.addEventListener("pointerup", delayedCallback);
          delayedCallback();
        }
      }),
      () => clearTimeout(timeoutId),
    );
  }, [editor, $moveMenu]);

  // Close menu when cell changes
  const prevTableCellNode = useRef(tableCellNode);
  useEffect(() => {
    if (prevTableCellNode.current !== tableCellNode) {
      setIsMenuOpen(false);
    }
    prevTableCellNode.current = tableCellNode;
  }, [tableCellNode]);

  return createPortal(
    <div
      ref={menuButtonRef}
      className="absolute top-0 left-0 z-10 opacity-0 pointer-events-none transition-opacity"
    >
      {tableCellNode != null && (
        <DropdownMenu open={isMenuOpen} onOpenChange={setIsMenuOpen}>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="flex items-center justify-center w-5 h-5 rounded bg-muted hover:bg-accent text-muted-foreground hover:text-accent-foreground transition-colors"
                onClick={(e) => e.stopPropagation()}
                aria-label="Table actions"
              >
                <IconChevronDown />
              </button>
            }
          />
          <DropdownMenuContent align="end" className="min-w-[180px]">
            <DropdownMenuItem
              onClick={() => insertTableRowAtSelection(false)}
              className="gap-2"
            >
              <IconRowInsertTop />
              <span>Insert row above</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => insertTableRowAtSelection(true)}
              className="gap-2"
            >
              <IconRowInsertBottom />
              <span>Insert row below</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => insertTableColumnAtSelection(false)}
              className="gap-2"
            >
              <IconColumnInsertLeft />
              <span>Insert column left</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => insertTableColumnAtSelection(true)}
              className="gap-2"
            >
              <IconColumnInsertRight />
              <span>Insert column right</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={deleteTableRowAtSelection}
              className="gap-2 text-destructive focus:text-destructive"
            >
              <IconRowDelete />
              <span>Delete row</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={deleteTableColumnAtSelection}
              className="gap-2 text-destructive focus:text-destructive"
            >
              <IconColumnDelete />
              <span>Delete column</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={deleteTableAtSelection}
              className="gap-2 text-destructive focus:text-destructive"
            >
              <IconTableDelete />
              <span>Delete table</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>,
    anchorElem,
  );
}

interface TableActionMenuPluginProps {
  anchorElem?: HTMLElement | null;
}

export function TableActionMenuPlugin({
  anchorElem,
}: TableActionMenuPluginProps) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient || !anchorElem) {
    return null;
  }

  return <TableActionMenuContainer anchorElem={anchorElem} />;
}
