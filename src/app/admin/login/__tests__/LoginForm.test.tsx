import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginForm from '../LoginForm'

const replace = jest.fn()
const refresh = jest.fn()
let nextParam: string | null = null

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace, refresh }),
  useSearchParams: () => ({ get: (key: string) => (key === 'next' ? nextParam : null) }),
}))

jest.mock('next/image', () => ({
  __esModule: true,
  // eslint-disable-next-line jsx-a11y/alt-text
  default: (props: Record<string, unknown>) => <img {...(props as object)} />,
}))

describe('LoginForm', () => {
  beforeEach(() => {
    replace.mockClear()
    refresh.mockClear()
    nextParam = null
    global.fetch = jest.fn()
  })

  async function fillAndSubmit(user = 'janet', pass = 'secret') {
    await userEvent.type(screen.getByLabelText('Username'), user)
    await userEvent.type(screen.getByLabelText('Password'), pass)
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  }

  it('renders the branded form with "keep me signed in" ticked by default', () => {
    render(<LoginForm />)
    expect(screen.getByRole('heading', { name: "Janet's Studio" })).toBeInTheDocument()
    expect(screen.getByLabelText(/keep me signed in/i)).toBeChecked()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled()
  })

  it('signs in and returns to the page Janet was trying to open', async () => {
    nextParam = '/admin/deals'
    ;(global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ ok: true }) })
    render(<LoginForm />)
    await fillAndSubmit()

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/admin/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ username: 'janet', password: 'secret', remember: true }),
      })
    )
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/admin/deals'))
  })

  it('ignores an outside redirect target', async () => {
    nextParam = 'https://evil.example.com'
    ;(global.fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ ok: true }) })
    render(<LoginForm />)
    await fillAndSubmit()
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/admin/dashboard'))
  })

  it('shows the server message when the password is wrong', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: async () => ({ error: "That username and password didn't match. Please try again." }),
    })
    render(<LoginForm />)
    await fillAndSubmit()
    expect(await screen.findByRole('alert')).toHaveTextContent("didn't match")
    expect(replace).not.toHaveBeenCalled()
  })

  it('can reveal the password', async () => {
    render(<LoginForm />)
    const field = screen.getByLabelText('Password')
    expect(field).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(field).toHaveAttribute('type', 'text')
  })
})
