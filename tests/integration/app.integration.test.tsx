import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { MemoryRouter } from 'react-router';
import { ThemeProvider } from 'strata-react';
import App from '@/src/App';

function bufferFor(fileName: string): ArrayBuffer {
  const buf = fs.readFileSync(path.resolve(__dirname, '../../public', fileName));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

describe('Bomber visual debugger app', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const fileName = url.split('/').pop() ?? 'BOMBER.BAS';
        return {
          ok: true,
          status: 200,
          arrayBuffer: async () => bufferFor(fileName),
        } as Response;
      }),
    );
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getImageData: () => ({ data: new Uint8ClampedArray(640 * 400 * 4) }),
      putImageData: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function renderApp() {
    return render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/']}>
          <App />
        </MemoryRouter>
      </ThemeProvider>,
    );
  }

  it('loads English BOMBER.BAS by default and toggles breakpoints from the gutter', async () => {
    const user = userEvent.setup();
    renderApp();

    await waitFor(() => {
      expect(screen.getByText(/BOMBER by DAVE TOWN/i)).toBeInTheDocument();
    });

    const bpButton = screen.getByRole('button', { name: /^Add breakpoint at line 80$/i });
    await user.click(bpButton);

    expect(screen.getAllByRole('button', { name: /^Remove breakpoint at line 80$/i })).toHaveLength(2);
    expect(screen.getByText(/Breakpoints \(1\)/i)).toBeInTheDocument();
  });

  it('switches debugger tabs and loads the Spanish AMSDOS binary variant', async () => {
    const user = userEvent.setup();
    renderApp();

    await waitFor(() => {
      expect(screen.getByText(/BOMBER by DAVE TOWN/i)).toBeInTheDocument();
    });

    // Switch to Console tab
    await user.click(screen.getByRole('tab', { name: 'Console' }));
    expect(screen.getByRole('textbox', { name: /Expression or statement/i })).toBeInTheDocument();

    // Switch to Memory tab
    await user.click(screen.getByRole('tab', { name: 'Memory' }));
    expect(screen.getByText(/0x0170 BASIC/i)).toBeInTheDocument();

    // Switch to Variants comparison tab and load Spanish BOMBARD.BAS
    await user.click(screen.getByRole('tab', { name: 'Variants' }));
    expect(screen.getByRole('cell', { name: /BOMBARD\.BAS/i })).toBeInTheDocument();

    const select = screen.getByRole('combobox', { name: /Bomber variant/i });
    await user.selectOptions(select, 'bombard-es');

    await waitFor(() => {
      expect(screen.getByText(/BOMBARDERO, por Dave Town/i)).toBeInTheDocument();
    });
  });
});
