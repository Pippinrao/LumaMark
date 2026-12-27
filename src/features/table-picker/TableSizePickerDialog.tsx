import * as Dialog from '@radix-ui/react-dialog';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import './tableSizePicker.css';

const GRID = 8;
const DEFAULT_ROWS = 3;
const DEFAULT_COLS = 3;

type TableSizePickerDialogProps = {
  onInsert: (size: { cols: number; rows: number }) => void;
  onOpenChange: (open: boolean) => void;
  onReturnFocus: () => void;
  open: boolean;
};

export function TableSizePickerDialog({
  onInsert,
  onOpenChange,
  onReturnFocus,
  open,
}: TableSizePickerDialogProps) {
  const { t } = useTranslation();
  const [rows, setRows] = useState(DEFAULT_ROWS);
  const [cols, setCols] = useState(DEFAULT_COLS);

  const cells = useMemo(
    () =>
      Array.from({ length: GRID * GRID }, (_, index) => ({
        col: (index % GRID) + 1,
        row: Math.floor(index / GRID) + 1,
      })),
    [],
  );

  const insert = (nextRows = rows, nextCols = cols) => {
    onInsert({
      cols: clamp(nextCols, 1, 12),
      rows: clamp(nextRows, 1, 30),
    });
    onOpenChange(false);
  };

  return (
    <Dialog.Root onOpenChange={onOpenChange} open={open}>
      <Dialog.Portal>
        <Dialog.Overlay className="lm-dialog-overlay" />
        <Dialog.Content
          className="lm-table-size-picker"
          data-lm-window-interactive="true"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            onReturnFocus();
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight') {
              event.preventDefault();
              setCols((value) => clamp(value + 1, 1, GRID));
            } else if (event.key === 'ArrowLeft') {
              event.preventDefault();
              setCols((value) => clamp(value - 1, 1, GRID));
            } else if (event.key === 'ArrowDown') {
              event.preventDefault();
              setRows((value) => clamp(value + 1, 1, GRID));
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setRows((value) => clamp(value - 1, 1, GRID));
            } else if (event.key === 'Enter') {
              event.preventDefault();
              insert();
            }
          }}
        >
          <Dialog.Title>{t('table.sizePickerTitle')}</Dialog.Title>
          <Dialog.Description className="lm-dialog-description">
            {t('table.sizePickerDescription')}
          </Dialog.Description>
          <div
            aria-label={t('table.sizePickerTitle')}
            className="lm-table-size-picker-grid"
            role="grid"
          >
            {cells.map((cell) => (
              <button
                aria-label={t('table.sizePickerCell', {
                  cols: cell.col,
                  rows: cell.row,
                })}
                className={
                  cell.row <= rows && cell.col <= cols
                    ? 'lm-table-size-picker-cell is-active'
                    : 'lm-table-size-picker-cell'
                }
                key={`${cell.row}-${cell.col}`}
                onClick={() => insert(cell.row, cell.col)}
                onMouseEnter={() => {
                  setRows(cell.row);
                  setCols(cell.col);
                }}
                type="button"
              />
            ))}
          </div>
          <p className="lm-table-size-picker-size">
            {t('table.sizePickerCell', { cols, rows })}
          </p>
          <div className="lm-table-size-picker-fields">
            <label>
              {t('table.sizePickerRows')}
              <input
                max={30}
                min={1}
                onChange={(event) =>
                  setRows(clamp(Number(event.target.value) || 1, 1, 30))
                }
                type="number"
                value={rows}
              />
            </label>
            <label>
              {t('table.sizePickerColumns')}
              <input
                max={12}
                min={1}
                onChange={(event) =>
                  setCols(clamp(Number(event.target.value) || 1, 1, 12))
                }
                type="number"
                value={cols}
              />
            </label>
          </div>
          <div className="lm-dialog-actions">
            <Dialog.Close className="lm-button" type="button">
              {t('dialog.cancel')}
            </Dialog.Close>
            <button
              className="lm-button lm-button-primary"
              onClick={() => insert()}
              type="button"
            >
              {t('table.sizePickerInsert')}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
