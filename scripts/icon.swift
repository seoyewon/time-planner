import AppKit
// 앱 아이콘: 검은 바탕에 시간 블록 세 줄. 사용법: swift scripts/icon.swift public
for size in [180, 192, 512] {
  let s = CGFloat(size)
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
  NSColor(white: 0.07, alpha: 1).setFill(); NSRect(x: 0, y: 0, width: s, height: s).fill()
  let rows: [(CGFloat, CGFloat, CGFloat)] = [(0.24, 0.30, 1), (0.40, 0.36, 0.55), (0.24, 0.52, 1)]
  for (i, r) in rows.enumerated() {
    NSColor(white: r.2, alpha: 1).setFill()
    NSBezierPath(roundedRect: NSRect(x: s * r.0, y: s * (0.64 - 0.19 * CGFloat(i)), width: s * r.1, height: s * 0.12), xRadius: s * 0.03, yRadius: s * 0.03).fill()
  }
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(CommandLine.arguments[1])/icon-\(size).png"))
}
