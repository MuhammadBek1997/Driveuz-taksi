import SwiftUI

struct Palette {
    let canvas: Color
    let card: Color
    let ink: Color
    let muted: Color
    let line: Color
    let soft: Color
}

let teal = Color(red: 0x13 / 255, green: 0xA5 / 255, blue: 0x9C / 255)
let tealDeep = Color(red: 0x0E / 255, green: 0x8A / 255, blue: 0x83 / 255)
let danger = Color(red: 0xE5 / 255, green: 0x48 / 255, blue: 0x4D / 255)

func palette(_ dark: Bool) -> Palette {
    if dark {
        return Palette(
            canvas: Color(red: 0x1F / 255, green: 0x29 / 255, blue: 0x37 / 255),
            card: Color(red: 0x37 / 255, green: 0x41 / 255, blue: 0x51 / 255),
            ink: Color(red: 0xF9 / 255, green: 0xFA / 255, blue: 0xFB / 255),
            muted: Color(red: 0xD1 / 255, green: 0xD5 / 255, blue: 0xDB / 255),
            line: Color(red: 0x4B / 255, green: 0x55 / 255, blue: 0x63 / 255),
            soft: Color(red: 0x1A / 255, green: 0x3F / 255, blue: 0x3C / 255)
        )
    }
    return Palette(
        canvas: Color(red: 0xF2 / 255, green: 0xF2 / 255, blue: 0xF7 / 255),
        card: .white,
        ink: Color(red: 0x0F / 255, green: 0x17 / 255, blue: 0x2A / 255),
        muted: Color(red: 0x66 / 255, green: 0x70 / 255, blue: 0x85 / 255),
        line: Color(red: 0xEA / 255, green: 0xEC / 255, blue: 0xF0 / 255),
        soft: Color(red: 0xD7 / 255, green: 0xEF / 255, blue: 0xEA / 255)
    )
}
