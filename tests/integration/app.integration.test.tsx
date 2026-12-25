import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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

function textResponse(source: string): Response {
  const bytes = new TextEncoder().encode(source);
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  } as Response;
}

describe('Bomber visual debugger app', () => {
  beforeEach(() => {
    window.localStorage.clear();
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
    vi.restoreAllMocks();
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

  it('boots BOMBER.BAS at 1x CPC speed past missing bomber.bak with no Execution error', async () => {
    const user = userEvent.setup();
    renderApp();

    await waitFor(() => {
      expect(screen.getByText(/BOMBER by DAVE TOWN/i)).toBeInTheDocument();
    });

    expect(screen.getByRole('radio', { name: '1× CPC' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Break on error' })).not.toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Run' }));
    expect(screen.getByText('Keyboard active')).toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.getByText(/Running · line 610/i)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    await user.click(screen.getByRole('button', { name: 'Space / Drop' }));

    await waitFor(
      () => {
        expect(screen.getByText(/Running · line (80|90|100|110|120|130|140|150|160)/i)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    expect(screen.getByText('Keyboard active')).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await waitFor(
      () => {
        expect(screen.getByText(/Running · line 170/i)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    await user.keyboard('3{Enter}');
    await waitFor(
      () => {
        expect(screen.getByText(/Running · line (210|220|230|240|250|260|270|280)/i)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    expect(screen.getAllByText('13').length).toBeGreaterThanOrEqual(1);

    expect(screen.queryByText(/Execution error/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset' }));
  }, 15_000);

  it('runs full debugger lifecycle, stepping, hotkeys, console, memory, controls, and reset', async () => {
    const miniProgram = [
      '10 score=10:x=2:y=1',
      '20 GOSUB 100',
      '30 score=score+5',
      '40 GOTO 40',
      '100 score=score+1',
      '110 RETURN',
    ].join('\n');

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => textResponse(miniProgram)),
    );

    const user = userEvent.setup();
    renderApp();

    await waitFor(() => {
      expect(document.querySelector('[data-line="10"]')?.textContent).toContain('score=10');
    });
    expect(screen.getByRole('heading', { name: 'Bomber' }).closest('header')).toHaveTextContent('Ready');

    await user.click(screen.getByRole('button', { name: /^Add breakpoint at line 20$/i }));
    await user.click(screen.getByRole('button', { name: 'Run' }));

    await waitFor(() => {
      expect(screen.getByText(/Paused · line 20/i)).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Step Into' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Step Over' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Step Out' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Step Into' }));
    await waitFor(() => {
      expect(screen.getByText(/Paused · line 100/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Line 100 \(current\)/i }));

    await user.click(screen.getByRole('button', { name: 'Step Out' }));
    await waitFor(() => {
      expect(screen.getByText(/Paused · line 30/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Step Over' }));
    await waitFor(() => {
      expect(screen.getByText(/Paused · line 40/i)).toBeInTheDocument();
    });

    // Hotkeys (focus outside form controls)
    await user.click(screen.getByRole('heading', { name: 'Bomber' }));
    await user.keyboard('{F5}');
    await waitFor(() => {
      expect(screen.getByText(/Running · line 40/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Keyboard active')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.getByText(/Paused · line 40/i)).toBeInTheDocument();
    });

    await user.keyboard('{F11}');
    await waitFor(() => {
      expect(screen.getByText(/Paused · line 40/i)).toBeInTheDocument();
    });

    await user.keyboard('{F10}');
    await waitFor(() => {
      expect(screen.getByText(/Paused · line 40/i)).toBeInTheDocument();
    });

    await user.keyboard('{Shift>}{F11}{/Shift}');
    await waitFor(() => {
      expect(screen.getByText(/Stepping · line 40/i)).toBeInTheDocument();
    });
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.getByText(/Paused · line 40/i)).toBeInTheDocument();
    });

    // Console eval, exec, and error
    await user.click(screen.getByRole('tab', { name: 'Console' }));
    const consolePanel = screen.getByRole('tabpanel', { name: 'Console' });
    const consoleInput = screen.getByRole('textbox', { name: /Expression or statement/i });
    await user.type(consoleInput, 'score{Enter}');
    expect(within(consolePanel).getByText('16')).toBeInTheDocument();

    await user.type(consoleInput, 'LET score=99{Enter}');
    expect(within(consolePanel).getByText('OK')).toBeInTheDocument();

    await user.type(consoleInput, '???{Enter}');
    await waitFor(() => {
      expect(within(consolePanel).getByText('???')).toBeInTheDocument();
    });

    // Memory refresh
    await user.click(screen.getByRole('tab', { name: 'Memory' }));
    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    // Toolbar & monitor controls
    await user.click(screen.getByRole('switch', { name: 'Sound' }));
    await user.click(screen.getByRole('switch', { name: 'Break on error' }));
    await user.click(screen.getByRole('radio', { name: '0.25×' }));
    await user.click(screen.getByRole('radio', { name: 'Max' }));
    await user.click(screen.getByRole('radio', { name: '1× CPC' }));
    await user.click(screen.getByRole('radio', { name: 'Green' }));
    await user.click(screen.getByRole('radio', { name: 'Grey' }));
    await user.click(screen.getByRole('button', { name: 'Space / Drop' }));

    // Breakpoint management in Inspector
    await user.click(screen.getByRole('tab', { name: 'Inspector' }));
    await user.click(screen.getByRole('button', { name: /^On\s*20$/i }));
    await user.click(screen.getByRole('button', { name: /80: Menu start/i }));
    await user.click(screen.getAllByRole('button', { name: /^Remove breakpoint at line 20$/i })[1]!);
    await user.click(screen.getByRole('button', { name: 'Clear' }));

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Bomber' }).closest('header')).toHaveTextContent('Ready');
    });
  }, 15_000);

  it('shows load errors, syntax errors, and unhandled runtime errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 }) as Response),
    );
    const { unmount } = renderApp();
    await waitFor(() => {
      expect(screen.getByText(/Failed to load BOMBER\.BAS \(404\)/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Error · line 0/i)).toBeInTheDocument();
    unmount();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => textResponse('10 PRINT (\n')),
    );
    const syntaxView = renderApp();
    await waitFor(() => {
      expect(screen.getByText(/Execution error/i)).toBeInTheDocument();
    });
    syntaxView.unmount();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => textResponse('10 ERROR 33\n')),
    );
    const user = userEvent.setup();
    renderApp();
    await waitFor(() => {
      expect(document.querySelector('[data-line="10"]')?.textContent).toContain('ERROR 33');
    });

    // Unhandled error with Break on error OFF (default)
    await user.click(screen.getByRole('button', { name: 'Run' }));
    await waitFor(() => {
      expect(screen.getByText(/Execution error/i)).toBeInTheDocument();
    });

    // Error with Break on error ON pauses debugger
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    await user.click(screen.getByRole('switch', { name: 'Break on error' }));
    await user.click(screen.getByRole('button', { name: 'Run' }));
    await waitFor(() => {
      expect(screen.getByText(/Error · line 10/i)).toBeInTheDocument();
    });
  }, 15_000);
});
