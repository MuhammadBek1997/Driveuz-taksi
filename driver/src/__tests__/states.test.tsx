import { fireEvent, render, screen } from '@testing-library/react-native'
import { StateCard } from '../ui/states'

describe('StateCard', () => {
  it('renders the error state and fires the retry action', async () => {
    const onAction = jest.fn()
    await render(<StateCard tone="error" title="Ulanib boʻlmadi" body="Internet yo‘q" actionLabel="Qayta urinish" onAction={onAction} />)

    expect(screen.getByText('Ulanib boʻlmadi')).toBeTruthy()
    await fireEvent.press(screen.getByText('Qayta urinish'))
    expect(onAction).toHaveBeenCalledTimes(1)
  })
})
