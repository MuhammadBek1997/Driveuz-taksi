import { usePartner } from '../store'

describe('usePartner', () => {
  beforeEach(() => {
    usePartner.setState({ session: null, orders: [], products: [], challengeId: null })
  })

  it('starts logged out', () => {
    expect(usePartner.getState().session).toBeNull()
  })

  it('clears the session on logout', () => {
    usePartner.setState({
      session: {
        phone: '+998900000000',
        role: 'owner',
        name: 'Hamkor',
        storeId: 'store',
        storeName: 'Do‘kon',
        storeAddress: 'Yangiyer',
      },
    })
    usePartner.getState().logout()
    expect(usePartner.getState().session).toBeNull()
  })
})
