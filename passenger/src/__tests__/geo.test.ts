import { coord, decodePolyline } from '../services/geo'

jest.mock('../services/api', () => ({ __esModule: true, default: {} }))

describe('decodePolyline', () => {
  it('decodes the reference polyline from the Google algorithm docs', () => {
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ])
  })

  it('returns no points for an empty string', () => {
    expect(decodePolyline('')).toEqual([])
  })
})

describe('coord', () => {
  it('formats lat,lon for geo query params', () => {
    expect(coord({ lat: 40.22851, lng: 68.83822 })).toBe('40.22851,68.83822')
  })
})
