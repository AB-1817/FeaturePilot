import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, projectsApi } from '../src/api/client.js';
import { EmptyState, ErrorState } from '../src/components/common/States.jsx';
import { FlagFormModal } from '../src/components/flags/FlagFormModal.jsx';
import { AuthProvider } from '../src/hooks/useAuth.jsx';
import { ToastProvider } from '../src/hooks/useToast.jsx';
import { LoginPage } from '../src/pages/LoginPage.jsx';
import { PlaygroundPage } from '../src/pages/PlaygroundPage.jsx';

vi.mock('../src/api/client.js', async () => {
  const actual = await vi.importActual('../src/api/client.js');
  return {
    ...actual,
    authApi: {
      login: vi.fn(),
      logout: vi.fn(),
      me: vi.fn(),
    },
    projectsApi: {
      list: vi.fn(),
      evaluate: vi.fn(),
    },
  };
});

function renderWithProviders(ui) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>{ui}</AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('FeaturePilot frontend tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authApi.me.mockRejectedValue(new Error('Unauthorized'));
  });

  it('validates login form inputs and shows clear error messages', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(await screen.findByText(/password is required/i)).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('validates feature flag form key format and submits normalized payload', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(
      <FlagFormModal
        isOpen
        onClose={vi.fn()}
        onSubmit={onSubmit}
        initialFlag={null}
        isSubmitting={false}
      />
    );

    await user.type(screen.getByLabelText(/feature name/i), 'AI Recommendations');
    await user.type(screen.getByLabelText(/feature key/i), 'Invalid Key!');
    await user.click(screen.getByRole('button', { name: /create flag/i }));

    expect(
      await screen.findByText(/key must start with a lowercase letter/i)
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    const keyInput = screen.getByLabelText(/feature key/i);
    await user.clear(keyInput);
    await user.type(keyInput, 'ai_recommendations');
    await user.type(screen.getByLabelText(/tags/i), 'ai, beta');
    await user.click(screen.getByRole('button', { name: /create flag/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    const submitted = onSubmit.mock.calls[0][0];
    expect(submitted.key).toBe('ai_recommendations');
    expect(submitted.tags).toEqual(['ai', 'beta']);
    expect(submitted.environments.development).toBeDefined();
    expect(submitted.environments.staging).toBeDefined();
    expect(submitted.environments.production).toBeDefined();
  });

  it('renders evaluation playground decisions and reasons from backend API', async () => {
    const user = userEvent.setup();
    projectsApi.list.mockResolvedValue([
      { id: 'proj_1', name: 'Commerce App', slug: 'commerce-app' },
    ]);
    projectsApi.evaluate.mockResolvedValue({
      project: 'commerce-app',
      environment: 'production',
      userId: 'user_1024',
      flags: {
        new_dashboard: { enabled: true, reason: 'percentage_rollout' },
        ai_recommendations: { enabled: false, reason: 'flag_disabled' },
      },
    });

    renderWithProviders(<PlaygroundPage />);

    await screen.findByRole('button', { name: /evaluate flags/i });
    await user.click(screen.getByRole('button', { name: /evaluate flags/i }));

    expect(await screen.findByText('new_dashboard')).toBeInTheDocument();
    expect(screen.getByText('Enabled')).toBeInTheDocument();
    expect(screen.getByText(/Reason: Percentage rollout/i)).toBeInTheDocument();
    expect(screen.getByText('ai_recommendations')).toBeInTheDocument();
    expect(screen.getByText('Disabled')).toBeInTheDocument();
    expect(screen.getByText(/Reason: Flag disabled/i)).toBeInTheDocument();
  });

  it('renders EmptyState and ErrorState with retry action', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { rerender } = render(
      <EmptyState title="No flags found" description="Create your first flag." />
    );
    expect(screen.getByText('No flags found')).toBeInTheDocument();

    rerender(
      <ErrorState
        title="Unable to load flags"
        message="Network timeout"
        onRetry={onRetry}
      />
    );
    expect(screen.getByText('Network timeout')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
