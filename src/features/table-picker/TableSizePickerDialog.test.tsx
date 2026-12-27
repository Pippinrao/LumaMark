import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../app/providers/I18nProvider';
import { TableSizePickerDialog } from './TableSizePickerDialog';

afterEach(() => cleanup());

describe('TableSizePickerDialog', () => {
  it('inserts the default 3x3 size when confirmed', () => {
    const onInsert = vi.fn();
    render(
      <I18nProvider>
        <TableSizePickerDialog
          onInsert={onInsert}
          onOpenChange={vi.fn()}
          onReturnFocus={vi.fn()}
          open
        />
      </I18nProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: '插入表格' }));
    expect(onInsert).toHaveBeenCalledWith({ cols: 3, rows: 3 });
  });

  it('moves the grid selection with arrow keys and inserts on Enter', () => {
    const onInsert = vi.fn();
    render(
      <I18nProvider>
        <TableSizePickerDialog
          onInsert={onInsert}
          onOpenChange={vi.fn()}
          onReturnFocus={vi.fn()}
          open
        />
      </I18nProvider>,
    );

    const dialog = screen.getByRole('dialog', { name: '插入表格' });
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    fireEvent.keyDown(dialog, { key: 'ArrowDown' });
    fireEvent.keyDown(dialog, { key: 'Enter' });
    expect(onInsert).toHaveBeenCalledWith({ cols: 4, rows: 4 });
  });
});
