import { fireEvent, render, screen } from '@testing-library/react-native'
import { StateCard } from '../ui/states'

describe('StateCard', () => {
  it('renders the error state and fires the retry action', async () => {
    const onAction = jest.fn()
    await render(<StateCard tone="error" title="Buyurtma yuborilmadi" body="Internet yo‘q" actionLabel="Qayta urinish" onAction={onAction} />)

    expect(screen.getByText('Buyurtma yuborilmadi')).toBeTruthy()
    expect(screen.getByText('Internet yo‘q')).toBeTruthy()
    await fireEvent.press(screen.getByText('Qayta urinish'))
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('hides the button when there is no action', async () => {
    await render(<StateCard title="Boʻsh" actionLabel="Qayta urinish" />)
    expect(screen.queryByText('Qayta urinish')).toBeNull()
  })
})
