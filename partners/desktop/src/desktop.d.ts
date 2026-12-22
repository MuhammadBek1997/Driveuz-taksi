interface PartnerDesktop {
  notify: (title: string, body: string) => void
}

declare global {
  interface Window {
    partnerDesktop?: PartnerDesktop
  }
}

export {}
