import AppKit

// Finder paints the two draggable icons and their names over this panel.
// Use the family portrait from Studio, excluding its controls.
let family = NSImage(contentsOfFile: "docs/studio.png")!
family.size = NSSize(width: 1120, height: 720)
let mark = NSImage(contentsOfFile: "desktop/brand.png")!
let folder = URL(fileURLWithPath: CommandLine.arguments[1])
let size = NSSize(width: 600, height: 422)
let ink = NSColor(srgbRed: 0.09, green: 0.17, blue: 0.26, alpha: 1)

for scale in [1, 2] {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 600 * scale,
        pixelsHigh: 422 * scale, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true,
        isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    bitmap.size = size
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    NSColor(srgbRed: 0.94, green: 0.97, blue: 1, alpha: 1).setFill()
    NSRect(origin: .zero, size: size).fill()
    family.draw(in: NSRect(x: 0, y: 0, width: 600, height: 195),
                from: NSRect(x: 0, y: 186, width: 1120, height: 364), operation: .copy, fraction: 1)
    let white = NSColor(srgbRed: 0.94, green: 0.97, blue: 1, alpha: 1)
    NSGradient(starting: white.withAlphaComponent(0), ending: white)!
        .draw(in: NSRect(x: 0, y: 171, width: 600, height: 24), angle: 90)
    let title = "Desk Critters" as NSString
    let font = NSFont(name: "Georgia-BoldItalic", size: 29) ?? NSFont.boldSystemFont(ofSize: 29)
    let style: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: ink]
    let start = (600 - title.size(withAttributes: style).width - 43) / 2
    mark.draw(in: NSRect(x: start, y: 364, width: 36, height: 36))
    title.draw(at: NSPoint(x: start + 43, y: 364), withAttributes: style)
    let instruction = "Drag Desk Critters to Applications, then open it there." as NSString
    let text: [NSAttributedString.Key: Any] = [.font: NSFont.systemFont(ofSize: 16, weight: .medium), .foregroundColor: ink]
    instruction.draw(at: NSPoint(x: (600 - instruction.size(withAttributes: text).width) / 2, y: 330), withAttributes: text)
    let arrow = NSBezierPath()
    arrow.lineCapStyle = .round
    arrow.lineJoinStyle = .round
    arrow.lineWidth = 6
    arrow.move(to: NSPoint(x: 247, y: 256))
    arrow.line(to: NSPoint(x: 353, y: 256))
    arrow.move(to: NSPoint(x: 333, y: 276))
    arrow.line(to: NSPoint(x: 353, y: 256))
    arrow.line(to: NSPoint(x: 333, y: 236))
    NSColor(srgbRed: 0.12, green: 0.34, blue: 0.58, alpha: 1).setStroke()
    arrow.stroke()
    NSGraphicsContext.restoreGraphicsState()
    try bitmap.representation(using: .png, properties: [:])!.write(to: folder.appendingPathComponent(scale == 1 ? "welcome.png" : "welcome@2x.png"))
}
